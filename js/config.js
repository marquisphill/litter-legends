/* Litter Legends — tuning, stages, personalities, upgrades, characters.
   Change numbers and names here; no other file needs to change. */

/* ===== TUNING ===== */
const CFG={
  secPerHour:1,          // real seconds per game hour (24 = one game day every 24 seconds)
  startCoins:30,treatCost:5,treatBoost:15,
  growBase:18,           // confidence gained per game day at stage 1 (later stages are slower)
  startComfort:15,maxOdds:.95,
  cleanup:8,regressChance:.35,
  feeBase:80,feePerStar:30,tipPerDay:5,tutorialPay:60,
  tutorialPerDay:200,    // Corner and Panela gain this much confidence per day, a little every hour (~8 hours/stage, both graduate in ~3 days);
                         // their accidents are free with no slip-back
  deadlineMin:28,deadlineMax:36,
  evtMinDays:8,evtMaxDays:16,
  starAt:[1,3,6,10,15],  // total graduations needed for each star
  queueSize:3,           // clients waiting outside
  maxStalls:4,
  walkSpeed:7            // cat walking speed, % of floor width per second
};

const STAGES=['Box on the floor','Box raised halfway','Box at toilet height','Box on top of the toilet',
  'Training seat with litter','Seat with a small hole','Seat with a big hole'];

/* ===== READINESS SIGNS — how a cat's hidden odds show up in its behavior =====
   readiness 0 = nervous, 1 = ready. Personalities shift what the player sees. */
const SIGNS={
  tailSlow:3.2,tailFast:.45,   // seconds per tail swing at readiness 0 vs 1
  stallMin:.08,stallMax:.8,    // chance the cat's next walk is to its own stall
  stallLinger:10,              // extra seconds a ready cat waits at its stall
  tenseBelow:.35,eagerAbove:.7 // crouch/flat ears below this; eager hop above this
};

const PERS={
  steady:{name:'Steady',hint:'What you see is what you get.',bias:0,noise:0,grow:1},
  diva:{name:'Diva',hint:'Always looks more ready than they really are.',bias:1,noise:0,grow:1},
  scaredy:{name:'Scaredy',hint:'Looks nervous even when they have it down. Learns fast.',bias:-1,noise:0,grow:1.3},
  gremlin:{name:'Gremlin',hint:'Hard to read, and trouble follows them.',bias:0,noise:1,grow:1,chaos:true}};

const UPS=[
  {id:'bath',name:'Extra bathroom',short:'One more stall',desc:'Unlocks another stall, so you can train one more cat at a time.',cost:[150,350]},
  {id:'litter',name:'Better litter',short:'Learn 30% faster',desc:'Cats gain confidence 30% faster.',cost:[80,200]},
  {id:'whisper',name:'Cat whisperer',short:'See the real odds',desc:'Shows the real success odds for every cat.',cost:[250]},
  {id:'flush',name:'Auto-flush',short:'No more lid-down',desc:'Nobody can leave the lid down anymore.',cost:[120]}];

/* ===== ACADEMY LAYOUT — furniture in % of the floor (x,y = top-left, w,h = size).
   block:true = cats must walk around it. Keep blocking items above y≈62 so the stall row stays clear. ===== */
const ACADEMY=[
  {t:'rug',x:29,y:19,w:36,h:36},
  {t:'board',x:42,y:.6,w:30,h:6},
  {t:'desk',x:63,y:10,w:15,h:14,block:true},
  {t:'cushion',x:34,y:26,w:5,h:8,block:true,c:'#ffe08a'},{t:'cushion',x:44.5,y:26,w:5,h:8,block:true,c:'#b9dcf7'},{t:'cushion',x:55,y:26,w:5,h:8,block:true,c:'#ffc9d6'},
  {t:'cushion',x:34,y:40,w:5,h:8,block:true,c:'#b9dcf7'},{t:'cushion',x:44.5,y:40,w:5,h:8,block:true,c:'#ffc9d6'},{t:'cushion',x:55,y:40,w:5,h:8,block:true,c:'#ffe08a'},
  {t:'tree',x:4,y:22,w:10,h:22,block:true},
  {t:'shelf',x:93,y:14,w:5,h:30,block:true},
  {t:'plant',x:88.5,y:48,w:6,h:11,block:true},
  {t:'bed',x:3.5,y:49,w:9,h:12,block:true},
  {t:'bowls',x:19,y:6,w:7,h:5},
  {t:'post',x:23,y:29,w:3.5,h:7,block:true},
  {t:'yarn',x:71,y:38,w:3,h:5}
];

/* what a cat says (speech bubble in its portrait) when you push it before it's ready */
const CAT_NOT_READY={
  steady:["Not yet.","Give me a minute.","Almost... not quite."],
  diva:["Ew. Not today.","Do I LOOK ready?","I'll go when I'm good and ready."],
  scaredy:["I c-can't!","Too scary!","Not yet, please!"],
  gremlin:["Make me.","Nope.","Heh. No."]
};
const CAT_SLIPPED=["Whoa, too fast!","Back it up!","Nope, nope, nope."];

/* ===== CLIENT TIPS — owners in line sometimes talk about their cat. {name} = their cat ===== */
const TIPS={
  scaredy:["Watch out for little liars. My cat acts like he can't use the toilet, but he knows he can. Anyway, I hope you can help me, because {name} is a real tricky kitty.",
           "{name} panics at everything. Don't believe the shaking. That cat knows exactly what to do.",
           "If {name} looks terrified, that's just {name}. Trust the timing, not the drama."],
  diva:["{name} struts around like a pro. Don't fall for it. That's all show.",
        "Oh, {name} will look SO ready. Give it an extra day anyway. Trust me.",
        "{name} thinks the toilet was built just for royalty. Still not ready, though."],
  steady:["{name} is an open book. Hanging by the toilet? That means business.",
          "No tricks with {name}. When that tail gets going, go for it.",
          "{name} is the easy one. Watch the tail and the ears, you'll know."],
  gremlin:["{name}? Good luck. Calm one day, total chaos the next.",
           "Fair warning: when {name} is around, things go wrong. Lids, litter, all of it.",
           "Even I can't read {name}. Watch closely and pray."],
  any:["Pro tip: a treat works wonders when the clock is ticking.",
       "A fast tail is a happy tail.",
       "Flat ears mean not yet. Trust me, I've cleaned up enough."]
};
/* ===== REPLYING TO CLIENTS (haggling and small talk) ===== */
const REPLY={
  haggleBase:.6,haggleDrop:.22,happyBonus:.1, // haggle odds = base − drop × haggles so far (+ bonus if the owner is in a good mood)
  hagglePct:[.10,.22],                          // fee raise when a haggle works
  squeezeAfter:1,squeezeChance:.65,             // after this many haggles, a failed haggle may cut the deadline
  squeezeDays:[3,6],minDays:12,
  warmDays:[1,3],warmChance:.7,                 // "can't wait to meet" can add a little time (once per client)
  bragStars:2,bragPct:.05,                      // "best academy" works with this many stars; adds bragPct × stars to the fee (once)
  dazzleChance:.2,                              // chance a dazzle text gets a treat donation (each owner donates once)
  dazzleGifts:[[1,.6],[5,.32],[10,.08]]         // [treats, weight]: usually 1, sometimes 5, rarely 10
};
/* what the player texts for each reply option ({name} = the client's cat) */
const PLAYER_LINES={
  thank:["Thank you so much! 🙏","Thanks for choosing Chat le Tub!","Really appreciate you!","Thank you, that means a lot."],
  take:["Good tip, thank you! I'll keep that in mind.","Noted! Thanks for the advice.","Ooh, that's helpful. Thank you!"],
  hi:["Hi! Welcome to Chat le Tub 👋","Hey there! Who's this little one?","Hello! Thanks for choosing Chat le Tub."],
  haggle:["Any chance you could pay a bit more?","Could we talk price? {name} sounds like a lot of work.","How about a little extra for the trouble?","Let's be real, {name} deserves premium training. Premium price?"],
  warm:["I can't wait to meet {name}!","Omg, {name} is adorable. Can't wait!","{name} is going to love it here!"],
  about:["Tell me about {name}?","What's {name} like?","Anything I should know about {name}?"],
  brag:["We're the best academy in town, you know.","Our grads use the toilet like royalty.","Ask around. Nobody trains cats like us."],
  dazzle:["Any chance you could spare a few treats for the academy? Your cat clearly has great taste in owners 😇","Our cats would LOVE a treat or two from someone as stylish as you 🐟","Would you donate some treats to the academy? You seem like a generous soul ✨","Treats for the academy? I promise every cat will know your name."],
  joke:["Why did the cat sit on the computer? To keep an eye on the mouse.","What do you call a pile of kittens? A meowntain.","My cats only read the purr-iodicals."]
};
const OWNER_LINES={
  welcome:["Aww, you're welcome!","Of course! Take good care of {name}.","Anytime, friend."],
  thanks:["Happy to help! Take an extra couple of days.","See? I know my cat. Take your time.","Finally, someone who listens!"],
  soothed:["Okay... that actually helps. Thanks.","Fine. You're forgiven.","Alright, I feel better now."],
  hi:["Hi! This is {name}. Be gentle, okay?","Hello! {name} is a little nervous today.","Hey! {name} has heard great things about you."],
  haggleYes:["Ugh, fine. {fee} coins. {name} is worth it.","You drive a hard bargain. {fee} it is.","Okay, okay, {fee}. Just take good care of {name}!"],
  haggleNo:["No way. That's my final offer.","Nice try. The price stays.","I'm not made of coins, you know."],
  squeeze:["For THAT price? Then I need {name} back in {days} days.","Fine. But now you've got {days} days. Tick tock.","You want more? Then hurry. {days} days, tops."],
  warm:["Aww! {name} can't wait either. Take a little extra time: {days} days.","That's so sweet. Take your time, {days} days is fine.","{name} likes you already! Make it {days} days."],
  warmMeh:["Ha, everybody says that.","Sure, sure.","{name} isn't impressed. Yet."],
  brag:["Top academy, huh? Okay, I'll add a little. {fee} coins.","Your reputation precedes you. {fee} coins.","I've heard good things. {fee} it is."],
  bragNo:["With THAT rating? Ha!","Stars first, then we talk.","Prove it, then brag."],
  dazzleYes:["Oh stop it, you! Fine, here's {n} for the academy 🐟","You're too sweet. Take {n}, on me!","Flattery works on me. {n} for your cats!"],
  dazzleNo:["Ha, nice try, charmer.","Flattery won't fill your treat jar.","Cute. Still no."],
  dazzleDone:["I already gave! Don't get greedy.","You got your treats, sweetie.","One donation per customer!"],
  joke:["Ha! {name} would love that one.","Please don't tell {name} I laughed.","Okay, you're funny. I like you."]
};

/* ===== FRENCH CLIENTS — they only speak French, so replies can get lost in translation ===== */
const FRENCH={
  chance:.18,                  // share of clients who only speak French
  mixChance:.45,               // chance a reply gets misunderstood (when the owner's last message wasn't advice/praise/complaint)
  /* no translations are shown: the player must read the French. Answer an owner's message with a fitting reply or it backfires */
  rightReply:{advice:['take','thank'],praise:['haggle','thank','warm','brag'],complaint:['warm','joke','hi','thank']},
  goodChance:.5,               // when misunderstood: chance it works out in your favor
  goodFeePct:[.25,.4],badFeePct:[.15,.25],goodDays:[3,5],badDays:[4,6],goodTreats:3,
  feeBonus:15,
  giftChance:.07,              // rare: chance a French owner offers a grand gift (once per owner) when you reply, or in their own message
  giftFeePct:[.6,1],giftTreats:[5,10],giftDays:[5,8], // what the grand gift contains (all three)
  names:['Croissant','Brioche','Mimi','Pompon','Camembert','Éclair','Madeleine']
};
/* each French line is [French, English translation]; misunderstandings also name their effect */
const FR_LINES={
  welcome:[["De rien, mon ami!","You're welcome, my friend!"],["Avec plaisir!","With pleasure!"]],
  thanks:[["Avec plaisir! Prenez deux jours de plus.","My pleasure! Take two more days."]],
  soothed:[["Bon... ça va mieux. Merci.","Well... that's better. Thanks."]],
  hi:[["Bonjour! Voici {name}. Soyez gentil, d'accord?","Hello! This is {name}. Be nice, okay?"],["Ah, bonjour! {name} est très spécial.","Ah, hello! {name} is very special."]],
  haggleYes:[["Bon, d'accord. {fee} pièces.","Fine, okay. {fee} coins."],["Vous êtes dur en affaires! {fee}.","You drive a hard bargain! {fee}."]],
  haggleNo:[["Non, non et non.","No, no, and no."],["C'est mon dernier prix.","That's my final price."]],
  squeeze:[["Alors je veux {name} dans {days} jours!","Then I want {name} back in {days} days!"]],
  warm:[["Oh là là, c'est mignon! Prenez {days} jours.","Oh my, that's cute! Take {days} days."]],
  warmMeh:[["Oui, oui, tout le monde dit ça.","Yes, yes, everyone says that."]],
  brag:[["La meilleure? Bon. {fee} pièces.","The best? Fine. {fee} coins."]],
  bragNo:[["Avec ces étoiles? Ha!","With those stars? Ha!"]],
  joke:[["Hein? Je ne comprends pas... mais je ris!","Huh? I don't get it... but I'm laughing!"]],
  dazzleYes:[["Vous êtes un charmeur! Voilà {n}.","You're a charmer! Here's {n}."]],
  dazzleNo:[["Non merci, monsieur le charmeur.","No thanks, Mr. Charmer."]],
  dazzleDone:[["J'ai déjà donné!","I already gave!"]],
  gift:[["Mon ami! Chat le Tub mérite un cadeau. Pour vous!","My friend! Chat le Tub deserves a gift. For you!"],["Vous êtes formidables! Acceptez ce petit cadeau, je vous en prie.","You're wonderful! Please accept this little gift."]],
  giftThanks:[["Avec plaisir! Vive Chat le Tub!","My pleasure! Long live Chat le Tub!"]],
  mixGood:[["Vous dites que {name} est un génie? Exactement! {fee} pièces!","You're saying {name} is a genius? Exactly! {fee} coins!","fee"],
           ["Vous aimez le fromage aussi?! Prenez {days} jours, mon ami!","You love cheese too?! Take {days} days, my friend!","days"],
           ["Ah, vous voulez des friandises? Tenez, {n}!","Ah, you want treats? Here, {n}!","treats"]],
  mixBad:[["Vous avez dit que {name} est gros?! {fee} pièces, c'est tout!","You called {name} fat?! {fee} coins, that's it!","fee"],
          ["Quoi?! Ma baguette?! Vous avez {days} jours!","What?! My baguette?! You have {days} days!","days"],
          ["Pardon?! C'est très impoli. {fee} pièces.","Excuse me?! That's very rude. {fee} coins.","fee"]]
};
const FR_TIPS={
  scaredy:[["{name} a peur de tout, mais il sait faire. Ne le croyez pas!","{name} is scared of everything, but knows how. Don't believe the act!"]],
  diva:[["{name} fait la star. Attendez un peu plus.","{name} acts like a star. Wait a little longer."]],
  steady:[["{name} est simple. Regardez la queue.","{name} is simple. Watch the tail."]],
  gremlin:[["{name}? Bonne chance, mon ami.","{name}? Good luck, my friend."]],
  any:[["Les friandises, ça marche toujours.","Treats always work."]]
};

/* unprompted client messages: advice (player can take it), praise (player can haggle), complaints (player must reply in chat) */
const MSG_MIX={advice:.45,praise:.3,complaint:.25};
const PRAISE=["This place is adorable. {name} is going to thrive here!","I've heard amazing things about Chat le Tub.","Your academy is the talk of the cat park!","Honestly? Best-smelling cat school in town."];
const COMPLAINTS=["Is it supposed to smell like this in here?","I've been waiting forever. Do you even want {name}?","The last academy at least offered coffee.","Hmm. Your toilets look... used."];
const FR_PRAISE=[["Cet endroit est adorable! {name} va adorer.","This place is adorable! {name} will love it."],["On dit que Chat le Tub est la meilleure!","They say Chat le Tub is the best!"]];
const FR_COMPLAINTS=[["Ça sent bizarre ici, non?","It smells weird in here, no?"],["J'attends depuis une éternité!","I've been waiting forever!"]];
const ADVICE_DAYS=2;     // taking an owner's advice buys this many extra days (once per owner)
const UPSET_PENALTY=.3;  // haggle odds drop while an owner is upset (until you reply in chat)
/* ===== OWNERS OF ENROLLED CATS: advice level-ups and golden advice ===== */
const GOLD={
  adviceLevelUp:.3,            // taking an enrolled cat's owner's advice: chance that cat jumps a stage
  minMsgs:6,maxNeg:.01,        // golden advice unlocks after this many of your texts with ≤1% negative (haggling)
  chance:.6,                   // once unlocked, chance per friendly exchange that the owner shares it
  stayDays:[18,26],feeKeep:.85,// after a golden graduation the cat stays: new deadline range, new fee as a share of the old
  veteranGrow:2.2,             // cats that stay learn this many times faster
  positive:['hi','warm','joke','thank','take','about','brag'],negative:['haggle'],
  lines:["Okay, I trust you now. Secret trick: put {name}'s favorite blanket next to the toilet. Works every time.","Between us? {name} goes right away if you hum a little song. Try it!","Real talk: {name} only performs for an audience. Give it a cheering section!"],
  fr:[["D'accord, un secret: mettez sa couverture près des toilettes. Ça marche toujours!","Okay, a secret: put their blanket by the toilet. Always works!"]],
  stay:["Amazing!! Bad news though: I have to fly to Paris for work. Can {name} stay {days} more days?","You're a miracle worker! Could {name} stay {days} more days? My apartment is being renovated.","Wow! Hey, my sister is visiting with her dog. Can {name} stay {days} more days?","Incredible! I'm moving next week. Could you keep {name} {days} more days?"],
  stayFr:[["Formidable! Mais je dois partir à Paris. {name} peut rester {days} jours de plus?","Wonderful! But I have to go to Paris. Can {name} stay {days} more days?"]]
};

const TIP_EVERY=[35,60]; // seconds between client messages (random in this range)
const TIP_SHOW=7;        // seconds a tip stays up

/* ===== CHARACTERS ===== */
const STARTERS=[{name:'Corner',color:'#a9adb3',stripe:'#5f646b',pers:'steady'},{name:'Panela',color:'#b07a45',stripe:'#7e5129',pers:'scaredy'}];
const NAMES=['Biscuit','Mochi','Shadow','Pepper','Nacho','Olive','Tofu','Gizmo','Luna','Chorizo','Waffles','Pixel','Mango','Bruno','Kiki','Sardine'];
const COATS=[['#e9b872','#c98a3e'],['#f5f1ea','#d9cfc0'],['#3a3440','#55505c'],['#8a8f98','#5c616a'],['#f0a04b','#c76f1c'],['#6b5a4a','#45392e'],['#d8c3a5','#a58b6a']];
/* client owners standing outside: [skin, shirt] */
const PEOPLE=[['#8d5a3b','#3f7cc4'],['#e7b994','#e0607e'],['#5c3a24','#f2b134'],['#c68a5e','#6a4fb3'],['#f1d0b5','#2f9e8f'],['#a86b45','#d9534f']];
