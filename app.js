const $ = id => document.getElementById(id);
const LS = localStorage;

/* ================= Settings / Audio ================= */
const settings = Object.assign({ music: true, sfx: true, ui: (innerWidth < 700 || matchMedia("(pointer:coarse)").matches) ? "mobile" : "desktop" }, JSON.parse(LS.getItem("wq-settings") || "{}"));
document.body.classList.toggle("mobile", settings.ui === "mobile");
const saveSettings = () => LS.setItem("wq-settings", JSON.stringify(settings));
let AC = null;
function ac() { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); return AC; }
function tone(freq, t0, dur, type = "sine", vol = .2) {
  const a = ac(), o = a.createOscillator(), g = a.createGain(), atk = Math.min(.01, dur * .15);
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + atk); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + .05);
}
const clickPool = Array.from({ length: 6 }, () => { const x = new Audio("assets/click.wav"); x.volume = .25; return x; });
let clickIdx = 0;
function sfx(name) {
  if (!settings.sfx) return;
  if (name === "key") {
    const c = clickPool[clickIdx++ % clickPool.length];
    c.currentTime = 0; c.play().catch(() => {});
    return;
  }
  const a = ac(), t = a.currentTime;
  if (name === "tick") { tone(1800, t, .04, "square", .07); tone(900, t, .05, "triangle", .1); }
  if (name === "tada") {
    tone(392, t, .15, "triangle", .2); tone(523, t, .15, "triangle", .2);
    [523, 659, 784, 1047].forEach(f => tone(f, t + .18, 1.1, "triangle", .18));
    tone(1319, t + .25, .9, "sine", .1);
  }
  if (name === "coin") { tone(988, t, .08, "square", .08); tone(1319, t + .08, .25, "square", .08); }
  if (name === "bad") tone(180, t, .2, "sawtooth", .1);
}
const MUSIC_VOL = 0.5;
const bgm = new Audio("assets/music.m4a"); bgm.loop = true; bgm.volume = 0;
let fadeId = null, musicHold = false;
function fadeTo(v, ms) {
  clearInterval(fadeId);
  const from = bgm.volume, t0 = Date.now();
  fadeId = setInterval(() => {
    const t = Math.min(1, (Date.now() - t0) / ms);
    bgm.volume = from + (v - from) * t;
    if (t >= 1) clearInterval(fadeId);
  }, 50);
}
function musicPlay() {            // 5 saniyede yavaşça tam sese çıkar
  if (!settings.music || musicHold || !bgm.paused) return;
  bgm.volume = 0; bgm.play().catch(() => {});
  fadeTo(MUSIC_VOL, 5000);
}
function musicStop() { clearInterval(fadeId); bgm.pause(); }
const unlockAudio = () => { ac(); musicPlay(); };
document.addEventListener("pointerdown", unlockAudio);
document.addEventListener("click", unlockAudio);
document.addEventListener("keydown", unlockAudio);
function refreshToggles() {
  $("musicToggle").textContent = settings.music ? "ON" : "OFF";
  $("sfxToggle").textContent = settings.sfx ? "ON" : "OFF";
  $("uiToggle").textContent = settings.ui === "mobile" ? "Switch to Desktop" : "Switch to Mobile";
}
$("uiToggle").onclick = () => {
  settings.ui = settings.ui === "mobile" ? "desktop" : "mobile"; saveSettings();
  document.body.classList.toggle("mobile", settings.ui === "mobile");
  refreshToggles(); fitGrid(); setTimeout(fitGrid, 400); setTimeout(fitGrid, 800);
};
window.addEventListener("resize", () => fitGrid());
function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove("show"), 3200); }
function showLocked(msg = "🔒 This level is locked") {
  sfx("bad");
  const m = $("lockMsg"); m.textContent = msg; m.classList.add("show");
  clearTimeout(showLocked.id); showLocked.id = setTimeout(() => m.classList.remove("show"), 1800);
}
$("musicToggle").onclick = () => { settings.music = !settings.music; saveSettings(); settings.music ? musicPlay() : musicStop(); refreshToggles(); };
$("sfxToggle").onclick = () => { settings.sfx = !settings.sfx; saveSettings(); refreshToggles(); sfx("coin"); };
refreshToggles();

/* ================= Profiles ================= */
let profile = "guest", cred = null, save = {}, times = {}, coins = 0, totalEarned = 0, playedCount = 0, spinAt = 0, current = 0, quests = null, badges = [], themes = ["default"], theme = "default", tab = 2, lbLv = 0;
const isGuest = () => profile === "guest";
const hash = s => { let h = 5381; for (const c of s) h = (h * 33) ^ c.charCodeAt(0); return (h >>> 0).toString(16); };
// API_BASE boşsa hesaplar bu cihazda saklanır; doluysa (config.js) hesap + leaderboard sunucuda tutulur.
async function localApi(path, b) {
  const db = JSON.parse(LS.getItem("wq-users") || "{}"), u = db[b.name], w = () => LS.setItem("wq-users", JSON.stringify(db));
  if (path === "register") {
    if (!b.name || b.name.length < 3 || b.name.toLowerCase() === "guest") return { ok: false, error: "Invalid username." };
    if (db[b.name]) return { ok: false, error: "This username is taken." };
    db[b.name] = { pw: b.pw, data: {} }; w(); return { ok: true, data: {} };
  }
  if (path === "login") return u && u.pw === b.pw ? { ok: true, data: u.data } : { ok: false, error: "Wrong username or password." };
  if (path === "data") { if (u && u.pw === b.pw) { u.data = b.data; w(); } return { ok: true }; }
  if (path === "delete") { if (u && u.pw === b.pw) { delete db[b.name]; w(); } return { ok: true }; }
  return { ok: false, error: "Unavailable" };
}
async function apiRemote(path, body) {
  try {
    const r = await fetch(API_BASE.replace(/\/$/, "") + "/api/" + path, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(body) });
    return await r.json();
  } catch (e) { return { ok: false, error: "Server not reachable. Check your internet connection." }; }
}
const api = (path, b) => API_BASE ? apiRemote(path, b) : localApi(path, b);
function persist() {   // hesap: sunucuya (users.json), misafir: bu tarayıcıya
  const data = { save, times, coins, totalEarned, playedCount, spin: spinAt, quests, badges, themes, theme };
  if (isGuest()) LS.setItem("wq:guest:data", JSON.stringify(data));
  else api("data", { ...cred, data });
}
function showCoins() { document.querySelectorAll(".coinVal").forEach(e => e.textContent = coins); }
function setCoins(n) { coins = Math.max(0, n); showCoins(); persist(); }
function addCoins(delta) {
  coins = Math.max(0, coins + delta);
  if (delta > 0) totalEarned += delta;
  showCoins();
  if (!isGuest()) checkBadges({});
  persist();
}
function applyTheme(id) {
  const active = (!isGuest() && themes.includes(id)) ? id : "default";
  theme = active;
  $("app").dataset.theme = active;
}
function loadProfile(p, data) {
  profile = p;
  if (p === "guest") data = JSON.parse(LS.getItem("wq:guest:data") || "null");
  data = data || {};
  save = data.save || {}; times = data.times || {}; coins = data.coins || 0;
  totalEarned = Math.max(data.totalEarned || 0, coins);
  playedCount = data.playedCount || Object.keys(save).length;
  spinAt = data.spin || 0; quests = data.quests || null;
  badges = Array.isArray(data.badges) ? data.badges : [];
  themes = Array.isArray(data.themes) && data.themes.length ? [...new Set(["default", ...data.themes])] : ["default"];
  theme = data.theme || "default";
  applyTheme(theme);
  if (!isGuest()) ensureQuests();
  showCoins(); current = 0; buildLevels();
  setTab(tab);
}

/* ================= Welcome / Auth ================= */
function enter() { if ($("welcome").classList.contains("up")) return; $("welcome").style.visibility = "visible"; $("welcome").classList.add("up"); }
$("welcome").addEventListener("transitionend", e => { if (e.propertyName === "transform" && $("welcome").classList.contains("up")) $("welcome").style.visibility = "hidden"; });
function getSession() { try { const s = JSON.parse(LS.getItem("wq-session")); return s && s.name ? s : null; } catch (e) { return null; } }
function refreshWelcome() {
  const s = getSession();
  $("continueBtn").classList.toggle("hidden", !s);
  if (s) $("continueBtn").textContent = "Continue as " + s.name;
  $("loginBtn").textContent = s ? "Switch account" : "Login";
}
$("continueBtn").onclick = async () => {
  const s = getSession(), r = await api("login", s);
  if (!r.ok) { LS.removeItem("wq-session"); refreshWelcome(); return alert(r.error); }
  cred = s; loadProfile(s.name, r.data); enter();
};
$("guestBtn").onclick = () => $("guestModal").classList.remove("hidden");
$("guestConfirmBtn").onclick = () => { $("guestModal").classList.add("hidden"); cred = null; loadProfile("guest"); setTab(2); enter(); };
$("guestLoginBtn").onclick = () => { $("guestModal").classList.add("hidden"); openAuth(); };
$("guestCancelBtn").onclick = () => $("guestModal").classList.add("hidden");
function openAuth() { $("authMsg").textContent = ""; $("authModal").classList.remove("hidden"); $("authUser").focus(); }
function showNeedAcct(msg) { sfx("bad"); $("needAcctMsg").textContent = msg; $("needAcctModal").classList.remove("hidden"); }
$("needAcctLogin").onclick = () => { $("needAcctModal").classList.add("hidden"); openAuth(); };
$("needAcctClose").onclick = () => $("needAcctModal").classList.add("hidden");
$("loginBtn").onclick = openAuth;
$("authClose").onclick = () => $("authModal").classList.add("hidden");
function login(name, pw, data) {
  cred = { name, pw }; LS.setItem("wq-session", JSON.stringify(cred)); loadProfile(name, data);
  $("authModal").classList.add("hidden"); $("authPass").value = "";
  refreshWelcome(); enter();
}
$("regBtn").onclick = async () => {
  const n = $("authUser").value.trim(), p = $("authPass").value;
  if (n.length < 3) return $("authMsg").textContent = "Username must be at least 3 characters.";
  if (p.length < 4) return $("authMsg").textContent = "Password must be at least 4 characters.";
  const pw = hash(n + ":" + p), r = await api("register", { name: n, pw });
  if (!r.ok) return $("authMsg").textContent = r.error;
  login(n, pw, r.data);
};
$("logBtn").onclick = async () => {
  const n = $("authUser").value.trim(), pw = hash(n + ":" + $("authPass").value), r = await api("login", { name: n, pw });
  if (!r.ok) return $("authMsg").textContent = r.error;
  login(n, pw, r.data);
};
$("authPass").addEventListener("keydown", e => { if (e.key === "Enter") $("logBtn").click(); });

$("homeBtn").onclick = () => {
  const w = $("welcome");
  w.style.visibility = "visible"; void w.offsetWidth; w.classList.remove("up");
  refreshWelcome();
};

/* ---- Settings & Help modals ---- */
$("helpBtn").onclick = () => $("helpModal").classList.remove("hidden");
$("helpClose").onclick = () => $("helpModal").classList.add("hidden");
$("settingsBtn").onclick = () => {
  const acct = profile !== "guest";
  $("accountInfo").textContent = acct ? "Signed in as " + profile : "Playing as a guest";
  $("adminBtn").classList.toggle("hidden", !API_BASE);
  $("logoutBtn").classList.toggle("hidden", !acct);
  $("deleteBtn").classList.toggle("hidden", !acct);
  $("settingsModal").classList.remove("hidden");
};
$("settingsClose").onclick = () => $("settingsModal").classList.add("hidden");
$("resetBtn").onclick = () => {
  if (!confirm("Reset all progress, quests, badges, themes and money?")) return;
  save = {}; times = {}; quests = null; badges = []; themes = ["default"]; theme = "default"; totalEarned = 0; playedCount = 0; current = 0;
  applyTheme("default"); setCoins(0); if (!isGuest()) ensureQuests(); setTab(tab); buildLevels();
};
function logout() {
  LS.removeItem("wq-session"); cred = null; adminCred = null; loadProfile("guest");
  $("settingsModal").classList.add("hidden"); $("homeBtn").click();
}
$("logoutBtn").onclick = logout;
$("deleteBtn").onclick = async () => {
  if (!confirm(`Delete account "${profile}" and all its progress? This cannot be undone.`)) return;
  await api("delete", cred);
  logout();
};

/* ---- Admin Panel ---- */
let adminCred = null;
async function loadAdmin() {
  const box = $("adminList"); box.textContent = "Loading...";
  const r = await api("admin", { ...adminCred, op: "list" });
  if (!r.ok) { box.textContent = r.error || "Error"; return; }
  box.innerHTML = "";
  r.users.forEach(u => {
    const leftMs = Math.max(0, (u.spin || 0) + COOLDOWN - Date.now());
    const leftHrs = +(leftMs / 3600000).toFixed(1);
    const spinTxt = leftMs <= 0 ? "Ready" : `${Math.floor(leftMs / 3600000)}h ${Math.floor(leftMs % 3600000 / 60000)}m`;
    const card = document.createElement("div");
    card.className = "au" + (u.banned ? " banned" : "");
    const svSet = new Set(u.save_keys || []), bgSet = new Set(u.badge_list || []), thSet = new Set(u.theme_list || []);
    const lvOpts = LEVELS.map((_, i) => `<option value="${i}">${svSet.has(String(i)) ? "✓ " : ""}Lv ${i + 1}</option>`).join("");
    const bgOpts = BADGES.map(b => `<option value="${b.id}">${bgSet.has(b.id) ? "✓ " : ""}${b.name}</option>`).join("");
    const thOpts = THEMES.filter(t => t.price > 0).map(t => `<option value="${t.id}">${thSet.has(t.id) ? "✓ " : ""}${t.name}</option>`).join("");
    card.innerHTML = `<div class="au-top"><span><b class="an"></b>${u.banned ? '<span class="au-tag">BANNED</span>' : ''}</span><span class="au-meta">Lv: ${u.levels} • 🏅 ${u.badges || 0}/8 • 🏪 ${u.themes || 0}/7 • 💵 ${u.coins} • 🎡 ${spinTxt}</span></div>
      <div class="au-row">
        <input type="number" min="0" value="${u.coins}" class="ic" title="Coins">
        <button class="btn small sc">Set 💵</button>
        <input type="number" min="0" max="24" step="0.5" value="${leftHrs}" class="is" title="Hours left">
        <button class="btn small ss">Set 🎡(h)</button>
      </div>
      <div class="au-row">
        <select class="plv">${lvOpts}</select><button class="btn small slv">± Lv</button>
        <select class="pbg">${bgOpts}</select><button class="btn small sbg">± 🏅</button>
        <select class="pth">${thOpts}</select><button class="btn small sth">± 🏪</button>
        ${u.name !== "admin" ? `<button class="btn small spw">🔑 PW</button><button class="btn small sb">${u.banned ? "Unban" : "Ban"}</button><button class="btn small red sd">Delete</button>` : ""}
      </div>`;
    card.querySelector(".an").textContent = u.name;
    card.querySelector(".sc").onclick = async () => {
      const val = Math.max(0, parseInt(card.querySelector(".ic").value, 10) || 0);
      await api("admin", { ...adminCred, op: "coins", target: u.name, coins: val });
      if (u.name === profile) { coins = val; showCoins(); }
      loadAdmin();
    };
    card.querySelector(".ss").onclick = async () => {
      const hrs = Math.max(0, Math.min(24, parseFloat(card.querySelector(".is").value) || 0));
      await api("admin", { ...adminCred, op: "spin", target: u.name, hours: hrs });
      if (u.name === profile) spinAt = hrs <= 0 ? 0 : Date.now() - (24 - hrs) * 3600000;
      loadAdmin();
    };
    card.querySelector(".slv").onclick = async () => {
      const lv = parseInt(card.querySelector(".plv").value, 10);
      await api("admin", { ...adminCred, op: "toggle_level", target: u.name, level: lv });
      if (u.name === profile) { if (save[lv]) delete save[lv]; else save[lv] = 3; buildLevels(); }
      loadAdmin();
    };
    card.querySelector(".sbg").onclick = async () => {
      const bid = card.querySelector(".pbg").value;
      await api("admin", { ...adminCred, op: "toggle_badge", target: u.name, badge: bid });
      if (u.name === profile) { if (badges.includes(bid)) badges = badges.filter(x => x !== bid); else badges.push(bid); if (tab === 4) renderBadges(); }
      loadAdmin();
    };
    card.querySelector(".sth").onclick = async () => {
      const tid = card.querySelector(".pth").value;
      await api("admin", { ...adminCred, op: "toggle_theme", target: u.name, theme: tid });
      if (u.name === profile) { if (themes.includes(tid)) themes = themes.filter(x => x !== tid); else themes.push(tid); }
      loadAdmin();
    };
    if (u.name !== "admin") {
      card.querySelector(".spw").onclick = async () => {
        const np = prompt(`New password for "${u.name}" (min 4 chars):`);
        if (!np) return;
        if (np.length < 4) return alert("Password must be at least 4 characters.");
        await api("admin", { ...adminCred, op: "reset_pw", target: u.name, new_pw: hash(u.name + ":" + np) });
        toast(`Password updated for ${u.name}`);
      };
      card.querySelector(".sb").onclick = async () => {
        await api("admin", { ...adminCred, op: "ban", target: u.name });
        loadAdmin();
      };
      card.querySelector(".sd").onclick = async () => {
        if (!confirm(`Delete account "${u.name}"?`)) return;
        await api("admin", { ...adminCred, op: "delete", target: u.name });
        loadAdmin();
      };
    }
    box.appendChild(card);
  });
}
$("adminBtn").onclick = async () => {
  if (profile === "admin" && cred) adminCred = cred;
  if (!adminCred) {
    const pw = prompt("🔒 Enter Admin Password:");
    if (!pw) return;
    const tryCred = { name: "admin", pw: hash("admin:" + pw) };
    const r = await api("admin", { ...tryCred, op: "list" });
    if (!r.ok) { sfx("bad"); alert("Access denied! Wrong admin password."); return; }
    adminCred = tryCred;
  }
  $("settingsModal").classList.add("hidden");
  $("adminModal").classList.remove("hidden");
  loadAdmin();
};
$("adminRefresh").onclick = loadAdmin;
$("adminClose").onclick = () => $("adminModal").classList.add("hidden");

/* ================= Daily Wheel ================= */
const PRIZES  = [2000, 1000, 500, 400, 200, 100, 50, "THEME", 0]; // 0 = PASS
const WEIGHTS = [1, 3, 6, 10, 15, 15, 20, 5, 25];                 // % ihtimal (toplam 100)
const COUNTS  = [1, 1, 2, 2, 3, 3, 4, 1, 5];                      // 22 dilim
const COLORS  = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899", "#14b8a6", "#facc15", "#6b7280"];
const SLICES = (() => {
  const arr = [];
  COUNTS.forEach((c, p) => { for (let k = 0; k < c; k++) arr.push({ p, pos: (k + .5) / c + p * .004 }); });
  return arr.sort((a, b) => a.pos - b.pos).map(s => s.p);
})();
const STEP = 360 / SLICES.length;
function pickPrize() { let r = Math.random() * 100; for (let i = 0; i < WEIGHTS.length; i++) if ((r -= WEIGHTS[i]) < 0) return i; return WEIGHTS.length - 1; }
function drawWheel() {
  const cv = $("wheel"), ctx = cv.getContext("2d"), R = cv.width / 2, st = 2 * Math.PI / SLICES.length;
  SLICES.forEach((p, i) => {
    const a0 = -Math.PI / 2 + i * st;
    ctx.beginPath(); ctx.moveTo(R, R); ctx.arc(R, R, R, a0, a0 + st); ctx.fillStyle = COLORS[p]; ctx.fill();
    ctx.save(); ctx.translate(R, R); ctx.rotate(a0 + st / 2); ctx.textAlign = "right";
    const isTh = PRIZES[p] === "THEME";
    ctx.fillStyle = isTh ? "#1e1b4b" : "#fff";
    ctx.font = isTh ? "bold 12px sans-serif" : "bold 14px sans-serif";
    ctx.fillText(isTh ? "🎨 THEME" : (PRIZES[p] || "PASS"), R - 20, 5); ctx.restore();
  });
  // tutunma çubukları (peg)
  for (let i = 0; i < SLICES.length; i++) {
    const a = -Math.PI / 2 + i * st;
    ctx.beginPath(); ctx.arc(R + Math.cos(a) * (R - 7), R + Math.sin(a) * (R - 7), 4.5, 0, 7);
    ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = "#444"; ctx.lineWidth = 1.5; ctx.stroke();
  }
}
drawWheel();

const COOLDOWN = 24 * 3600 * 1000;
let wheelRot = 0, spinning = false, wheelTick = null, lastU = null;
const nextSpinIn = () => Math.max(0, spinAt + COOLDOWN - Date.now());
function wheelStatus() {
  const left = nextSpinIn();
  $("spinBtn").disabled = spinning || left > 0;
  $("spinBtn").style.opacity = $("spinBtn").disabled ? .5 : 1;
  if (spinning) return;
  if (left > 0) {
    const s = Math.ceil(left / 1000), p = n => String(n).padStart(2, "0");
    $("wheelMsg").textContent = `Next spin in ${p(Math.floor(s / 3600))}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}`;
  } else $("wheelMsg").textContent = "Your daily spin is ready!";
}
function setWheel(a) {
  wheelRot = a;
  $("wheel").style.transform = `rotate(${a}deg)`;
  const u = (((a % STEP) + STEP) % STEP) / STEP;           // 0 = çubuk tam tepede
  if (lastU !== null && u < lastU) sfx("tick");            // çubuk işaretçiye çarptı
  lastU = u;
  const d = u < .4 ? (u / .4) * 32 : 0;                    // itilir, sonra aniden kurtulur
  $("pointer").style.transform = `translateX(-50%) rotate(${-d}deg)`;
}
$("wheelBtn").onclick = () => {
  if (isGuest()) return showNeedAcct("Please log in or sign up to spin the Daily Wheel!");
  $("wheelModal").classList.remove("hidden"); wheelStatus(); wheelTick = setInterval(wheelStatus, 1000);
};
$("wheelClose").onclick = () => { if (spinning) return; $("wheelModal").classList.add("hidden"); clearInterval(wheelTick); };
$("spinBtn").onclick = () => {
  if (spinning || nextSpinIn() > 0 || isGuest()) return;
  spinning = true; $("spinBtn").disabled = true; $("spinBtn").style.opacity = .5;
  spinAt = Date.now(); persist();
  const prize = pickPrize();
  const idxs = SLICES.map((p, i) => p === prize ? i : -1).filter(i => i >= 0);
  const i = idxs[Math.floor(Math.random() * idxs.length)];
  const target = (360 - (i + .5) * STEP + (Math.random() - .5) * STEP * .6 + 360) % 360;
  const from = wheelRot, total = 360 * 6 + ((target - from % 360) + 360) % 360, dur = 6500, t0 = performance.now();
  lastU = null; $("wheelMsg").textContent = "Spinning...";
  (function frame(now) {
    const t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3.6);
    setWheel(from + total * e);
    if (t < 1) return requestAnimationFrame(frame);
    spinning = false;
    $("pointer").style.transform = "translateX(-50%) rotate(0deg)";
    const won = PRIZES[prize];
    if (won === "THEME") {
      const pool = THEMES.filter(th => th.price > 0 && !themes.includes(th.id));
      if (pool.length) {
        const th = pool[Math.floor(Math.random() * pool.length)];
        themes.push(th.id); checkBadges({}); persist(); sfx("tada");
        $("wheelMsg").textContent = `🎨 You won the "${th.name}" background!`;
      } else {
        addCoins(2000); sfx("coin");
        $("wheelMsg").textContent = "🎨 All backgrounds owned! You won 2000 💵 instead!";
      }
    } else if (won) { addCoins(won); sfx("coin"); $("wheelMsg").textContent = `You won ${won} 💵!`; }
    else { sfx("bad"); $("wheelMsg").textContent = "Pass! Better luck tomorrow."; }
  })(t0);
};

/* ================= Level carousel ================= */
const isUnlocked = i => i === 0 || (!isGuest() && save[i - 1] > 0);
const starsHTML = (n, total = 3) => Array.from({ length: total }, (_, i) => `<span class="${i < n ? "on" : ""}">★</span>`).join("");
function buildLevels() {
  const track = $("track"); track.innerHTML = "";
  LEVELS.forEach((lv, i) => {
    const d = document.createElement("div");
    d.className = "lvl";
    d.innerHTML = `<div class="name">Level</div><div class="num">${i + 1}</div>
      <div class="stars">${starsHTML(save[i] || 0)}</div>
      <div class="best">${isUnlocked(i) ? "8 words" : (isGuest() && i > 0 ? "🔒 Account Required" : "🔒 Locked")}</div>`;
    d.onclick = () => {
      if (current === i && !isUnlocked(i)) showLocked(isGuest() && i > 0 ? "🔒 Create an account to unlock Level 2+" : "🔒 This level is locked");
      else { current = i; renderCarousel(); }
    };
    track.appendChild(d);
  });
  renderCarousel();
}
function renderCarousel() {
  [...$("track").children].forEach((el, i) => {
    const off = i - current;
    el.className = "lvl " + (off === 0 ? "pos-0" : off === -1 ? "pos-l" : off === 1 ? "pos-r" : "pos-hide") + (isUnlocked(i) ? "" : " locked");
  });
}
$("prev").onclick = () => { current = Math.max(0, current - 1); renderCarousel(); };
$("next").onclick = () => { current = Math.min(LEVELS.length - 1, current + 1); renderCarousel(); };
document.addEventListener("keydown", e => {
  if (tab !== 2 || !$("game").classList.contains("hidden") || !$("welcome").classList.contains("up")) return;
  if (document.querySelector(".overlay:not(.hidden)")) return;
  if (e.key === "ArrowLeft") $("prev").click();
  if (e.key === "ArrowRight") $("next").click();
});
$("playBtn").onclick = () => {
  if (isUnlocked(current)) startLevel(current, true);
  else showLocked(isGuest() && current > 0 ? "🔒 Create an account to unlock Level 2+" : "🔒 This level is locked");
};

/* ================= Crossword generator ================= */
function generate(words) {
  const items = words.map(w => ({ ...w, shape: w.word.trim().includes(" ") ? w.word.trim().split(/\s+/).map(s => s.length).join(",") : null, word: w.word.toUpperCase().replace(/[^A-Z ]/g, "").replace(/\s+/g, " ").trim() }));
  let best = null;
  for (let attempt = 0; attempt < 600; attempt++) {
    const order = [...items].sort((a, b) => b.word.length - a.word.length + (Math.random() - .5) * 3);
    const res = tryLayout(order);
    if (res) { if (!best || area(res) < area(best)) best = res; if (attempt > 80) break; }
  }
  return best;
}
const area = r => r.rows * r.cols;
function tryLayout(order) {
  const cells = new Map(), placed = [];
  const key = (r, c) => r + "," + c, at = (r, c) => cells.get(key(r, c));
  function canPlace(w, r, c, dir) {
    const dr = dir === "down" ? 1 : 0, dc = dir === "across" ? 1 : 0;
    if (at(r - dr, c - dc) || at(r + dr * w.length, c + dc * w.length)) return -1;
    let cross = 0;
    for (let i = 0; i < w.length; i++) {
      const rr = r + dr * i, cc = c + dc * i, cell = at(rr, cc);
      if (cell) { if (w[i] === " " || cell.ch !== w[i] || cell.dirs.has(dir)) return -1; cross++; }
      else if (at(rr + dc, cc + dr) || at(rr - dc, cc - dr)) return -1;
    }
    return cross;
  }
  function put(item, r, c, dir) {
    const dr = dir === "down" ? 1 : 0, dc = dir === "across" ? 1 : 0;
    for (let i = 0; i < item.word.length; i++) {
      const k = key(r + dr * i, c + dc * i);
      const cell = cells.get(k) || { ch: item.word[i], dirs: new Set() };
      cell.dirs.add(dir); cells.set(k, cell);
    }
    placed.push({ ...item, r, c, dir });
  }
  put(order[0], 0, 0, "across");
  for (let n = 1; n < order.length; n++) {
    const it = order[n], cands = [];
    for (const p of placed) {
      const dir = p.dir === "across" ? "down" : "across";
      for (let i = 0; i < p.word.length; i++) for (let j = 0; j < it.word.length; j++) {
        if (p.word[i] !== it.word[j] || it.word[j] === " ") continue;
        const cr = p.dir === "across" ? p.r : p.r + i, cc = p.dir === "across" ? p.c + i : p.c;
        const sr = dir === "down" ? cr - j : cr, sc = dir === "across" ? cc - j : cc;
        if (canPlace(it.word, sr, sc, dir) >= 1) cands.push([sr, sc, dir]);
      }
    }
    if (!cands.length) return null;
    const [r, c, d] = cands[Math.floor(Math.random() * cands.length)];
    put(it, r, c, d);
  }
  let minR = 1e9, minC = 1e9, maxR = -1e9, maxC = -1e9;
  for (const k of cells.keys()) { const [r, c] = k.split(",").map(Number); minR = Math.min(minR, r); minC = Math.min(minC, c); maxR = Math.max(maxR, r); maxC = Math.max(maxC, c); }
  placed.forEach(p => { p.r -= minR; p.c -= minC; });
  return { placed, rows: maxR - minR + 1, cols: maxC - minC + 1 };
}
function transpose(l) {   // telefonda dik ekrana sığsın diye geniş bulmacayı çevir
  l.placed.forEach(p => { [p.r, p.c] = [p.c, p.r]; p.dir = p.dir === "across" ? "down" : "across"; });
  [l.rows, l.cols] = [l.cols, l.rows];
  return l;
}

/* ================= Game ================= */
let G = null, timerId = null, transitioning = false;
const HINT_COST = 100, HAMMER_COST = 150, LEVEL_REWARD = 200;
const fmt = s => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");

function startLevel(idx, animate = false) {
  if (transitioning) return;
  musicHold = false; musicPlay();
  $("game").classList.remove("shake");
  const lv = LEVELS[idx], layout = generate(lv.words);
  if (!layout) { alert("Bu level için kelimeler çaprazlama oluşturamadı. Kelimeleri değiştir."); return; }
  if (settings.ui === "mobile" && layout.cols > layout.rows) transpose(layout);
  const letters = {};
  layout.placed.forEach((w, wi) => {
    w.idx = wi;
    for (let i = 0; i < w.word.length; i++) {
      const r = w.r + (w.dir === "down" ? i : 0), c = w.c + (w.dir === "across" ? i : 0), k = r + "," + c;
      letters[k] = letters[k] || { r, c, ch: w.word[i], val: w.word[i] === " " ? " " : "", isSpace: w.word[i] === " ", locked: w.word[i] === " ", words: [] };
      letters[k].words.push(w);
    }
  });
  const starts = {}; let n = 0;
  [...layout.placed].sort((a, b) => a.r - b.r || a.c - b.c).forEach(w => {
    const k = w.r + "," + w.c; if (!starts[k]) starts[k] = ++n; w.num = starts[k];
  });
  G = { idx, lv, layout, letters, starts, sel: null, dir: "across", secs: 0, over: false, t0: Date.now(), hammer: false, stars: 3, remain: 1, mistakes: 0, hints: 0, checking: false };
  if (!isGuest()) { playedCount++; checkBadges({ played: true }); persist(); }
  $("failed").classList.add("hidden");
  $("gameTitle").textContent = "Level " + (idx + 1);
  $("result").classList.add("hidden");
  $("hammerBtn").classList.remove("active");
  $("game").classList.remove("hidden");
  renderGrid(); renderClues();
  clearInterval(timerId); $("timer").textContent = "00:00"; updateStars(0);
  const first = layout.placed.find(w => w.dir === "across") || layout.placed[0];
  selectCell(first.r + "," + first.c, first.dir);

  const beginTimer = () => {
    if (!G || G.over) return;
    G.t0 = Date.now();
    timerId = setInterval(() => {
      G.secs = Math.floor((Date.now() - G.t0) / 1000); $("timer").textContent = fmt(G.secs);
      updateStars((Date.now() - G.t0) / 1000);
      if (G.remain <= 0 && !G.over) fail();
    }, 200);
  };

  if (animate) {
    transitioning = true;
    const gameEl = $("game"), lvEl = $("levels"), ring = $("portalRing");
  gameEl.classList.remove("shake");
    lvEl.classList.add("zoom-out");
    gameEl.classList.remove("portal-in"); ring.classList.remove("go");
    void gameEl.offsetWidth;
    gameEl.classList.add("portal-in"); ring.classList.add("go");
    setTimeout(() => {
      lvEl.classList.add("hidden"); lvEl.classList.remove("zoom-out");
      gameEl.classList.remove("portal-in"); ring.classList.remove("go");
      transitioning = false;
      beginTimer();
    }, 760);
  } else {
    $("levels").classList.add("hidden");
    beginTimer();
  }
}
function renderGrid() {
  const g = $("grid"); g.innerHTML = ""; g.classList.remove("hammer");
  g.style.gridTemplateColumns = `repeat(${G.layout.cols}, auto)`;
  for (let r = 0; r < G.layout.rows; r++) for (let c = 0; c < G.layout.cols; c++) {
    const k = r + "," + c, L = G.letters[k], d = document.createElement("div");
    d.className = "cell" + (L ? (L.isSpace ? " space" : "") : " empty");
    if (L) {
      d.innerHTML = (G.starts[k] ? `<small>${G.starts[k]}</small>` : "") + `<span></span>`;
      d.onclick = () => {
        if (L.isSpace) return;
        if (G.hammer) return hammerReveal(L, k);
        const same = G.sel === k && L.words.length > 1;
        selectCell(k, same ? (G.dir === "across" ? "down" : "across") : null);
      };
      L.el = d;
    }
    g.appendChild(d);
  }
  fitGrid();
}
function renderClues() {
  ["across", "down"].forEach(dir => {
    const ul = $(dir); ul.innerHTML = "";
    G.layout.placed.filter(w => w.dir === dir).sort((a, b) => a.num - b.num).forEach(w => {
      const li = document.createElement("li");
      li.id = "clue-" + w.idx; li.textContent = `${w.num}. ${w.clue} (${w.shape || w.word.length})`;
      li.onclick = () => selectCell(w.r + "," + w.c, dir);
      ul.appendChild(li);
    });
  });
}
const curWord = () => G.letters[G.sel].words.find(w => w.dir === G.dir) || G.letters[G.sel].words[0];
const wordCells = w => Array.from({ length: w.word.length }, (_, i) => (w.r + (w.dir === "down" ? i : 0)) + "," + (w.c + (w.dir === "across" ? i : 0)));
function selectCell(k, dir) {
  G.sel = k; const L = G.letters[k];
  if (dir && L.words.some(w => w.dir === dir)) G.dir = dir;
  else if (!L.words.some(w => w.dir === G.dir)) G.dir = L.words[0].dir;
  paint(); if (settings.ui !== "mobile") $("kbd").focus({ preventScroll: true });
}
function paint() {
  Object.values(G.letters).forEach(L => { L.el.classList.remove("sel", "inword", "wrong"); L.el.lastChild.textContent = L.val; });
  document.querySelectorAll("aside li").forEach(li => li.classList.remove("active"));
  const w = curWord();
  wordCells(w).forEach(k => G.letters[k].el.classList.add("inword"));
  G.letters[G.sel].el.classList.add("sel");
  $("clue-" + w.idx).classList.add("active");
  $("curClue").textContent = `${w.num} ${w.dir === "across" ? "→" : "↓"}  ${w.clue} (${w.shape || w.word.length})`;
  G.layout.placed.forEach(x => {
    const ok = wordCells(x).every(k => G.letters[k].val === G.letters[k].ch);
    $("clue-" + x.idx).classList.toggle("solved", ok);
    if (ok) wordCells(x).forEach(k => { G.letters[k].locked = true; });
  });
  Object.values(G.letters).forEach(L => {
    if (L.locked && !L.isSpace) L.el.classList.add("done");
    if (L.hinted) L.el.classList.add("hinted");
  });
}
function move(step) {
  const cells = wordCells(curWord());
  let i = cells.indexOf(G.sel) + step;
  while (cells[i] && G.letters[cells[i]].isSpace) i += step;   // boşluk kutularını atla
  if (cells[i]) { G.sel = cells[i]; paint(); }
}
function typeLetter(ch) {
  if (G.checking) return;
  sfx("key");
  const k = G.sel, L = G.letters[k];
  if (!L.locked) L.val = ch;      // kilitli harf değişmez ama tuşa basınca sonraki kutuya geçilir
  const active = curWord();
  move(1); paint();
  const toCheck = [active, ...L.words.filter(w => w !== active)];
  for (const w of toCheck) {
    const cells = wordCells(w).map(ck => G.letters[ck]).filter(c => !c.isSpace);
    if (cells.every(c => c.val) && cells.some(c => c.val !== c.ch)) return wordMistake(w);
  }
  checkWin();
}
function updateStars(sec) {
  const remain = 1 - sec / (G.lv.starTime * 3) - G.mistakes / 3;   // zaman + hatalar
  G.remain = remain;
  $("gstars").style.setProperty("--p", Math.max(0, remain) * 100 + "%");
  G.stars = Math.max(0, Math.ceil(remain * 3 - 1e-9));
}
function wordMistake(w) {
  G.checking = true;
  G.mistakes++; sfx("bad");
  const keys = wordCells(w), cells = keys.map(ck => G.letters[ck]).filter(c => !c.isSpace);
  cells.forEach(c => c.el.classList.add("bad"));
  const g = $("game"); g.classList.remove("shake"); void g.offsetWidth; g.classList.add("shake");
  updateStars((Date.now() - G.t0) / 1000);
  setTimeout(() => {
    cells.forEach(c => { c.el.classList.remove("bad"); if (!c.locked) c.val = ""; });
    g.classList.remove("shake");
    G.checking = false;
    if (!G || G.over) return;
    if (G.remain <= 0) { fail(); return; }
    const firstOpen = keys.find(ck => !G.letters[ck].isSpace && !G.letters[ck].locked);
    if (firstOpen) selectCell(firstOpen, w.dir); else paint();
  }, 600);
}
function fail() {
  G.over = true; clearInterval(timerId);
  setTimeout(() => $("failed").classList.remove("hidden"), 450);
}
function doBackspace() {
  if (G.checking) return;
  sfx("key");
  const L = G.letters[G.sel];
  if (L.val && !L.locked) L.val = "";
  else { move(-1); const P = G.letters[G.sel]; if (!P.locked) P.val = ""; }
  paint();
}
function fitGrid() {
  if (!G) return;
  const w = $("app").clientWidth, h = $("app").clientHeight, cols = G.layout.cols, rows = G.layout.rows;
  let size;
  if (settings.ui === "mobile") size = Math.min(44, Math.floor((w - 20 - (cols - 1) * 3) / cols), Math.floor((h - 385 - (rows - 1) * 3) / rows));
  else size = Math.min(42, Math.floor((w - 470 - (cols - 1) * 3) / cols));
  $("grid").style.setProperty("--cell", Math.max(14, size) + "px");
}
const KB_ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
function buildKb() {
  KB_ROWS.forEach((r, ri) => {
    const row = document.createElement("div"); row.className = "krow";
    [...r].forEach(ch => { const b = document.createElement("button"); b.className = "key"; b.textContent = ch; b.onclick = () => { if (G && !G.over) typeLetter(ch); }; row.appendChild(b); });
    if (ri === 2) { const b = document.createElement("button"); b.className = "key wide"; b.textContent = "⌫"; b.onclick = () => { if (G && !G.over) doBackspace(); }; row.appendChild(b); }
    $("kb").appendChild(row);
  });
  $("curClue").onclick = () => { if (G && G.letters[G.sel].words.length > 1) selectCell(G.sel, G.dir === "across" ? "down" : "across"); };
}
function noMoney(btn) { sfx("bad"); btn.classList.add("no"); setTimeout(() => btn.classList.remove("no"), 400); }
function reveal(L) { G.hints++; L.val = L.ch; L.locked = true; L.hinted = true; sfx("coin"); paint(); checkWin(); }
$("hintBtn").onclick = () => {
  if (!G || G.over) return;
  const targets = Object.values(G.letters).filter(L => !L.locked);
  if (coins < HINT_COST || !targets.length) return noMoney($("hintBtn"));
  setCoins(coins - HINT_COST);
  reveal(targets[Math.floor(Math.random() * targets.length)]);
};
$("hammerBtn").onclick = () => {
  if (!G || G.over) return;
  if (!G.hammer && coins < HAMMER_COST) return noMoney($("hammerBtn"));
  G.hammer = !G.hammer;
  $("hammerBtn").classList.toggle("active", G.hammer); $("grid").classList.toggle("hammer", G.hammer);
};
function hammerReveal(L, k) {
  if (L.locked) return;
  if (coins < HAMMER_COST) return noMoney($("hammerBtn"));
  setCoins(coins - HAMMER_COST);
  G.hammer = false; $("hammerBtn").classList.remove("active"); $("grid").classList.remove("hammer");
  G.sel = k; reveal(L);
}
function checkWin() {
  const all = Object.values(G.letters);
  if (all.some(L => !L.val)) return;
  const wrong = all.filter(L => L.val !== L.ch);
  if (wrong.length) { wrong.forEach(L => L.el.classList.add("wrong")); return; }
  finish();
}
document.addEventListener("keydown", e => {
  if (!G || $("game").classList.contains("hidden") || G.over) return;
  if (/^[a-zA-Z]$/.test(e.key) && !e.ctrlKey && !e.metaKey) { typeLetter(e.key.toUpperCase()); e.preventDefault(); }
  else if (e.key === "Backspace") { doBackspace(); e.preventDefault(); }
  else if (e.key === "ArrowRight" || e.key === "ArrowDown") { G.dir = e.key === "ArrowRight" ? "across" : "down"; navigate(e.key); e.preventDefault(); }
  else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { navigate(e.key); e.preventDefault(); }
  else if (e.key === " " || e.key === "Tab") { const L = G.letters[G.sel]; if (L.words.length > 1) selectCell(G.sel, G.dir === "across" ? "down" : "across"); e.preventDefault(); }
});
function navigate(key) {
  const [r, c] = G.sel.split(",").map(Number);
  const d = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[key];
  const k = (r + d[0]) + "," + (c + d[1]);
  if (G.letters[k] && !G.letters[k].isSpace) selectCell(k, d[0] ? "down" : "across");
}
$("kbd").addEventListener("input", e => {
  const v = e.target.value.slice(-1); e.target.value = "";
  if (G && /[a-zA-Z]/.test(v) && !G.over) typeLetter(v.toUpperCase());
});

function confetti(ms = 3500) {
  const cv = $("confetti"), c = cv.getContext("2d");
  cv.width = $("app").clientWidth; cv.height = $("app").clientHeight;
  const P = Array.from({ length: 170 }, () => ({ x: Math.random() * cv.width, y: -Math.random() * cv.height * .6, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4,
    s: 7 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: `hsl(${Math.random() * 360},90%,60%)` }));
  const end = Date.now() + ms;
  (function f() {
    c.clearRect(0, 0, cv.width, cv.height);
    P.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.r += p.vr;
      c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .6); c.restore();
      if (p.y > cv.height && Date.now() < end) { p.y = -10; p.x = Math.random() * cv.width; }
    });
    if (Date.now() < end + 2000) requestAnimationFrame(f); else c.clearRect(0, 0, cv.width, cv.height);
  })();
}
function finish() {
  G.over = true; clearInterval(timerId);
  updateStars((Date.now() - G.t0) / 1000);
  const st = Math.max(1, G.stars);
  save[G.idx] = Math.max(save[G.idx] || 0, st);
  if (st === 3 && (times[G.idx] == null || G.secs < times[G.idx])) times[G.idx] = G.secs;
  const levelReward = st === 3 ? 200 : st === 2 ? 150 : 100;
  let totalR = levelReward;
  if (!isGuest()) {
    const qr = questEvent({ secs: G.secs, mistakes: G.mistakes, hints: G.hints, stars: st });
    totalR += qr;
    addCoins(totalR);
    checkBadges({ finished: true, secs: G.secs, mistakes: G.mistakes, stars: st });
    persist();
  } else {
    persist();
  }
  $("resultStars").innerHTML = [1, 2, 3].map(i => `<span class="${i <= st ? "on" : ""}" style="animation-delay:${i * .25}s">★</span>`).join("");
  $("resultTime").textContent = `Time: ${fmt(G.secs)}`;
  $("resultReward").textContent = isGuest() ? "Sign up to save rewards & unlock Level 2+!" : `+${totalR} 💵`;
  $("nextLevelBtn").style.display = (!isGuest() && G.idx < LEVELS.length - 1) ? "" : "none";
  $("result").classList.remove("hidden");
  musicHold = true; musicStop();   // ana ekrana dönünce tekrar başlar
  sfx("tada"); confetti();
}
function toLevels() {
  if (transitioning) return;
  musicHold = false; musicPlay(); clearInterval(timerId);
  $("failed").classList.add("hidden"); $("result").classList.add("hidden");
  G = null; buildLevels();
  const gameEl = $("game"), lvEl = $("levels"), ring = $("portalRing");
  gameEl.classList.remove("shake");
  if (gameEl.classList.contains("hidden")) { lvEl.classList.remove("hidden"); return; }
  transitioning = true;
  lvEl.classList.remove("hidden", "portal-in"); ring.classList.remove("go");
  gameEl.classList.add("zoom-out");
  void lvEl.offsetWidth;
  lvEl.classList.add("portal-in"); ring.classList.add("go");
  setTimeout(() => {
    gameEl.classList.add("hidden"); gameEl.classList.remove("zoom-out");
    lvEl.classList.remove("portal-in"); ring.classList.remove("go");
    transitioning = false;
  }, 760);
}
$("backBtn").onclick = toLevels;
$("menuBtn").onclick = toLevels;
$("retryBtn").onclick = () => startLevel(G.idx);
$("retryBtn2").onclick = () => startLevel(G.idx);
$("menuBtn2").onclick = toLevels;
$("nextLevelBtn").onclick = () => startLevel(G.idx + 1, true);

/* ================= Daily quests ================= */
const QUEST_DEFS = {
  fast30:    { text: "Finish a level in under 30 seconds", target: 1, reward: 250 },
  noMistake: { text: "Finish a level without any mistakes", target: 1, reward: 200 },
  noHint:    { text: "Finish a level without using a hint", target: 1, reward: 150 },
  five:      { text: "Complete 5 levels today", target: 5, reward: 300 },
  three3:    { text: "Earn 3 stars in 3 levels today", target: 3, reward: 400 },
};
const todayKey = () => new Date().toLocaleDateString("en-CA");
function ensureQuests() {
  if (quests && quests.date === todayKey()) return;
  const ids = Object.keys(QUEST_DEFS).sort(() => Math.random() - .5).slice(0, 3);
  quests = { date: todayKey(), list: ids.map(id => ({ id, progress: 0, done: false })) };
  persist();
}
function questEvent(i) {
  ensureQuests();
  let reward = 0;
  quests.list.forEach(q => {
    if (q.done) return;
    const d = QUEST_DEFS[q.id];
    const ok = q.id === "fast30" ? i.secs < 30 : q.id === "noMistake" ? i.mistakes === 0 : q.id === "noHint" ? i.hints === 0
      : q.id === "five" ? true : q.id === "three3" ? i.stars === 3 : false;
    if (ok) q.progress = Math.min(d.target, q.progress + 1);
    if (q.progress >= d.target) { q.done = true; reward += d.reward; setTimeout(() => toast(`Quest complete! +${d.reward} 💵`), 1200); }
  });
  return reward;
}
function guestLockHTML(box, msg) {
  box.innerHTML = `<div class="guest-lock"><div class="gi">🔒</div><h3>Account Required</h3><p>${msg}</p><button class="btn small glbtn">Login / Sign Up</button></div>`;
  box.querySelector(".glbtn").onclick = openAuth;
}
function renderQuests() {
  const box = $("questList");
  if (isGuest()) { $("questReset").textContent = ""; return guestLockHTML(box, "Log in or create a free account to access Daily Quests."); }
  ensureQuests();
  box.innerHTML = "";
  quests.list.forEach(q => {
    const d = QUEST_DEFS[q.id], div = document.createElement("div");
    div.className = "quest" + (q.done ? " done" : "");
    div.innerHTML = `<div class="qt"><span>${d.text}</span><span class="qr">${q.done ? "✓ " : ""}+${d.reward} 💵</span></div>
      <div class="bar"><i style="width:${q.progress / d.target * 100}%"></i></div><small>${q.progress} / ${d.target}</small>`;
    box.appendChild(div);
  });
  tickQuestTimer();
}
function tickQuestTimer() {
  if (isGuest() || !quests) return;
  if (quests.date !== todayKey()) return renderQuests();   // gece yarısı geçtiyse yeni görevler
  const left = Math.max(0, new Date(new Date().setHours(24, 0, 0, 0)) - Date.now()), p = n => String(n).padStart(2, "0");
  $("questReset").textContent = `New quests in ${p(Math.floor(left / 3600000))}:${p(Math.floor(left % 3600000 / 60000))}:${p(Math.floor(left % 60000 / 1000))}`;
}
setInterval(() => { if (tab === 1 && !isGuest() && quests) tickQuestTimer(); }, 1000);

/* ================= Wordbook ================= */
function renderWords() {
  const box = $("wordList");
  if (isGuest()) return guestLockHTML(box, "Log in or create a free account to unlock your Wordbook.");
  box.innerHTML = "";
  let any = false;
  LEVELS.forEach((lv, i) => {
    if (!(save[i] > 0)) return;
    any = true;
    const g = document.createElement("div"); g.className = "wb-group";
    g.innerHTML = `<h4>Level ${i + 1}</h4>` + lv.words.map(w => `<div class="wb-item"><b>${w.word.toUpperCase()}</b><span>${w.clue}</span></div>`).join("");
    box.appendChild(g);
  });
  if (!any) box.innerHTML = `<p class="note">Complete levels to collect words in your Wordbook!</p>`;
}

/* ================= Themes & Shop ================= */
const THEMES = [
  { id: "default",   name: "Classic",       price: 0,    bg: "linear-gradient(135deg,#1e1b4b,#4338ca)" },
  { id: "sunset",    name: "Sunset",        price: 2000, bg: "linear-gradient(135deg,#ff512f,#dd2476,#3a1c71)" },
  { id: "midnight",  name: "Midnight Neon", price: 2000, bg: "radial-gradient(circle at 20% 25%,#ff00cc,transparent 55%),radial-gradient(circle at 80% 30%,#00f0ff,transparent 55%),#08071a" },
  { id: "rainbow",   name: "Rainbow",       price: 2000, bg: "linear-gradient(135deg,#ff4e50,#f9d423,#24c6dc,#8e2de2)" },
  { id: "undersea",  name: "Under Sea",     price: 2000, bg: "linear-gradient(160deg,#0096c7,#023e8a,#03045e)" },
  { id: "forest",    name: "Forest",        price: 2000, bg: "linear-gradient(150deg,#052e16,#15803d,#0f4c3a)" },
  { id: "space",     name: "Space",         price: 2000, bg: "radial-gradient(circle at 75% 30%,#a855f7,transparent 50%),radial-gradient(circle at 25% 75%,#38bdf8,transparent 50%),#050516" },
  { id: "butterfly", name: "Butterfly",     price: 2000, bg: "linear-gradient(145deg,#4a148c,#ab47bc,#e91e63)" },
];
function renderShop() {
  const box = $("shopList"); box.innerHTML = "";
  THEMES.forEach(t => {
    const owned = themes.includes(t.id), eq = theme === t.id;
    const card = document.createElement("div");
    card.className = "theme-card" + (eq ? " eq" : "");
    card.innerHTML = `<div class="swatch" style="background:${t.bg}"></div><b>${t.name}</b>
      <button class="btn small ${eq ? "eqbtn" : ""}">${eq ? "✓ Equipped" : owned ? "Equip" : `Buy • ${t.price} 💵`}</button>`;
    card.querySelector("button").onclick = () => {
      if (eq) return;
      if (!owned) {
        if (coins < t.price) return noMoney(card.querySelector("button"));
        coins -= t.price; themes.push(t.id); showCoins(); sfx("coin");
        checkBadges({});
      }
      applyTheme(t.id); persist(); renderShop();
    };
    box.appendChild(card);
  });
}
$("shopBtn").onclick = () => {
  if (isGuest()) return showNeedAcct("Please log in or sign up to access the Background Shop!");
  renderShop(); $("shopModal").classList.remove("hidden");
};
$("shopClose").onclick = () => $("shopModal").classList.add("hidden");

/* ================= Badges (no coin rewards) ================= */
const BADGES = [
  { id: "firstSteps", name: "First Steps",  icon: "👣", desc: "Play your first game" },
  { id: "careful",    name: "Careful",      icon: "🎯", desc: "Finish a level with no mistakes" },
  { id: "speedster",  name: "Speedster",    icon: "⚡", desc: "Finish a level in 15s or less" },
  { id: "starHunter", name: "Star Hunter",  icon: "🌟", desc: "Earn 3 stars in 3 levels" },
  { id: "saver",      name: "Saver",        icon: "💰", desc: "Hold 5,000 💵 at once" },
  { id: "rich",       name: "Rich",         icon: "👑", desc: "Earn 10,000 💵 in total" },
  { id: "loyal",      name: "Loyal",        icon: "🛡️", desc: "Complete every level" },
  { id: "collector",  name: "Collector",    icon: "🎨", desc: "Own every shop background" },
];
function checkBadges(ctx = {}) {
  if (isGuest()) return;
  const shopIds = THEMES.filter(t => t.price > 0).map(t => t.id);
  const rules = {
    firstSteps: () => playedCount >= 1 || Object.keys(save).length >= 1,
    careful:    () => ctx.finished && ctx.mistakes === 0,
    speedster:  () => ctx.finished && ctx.secs <= 15,
    starHunter: () => Object.values(save).filter(v => v >= 3).length >= 3,
    saver:      () => coins >= 5000,
    rich:       () => totalEarned >= 10000,
    loyal:      () => LEVELS.every((_, i) => save[i] > 0),
    collector:  () => shopIds.every(id => themes.includes(id)),
  };
  let changed = false;
  BADGES.forEach(b => {
    if (!badges.includes(b.id) && rules[b.id]()) {
      badges.push(b.id); changed = true;
      setTimeout(() => toast(`🏅 Badge unlocked: ${b.name}!`), 900);
    }
  });
  if (changed && tab === 4) renderBadges();
}
function renderBadges() {
  const box = $("badgeList");
  if (isGuest()) return guestLockHTML(box, "Log in or create a free account to collect Badges.");
  box.innerHTML = "";
  BADGES.forEach(b => {
    const on = badges.includes(b.id);
    const d = document.createElement("div");
    d.className = "badge-card " + (on ? "on" : "off");
    d.innerHTML = `<div class="medal">${b.icon}${on ? "" : '<span class="mlock">🔒</span>'}</div><b>${b.name}</b><small>${b.desc}</small>`;
    box.appendChild(d);
  });
}

/* ================= Leaderboard ================= */
function initBoardPicker() {
  const sel = $("lbLevel"); sel.innerHTML = "";
  LEVELS.forEach((_, i) => { const o = document.createElement("option"); o.value = i; o.textContent = "Level " + (i + 1); sel.appendChild(o); });
  sel.onchange = () => { lbLv = +sel.value; if (API_BASE && !isGuest()) loadBoard(); };
  $("lbPrev").onclick = () => { lbLv = (lbLv - 1 + LEVELS.length) % LEVELS.length; sel.value = lbLv; if (API_BASE && !isGuest()) loadBoard(); };
  $("lbNext").onclick = () => { lbLv = (lbLv + 1) % LEVELS.length; sel.value = lbLv; if (API_BASE && !isGuest()) loadBoard(); };
}
async function loadBoard() {
  const box = $("boardList");
  const guest = isGuest();
  $("lbPick").classList.toggle("hidden", guest);
  $("lbNote").classList.toggle("hidden", guest);
  if (guest) return guestLockHTML(box, "You must log in to view the Leaderboard.");
  if (!API_BASE) { box.innerHTML = `<p class="soon">🚧 Coming soon</p>`; return; }
  box.textContent = "Loading...";
  const r = await api("leaderboard", { level: lbLv });
  if (!r.ok) { box.textContent = r.error; return; }
  box.innerHTML = "";
  if (!r.list.length) { const n = document.createElement("p"); n.className = "note"; n.textContent = `No 3-star times for Level ${lbLv + 1} yet.`; box.appendChild(n); }
  r.list.forEach((x, i) => {
    const d = document.createElement("div");
    d.className = "lrow" + (x.name === profile ? " me" : "");
    const medal = ["🥇", "🥈", "🥉"][i] || (i + 1);
    d.innerHTML = `<span class="rk">${medal}</span><span class="nm"></span><span class="sc">⏱ ${fmt(x.secs)}</span>`;
    d.querySelector(".nm").textContent = x.name;
    box.appendChild(d);
  });
}

/* ================= Tabs (Words | Quests | Levels | Leaderboard | Badges) ================= */
function setTab(i) {
  tab = i;
  $("pages").style.transform = `translateX(${-i * 20}%)`;
  $("pill").style.transform = `translateX(${i * 100}%)`;
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("on", +t.dataset.i === i));
  if (i === 0) renderWords();
  if (i === 1) renderQuests();
  if (i === 3) loadBoard();
  if (i === 4) renderBadges();
}
document.querySelectorAll(".tab").forEach(t => t.onclick = () => setTab(+t.dataset.i));

/* ================= Init ================= */
buildKb(); initBoardPicker(); setTab(2);
loadProfile("guest");
refreshWelcome();
