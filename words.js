// ===== KELIME DOSYASI =====
// Her level 8 kelime. starTime: her yildizin tukenme suresi (saniye); 3 yildiz = 3 x starTime.
// Bosluklu kelimeler (ornek: "guided tour") bulmacada ayri kutuyla gosterilir, ipucunda (6,4) diye yazar.
// Artan kelimeler (yeni level icin bekliyor): ticket, snow

const LEVELS = [
  {
    starTime: 75,
    words: [
      { word: "treadmill", clue: "A gym machine you run on without moving forward" },
      { word: "tool", clue: "An object like a hammer that helps you do a job" },
      { word: "railway", clue: "A track that trains travel on" },
      { word: "explore", clue: "To travel around a place to find out about it" },
      { word: "chunk", clue: "A large, thick piece of something" },
      { word: "avalanche", clue: "A huge mass of snow sliding down a mountain" },
      { word: "ruins", clue: "The broken remains of old buildings" },
      { word: "money", clue: "What you use to pay for things" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "warning", clue: "A message that tells you about a possible danger" },
      { word: "unhealthy", clue: "Not good for your body" },
      { word: "author", clue: "A person who writes books" },
      { word: "twin", clue: "One of two children born at the same time to the same mother" },
      { word: "scientist", clue: "A person who studies nature through experiments" },
      { word: "surface", clue: "The top layer of the Earth, where land and sea are" },
      { word: "delicious", clue: "Tasting very good" },
      { word: "flood", clue: "A large amount of water covering dry land" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "survive", clue: "To stay alive in a dangerous situation" },
      { word: "hankie", clue: "A small piece of cloth for wiping your nose" },
      { word: "customer", clue: "A person who buys things in a shop" },
      { word: "points", clue: "What you score in a basketball game" },
      { word: "predict", clue: "To say what will happen in the future" },
      { word: "breathe", clue: "To take air into your lungs and let it out" },
      { word: "stage", clue: "The raised area where actors perform" },
      { word: "guided tour", clue: "A visit to a place with an expert who explains things" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "employees", clue: "People who work for a company" },
      { word: "butcher", clue: "A person who sells meat" },
      { word: "racket", clue: "You hit a ball with it in tennis" },
      { word: "rent", clue: "To pay money to use a house or car owned by someone else" },
      { word: "passenger", clue: "A person who travels in a vehicle but does not drive it" },
      { word: "enormous", clue: "Extremely big" },
      { word: "trainers", clue: "Sports shoes" },
      { word: "tsunami", clue: "A giant sea wave caused by an earthquake" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "grade", clue: "A mark you get for your schoolwork" },
      { word: "creative", clue: "Good at coming up with new and original ideas" },
      { word: "broccoli", clue: "A green vegetable that looks like a small tree" },
      { word: "online shopping", clue: "Buying things on the internet" },
      { word: "set up", clue: "To start or organise something (phrasal verb)" },
      { word: "artist", clue: "A person who creates paintings or other art" },
      { word: "progress", clue: "Improvement over time" },
      { word: "rug", clue: "A small carpet" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "wedding anniversary", clue: "The yearly celebration of the day a couple got married" },
      { word: "sale", clue: "A time when shops sell things at lower prices" },
      { word: "luxury", clue: "Great comfort and expensive things" },
      { word: "lightning", clue: "A bright flash of light in the sky during a storm" },
      { word: "melt", clue: "To change from ice to water because of heat" },
      { word: "pipe", clue: "A tube that carries water or gas" },
      { word: "smoothie", clue: "A thick drink made from blended fruit" },
      { word: "rescue", clue: "To save someone from danger" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "supermarket", clue: "A big shop where you buy food and other goods" },
      { word: "find out", clue: "To discover information (phrasal verb)" },
      { word: "route", clue: "The way you take to get from one place to another" },
      { word: "bridge", clue: "A structure that carries a road or path over water" },
      { word: "island", clue: "Land completely surrounded by water" },
      { word: "storm", clue: "Very bad weather with strong wind and rain" },
      { word: "tracksuit", clue: "Warm sports clothes: a jacket and trousers" },
      { word: "train", clue: "A long vehicle that runs on rails" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "scarf", clue: "A long piece of cloth worn around the neck" },
      { word: "tornado", clue: "A violent, spinning column of wind" },
      { word: "shy", clue: "Nervous and quiet around other people" },
      { word: "essay", clue: "A short piece of writing on a subject" },
      { word: "order", clue: "To ask for food or goods to be brought to you" },
      { word: "technology", clue: "Machines and equipment created by science" },
      { word: "portion", clue: "The amount of food served to one person" },
      { word: "weight", clue: "How heavy something is" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "flute", clue: "A thin musical instrument you blow across" },
      { word: "choir", clue: "A group of people who sing together" },
      { word: "tent", clue: "A shelter made of cloth that you sleep in when camping" },
      { word: "receipt", clue: "A piece of paper that shows what you paid for" },
      { word: "jewellery", clue: "Rings, necklaces and bracelets" },
      { word: "criticise", clue: "To say what you think is wrong with someone or something" },
      { word: "solution", clue: "The answer to a problem" },
      { word: "rubbish", clue: "Things you throw away" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "cardigan", clue: "A knitted sweater that buttons up the front" },
      { word: "painting", clue: "A picture made with paint" },
      { word: "helmet", clue: "A hard hat that protects your head" },
      { word: "square", clue: "An open area in the middle of a town" },
      { word: "destination", clue: "The place where you are going" },
      { word: "park", clue: "A public green area with grass and trees" },
      { word: "desert", clue: "A very dry, sandy place with little rain" },
      { word: "wind", clue: "Moving air" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "anxious", clue: "Worried and nervous" },
      { word: "credit card", clue: "A plastic card for paying now and paying later" },
      { word: "border", clue: "The line that separates two countries" },
      { word: "chimney", clue: "A tall pipe on a roof that carries smoke away" },
      { word: "peaceful", clue: "Calm and quiet" },
      { word: "hang up", clue: "To end a phone call (phrasal verb)" },
      { word: "glacier", clue: "A huge, slow-moving river of ice" },
      { word: "thunder", clue: "The loud noise you hear after lightning" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "atmosphere", clue: "The layer of gases around the Earth" },
      { word: "security", clue: "The area at an airport where bags are checked by X-ray machines" },
      { word: "cash", clue: "Money in coins and notes" },
      { word: "primary school", clue: "A school for children aged about 6 to 11" },
      { word: "earthquake", clue: "A sudden, violent shaking of the ground" },
      { word: "court", clue: "The area where you play tennis or basketball" },
      { word: "spinach", clue: "A green leafy vegetable" },
      { word: "harbor", clue: "A sheltered place on the coast where ships stay" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "fitness training", clue: "Exercise to keep your body strong and healthy" },
      { word: "childhood", clue: "The time of your life when you are a child" },
      { word: "robotics", clue: "The study and making of robots" },
      { word: "countryside", clue: "Land outside towns and cities, with fields and farms" },
      { word: "costume", clue: "Special clothes worn in a play or at a party" },
      { word: "drought", clue: "A long period with no rain" },
      { word: "business", clue: "A company that sells goods or services" },
      { word: "coin", clue: "A small round piece of metal money" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "tunnel", clue: "A passage built under the ground or through a mountain" },
      { word: "gravity", clue: "The force that pulls things towards the Earth" },
      { word: "luggage", clue: "The bags and suitcases you take on a trip" },
      { word: "artificial", clue: "Made by people, not natural" },
      { word: "teenager", clue: "A person between 13 and 19 years old" },
      { word: "cloud", clue: "A white or grey mass in the sky" },
      { word: "documentary", clue: "A film that shows real facts about real people or events" },
      { word: "discover", clue: "To find something for the first time" }
    ]
  },
  {
    starTime: 75,
    words: [
      { word: "graduate", clue: "To finish your studies at a school or university" },
      { word: "damage", clue: "Harm done to something so that it is broken" },
      { word: "mix", clue: "To combine different things together" },
      { word: "astronaut", clue: "A person who travels into space" },
      { word: "orchestra", clue: "A large group of musicians playing together" },
      { word: "fog", clue: "Thick cloud near the ground that is hard to see through" },
      { word: "platform", clue: "The place in a station where you wait for a train" },
      { word: "lake", clue: "A large area of water surrounded by land" }
    ]
  }
];
