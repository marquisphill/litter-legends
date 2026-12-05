/* Litter Legends — tuning, stages, personalities, upgrades, characters.
   Change numbers and names here; no other file needs to change. */

/* ===== TUNING ===== */
/* sweeping (Phill, 2026-12-03: hidden for now, may come back): false = no litter piles on the floor, no Sweep alert, card or shop item,
   attendants only clean rooms. Stall/room cleaning still works. Set true to bring sweeping back; its code is all still here */
const SWEEP_ON=false;
/* game over (Phill, 2026-12-03: removed for now, may come back): false = the game never ends. With nobody in line and nobody inside,
   clients still walk off and cost stars, but no Game over card and the clock keeps going (kitten drop-offs keep coming). Set true to bring it back */
const GAMEOVER_ON=false;
const CFG={
  secPerHour:1,          // real seconds per game hour (24 = one game day every 24 seconds)
  startCoins:1000, // testing (Phill 2026-12-01: "1000 coins to start with as I test"; was 50: ask before putting it back)
  treatCost:5,treatBoost:30,
  growBase:40,           // confidence gained per game day at stage 1 (later stages are slower)
  startComfort:35,maxOdds:.95,
  stageSlow:.15,         // each later stage learns this much slower (stage 7 = 1 + 6 × 0.15 = 1.9× slower)
  regressChance:.35,
  messyRegress:1.4,      // while any stall is dirty or there's litter to sweep, the slip-back chance is ×this (Phill: 40% more likely)
  accidentLoss:20,       // confidence a cat loses on a failed Advance
  slipBackComfort:50,    // extra confidence a cat gets after slipping back a stage
  missedRepLoss:1,       // star points lost when an owner picks up an unfinished cat
  lidChance:.55,         // when trouble strikes: chance it's a lid left down (otherwise litter on the floor)
  litterPiles:5,         // litter piles to sweep
  chaosEventDays:2,      // trouble comes this many days sooner while a Gremlin is enrolled
  feeBase:80,feePerStar:30,feeSpread:40, // a client pays feeBase + feePerStar × stars + a random 0–feeSpread
  tipPerDay:5,tutorialPay:60,
  tutorialPerDay:300,    // Corner and Panela gain this much confidence per day, a little every hour (~5–6 hours/stage, both graduate in ~2 days);
                         // a failed Advance never slips them back
  deadlineMin:7,deadlineMax:14,
  evtMinDays:2,evtMaxDays:4,
  starAt:[5,10,15,20,25],  // client cats graduated for each star (3D: practice cats and orphans earn none; Phill 2026-12-03: the first star at 5; the later steps are Claude's pick)
  queueSize:6,           // clients waiting outside
  lineStart:2,           // as the player gets started (tutorial ended or skipped) the line holds only this many clients (Phill: throttle; Claude's pick)
  lineGrowDays:3,        // ...and one more every this many days, up to queueSize. Until then a client you take isn't replaced right away
  skipArriveDays:2,      // skipped the tutorial: the street starts empty and a new client comes every this many days (Phill)
  maxStalls:4,           // the most stalls in Level 1. Four stalls + a 5-star academy = Level 1 complete
  walkSpeed:7,           // cat walking speed, % of floor width per second
  mobileYard:680,        // phones: the academy is drawn at least this many px wide (bigger cats) and you swipe around it
  camEase:5              // camera lock: how quickly the camera catches up with the cat (higher = snappier)
};

const STAGES=['Box on the floor','Box raised halfway','Box at toilet height','Box on top of the toilet',
  'Training seat with litter','Seat with a small hole','Seat with a big hole'];

/* ===== READINESS SIGNS — how a cat's hidden odds show up in its behavior =====
   readiness 0 = nervous, 1 = ready. Personalities shift what the player sees. */
const SIGNS={
  tailSlow:3.2,tailFast:.45,   // seconds per tail swing at readiness 0 vs 1
  stallMin:.08,stallMax:.8,    // chance the cat's next walk is to its own stall
  stallLinger:4,               // extra seconds a ready cat sits on its litter box (V2: was 10; Claude's pick 2026-11-30 so cats get back to walking around)
  tenseBelow:.35,eagerAbove:.7 // crouch/flat ears below this; eager hop above this
};
/* 3D (Phill 2026-12-03): a ready cat lingers around its NEXT stage: it goes and stands at the next house's door (stage 7: by the
   arch out, where graduates leave), facing it, tail wagging, and waits there. The same readiness (bent by personality) drives it.
   min/max: chance a walk that isn't to its own stall goes to the next house, at readiness 0 vs 1. sec: base wait there;
   linger: extra seconds at readiness 1. holdMax: the wait doesn't start until the cat is actually at the door (up to this many s).
   wagAmp: a ready tail also swings wider (radians added at readiness 1) so the fast wag reads from the yard camera. All Claude's picks. */
const NEXT_LINGER={min:.05,max:.6,sec:[1.5,3],linger:6,holdMax:10,wagAmp:.12};

/* weight = how often a new client's cat has this personality (bigger = more common; they don't need to add up to anything).
   fromStars = the academy rating needed before this personality shows up. fee / days = extra pay / shorter deadline.
   bias = looks readier (+) or more nervous (−) than it is; noise = how hard it is to read; grow = learning speed */
const PERS={
  steady:{name:'Steady',hint:'What you see is what you get.',bias:0,noise:0,grow:1,weight:2,fromStars:0},
  diva:{name:'Diva',hint:'Always looks more ready than they really are.',bias:1,noise:0,grow:1,weight:1,fromStars:0},
  scaredy:{name:'Scaredy',hint:'Looks nervous even when they have it down. Learns fast.',bias:-1,noise:0,grow:1.3,weight:1,fromStars:0},
  gremlin:{name:'Gremlin',hint:'Hard to read, and trouble follows them.',bias:0,noise:1,grow:1,chaos:true,weight:1,fromStars:2,fee:40,days:2}};

/* the three upgrades. cost = price of each level in order (the stall's first level is also the free tutorial stall) */
const UPS=[
  {id:'treats',name:'Treats',short:'+1 treat',desc:'Buy one treat for your stash. Always in stock.',cost:[CFG.treatCost],repeat:true}, // repeat:true = never sells out
  {id:'whisper',name:'Cat whisperer',short:'See the odds',desc:'Shows each cat\'s chance of moving up a stage when you press Advance, for 20 days (5 at the cheaper Level 5 price). Cheat mode!',cost:[5],days:20}]; // cost 5 for testing (Phill, 2026-11-30; was 500). days: how long it lasts after you buy it, then you can buy it again (Phill, 2026-11-29)
/* 3D map (Phill, 2026-12-01): no levels and no New stall / Sweep all in the shop. Seven stage rooms (one house per training stage);
   a room's stalls are shared by every cat at that stage, and you add stalls inside the room view */
const ROOMS={count:7,startStalls:1,stallPrice:10}; // every room starts with 1 stall (Phill); +1 stall = 10 coins, no cap (Phill)
/* a cat that reaches its room while every stall there is taken gets a ding (Phill): it has DING.max; losing the last one drops it a stage.
   Dings come back in full whenever its stage changes (Claude's pick). countSec: a cat waiting in line at a full room counts down this many seconds
   (shown over it); a ding lands only if it's still waiting when the count runs out, then the count starts again (Phill 2026-12-03: "about 10 seconds") */
const DING={max:3,countSec:10};
/* 3D (Phill 2026-12-02): cats sit on a stall longer, and a cat that finds its room full lines up behind the door until a stall frees up.
   useSec: seconds on the stall before readiness adds SIGNS.stallLinger (Claude's pick: was 1-2). lineGap: yard units between cats in line (Claude's pick) */
const STALL_USE={useSec:[5,8],lineGap:.6};
/* 3D (Phill 2026-12-03: "wait their turn like civilized cats. The only cats that can try to skip the line are the gremlins"):
   a room's line stands single file along the houses' side of the path, STALL_USE.lineGap apart, the first one QUEUE.front yard units
   from the door (the doorway stays clear for cats going in and out), every cat facing the front. Cats join at the back in the
   order they really get there. cutChance: when a Gremlin heads to its room, the chance it plans to cut; if anyone is waiting when
   it arrives it sidles up beside the first in line, and cutWin of the time it squeezes in at the front (otherwise it's sent to
   the back). approachSec: the longest a cat may take reaching the line before its stall check runs anyway (25 → 60 on the new map, whose walks are longer). Numbers are Claude's picks */
const QUEUE={front:.55,cutChance:.25,cutWin:.5,approachSec:60};
/* kittens (Phill, 2026-12-01): one kitten is dropped off at the front gate every everyDays days; you may turn the dropper away
   (tap them before they reach the gate) turnAways times in any perDays days. Kittens need nothing, grow up in growDays days (Phill 2026-12-01: drop-offs every 2 days, grown in 4; was 9 and 10)
   and are Steady. walkSec: how long the dropper takes from the street to the gate (Claude's pick). releaseBackDays: a released orphan is back
   in line this many days later (Claude's guess, told Phill). humanNames: the little human's name by client character (Claude's picks) */
/* 3D giants (Phill 2026-12-01): a client's cat that misses its deadline comes back later as a giant (the same cat, big). Every
   everyDays days one may come (chance, plus perExtra for each more giant waiting); it walks in through the front gate at half a cat's
   speed to a random house, and touching it takes every stall in that house away; then it walks off. Tap it shooTaps times and it goes poof */
const GIANT={
  everyDays:3,     // how often a giant may come (Phill 2026-12-01: was 15)
  backDays:1,      // a cat that just missed its deadline comes back as a giant this many days later, for sure (Phill)
  chance:.4,       // chance one comes then, with one giant waiting (Phill)
  perExtra:.1,     // added chance for each more giant waiting (Claude's pick: 2 waiting = 50%, 3 = 60%…)
  slow:2,          // walks this many times slower than a cat (Phill)
  size:6,          // how much bigger than the cat it was (Claude's pick: about as tall as a house)
  fromFar:30,      // it walks in from this far out on the horizon, past the front gate (yard units; Claude's pick)
  shooTaps:10,     // taps to shoo it away (Phill: 50 -> 10, 2026-12-01)
};
/* the 3D opening (Phill 2026-12-03): no clients, client texts or drop-offs until the player has raised the first orphan and chosen Keep or Release */
const OPENING={welcome:'Welcome to your academy. Corner and Panela are your own cats: no deadline, no pressure. Someone is bringing your first kitten. Raise it into an orphan and train it all the way through, and clients will start lining up.',
  open:'🎉 Word got around about your first orphan! Clients are starting to line up, and people will start leaving kittens at the gate.'};
/* ===== 3D TUTORIAL (Phill 2026-12-03; js/tut3d.js). Five phases, each started by something that happens in play, and the HUD
   shows a little more as it goes. 1 practice cats → 2 orphans (a practice cat reaches stage 4) → 3 the first client (the first orphan
   is kept) → 4 shop, dings, kittens, treat rush (that client's cat graduates) → 5 the first giant (TUT3.giantAfter client graduations).
   The phases are a loose guide (Phill 2026-12-03): most tips wait for their own moment in play, whatever the phase (the days tip when a
   client cat is down to daysAt days, the escape tip as a cat starts slipping out, the ding tip while a countdown runs…). Treats come with the
   first client cat. One short card per moment, shown when it happens (Phill 2026-12-04: never randomly).
   Reset replays it; Skip tutorial opens everything at once ===== */
const TUT3={on:true,
  gapSec:2,        // a short breath between two cards that come one after the other (Claude's pick; was 60, Phill 2026-12-04: cards come as things happen)
  liveSec:30,      // a card held back (another card up, a big moment) is dropped after this many seconds of free play: its moment has passed (Claude's pick)
  firstSec:3,      // the first tip shows this many seconds after a new game starts (Claude's pick)
  kitsAt:3,        // a practice cat reaching this stage (0 = stage 1, so 3 = stage 4) starts the orphan phase (Phill)
  firstKits:2,     // kittens in the first drop-off (Phill)
  giantAfter:4,    // client cats graduated before the first giant comes (Phill: "maybe 4")
  readyAt:.7,      // how ready a practice cat must look before the "ready" tip points it out (Claude's pick)
  daysAt:5,        // the days tip shows when a client cat is down to this many days (Phill: "when a cat is about to run out of days"; 5 = when its days turn red)
  welcome:'Welcome to your academy. You have cats that need to learn to use the toilet!',
  /* the tips: title, one line, and an optional "More" line. {cat} = the cat it's about, {n} = a number it needs */
  tips:{
    hi:{title:'Meet Corner and Panela',text:'Corner and Panela are your cats. Before you can train clients\' cats, prove you can train your own. But don\'t **advance** them too fast. Only when they are ready!',at:'advance'},
    ready:{title:'{cat} looks ready',text:'See that fast wagging tail? But be careful, some cats are tricky. Divas look readier than they are, Scaredys are more ready than they look, and Gremlins are hardest to read.',at:'advance'},
    treat:{title:'Not yet',text:'Take it easy! {cat} wasn\'t ready. The human toilet is cold, shiny and does not smell like home. Give a **treat** to encourage. Be careful though, too many in a row loses its effectiveness.',at:'treat'},
    notyet:{title:'Not yet',text:'Take it easy! {cat} wasn\'t ready. The human toilet is cold, shiny and does not smell like home.',at:'advance'}, // the treat card's words without the treat line, for a failed Advance before treats are out (the practice cats; Phill 2026-12-05)
    kittens:{title:'Kittens at the gate!',text:'Look! A person does not want their kitten anymore. Train them and they can help you train your cats faster.',at:'pen'},
    dirty:{title:'Messy rooms',text:'Would you use a dirty toilet? Thought so. Clean up, especially when you have a lot of cats.',at:'clean'},
    orphan:{title:'{cat} grew up',text:'This orphan kitty grew up so fast! They have no one to answer to. They have all the time in the world to learn the ways of the human toilet.',at:'advance'},
    keep:{title:'{cat} graduated',text:'{cat} is now a master human toilet user. And a leader. **Keep** {cat} and they will clean and help with training.',at:'keep'},
    release:{title:'Keep or release',text:'Another orphan has graduated. It\'s a big scary world out there. **Release** them and who knows what they might become.',at:'release'},
    client:{title:'Your first client',text:'Clients expect their cats to be using their human toilets. Clients are needy and sometimes annoying. It\'s part of the job. Just train their cats within their deadlines and you will be fine. You get coins when you do.',at:'door'},
    days:{title:'{cat} is running out of days',text:'{cat}\'s owner wants them back on day {n}. Graduate them before then, or the owner takes them home unfinished.',more:'**Day** shows today\'s date, and the days left are on the cat\'s card. The sooner a cat graduates, the bigger the tip.',at:'day'},
    escape:{title:'{cat} is slipping out!',text:'A cat left waiting too long tries to run off. Tap **Catch!** before {cat} gets out.',more:'Cats get restless when nothing happens for a while. Keep them moving through the rooms.',at:'catch'},
    haggle:{title:'Talk to the owner',text:'You can text clients and see if they will pay you more, give you more time, or donate treats to your great cause. Just don\'t get on their bad side.',at:'chat'},
    paid:{title:'Paid!',text:'Your first client paid you in **coins**, and the academy earned a star point.',more:'Every 5 client cats you graduate earn the academy a star. Coins buy things in the shop.',at:'stars'},
    shop:{title:'The shop',text:'You have enough coins for **treats**. Open the shop to stock up.',more:'Treats in a row give less each time, so spread them out.',at:'shop'},
    whisper:{title:'The Cat whisperer',text:'The shop has the **Cat whisperer** now: for a while it shows each cat\'s real odds.',more:'Inside a room, **+ Stall** adds a stall, so more cats can use that room at once.',at:'shop'},
    ding:{title:'Room full!',text:'{cat} is waiting at a full room. When the countdown over them runs out, they get a ding. {n} dings and they drop back a stage.',more:'More stalls in a room means less waiting. A cat that keeps dropping ends up a kitten again.',at:null},
    kitten:{title:'{cat} is on the edge',text:'{cat} is on their last ding. One more and they turn back into a kitten, and the owner will be furious.',more:'A kitten grows up into an orphan with no owner. Free a stall in that room, or add one, before the countdown ends.',at:null},
    rush:{title:'Treat rush!',text:'One treat and the other cats come running. Tap **Shoo!** on the ones you don\'t want to feed.',more:'A cat left waiting in the circle without a treat sulks for a while.',at:null},
    giant:{title:'{cat} is back',text:'Remember {cat}? Released cats can come back as giants, and a giant wrecks the stalls of the room it reaches.',at:null},
    done:{title:'That\'s the academy',text:'You\'ve seen it all. Clients will keep coming, and you\'ll find more as you go. Good luck!',at:null}},
  ok:'Got it',moreBtn:'More',skip:'Skip tutorial',skipSure:'Tap again to skip',
  /* a client whose cat dropped all the way back to a kitten texts you (Phill) */
  angry:["I am APPALLED. I brought you a cat and you turned {name} back into a KITTEN?!","A kitten?! {name} was nearly done! I'm speechless. Never again.","You had ONE job. {name} is a kitten now. Unbelievable.","How do you turn a grown cat into a kitten? I want an explanation. I'm done with this academy."],
  giantLog:'👣 {name} came back, and they\'re HUGE! Heading for Room {room}.'};
const KITTEN={everyDays:2,turnAways:3,perDays:5,growDays:4,pers:'steady',walkSec:14,releaseBackDays:1,
  humanNames:{dave:'Dave',blueshirt:'Martin',cardigan:'Laurent'},
  coats:['Leek','Lavender','Teal','Peach','Cloud','Snow','Cocoa'], // kitten coats: KITTEN_PRESETS in Phill's mock (js/kitten3d.js)
  people:['Blue shirt','Dave','Cardigan','Bun','Beret','Lilac'], // drop-off people: PERSON_PRESETS in the mock
  orphanSize:1.3}; // a grown orphan is the kitten drawn bigger (Phill: "adult orphans are just bigger versions of the kitten"); 1.3 is Claude's pick
/* attendants (Phill): a graduated orphan you keep. They clean dirty rooms on their own, walking over to each one (Phill 2026-12-04: no sending them
   to a room), and when they walk past a cat on the path they may boost it by stages (Phill 2026-12-04: "boost any cat they pass").
   chance per cat passed, coolDays between one attendant's boosts and passReach (how close counts as passing, yard units) are Claude's picks */
const ATTEND={stages:2,chance:.25,coolDays:2,passReach:.8,sweepSec:1.5} // sweepSec: seconds an attendant spends sweeping a pile or cleaning a room (Claude's pick; Phill 2026-12-01: attendants sweep and clean toilets, before their other walks)

/* ===== LEVELS (Phill, 2026-11-29) — each level after the first brings new toilets that start LOCKED; buying a New stall
   in the shop unlocks the next one, and unlocking them all takes you to the next level (through Level 5).
   spots: toilets on the floor in that level (open + locked). open: toilets open (free) when the level starts.
   price: what unlocking one costs in that level (Level 1 uses UPS.bath.cost). prices: shop prices from that level on ===== */
const LEVELS=[null,
  {spots:4},                              // Level 1: buy stalls up to 4; four stalls + a 5-star academy completes it
  {spots:8,open:5,price:350},             // Level 2: 4 new toilets: 1 bonus (open, so 5 open) + 3 locked. price 350 is Claude's pick
  {spots:10,price:350},                   // Level 3: 2 new locked toilets. price: Claude's pick
  {spots:11,price:350},                   // Level 4: 1 new locked toilet. price: Claude's pick
  {spots:12,prices:{whisper:5,bath:50},whisperDays:5}]; // whisper 5 for testing (Phill, 2026-11-30; was 100). Level 5: cheaper Cat whisperer (100) and stall (50; replace the old prices), Sweep all appears. The 100-coin whisperer lasts 5 days (Phill). 1 locked toilet (12 in all) is Claude's pick

/* ===== DOGS IN CAT COSTUMES — now and then a client in line has a dog dressed up as a cat. It's subtle, but you can tell:
   floppy ears peek out under the costume ears, a wide black dog nose, a tongue out. Take it and it chases your cats:
   every cat it catches loses stages (never Corner and Panela, your practice cats). It runs out after catching a few,
   or tap Shoo! enough times ===== */
const DOG={
  chance:.1,             // chance a new client in line has a dog (and one always comes while Corner or Panela are in the academy)
  stages:2,              // stages a caught cat loses
  scareMin:2,scareMax:3, // cats it catches before it runs out (fewer if there aren't that many)
  shooTaps:3,            // taps on Shoo! to chase it out early
  speed:1.7,             // chasing speed, × a cat's walk
  runSpeed:2.4,          // running out the door, × a cat's walk
  reach:4,               // how close it has to get to catch a cat, % of the floor width
  pauseSec:.7,           // it stops for a moment after each catch
  flinchSec:.45,         // each Shoo! tap stops it for this long
  giveUpSec:40,          // it runs out anyway after this long
  reduceGapSec:1.5       // reduced motion: seconds between catches (no running around)
};

/* ===== LITTER — a cat that walks up to its own stall and lingers is using the litter: a bar over its head fills while it does.
   When it's done the cat always gains a little confidence, and a pop-up shows how much. The number you see is bent by personality
   (like every other readiness sign): a Diva looks like she gained a lot when it was a little, a Scaredy cat the other way round,
   a Gremlin is anyone's guess. It's a good moment to try Advance, but the odds are the real ones ===== */
/* 3D (Phill 2026-12-01): rooms get dirty, not stalls. A room only gets dirty when several cats use its stalls at the same time,
   so a room with one stall never does; one tap cleans a dirty room. Dirty = new clients may smell it and lower their price, the only effect */
const ROOMDIRT={
  perCat:.3,       // each other cat using the same room's stalls when a cat finishes adds this chance the room gets dirty (Claude's pick)
};
const LITTER={
  hintSec:4,       // seconds the Advance button glows after the selected cat finishes
  gain:[2,5],      // confidence a cat really gains each time it finishes in the litter
  showBias:.6,     // how far personality bends the shown number: Diva (bias +1) shows ×1.6, Scaredy (bias −1) shows ×0.4
  showNoise:.7,    // Gremlins are hard to read: the shown number is off by up to ±70%
  dirtyAfter:2,    // visits before a stall's litter is dirty and needs cleaning
  cleanTaps:5,     // taps on a dirty litter to clean it (free; Phill's rule)
  dirtyGain:.5,    // dirty litter: a visit gives this share of the usual confidence (always at least 1)
  smellChance:.15, // each dirty stall adds this chance that a new client smells it and lowers their price
  smellFeeCut:.15, // a client who smells it lowers their price by this share (Claude's pick: 15%)
};

/* ===== ACADEMY SCENE (V2, Phill 2026-11-29: like his reference picture) =====
   Phill's courtyard is the backdrop; the clients stand behind its wall (the wall hides their lower half); cats walk the floor
   and stand on the litter boxes / toilets in front of the paw fence. Sizes are shares of the academy's height. */
const SCENE={
  img:[1410,840],cap:242,base:530, // backdrop size (picture frame trimmed off; floor continues with floorext.webp), wall top row and wall base row (the wall was cut 15% shorter: Phill)
  catW:.25,          // a walking cat's width (Phill: a bit wider than a fence pane; then a tiny bit smaller for more floor room, .29 → .25, 2026-11-30)
  backSize:.85,      // at the back wall a cat is this big (slightly smaller than in the middle: Phill)
  boxSize:.62,       // standing on a litter box or toilet (smaller: Phill)
  clientH:.42,       // a client's full height (the wall hides the lower half; never taller than shows their head and half their cat)
  clientsLeft:31,    // where the line starts, % of the width (the entrance and sign are on the left)
  door:14            // the entrance door, % of the width
};
/* furniture from Phill's scene pack: x = left edge in % of the width; top/h in shares of the academy height, measured from the
   wall base (negative = up against the wall); foot = the part cats walk around (same units) */
/* where each character's face sits in its drawing (x, y as % of the image; head width %), for the face boxes in the cat list */
const CAT_FACE={princess:[35.9,39.2,68.1],leek:[36.9,50,57.4],teal:[38.9,47,60.3],lavender:[35.8,50,57.9],gremlin:[36.3,44.2,69.5],scaredy:[53.4,30,82.2],cow:[41.8,30,83.2],dog:[46,30,60]};
const ACADEMY=[
  {img:'cattree',x:80,top:-.22,h:.38,foot:{x:84,w:13,top:.07,h:.09}},
  {img:'rug',x:34,top:.06,h:.15},
  {img:'cushion',x:22,top:.035,h:.075,foot:{x:22.5,w:9,top:.04,h:.06}},
  {img:'catbed',x:60,top:.07,h:.11,foot:{x:60.5,w:12,top:.08,h:.08}},
  {img:'pot_flower',x:55.5,top:-.09,h:.12,foot:{x:56,w:4,top:-.01,h:.03}},
  {img:'pot_leaf',x:71.5,top:-.085,h:.11,foot:{x:72,w:4,top:-.01,h:.03}}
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
  /* every reply either fits what the owner just said (it works) or doesn't (it backfires): see CHAT below */
  hagglePct:[.10,.22],                          // fee raise when a haggle fits
  squeezeAfter:1,squeezeChance:.65,             // after this many haggles, a haggle that doesn't fit may cut the deadline
  squeezeDays:[3,6],minDays:3,
  warmDays:[1,3],                               // a fitting "Excited!" adds a little time (once per enrolled cat's owner)
  bragStars:2,bragPct:.05,                      // a fitting "Brag" needs this many stars; adds bragPct × stars to the fee (once)
                                                // a fitting "Treats?" always gets a donation (each owner donates once)
  dazzleGifts:[[1,.6],[5,.32],[10,.08]]         // [treats, weight]: usually 1, sometimes 5, rarely 10
};
/* what the player texts for each reply option ({name} = the client's cat) */
const PLAYER_LINES={
  thank:["Thank you so much! 🙏","Thanks for choosing Chat le Tub!","Really appreciate you!","Thank you, that means a lot."],
  take:["Good tip, thank you! I'll keep that in mind.","Noted! Thanks for the advice.","Ooh, that's helpful. Thank you!"],
  hi:["Hi! Welcome to Chat le Tub 👋","Hey there! Who's this little one?","Hello! Thanks for choosing Chat le Tub."],
  warmIn:["{name} is doing so well here!","We love having {name} here!","Honestly, {name} is a joy."],   // "Excited!" once the cat is enrolled
  warm_share:["Aww, I love that! 😻","That's the best! {name} is a star.","Stop, that's too cute 😻"],     // "Excited!" when the owner shares news
  warm_worry:["Don't worry, {name} is going to love it here!","{name} will be just fine. We've got this!","It'll be great, promise. {name} is in good hands."],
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
  warm:["Aww, that made my day! Take a little extra time.","That's so sweet. Take your time, {days} days is fine.","{name} likes you already! Make it {days} days."],
  warmMeh:["Okay... calm down 😅","Uh, that's not really what I meant.","Excited? Did you even read my message?"],
  brag:["Top academy, huh? Okay, I'll add a little. {fee} coins.","Your reputation precedes you. {fee} coins.","I've heard good things. {fee} it is."],
  bragNo:["With THAT rating? Ha!","Stars first, then we talk.","Prove it, then brag."],
  dazzleYes:["Oh stop it, you! Fine, here's {n} for the academy 🐟","You're too sweet. Take {n}, on me!","Flattery works on me. {n} for your cats!"],
  dazzleNo:["Ha, nice try, charmer.","Flattery won't fill your treat jar.","Cute. Still no."],
  dazzleDone:["I already gave! Don't get greedy.","You got your treats, sweetie.","One donation per customer!"],
  joke:["Ha! {name} would love that one.","Please don't tell {name} I laughed.","Okay, you're funny. I like you.","Ha! Okay, I needed that."],
  /* replies that don't fit what the owner said */
  jokeBad:["Really? A joke? Right now?","Ha... okay? Anyway.","I'm being serious here."],
  thankBad:["Um... thanks for what, exactly?","Thanks? Did you even read my message?","You're... welcome? I guess?"],
  aboutBad:["Can we not change the subject?","Hold on, I'm not done talking.","I'll tell you about {name} later. Did you read what I said?"],
  bragMiss:["Nobody asked, but okay.","Wow. Humble, too.","That's not really what I was talking about."],
  /* a reply that fits, after its one-time reward is used up */
  warmAgain:["Aww, you're sweet 🥰","{name} would love to hear that.","Okay, now I'm smiling."],
  bragAgain:["You said that already. But okay, I believe you 😄","Yes, yes, you're the best.","Alright, superstar."],
  /* the same answers, when the owner had just said sorry for being grumpy */
  haggleYes_open:["I did snap at you. Fine, {fee} coins.","Call it a sorry. {fee} coins.","Okay, I owe you one. {fee} it is."],
  welcome_open:["Aww, thanks for being so patient with me.","No, thank YOU for putting up with me."]
};

/* ===== FRENCH CLIENTS — they only speak French, so replies can get lost in translation ===== */
const FRENCH={
  chance:.18,                  // share of clients who only speak French
  /* no translations are shown: the player must read the French. A reply that fits works; one that doesn't gets lost in translation */
  goodChance:.5,               // when lost in translation: chance it works out in your favor
  goodFeePct:[.25,.4],badFeePct:[.15,0.1],goodDays:[3,5],badDays:[4,6],goodTreats:3,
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
  warmAgain:[["Oh, vous êtes adorable 🥰","Oh, you're adorable 🥰"]],
  bragAgain:[["Oui, oui, vous êtes les meilleurs.","Yes, yes, you're the best."]],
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
/* ===== OWNERS OF ENROLLED CATS: advice level-ups and golden advice ===== */
const STAY_ASK={yes:'✓ Sure, they can stay',no:'✕ Sorry, no',meYes:'Of course! {name} can stay as long as you need.',meNo:"Sorry, we need the stall for a new student.",
  ownerNo:["No problem! I'll come get {name} today 🐾","Totally fine, I'll pick {name} up this afternoon!","Okay! {name} and I will figure it out. Thanks for everything!"],
  ownerNoFr:[["Pas de problème! Je viens chercher {name} aujourd'hui 🐾","No problem! I'll come get {name} today 🐾"]]};
const GOLD={
  adviceLevelUp:.3,            // taking an enrolled cat's owner's advice: chance that cat jumps a stage
  minMsgs:6,                   // golden advice unlocks after this many replies in a row that fit (one that doesn't fit starts the count over)
  chance:.6,                   // once unlocked, chance per friendly exchange that the owner shares it
  stayDays:[18,26],feeKeep:.85,// after a golden graduation the cat stays: new deadline range, new fee as a share of the old
  veteranGrow:2.2,             // cats that stay learn this many times faster
  lines:["Okay, I trust you now. Secret trick: put {name}'s favorite blanket next to the toilet. Works every time.","Between us? {name} goes right away if you hum a little song. Try it!","Real talk: {name} only performs for an audience. Give it a cheering section!"],
  fr:[["D'accord, un secret: mettez sa couverture près des toilettes. Ça marche toujours!","Okay, a secret: put their blanket by the toilet. Always works!"]],
  stay:["Amazing!! Bad news though: I have to fly to Paris for work. Can {name} stay {days} more days?","You're a miracle worker! Could {name} stay {days} more days? My apartment is being renovated.","Wow! Hey, my sister is visiting with her dog. Can {name} stay {days} more days?","Incredible! I'm moving next week. Could you keep {name} {days} more days?"],
  stayFr:[["Formidable! Mais je dois partir à Paris. {name} peut rester {days} jours de plus?","Wonderful! But I have to go to Paris. Can {name} stay {days} more days?"]]
};

/* ===== THE SAFE REPLY — always on offer, it answers whatever the owner just said and never costs you anything =====
   No mood change, no money or days, never misread by French owners, and it calms an upset owner. */
const MID={
  chip:{advice:['👌','Noted'],praise:['😊','Thank you'],complaint:['🙏','Sorry!'],twin:['👀',"I'll look"],back:['🤗','Welcome'],golden:['🙏','Thanks'],start:['🙂','Hello'],
        ask:['🤔','Hmm'],share:['😊','Aww'],worry:['🫶',"It's okay"],open:['🙂','Okay'],doubt:['😉','Fair'],any:['👌','Okay']},
  frChip:['👌',"D'accord"],   // French owners: the chip doesn't give away what they said
  me:{advice:["Noted, thank you!","Got it 👍","Good to know."],
      praise:["Aw, thank you!","That's kind of you 😊","Glad you like it here."],
      complaint:["Sorry about that. We're on it.","You're right. I'll sort it out now.","Thanks for telling me. Fixing it."],
      twin:["I'll keep an eye out 👀","Oh wow. I'll watch for a look-alike.","That's so sweet. I'll look around."],
      back:["Welcome back! 😊","So good to see you both again!"],golden:["Thank you for sharing!"],
      start:["Hello! Nice to meet you 🙂","Hi there! Welcome."],
      ask:["Hmm, let me think 🤔","Ooh, let me get back to you on that."],share:["Aww, love that! 😊","Ha, that's so sweet.","Aw, that made my day."],
      worry:["It'll be okay 🫶","Aw, hang in there 🫶"],open:["Okay, sounds good 🙂","Sure thing!"],doubt:["Fair enough! You'll see 😉","Ha, we'll prove it."],
      any:["Sounds good!","Okay, got it.","Thanks for letting me know."]},
  meFr:{advice:["D'accord, merci ! 👍"],praise:["Merci beaucoup ! 😊"],complaint:["Pardon ! On s'en occupe."],twin:["Je vais chercher ! 👀"],
      back:["Bon retour ! 😊"],golden:["Merci !"],start:["Bonjour ! 🙂"],ask:["Hmm, je réfléchis ! 🤔"],share:["Oh, c'est mignon ! 😊"],worry:["Ça va aller ! 🫶"],open:["D'accord ! 🙂"],doubt:["Vous verrez ! 😉"],any:["D'accord ! 👌"]},
  /* the owner's answer to the safe reply, matched to what they had said (it never says "Sounds good" to a hello) */
  owner:{complaint:["Okay. Thanks for listening.","Fine. Just fix it.","Alright, alright."],twin:["Thank you. It would mean the world 🥺","Please do!"],
      start:["Hi! Nice to meet you too 😊","Hello! {name} says hi.","Hi there! So glad we found you."],advice:["Trust me, it works 👍","Good luck!"],
      praise:["😊","You're welcome!"],back:["We missed you too! 🥰"],golden:["Anytime!"],
      ask:["Okay, no rush.","Sure, take your time."],share:["Right?! 😄","I know! 🥰"],worry:["Thanks. I needed that.","Aw, thank you."],open:["Great 🙂","Okay!"],doubt:["We'll see 😏","Hmm, okay."],
      any:["Okay!","👍","Mm-hm."]},
  ownerFr:{complaint:[["Bon. Merci.","Okay. Thanks."]],start:[["Bonjour ! Enchanté 😊","Hello! Nice to meet you 😊"]],
      share:[["N'est-ce pas ?! 😄","Right?! 😄"]],worry:[["Merci. Ça me rassure.","Thanks. That reassures me."]],
      any:[["D'accord.","Okay."],["Très bien.","Very good."],["Merci !","Thanks!"]]}
};

/* ===== CHAT PATHS (Phill, 2026-11-29) — every owner message decides which replies fit.
   A reply that fits works (and the owner warms up); one that doesn't backfires (and they cool off). The safe reply changes nothing.
   After each answer the owner says something new. How many of the 7 reply buttons fit depends on how the chat is going:
   the happier the owner, the fewer fit (so spamming nice replies stops working); the grumpier, the more fit (a way back).
   Right before a reward (golden advice, the "they'll come back" mark, a home-practice stage) the owner's line gets trickier.
   Reply codes: H Haggle · T Treats? · E Excited! · A About · B Brag · J Joke · K Thanks · S Say hi · X Take advice (tip button) */
const CHAT={
  goodBase:4,goodPerMood:.6,   // replies that fit = base − perMood × mood, rounded (mood 0 → 4 of 7, +5 → 1, −3 → 6). Claude's picks
  goodMin:1,goodMax:6,
  trickyGood:2,                // right before a reward: at most this many fit, and the owner's line is a tricky one. Claude's pick
  noRepeat:8,                  // an owner doesn't repeat any of their last this many lines
  /* messages that aren't one of the lines below */
  fits:{start:'SAKJ',advice:'XK',praise:'HKEB',complaint:'EJK',twin:'AEK',back:'EKJA',golden:'K',gift:'K',any:'EAJK'},
  /* the owner's own messages follow the same rule (Phill, 2026-11-29): praise and complaints come as whole lines;
     advice and twin talk keep their text and end with a short closer that decides which replies fit
     (advice: Take advice always works too; twin talk: About always works too) */
  own:{
    praise:[
      {t:"This place is adorable! Go ahead, show off a little 😄",fit:'B',fr:["Cet endroit est adorable ! Allez, vantez-vous un peu 😄","This place is adorable! Go on, brag a little 😄"]},
      {t:"Best-smelling cat school in town. I'd pay extra for that, honestly.",fit:'H',fr:["La meilleure odeur de toutes les écoles de chats. Je paierais plus pour ça !","Best-smelling cat school. I'd pay more for that!"]},
      {t:"I've heard amazing things about Chat le Tub. You deserve a big thank-you from all of us!",fit:'K',fr:["On dit des merveilles de Chat le Tub. Un grand merci de nous tous !","People say wonderful things about Chat le Tub. A big thank-you from all of us!"]},
      {t:"Your academy is the talk of the cat park! {name} loves it.",fit:'KE',fr:["Votre académie fait parler tout le parc à chats ! {name} adore.","Your academy is the talk of the cat park! {name} loves it."]},
      {t:"Honestly? Best-smelling cat school in town. I'd bring treats if you asked.",fit:'TK',fr:["Franchement, ça sent bon ici. J'apporterais des friandises si vous demandiez.","Honestly, it smells nice here. I'd bring treats if you asked."]},
      {t:"This place is adorable. {name} is going to thrive here!",fit:'KEB',fr:["Cet endroit est adorable. {name} va s'épanouir ici !","This place is adorable. {name} will thrive here!"]},
      {t:"I've heard amazing things about Chat le Tub. Worth every coin!",fit:'KBH',fr:["On dit des merveilles de Chat le Tub. Ça vaut chaque pièce !","People say wonderful things about Chat le Tub. Worth every coin!"]},
      {t:"Your academy is the talk of the cat park! You deserve a raise 😄",fit:'KBHE',fr:["Votre académie fait parler tout le parc ! Vous méritez une augmentation 😄","Your academy is the talk of the park! You deserve a raise 😄"]},
      {t:"Best-smelling cat school in town. I'm in a great mood today!",fit:'KEJT',fr:["Ça sent si bon ici. Je suis de très bonne humeur aujourd'hui !","It smells so nice here. I'm in a great mood today!"]},
      {t:"Okay, I was grumpy before, but this place is great. I might even tip!",fit:'KEBHJ',sorry:true,fr:["Bon, j'étais grognon, mais cet endroit est super. Je vais peut-être laisser un pourboire !","Okay, I was grumpy, but this place is great. I might even tip!"]},
      {t:"Sorry I was grumpy. This place is lovely! Ask me anything, just no jokes.",fit:'HTKEAB',sorry:true,fr:["Pardon, j'étais grognon. C'est charmant ici ! Demandez-moi tout, mais pas de blagues.","Sorry, I was grumpy. It's lovely here! Ask me anything, but no jokes."]}
    ],
    complaint:[
      {t:"I've been waiting forever. Do you even want {name}? Tell me you're excited, at least.",fit:'E',fr:["J'attends depuis une éternité. Vous voulez {name} ou pas ? Dites-moi que vous avez hâte, au moins.","I've been waiting forever. Do you want {name} or not? Tell me you can't wait, at least."]},
      {t:"Your toilets look... used. Ugh. I could use a laugh after seeing that.",fit:'J',fr:["Vos toilettes ont l'air... utilisées. Beurk. J'ai besoin de rire après ça.","Your toilets look... used. Yuck. I need a laugh after that."]},
      {t:"The last academy at least said thank you for waiting.",fit:'K',fr:["La dernière académie, au moins, disait merci de patienter.","The last academy at least said thanks for waiting."]},
      {t:"Is it supposed to smell like this in here? Cheer me up, quick.",fit:'JE',fr:["Ça doit sentir comme ça ici ? Remontez-moi le moral, vite.","Is it supposed to smell like this? Cheer me up, quick."]},
      {t:"Nobody has asked me a single thing about {name}. Not one!",fit:'AE',fr:["Personne ne m'a rien demandé sur {name}. Rien !","Nobody asked me anything about {name}. Nothing!"]},
      {t:"I've been waiting forever. Make it up to me somehow 🙄",fit:'JEK',fr:["J'attends depuis une éternité. Rattrapez-vous 🙄","I've been waiting forever. Make it up to me 🙄"]},
      {t:"The last academy at least offered coffee. What have YOU got?",fit:'BEJ',fr:["La dernière académie offrait au moins du café. Et vous, vous avez quoi ?","The last academy at least offered coffee. What have you got?"]},
      {t:"Hmph. Your toilets look... used. I'm grumpy, but I'm not hard to please.",fit:'EJKA',fr:["Hmph. Vos toilettes ont l'air utilisées. Je suis grognon, mais pas difficile.","Hmph. Your toilets look used. I'm grumpy, but not hard to please."]},
      {t:"Is it supposed to smell like this? Okay, fine, I'm listening. Say something.",fit:'EJKB',fr:["Ça doit sentir comme ça ? Bon, d'accord, j'écoute. Dites quelque chose.","Is it supposed to smell like this? Okay, fine, I'm listening. Say something."]},
      {t:"I'm annoyed, but I'll get over it. Just don't ask me for anything.",fit:'EJKAB',fr:["Je suis agacé, mais ça va passer. Ne me demandez rien, c'est tout.","I'm annoyed, but it'll pass. Just don't ask me for anything."]}
    ],
    adviceEnd:[
      {t:"Trust me on this one.",fit:'K',fr:["Faites-moi confiance.","Trust me."]},
      {t:"Any questions?",fit:'KA',fr:["Des questions ?","Any questions?"]},
      {t:"Silly cat, right? 😹",fit:'KAJ',fr:["Drôle de chat, hein ? 😹","Funny cat, huh? 😹"]},
      {t:"I'm just so happy {name} is with you!",fit:'KAJE',fr:["Je suis tellement content que {name} soit chez vous !","I'm so happy {name} is with you!"]},
      {t:"Sorry I was grumpy before. Tell me anything, just nothing about money.",fit:'KAJEB',sorry:true,fr:["Pardon d'avoir été grognon. Dites-moi tout, mais pas d'argent.","Sorry I was grumpy. Tell me anything, but no money."]},
      {t:"Sorry I was grumpy. Ask me anything! Just no jokes.",fit:'KAEBHT',sorry:true,fr:["Pardon, j'étais grognon. Demandez-moi tout ! Mais pas de blagues.","Sorry, I was grumpy. Ask me anything! But no jokes."]}
    ],
    twinEnd:[
      {t:"Sorry, I'm rambling.",fit:'A',fr:["Pardon, je radote.","Sorry, I'm rambling."]},
      {t:"Thanks for listening 🥺",fit:'AK',fr:["Merci de m'écouter 🥺","Thanks for listening 🥺"]},
      {t:"Anyway! Enough about me.",fit:'AE',fr:["Bref ! Assez parlé de moi.","Anyway! Enough about me."]},
      {t:"Okay, I'll stop being sad now.",fit:'AEJ',fr:["Bon, j'arrête d'être triste.","Okay, I'll stop being sad."]},
      {t:"You're a good listener, you know that?",fit:'AEKB',fr:["Vous savez écouter, vous savez ?","You're a good listener, you know?"]},
      {t:"Sorry I was cranky earlier. It's been a rough week.",fit:'AEKJB',sorry:true,fr:["Pardon d'avoir été grognon. Quelle semaine !","Sorry I was cranky. What a week!"]},
      {t:"Sorry I was cranky earlier. Ask me anything, I'm feeling generous.",fit:'AEKJHT',sorry:true,fr:["Pardon d'avoir été grognon. Demandez-moi tout, je suis généreux.","Sorry I was cranky. Ask me anything, I'm feeling generous."]}
    ]
  },
  /* what the owner says next. fit = the replies that fit it; mid = how the safe reply answers it (ask, share, worry, open, doubt);
     fr = the French owner's version [French, English]; tricky = used right before a reward; sorry = only from an owner who's grumpy (mood below 0) */
  prompts:[
    /* one fits: a smitten owner gets particular */
    {t:"Ugh, long day at work. Make me laugh?",fit:'J',mid:'worry',fr:["Longue journée au travail... Faites-moi rire ?","Long day at work... Make me laugh?"]},
    {t:"Any questions about {name}? Ask away, I know everything!",fit:'A',mid:'ask',fr:["Des questions sur {name} ? Demandez, je sais tout !","Questions about {name}? Ask, I know everything!"]},
    {t:"Be honest. Is your academy actually any good?",fit:'B',mid:'doubt'},
    {t:"I bought WAY too many treats. Does the academy need some? Just ask!",fit:'T',mid:'ask',fr:["J'ai acheté beaucoup trop de friandises. L'académie en veut ? Demandez !","I bought way too many treats. Does the academy want some? Just ask!"]},
    {t:"I'd pay extra for top training. Just name your price!",fit:'H',mid:'ask'},
    {t:"Do you think {name} will like it there? I really hope so.",fit:'E',mid:'worry'},
    {t:"I left a little thank-you card at your door 💌",fit:'K',mid:'share',fr:["J'ai laissé une petite carte de remerciement à votre porte 💌","I left a little thank-you card at your door 💌"]},
    /* two fit */
    {t:"Thanks for squeezing us in! We really appreciate it.",fit:'KE',mid:'share'},
    {t:"{name} did a silly little dance by the litter box today 😹",fit:'JE',mid:'share',fr:["{name} a fait une petite danse près de la litière aujourd'hui 😹","{name} did a little dance by the litter box today 😹"]},
    {t:"I'm nervous. {name} has never been away from home before.",fit:'EA',mid:'worry',fr:["J'ai peur. {name} n'a jamais quitté la maison.","I'm scared. {name} has never left home."]},
    {t:"My friend says your academy is overrated. I told them they're wrong!",fit:'BK',mid:'share'},
    {t:"I have treats AND coins to spare this week. Lucky you 😄",fit:'HT',mid:'share'},
    {t:"What's the funniest cat you've ever trained?",fit:'JB',mid:'ask'},
    /* three fit */
    {t:"{name} won't stop purring today. I think they know something's up!",fit:'EJA',mid:'share',fr:["{name} n'arrête pas de ronronner aujourd'hui. Je crois qu'il se doute de quelque chose !","{name} won't stop purring today. I think they suspect something!"]},
    {t:"You're always so nice to us. Thank you!",fit:'KEB',mid:'share'},
    {t:"I'm in a generous mood today 😊",fit:'HTK',mid:'share',fr:["Je suis d'humeur généreuse aujourd'hui 😊","I'm in a generous mood today 😊"]},
    {t:"I've got a few minutes. How's the academy doing?",fit:'BJE',mid:'open'},
    {t:"Okay, truce. No jokes, no showing off, just be nice 🙂",fit:'EAK',mid:'open',sorry:true},
    /* four fit */
    {t:"{name} says hi! Well, {name} meowed. Same thing.",fit:'EJAK',mid:'share',fr:["{name} dit bonjour ! Enfin, {name} a miaulé. C'est pareil.","{name} says hi! Well, {name} meowed. Same thing."]},
    {t:"Good news: I got a raise today! 🎉",fit:'HTEJ',mid:'share',fr:["Bonne nouvelle : j'ai eu une augmentation aujourd'hui ! 🎉","Good news: I got a raise today! 🎉"]},
    {t:"I told all my friends about you. You're welcome 😎",fit:'KBHJ',mid:'share'},
    {t:"My day's going great! How about yours?",fit:'JEBA',mid:'share'},
    {t:"Look at this photo of {name} in a tiny hat 📸",fit:'EJAK',mid:'share'},
    /* five fit: the owner was grumpy and offers a fresh start */
    {t:"Okay, I was grumpy earlier. Let's start over! I'm low on cash, though, so nothing that costs me.",fit:'EABJK',mid:'open',sorry:true,fr:["Bon, j'étais grognon tout à l'heure. On recommence ? Mais je n'ai plus d'argent, alors rien qui me coûte.","Okay, I was grumpy earlier. Start over? But I'm out of money, so nothing that costs me."]},
    {t:"Fine, I'm over it. Talk to me! Just nothing mushy, and no thank-yous, please.",fit:'HTABJ',mid:'open',sorry:true},
    {t:"Let's try again. I'm in no mood for jokes or show-offs, but anything else is fine.",fit:'HTEAK',mid:'open',sorry:true},
    {t:"I'm calmer now. Text me anything! Just not about {name}, and no jokes. I'm in a meeting.",fit:'HTEBK',mid:'open',sorry:true},
    {t:"I'm still a little annoyed. Say something nice. And nothing about money!",fit:'EABJK',mid:'open',sorry:true},
    /* six fit: a fresh start where only one reply is off limits */
    {t:"Sorry, I was grumpy earlier. Talk to me! Just no jokes, I'm not in the mood.",fit:'HTEABK',mid:'open',sorry:true,fr:["Pardon, j'étais grognon. Parlons ! Mais pas de blagues, je ne suis pas d'humeur.","Sorry, I was grumpy. Let's talk! But no jokes, I'm not in the mood."]},
    {t:"Sorry I snapped. Ask me anything! Except for treats, {name} ate them all 🙈",fit:'HEABJK',mid:'open',sorry:true,fr:["Pardon. Demandez-moi ce que vous voulez ! Sauf des friandises, {name} a tout mangé 🙈","Sorry. Ask me anything! Except treats, {name} ate them all 🙈"]},
    {t:"I've calmed down. Let's chat! Just don't brag, I can't take a show-off right now.",fit:'HTEAJK',mid:'open',sorry:true},
    {t:"Fine, you win, I'm not mad anymore. And don't thank me, I didn't do anything 😅",fit:'HTEABJ',mid:'open',sorry:true},
    {t:"I'm better now. Ask me anything, but I'm saving up, so no money talk!",fit:'TEABJK',mid:'open',sorry:true},
    {t:"Okay, fresh start! Just don't ask about {name}, I'll get emotional.",fit:'HTEBJK',mid:'open',sorry:true},
    {t:"Truce? Text me anything. Just stay calm, no over-the-top excitement 😅",fit:'HTABJK',mid:'open',sorry:true},
    {t:"Hmph. Fine, I'm listening. Just no jokes.",fit:'HTEABK',mid:'open',sorry:true},
    /* tricky: right before a reward. The reply that looks right is the wrong one */
    {t:"Everyone says you're the best academy around... I guess we'll see 🤨",fit:'BJ',mid:'doubt',tricky:true},
    {t:"{name} is SO excited to come! (By excited I mean hiding under the bed.)",fit:'JA',mid:'share',tricky:true},
    {t:"No need to thank me, really. Just take good care of {name}.",fit:'EA',mid:'share',tricky:true,fr:["Pas besoin de me remercier, vraiment. Prenez soin de {name}.","No need to thank me, really. Take good care of {name}."]},
    {t:"I brought a big bag of treats for {name}. ONLY for {name}, though!",fit:'KE',mid:'share',tricky:true,fr:["J'ai apporté un gros sac de friandises pour {name}. Seulement pour {name} !","I brought a big bag of treats for {name}. Only for {name}!"]},
    {t:"The price is fine, I budgeted for it. Not a coin more, though 😅",fit:'KJ',mid:'open',tricky:true},
    {t:"Don't laugh, but {name} is scared of toilets. It's not funny!",fit:'EA',mid:'worry',tricky:true,fr:["Ne riez pas, mais {name} a peur des toilettes. Ce n'est pas drôle !","Don't laugh, but {name} is scared of toilets. It's not funny!"]},
    {t:"I could talk about {name} all day... but not today, I'm in a rush!",fit:'E',mid:'open',tricky:true},
    {t:"I'm not one for jokes, but {name} sure is a little clown 🤡",fit:'EA',mid:'share',tricky:true},
    {t:"Wow, you answered fast. Most places just ignore me.",fit:'KB',mid:'share',tricky:true}
  ]
};

/* ===== CHAT MOOD — every exchange nudges the owner's mood, from −5 (grumpy 😾) to +5 (smitten 😻) =====
   Grumpy owner: tough love, their cat learns faster. Smitten owner: their cat is spoiled and learns slower,
   but they pay a bonus at graduation and come back later with the same cat, who then learns much faster. */
const MOOD={
  min:-5,max:5,
  learn:.08,                   // learning speed × (1 − learn × mood): +5 → ×0.6, −5 → ×1.4
  payPerPoint:.08,             // graduation bonus = fee × payPerPoint × mood (positive mood only)
  returnAt:3,                  // owners at this mood or higher come back with the same cat
  returnDays:[3,6],            // days after graduation before they're back in line
  repeatGrow:2.5,              // a repeat academy cat learns this many times faster
  repeatComfort:25,            // ...and starts every stage with this much extra confidence
  carry:.5,                    // share of their old mood a returning owner brings back
  loyalFee:.1,                 // returning owners pay this much more
  /* how the owner's answer moves their mood (keys match the owner's reply) */
  react:{mid:0,welcome:1,hi:.5,warm:1,warmAgain:.5,joke:1,thanks:1,takeAgain:.5,soothed:1,brag:.5,bragAgain:.5,haggleYes:0,dazzleYes:.5,about:.5,
         warmMeh:-1,bragNo:-1,bragMiss:-1,jokeBad:-1,thankBad:-1,aboutBad:-1,haggleNo:-1,squeeze:-2,dazzleNo:-1,dazzleDone:-1,mixGood:1,mixBad:-2,gift:1},
  complaint:-1,praise:.5,      // the owner's own messages
  msgTilt:.05,                 // per mood point: their unprompted messages lean toward praise (+) or complaints (−)
  back:["We're baaack! We moved, and {name} forgot everything. You're the only academy we trust 😻",
        "Guess who's back? {name} had a little relapse. Same deal as last time?",
        "Hi again! {name} missed you. Also, the new apartment has a very scary toilet."],
  backFr:[["Coucou, c'est nous! {name} a tout oublié après le déménagement. On revient chez vous!","Hi, it's us! {name} forgot everything after the move. We're back!"]]
};

/* ===== IDENTICAL TWINS — two client cats that look exactly alike (same personality and coat) =====
   Their owners don't know the twin is right here: they pay well, give freely, and keep talking about the lost twin.
   Reunite appears only after the player has seen BOTH owners bring up the lost twin in chat (Phill, 2026-11-28). */
const TWIN={
  chance:.12,fromDay:2,        // chance a new client's cat is the long-lost twin of a cat already here (from this day on)
  feeBonus:.25,                // a twin's owner offers this much more up front
  haggleBonus:.3,              // generous: chance a Haggle that doesn't fit still works; it never shortens the deadline or sours the mood
  dazzleChance:.7,             // generous: chance they donate treats even when "Treats?" doesn't fit
  talkChance:.6,               // while twins are around: chance the next client message is about the lost twin
  giftPct:.5,giftTreats:3,giftDays:4, // each owner's thank-you: coins (share of their fee), treats, extra days
  comfort:20,mood:2,           // reunited cats in the academy gain this much confidence; each owner's mood rises this much
  lines:["{name} was separated from their twin at birth. Same face, same everything. I'd give anything to see them together again 🥺",
         "Have you ever seen a cat that looks EXACTLY like {name}? Somewhere out there is a twin...",
         "The shelter told me {name} had a twin who went to another family. I've been searching ever since.",
         "Every night {name} stares out the window. I think they're looking for their twin.",
         "If {name} ever found their twin, I'd cry. Happy tears. And I'd tip. A LOT."],
  fr:[["{name} a un jumeau quelque part. Séparés à la naissance... Ce serait merveilleux de les réunir!","{name} has a twin somewhere. Separated at birth... It would be wonderful to reunite them!"],
      ["Vous avez vu un chat exactement comme {name}? Le même visage!","Have you seen a cat exactly like {name}? The same face!"]],
  ask:["I think I found someone {name} should meet... 💞","Don't freak out, but... look who's here 💞"],
  thanks:["{twin}!! After all these years! Thank you, thank you, thank you 🥹💞","I can't stop crying. {name} and {twin}, together again. You're a miracle.","Look at {name} and {twin} cuddle! Please take this. You earned it 💞"],
  frThanks:[["Incroyable! {name} et {twin}, enfin réunis! Merci mille fois! 💞","Incredible! {name} and {twin}, together at last! A thousand thanks!"]]
};

/* ===== HOME PRACTICE — friendly chats with a client still in line don't earn money or time:
   the owner practices with their cat at home instead, so it checks in ahead. The happier they are (mood), the bigger the head start ===== */
const PREP={
  maxStages:2,                 // a fully smitten owner's cat (mood +5) arrives this many stages ahead (+1 from mood +2.5)
  comfort:40,                  // ...and with up to this much extra confidence
  lines:{warm:["Aww! I'll start practicing with {name} at home tonight!","That's so sweet. {name} and I will practice before drop-off!","Okay, now I'm excited too. Toilet drills with {name} tonight!"],
         thanks:["Great tip! I'll practice that with {name} before we come in.","Ooh, we'll try that at home first!","Noted! {name} gets homework tonight."],
         brag:["The best? Then {name} better show up ready. We'll practice!","Top academy, top student. We'll train at home first.","Okay, okay. {name} will do some homework before we come in."]},
  fr:{warm:[["Oh là là! On va s'entraîner à la maison avec {name}!","Oh my! We'll practice at home with {name}!"]],
      thanks:[["Bonne idée! On essaie ça à la maison d'abord.","Good idea! We'll try that at home first."]],
      brag:[["La meilleure? Alors {name} va s'entraîner avant de venir!","The best? Then {name} will practice before coming!"]]}
};

/* ===== TREAT RUSH — give one cat a treat and the others come running =====
   A circle appears around the treated cat. Shoo the runners off before they get inside; a cat that makes it in demands
   a treat of its own, and if it doesn't get one in time it sulks: it slips a stage and learns slower for a few days */
const TREAT_RUSH={
  radius:13,                   // circle radius, % of the original floor's width
  reach3d:3,                   // 3D (Phill 2026-12-02: much smaller): only cats within this many yard units of the treated cat come running (Claude's pick; the path round is about 26)
  speed:1.6,                   // the others run this many times faster than they walk
  demandSec:10,                // seconds a cat in the circle waits for its treat
  sulkDays:3,sulkGrow:.6,      // a cat that didn't get one learns this many times as fast for this many days
  holdSec:12                   // the treated cat stays put at most this long
};

/* ===== THE LATE GAME — from day 100 your cats are old pros, and every 100 days is a ⚡ Rush day ===== */
const LATE={
  day:100,                     // from this day on every cat learns faster
  grow:2.5,                    // ...this many times faster
  rushEvery:100,               // ⚡ Rush day comes around every this many days (day 100, 200, 300...)
  rushDays:1,                  // ...and lasts this many game days
  rushCats:2,                  // on a Rush day this many cats (picked at random) get one Rush each
  rushSteps:3,                 // a Rush tries to advance the cat this many stages in rapid succession
  rushChance:.4,               // ...and works this often
  rushGap:380,                 // ms between the rapid stage-ups
  fail:["Whoa, too fast!","Slow down, boss!","Nope. Too much, too soon."]
};

/* ===== ESCAPES — leave the game alone too long and client cats sneak out the IN door ===== */
const ESCAPE={
  idleSec:10,                  // seconds without a tap, click or key before cats start sneaking out
  fromDay:6,                   // no cat sneaks out before this day: escapes start after the practice round (Phill: "around a late day"; the day is Claude's pick)
  gap:[3,6],                   // seconds between escape attempts while nobody is around
  runSec:35,                   // seconds an escaping cat takes from where it is to out the door: its walk is paced to take this long (Phill, 2026-11-29; was a fixed 1.25× walk, a few seconds)
  repLoss:1,                   // star points lost when a cat gets away (same as a missed deadline)
  owner:["WHAT?! {name} ran away?! Don't ever call me again.","You LOST {name}?! Unbelievable.","{name} just showed up at home. Alone. We're done here."],
  ownerFr:[["Quoi?! {name} s'est enfui?! C'est fini!","What?! {name} ran away?! We're done!"]]
};
/* an owner whose deadline passed comes to take their cat home, finished or not */
const PICKUP={owner:["Time's up. I'm taking {name} home, finished or not 😤","Deadline's passed. Come on, {name}, we're leaving.","I said {days} days. I'm here for {name}."],
  ownerFr:[["C'est l'heure. Je ramène {name} à la maison.","Time's up. I'm taking {name} home."]]};

const TIP_EVERY=[36,72]; // seconds between client messages (random in this range)
const TIP_SHOW=4;        // seconds a tip stays up
const GIFTTREAT_VOL=.9;  // 'client gives treats to academy' volume (the other sound effects play at .6)
const BUZZ_VOL=.2;       // phone buzz for an upset owner's text (Phill, 2026-11-29: much quieter than the other sound effects at .6)
const STAR_VOL=.8;       // 'the academy earns a star' volume (Phill, 2026-11-29: a little louder than the other sound effects at .6)
const GRAD_COMBO={  // back-to-back graduations (Phill, 2026-11-29; numbers are Claude's pick)
  withinHours:24,  // the next graduate counts as back-to-back within this many game hours (1 game day) of the one before
  trioSec:5,       // phase 3: seconds the full-screen Friends Forever card stays up before the sparkle flies to the 🎓 count
  trioTitle:'Litter Legends: Friends Forever! 💖',
};
const CELEB_RUNWAY={ // star, Level 1 and new-stall cards: taps that do nothing before a tap can close them; the ✕ always closes (Phill, 2026-11-29; numbers are Claude's pick)
  taps:3,  // the first 3 taps are swallowed
  sec:1,   // and so is any tap in the first second
};
const STALLUP={   // the big center-screen celebration when a new stall opens (Phill, 2026-11-29; timings are Claude's pick)
  delay:700,       // ms after the flush before it comes up (the stall pops on the floor first)
  show:5000,       // ms it stays up (taps close it after CELEB_RUNWAY; the ✕ any time)
  showReduce:2600, // ms it stays up with reduced motion
  title:'New stall!',sub:'Room for one more cat 🐾',
  lvlTitle:'Level up! New stall',lvlSub:'Corner and Panela graduated. This stall is on the house!',
  bonusTitle:'Bonus toilet!',bonusSub:'A free toilet for reaching Level 2 🐾'}; // a new level's bonus toilet (Phill, 2026-11-29)
const STAR_EQ={      // star sound tone boost, done at playback (the file is untouched) (Phill, 2026-11-29: boost the mid/high range slightly; numbers are Claude's pick)
  midHz:2500,midDb:2,midQ:.9, // a gentle bump around the middle-high range
  highHz:6000,highDb:3,       // and a little more sparkle above this
};
/* spamming Advance (Phill 2026-11-28): the first time, the cat naps until 2 days before its deadline (wakes only for a treat rush), then it's harder;
   spam it again and it runs away and you lose a whole star. All numbers are Claude's picks */
/* treats given quickly to the same cat give less and less confidence (Phill 2026-11-28; numbers are Claude's picks) */
const TREAT_SPAM={windowSec:30, // a treat within this many seconds of the last one to the same cat counts as "again"
  mult:.5,                      // each "again" treat gives this share of the one before it (30 → 15 → 7…)
  minShare:.1,                  // but never less than this share of a full treat
  say:'🐟 Not as tasty…'};      // floats over the cat when a treat gave less than a full boost
const SPAM={presses:5,windowSec:10, // this many Advance presses on one cat within this many seconds counts as spamming
  napBeforeDays:2,                   // the nap lasts until this many days before the deadline
  hardMult:.6,                       // after the nap (or if there was no time to nap): its odds are multiplied by this
  runStars:1,                        // spam it again: it runs away and you lose this many stars
  practiceNapDays:1,                 // Corner and Panela (no deadline) nap this many days instead, and never run away
  nap:'😴 {name} is fed up with all that pushing and is taking a nap until day {day}.',noNap:"😾 {name} is fed up with all that pushing. No time to nap, but it's going to be harder now.",
  run:'🏃 {name} had enough and ran away! You lost a star.',sayNap:'😴 Zzz… wake me when it matters.',sayGrumpy:'😾 Stop pushing me!',
  napBtn:'💤 Napping · wakes day {day}'};
/* nobody in the academy (Phill 2026-11-28): every half day a random client in line walks away; stars lost per pair; no clients and no cats = game over.
   Once cats are in again, clients come back one a day up to a full line. Numbers are Claude's picks */
/* while the player is still learning (Phill 2026-11-28): no client texts right after a tutorial card, and only positive ones
   (advice, praise, gifts) until the first-time cards for dirty litter and sweeping have shown, or `days` days after the tutorial, whichever comes first */
const CALM={quietSec:30, // no client message for this many seconds after a tutorial card closes (any time in the game)
  days:5,                // positive-only messages for at most this many days after the tutorial ends
  cards:['dirty','mess'],// ...or until the player has seen these first-time cards (dirty litter, sweeping up)
  slow:2};               // and messages come this many times less often meanwhile
/* who may text the player on their own (Phill, 2026-11-29). Owners of cats in the academy text as much as they like */
const LINE_TALK={fromDay:20, // before this day, only owners of cats in the academy text on their own; line clients wait
  max:2,                     // at most this many line clients have started a chat with you at once
  gapDays:3,                 // a second line client only starts texting this many days after the last one started (Claude's pick)
  /* a line client who stops texting walks away slowly; tap them (or Call back) and they come back for a moment (Phill, 2026-11-29) */
  quietHours:12,             // game hours with no texts either way before they give up and walk away (Claude's pick)
  walkSec:12,                // how long the slow walk away takes (real seconds; Claude's pick). Call them back any time before they're gone
  backSec:20,                // called back: they wait this many seconds (Phill). Text them and they stay; otherwise they leave for good
  leaveLog:"🚶 {name}'s owner stopped texting and is walking away. Call them back!",goneLog:"👋 {name}'s owner left the line.",backLog:"📞 You called {name}'s owner back. Text them in the next {s} seconds or they'll go."};
const WALKOUT={everyHours:12,firstPairStars:.5,pairStars:1,backPerDay:1,
  log:'🚶 {name}\'s owner got tired of waiting with nobody being trained and walked away.',loss:'⭐ {n} clients walked away: you lost {s} star.',
  over:'Game over',overText:'Nobody is left in line and the academy is empty. Start over and give those cats the training they deserve!',again:'Start over'};
const SWEEP_VOL=.3;      // broom sweep volume (the other sound effects play at .6)
const WHISPER_MUSIC={fadeIn:2,fadeOut:1}; // seconds: while the Cat whisperer is on, the main theme crossfades to Phill's whisper version over fadeIn, and back over fadeOut when it runs out (Claude's picks)
const SFX_DUCK=.3;       // while the star sound plays, other sound effects play at this share of their volume

/* ===== TUTORIAL (js/tutorial.js). Practice run: on a new game the player just plays with Corner and Panela, and cards pop up
   when things happen. Some moments are set up on cue during practice so every player meets them (cue list in tutorial.js).
   After practice, a card still pops up the FIRST time the player meets anything new (dogs, escapes, twins…).
   at = what the card points at; tab = the phone tab it opens; Next-less cards wait for the player to do the thing.
   {cat} = the cat (or owner's cat) the card is about. The game clock waits while a card is up */
const TUTORIAL={on:false, // hidden in 3D for now: Phill will give the steps for a new one (2026-12-01)
 
  days:[2,3,3], // game days of free play before T3, T4 and T5 start (Phill: spread out; Claude's picks); T2 starts when the first practice cat graduates
  gapHours:12,  // from T2 on: at least this many game hours between two tutorial cards (and after the first graduation before T2), so the player gets breathing room (Claude's pick)
  waitKeys:['sulk','twins','reunite','missed','whisper','dirty','mess','lid','smell','back','prep','rushday','pros','french'], // first-time cards that wait for that gap too (the rest show the moment it happens: rush, escape, dog, nap, golden, gift)
  cards:{
    hi:{at:'advance',title:'Welcome to Chat le Tub! 🐾',text:"Meet **Corner** and **Panela**, your very own cats. Watch them: a cat that's ready **wags fast** and **hangs by the next stage's door**. When one looks ready, hit **Advance** to move it a stage closer to the toilet!"},
    advUp:{at:'pips',title:'Nailed it! 🎉',text:"{cat} moved up a stage! 7 stages and they're on the big-kid toilet. Heads up: every stage is a little harder than the last."},
    advNo:{at:'portrait',title:'Ehh… not yet 😅',text:"{cat} wasn't feeling it. It loses a little **confidence**, and a client's cat might even slip back a stage (practice cats never do). Look before you leap!"},
    pers:{at:'pers',title:"Don't trust every face 🎭",text:"Corner is **Steady**: what you see is what you get. Panela is **Scaredy**: looks like a nervous wreck even when she's got it. Later you'll meet **Divas**, who fake it, and **Gremlins**, who are a total mystery."},
    litter:{at:'stall',title:'Potty break 🚽',text:"See the little bar over that cat? It's doing its business in the litter, and that's a **confidence boost**. The number that pops up is bent by **personality** too, so read it with a grain of salt."},
    dirty:{at:'scrub',title:'Ew. Dirty litter 🤢',text:"After {dirty} visits the litter gets gross. Tap the **🧽** {taps} times to clean it (free). Leave it dirty and new clients smell it and **pay you less**. Nobody likes a stinky academy."},
    text:{at:'phone',wait:true,title:"You've got a message 📱",text:'Owners text you! Tap the message to open the chat.'},
    reply:{at:'quick',title:'Talk it out 💬',text:"The **first reply** is always safe. **Be sweet** and owners pay a bonus and come back later, but their cat gets spoiled and **learns slower**. **Be grumpy** and the cat **learns faster**. Chat with someone still in line and they'll **practice at home**!"},
    french:{at:'frclient',title:'Bonjour! 🇫🇷',text:"{cat}'s owner only speaks **French**, and there's no translation. When you chat, read it and pick a reply that fits. Get it wrong and it's lost in translation: sometimes great, sometimes not. French owners might even surprise you with a **big gift** 🎁."},
    treat:{at:'treat',tab:'cats',title:'Treats help 🐟',text:"A **treat** gives a cat a **confidence** boost, so it gets ready sooner."},
    nap:{at:'napbtn',tab:'cats',title:'Zzz… too much pushing 😴',text:"Whoa, easy on that button! Spam **Advance** and the cat gets fed up and takes a **nap**. Corner and Panela nap for a day. A client's cat naps until **2 days before its deadline** and gets **harder** to graduate. Spam it again and it **runs away**, and you lose a **star**!"},
    stars:{at:'stars',title:'Shoot for the stars ⭐',text:"Every cat you **graduate** fills up your **stars** up here. Get those cats on the toilet!"},
    arrive:{at:'take',tab:'door',wait:true,title:'A customer! 🚪',text:"Someone wants you to train their cat. They show their pay 🪙 and their **deadline** ⏳. Hit **Take** to let the cat in, or **Cancel contract** to make room for a new client."},
    chat:{at:'chatbtn',tab:'cats',title:'Chat with the owner 💬',text:"You can **message** {cat}'s owner. **Read** what they say: a reply that **fits** works and they warm up, one that doesn't **backfires**. Sweet owners pay a bonus and come back, but the cat **learns slower**. Grumpy ones mean it **learns faster**. Your call!"},
    line:{at:'street',title:'The line outside 👥',text:"**Clients wait outside**, and you can **message** them too. **Haggle** for a better price or take their **advice**. Every choice has **rewards** and **consequences**. **Cancel contracts** to make room for someone else."},
    expel:{at:'expel',tab:'cats',title:'Need room? 🚪',text:"You can also **Expel** a cat to free up its stall for a new client."},
    mess:{at:'pile',wait:true,title:'Who made this mess?! 🧹',text:'Litter all over the floor! No cat learns a thing until it\'s clean. Tap every pile to sweep it up. Sweeping is free.'},
    lid:{at:'lid',tab:'cats',wait:true,title:"Lid's down! 🚽",text:'Somebody left the lid down and {cat} is stuck. Hit **Lift lid**!'},
    grad:{at:'stars',title:'First graduate! 🎓',text:"{cat} made it to the toilet! That's coins and a **star point**. Graduates fill up your **stars** up here. Level 1 goal: **4 stalls and 5 stars**."},
    take:{at:'take',tab:'door',wait:true,title:'Business time 💼',text:'A stall just opened up! Every client shows their pay 🪙 and their **deadline** ⏳. Pick one and hit **Take**.'},
    client:{at:'deadline',tab:'cats',title:"Clock's ticking ⏳",text:"{cat} is a paying client. Graduate them before the **deadline** or the owner takes them home and you lose a **star point**. Every day early means a **tip**!"},
    shop:{at:'shop',tab:'ups',title:'Shopping spree 🛍️',text:"Spend your coins here: 🐟 **Treats**, 🚪 a **new stall** (up to 4), and 🔮 **Cat whisperer**, which shows each cat's **real odds**."},
    done:{title:"You're a natural! 🏁",text:"That's the tutorial! From here it's all you. When something new shows up, I'll pop in and explain it."},
    /* first time the player meets these, any time */
    rush:{at:'shoo',title:'TREAT RUSH! 🏃',text:"The other cats smelled that treat and they're coming! When you close this, tap **Shoo!** before they reach the circle, or give a treat to the ones that get in. Ignore them and they **sulk**."},
    sulk:{at:'cat',title:'Somebody is sulking 😾',text:"{cat} didn't get a treat and is NOT happy: back a stage, and slower to train for a few days. Ouch."},
    escape:{at:'catch',wait:true,title:'Hey! Get back here! 🐾',text:'{cat} is sneaking out the door! Tap **Catch!** quick, or you lose the client and a **star point**. Cats sneak out when nobody\'s watching.'},
    dog:{at:'dogshoo',title:"That's… not a cat 🐶",text:'A dog in a cat costume! It chases your client cats and scares them back stages. When you close this, tap **Shoo!** {shoo} times to kick it out. Next time, look closely before you hit **Take**.'},
    twins:{at:'twin',title:'Wait… twins?! 👯',text:"This cat looks EXACTLY like {cat}. Long-lost **twins**! Chat with both owners about it, then **reunite** the twins for some sweet gifts."},
    reunite:{at:'reunite',title:'Family reunion 💞',text:"You've heard both owners. Hit **Reunite** and watch the magic happen!"},
    smell:{at:'smell',title:'Something stinks 👃',text:"{cat}'s owner smelled your **dirty litter** and dropped their price. Keep those litters clean!"},
    prep:{at:'prep',title:'Homework! 🏋️',text:"Being friendly with someone still in line makes them **practice at home**. Their cat checks in a stage or two ahead."},
    back:{at:'back',title:'Welcome back! 🔁',text:"{cat}'s owner loved it here and came back. Repeat cats learn way faster the second time."},
    golden:{at:'phone',title:'Secret advice ✨',text:"After all that friendly chatting, {cat}'s owner has a secret. Take the advice and {cat} graduates on the spot, then stays a while as a fast-learning **veteran**."},
    gift:{at:'phone',title:'Un cadeau! 🎁',text:"{cat}'s owner wants to give you a **grand gift**: more coins, treats and days. Say yes!"},
    missed:{title:'Too late ⏰',text:'An owner came to pick up their cat before it graduated. You lost a **star point**. Watch those deadlines!'},
    whisper:{at:'odds',tab:'cats',title:'Cat whisperer 🔮',text:'Now you see the real chance that each cat moves up. No more guessing… mostly.'},
    rushday:{at:'rushbtn',tab:'cats',title:'Rush day! ⚡',text:'Every 100 days a couple of cats get one **Rush** each, today only. It tries to jump them several stages at once. Feeling lucky?'},
    pros:{title:'Day 100! 🌟',text:'Your cats are **old pros** now and learn way faster. Look at you go.'}},
  /* still pictures on the treat rush and dog cards: [left caption, right caption, (dog) label, label] */
  pics:{rush:['Shoo! them before they get in','Or treat the ones that do'],dog:['It chases your cats','Floppy ears, dog nose = dog!','floppy ears','dog nose']},
  /* a card that waits for the player to act stays up after the moment is over, with one of these lines, until the player taps Got it */
  after:{treat:'Look at that happy face 😻 Confidence up!',mess:'Squeaky clean ✨ Now the cats can get back to learning.',lid:"Lid's up! {cat} is back in business 🚽",
    escape:'Gotcha! 🐾 {cat} is back inside. Keep an eye on that door.',escapeGone:"Too slow… {cat} got away 😿 The owner is NOT happy. Be quicker next time!"},
  skip:'Skip tutorial',next:'Next',ok:'Got it!',finish:"Let's go!"};

/* ===== CHARACTERS ===== */
const STARTERS=[{name:'Corner',color:'#a9adb3',stripe:'#5f646b',pers:'steady'},{name:'Panela',color:'#b07a45',stripe:'#7e5129',pers:'scaredy'}];
const NAMES=['Biscuit','Mochi','Shadow','Pepper','Nacho','Olive','Tofu','Gizmo','Luna','Chorizo','Waffles','Pixel','Mango','Bruno','Kiki','Sardine'];
const COATS=[['#e9b872','#c98a3e'],['#f5f1ea','#d9cfc0'],['#3a3440','#55505c'],['#8a8f98','#5c616a'],['#f0a04b','#c76f1c'],['#6b5a4a','#45392e'],['#d8c3a5','#a58b6a']];
/* client owners standing outside: [skin, shirt] */
const PEOPLE=[['#8d5a3b','#3f7cc4'],['#e7b994','#e0607e'],['#5c3a24','#f2b134'],['#c68a5e','#6a4fb3'],['#f1d0b5','#2f9e8f'],['#a86b45','#d9534f']];

/* ===== V2: Phill's characters (art in v2/img, rig pivots in v2/img/parts.json → RIG below) =====
   Each cat is one character with its own name and personality. One of each can be in play at a time (twins copy the look);
   when no free character fits a new client's personality, the one least in play repeats under another name (Phill 2026-11-30: no V1 drawings).
   dot = the cat's colour on its stall tag and the graduation wall. Names: Princess and Leek are Phill's; the rest are Claude's picks from NAMES.
   Tofu (cow) has no personality from Phill yet: Steady until he picks one. */
const CAST={
  princess:{name:'Princess',pers:'diva',dot:'#a9adb3'},
  leek:{name:'Leek',pers:'gremlin',dot:'#3b4a8c'},
  teal:{name:'Mochi',pers:'steady',dot:'#4fb3b0'},
  lavender:{name:'Luna',pers:'steady',dot:'#b49be0'},
  gremlin:{name:'Gizmo',pers:'gremlin',dot:'#8a8f98'},
  scaredy:{name:'Biscuit',pers:'scaredy',dot:'#7fa6e0'},
  cow:{name:'Tofu',pers:'steady',dot:'#3a3440'}};
/* Phill's clients: each holds their own cat. A free one first, else the one least in line (French owners too; no V1 drawings) */
const CLIENT_ART=['dave','blueshirt','cardigan'];
