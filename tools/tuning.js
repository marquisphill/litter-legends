#!/usr/bin/env node
/* Tuning sheet for Chat le Tub.
     node tools/tuning.js export [file.csv]   write every tunable number in js/config.js to a spreadsheet (CSV)
     node tools/tuning.js apply  file.csv     write the sheet's "New value" column back into js/config.js
   Rows are keyed by their place in config.js (e.g. CFG.secPerHour, PERS.gremlin.weight, UPS.bath.cost.2).
   Only numbers change; comments, text and layout of config.js stay as they are. */
const fs = require('fs'), path = require('path');
const CONFIG = path.join(__dirname, '..', 'v2', 'js', 'config.js'); // the game is V2 now (V1 at the root is frozen)
const NAMES = ['CFG', 'PERS', 'UPS', 'LITTER', 'DOG', 'SIGNS', 'REPLY', 'FRENCH', 'MSG_MIX', 'ADVICE_DAYS', 'CHAT', 'LINE_TALK', 'GOLD', 'MOOD', 'PREP', 'TWIN', 'TREAT_RUSH', 'LATE', 'ESCAPE', 'TIP_EVERY', 'TIP_SHOW', 'SFX_DUCK', 'WHISPER_MUSIC', 'SWEEP_VOL', 'GIFTTREAT_VOL', 'BUZZ_VOL', 'STAR_VOL', 'STAR_EQ', 'STALLUP', 'CELEB_RUNWAY', 'GRAD_COMBO', 'TUTORIAL', 'SPAM', 'WALKOUT', 'CALM', 'LEVELS', 'TREAT_SPAM'];
const load = src => new Function(src + '\nreturn {' + NAMES.join(',') + '};')();

/* [key, group, setting, unit, what it does] */
const P = [];
const add = (g, rows) => rows.forEach(r => P.push([r[0], g, r[1], r[2], r[3]]));
add('Time', [
  ['CFG.secPerHour', 'Seconds per game hour', 'real sec', '1 = a game day lasts 24 real seconds'],
  ['CFG.deadlineMin', 'Client deadline (shortest)', 'days', 'Days a new client gives you to train their cat'],
  ['CFG.deadlineMax', 'Client deadline (longest)', 'days', ''],
  ['TIP_EVERY.0', 'Time between client messages (min)', 'real sec', 'How often owners text or speak up on their own'],
  ['TIP_EVERY.1', 'Time between client messages (max)', 'real sec', ''],
  ['TIP_SHOW', 'Speech bubble / text stays up', 'real sec', ''],
  ['CFG.evtMinDays', 'Days between trouble (min)', 'days', 'Trouble = a lid left down or litter tracked on the floor'],
  ['CFG.evtMaxDays', 'Days between trouble (max)', 'days', ''],
  ['CFG.chaosEventDays', 'Trouble sooner with a Gremlin', 'days', 'Trouble comes this many days sooner while a Gremlin is enrolled'],
]);
add('Money', [
  ['CFG.startCoins', 'Starting coins', 'coins', ''],
  ['CFG.feeBase', 'Client fee: base', 'coins', 'A client pays base + per star × stars + random 0–spread'],
  ['CFG.feePerStar', 'Client fee: per star', 'coins', ''],
  ['CFG.feeSpread', 'Client fee: random spread', 'coins', ''],
  ['CFG.tipPerDay', 'Tip per day early', 'coins', 'Extra pay for each day left on the deadline at graduation'],
  ['CFG.tutorialPay', 'Pay for Corner / Panela', 'coins', 'The two practice cats'],
  ['CFG.treatCost', 'Treat price', 'coins', 'Also the shop price of a treat'],
]);
add('Stars', [
  ['CFG.starAt.0', 'Graduations for star 1', 'grads', 'Total graduations needed for each star'],
  ['CFG.starAt.1', 'Graduations for star 2', 'grads', ''],
  ['CFG.starAt.2', 'Graduations for star 3', 'grads', ''],
  ['CFG.starAt.3', 'Graduations for star 4', 'grads', ''],
  ['CFG.starAt.4', 'Graduations for star 5', 'grads', '5 stars = Litter Legend'],
  ['CFG.missedRepLoss', 'Star points lost: missed deadline', 'points', ''],
]);
add('Training', [
  ['CFG.growBase', 'Confidence gained per day', 'points/day', 'At stage 1; Advance odds = confidence % (so 100 = sure thing)'],
  ['CFG.stageSlow', 'Later stages slower by', '× per stage', 'Stage 7 learns 1 + 6 × this slower'],
  ['CFG.startComfort', 'Confidence at the start of a stage', 'points', ''],
  ['CFG.maxOdds', 'Best possible Advance chance', '0–1', ''],
  ['CFG.treatBoost', 'Confidence from a treat', 'points', ''],
  ['CFG.accidentLoss', 'Confidence lost on a failed Advance', 'points', ''],
  ['CFG.regressChance', 'Chance a failed Advance slips a stage', '0–1', ''],
  ['CFG.messyRegress', 'Slip-back chance while a stall is dirty or litter needs sweeping', '×', '1.4 = 40% more likely (0.35 → 0.49)'],
  ['CFG.slipBackComfort', 'Extra confidence after slipping back', 'points', ''],
  ['CFG.tutorialPerDay', 'Corner / Panela confidence per day', 'points/day', 'The practice cats learn a little every hour'],
]);
add('Trouble', [
  ['CFG.lidChance', 'Chance trouble is a lid left down', '0–1', 'Otherwise litter gets tracked on the floor'],
  ['CFG.litterPiles', 'Litter piles to sweep', 'piles', 'No cat improves until they are all swept'],
]);
add('Academy', [
  ['CFG.queueSize', 'Clients waiting outside', 'clients', ''],
  ['CFG.maxStalls', 'Most stalls in Level 1', 'stalls', 'Four stalls + 5 stars = Level 1 complete. Keep it equal to LEVELS.1.spots'],
  ['CFG.walkSpeed', 'Cat walking speed', '% floor/sec', ''],
  ['CFG.mobileYard', 'Academy width on phones', 'px', 'Bigger = bigger cats on phones (you swipe around it)'],
  ['CFG.camEase', 'Camera follow snappiness', '', 'Higher = the camera catches up faster'],
]);
for (const [k, n] of [['steady', 'Steady'], ['diva', 'Diva'], ['scaredy', 'Scaredy'], ['gremlin', 'Gremlin']]) {
  add('Personalities', [
    [`PERS.${k}.weight`, `${n}: how common`, 'weight', 'Bigger = more common (weights are compared to each other)'],
    [`PERS.${k}.fromStars`, `${n}: stars before it shows up`, 'stars', ''],
    [`PERS.${k}.grow`, `${n}: learning speed`, '×', ''],
    [`PERS.${k}.bias`, `${n}: looks readier (+) / more nervous (−)`, '', 'Fools the player: shifts the readiness signs'],
    [`PERS.${k}.noise`, `${n}: hard to read`, '0–1', 'Random wobble in the readiness signs'],
  ]);
}
add('Personalities', [
  ['PERS.gremlin.fee', 'Gremlin: extra pay', 'coins', ''],
  ['PERS.gremlin.days', 'Gremlin: shorter deadline', 'days', ''],
]);
add('Readiness signs', [
  ['SIGNS.tailSlow', 'Tail swing when nervous', 'sec', 'How the hidden readiness shows'],
  ['SIGNS.tailFast', 'Tail swing when ready', 'sec', ''],
  ['SIGNS.stallMin', 'Visits own stall when nervous', '0–1', 'Chance the next walk is to its own stall'],
  ['SIGNS.stallMax', 'Visits own stall when ready', '0–1', ''],
  ['SIGNS.stallLinger', 'Extra wait at its stall when ready', 'sec', ''],
  ['SIGNS.tenseBelow', 'Crouches with flat ears below', '0–1', 'Readiness level'],
  ['SIGNS.eagerAbove', 'Hops eagerly above', '0–1', 'Readiness level'],
]);
add('Shop', [
  ['UPS.bath.cost.0', 'New stall (3rd stall)', 'coins', 'The tutorial reward gives this one free if you have not bought it yet'],
  ['UPS.bath.cost.1', 'New stall (4th stall)', 'coins', ''],
  ['UPS.whisper.cost.0', 'Cat whisperer', 'coins', "Shows each cat's chance of moving up a stage"],
  ['UPS.whisper.days', 'Cat whisperer lasts', 'game days', 'Then it wears off and can be bought again (Phill, 2026-11-29)'],
  ['LEVELS.5.whisperDays', 'Level 5: the 100-coin whisperer lasts', 'game days', 'Phill'],
  ['UPS.sweep.cost.0', 'Sweep all, 1st (Level 5 shop)', 'coins', 'Cleans the floor litter and every dirty toilet at once (Phill, 2026-11-29)'], ['UPS.sweep.cost.1', 'Sweep all, 2nd (last)', 'coins', 'Two uses in all (Phill)'],
  ['LITTER.hintSec', 'Advance glows after a litter visit', 'real sec', 'Treats cost is CFG.treatCost'],
  ['LITTER.dirtyAfter', 'Visits before a litter is dirty', 'visits', ''],
  ['LITTER.dirtyGain', 'Dirty litter gives', 'share of gain', '0.5 = half the confidence (at least 1)'],
  ['LITTER.smellChance', 'Smell complaint chance per dirty stall', '0–1', 'Each new client: this × dirty stalls (they ask a lower price)'],
  ['LITTER.smellFeeCut', 'Smelly client lowers their price by', 'share of fee', "0.15 = 15% (Claude's pick)"],
  ['LITTER.cleanTaps', 'Taps to clean a dirty litter', 'taps', 'Free'],
  ['LITTER.gain.0', 'Confidence from one litter visit (min)', 'confidence', 'Always some'], ['LITTER.gain.1', 'Confidence from one litter visit (max)', 'confidence', ''],
  ['LITTER.showBias', 'How much personality bends the shown gain', '×', 'Diva shows ×(1 + this), Scaredy ×(1 − this)'],
  ['LITTER.showNoise', 'Gremlin: shown gain off by up to', '± share', '0.7 = ±70%'],
]);
add('Dogs in cat costumes', [
  ['DOG.chance', 'Chance a new client has a dog', '0–1', 'Dressed up as a cat (floppy ears, dog nose, tongue). One always comes while Corner or Panela are in'],
  ['DOG.stages', 'Stages a caught cat loses', 'stages', ''],
  ['DOG.scareMin', 'Cats it catches before leaving (min)', 'cats', 'Fewer if there are not that many cats'],
  ['DOG.scareMax', 'Cats it catches before leaving (max)', 'cats', ''],
  ['DOG.shooTaps', 'Shoo! taps to chase it out', 'taps', ''],
  ['DOG.speed', 'Chasing speed', '× walk', ''], ['DOG.runSpeed', 'Running-out speed', '× walk', ''],
  ['DOG.reach', 'How close it gets to catch a cat', '% floor width', ''],
  ['DOG.pauseSec', 'Stops after each catch', 'real sec', ''], ['DOG.flinchSec', 'Each Shoo! tap stops it for', 'real sec', ''],
  ['DOG.giveUpSec', 'Runs out anyway after', 'real sec', ''], ['DOG.reduceGapSec', 'Reduced motion: seconds between catches', 'real sec', ''],
]);
add('Chat replies', [
  ['CHAT.goodBase', 'Replies that fit at mood 0', 'replies', 'Of the 7 buttons. Fitting = base − perMood × mood'],
  ['CHAT.goodPerMood', 'Fewer fitting replies per mood point', 'per point', 'Happier owner: fewer fit. Grumpier: more'],
  ['CHAT.goodMin', 'Fitting replies at least', 'replies', ''], ['CHAT.goodMax', 'Fitting replies at most', 'replies', ''],
  ['CHAT.trickyGood', 'Fitting replies right before a reward', 'replies', 'And the owner uses a tricky line'],
  ['LINE_TALK.fromDay', 'Line clients text on their own from day', 'day', 'Before it, only owners of cats in the academy text you'],
  ['LINE_TALK.max', 'Line clients chatting at once (most)', 'clients', 'You can still text any line client yourself'],
  ['LINE_TALK.quietHours', 'Line chat goes quiet: they walk away after', 'game hours', 'No texts either way for this long'],
  ['LINE_TALK.walkSec', 'Slow walk away takes', 'real sec', 'Call them back any time before they are gone'],
  ['LINE_TALK.backSec', 'Called back: they wait', 'real sec', 'Text them and they stay; otherwise they leave for good'],
  ['LINE_TALK.gapDays', 'Days before another line client starts texting', 'days', ''],
  ['CHAT.noRepeat', 'Owner doesn\'t repeat their last', 'lines', ''],
  ['REPLY.hagglePct.0', 'Haggle: fee raise (min)', 'share', '0.1 = +10%'],
  ['REPLY.hagglePct.1', 'Haggle: fee raise (max)', 'share', ''],
  ['REPLY.squeezeAfter', 'Haggle: tries before deadline cuts', 'tries', ''],
  ['REPLY.squeezeChance', 'Haggle that doesn\'t fit: chance it cuts the deadline', '0–1', ''],
  ['REPLY.squeezeDays.0', 'Haggle: days cut (min)', 'days', ''], ['REPLY.squeezeDays.1', 'Haggle: days cut (max)', 'days', ''],
  ['REPLY.minDays', 'Haggle: deadline never below', 'days', ''],
  ['REPLY.warmDays.0', 'So excited: days added (min)', 'days', ''], ['REPLY.warmDays.1', 'So excited: days added (max)', 'days', ''],
  ['REPLY.bragStars', 'Brag: stars needed', 'stars', ''],
  ['REPLY.bragPct', 'Brag: fee raise per star', 'share', 'Enrolled owners only'],
  ['REPLY.dazzleGifts.0.0', 'Donation size A', 'treats', ''], ['REPLY.dazzleGifts.0.1', 'Donation size A: weight', 'weight', ''],
  ['REPLY.dazzleGifts.1.0', 'Donation size B', 'treats', ''], ['REPLY.dazzleGifts.1.1', 'Donation size B: weight', 'weight', ''],
  ['REPLY.dazzleGifts.2.0', 'Donation size C', 'treats', ''], ['REPLY.dazzleGifts.2.1', 'Donation size C: weight', 'weight', ''],
  ['ADVICE_DAYS', 'Taking advice: days added', 'days', 'Enrolled owners, once each'],
  ['MSG_MIX.advice', 'Owner messages: advice', 'weight', 'Mix of what owners say on their own'],
  ['MSG_MIX.praise', 'Owner messages: praise', 'weight', ''],
  ['MSG_MIX.complaint', 'Owner messages: complaint', 'weight', ''],
]);
add('French clients', [
  ['FRENCH.chance', 'Share of French clients', '0–1', ''],
  ['FRENCH.goodChance', 'Lost in translation works out well', '0–1', ''],
  ['FRENCH.goodFeePct.0', 'Good mix-up: fee raise (min)', 'share', ''], ['FRENCH.goodFeePct.1', 'Good mix-up: fee raise (max)', 'share', ''],
  ['FRENCH.badFeePct.0', 'Bad mix-up: fee cut (min)', 'share', ''], ['FRENCH.badFeePct.1', 'Bad mix-up: fee cut (max)', 'share', ''],
  ['FRENCH.goodDays.0', 'Good mix-up: days added (min)', 'days', ''], ['FRENCH.goodDays.1', 'Good mix-up: days added (max)', 'days', ''],
  ['FRENCH.badDays.0', 'Bad mix-up: days cut (min)', 'days', ''], ['FRENCH.badDays.1', 'Bad mix-up: days cut (max)', 'days', ''],
  ['FRENCH.goodTreats', 'Good mix-up: treats', 'treats', ''],
  ['FRENCH.feeBonus', 'French clients pay extra', 'coins', ''],
  ['FRENCH.giftChance', 'Chance of a grand gift', '0–1', 'Once per owner'],
  ['FRENCH.giftFeePct.0', 'Grand gift: fee raise (min)', 'share', ''], ['FRENCH.giftFeePct.1', 'Grand gift: fee raise (max)', 'share', ''],
  ['FRENCH.giftTreats.0', 'Grand gift: treats (min)', 'treats', ''], ['FRENCH.giftTreats.1', 'Grand gift: treats (max)', 'treats', ''],
  ['FRENCH.giftDays.0', 'Grand gift: days (min)', 'days', ''], ['FRENCH.giftDays.1', 'Grand gift: days (max)', 'days', ''],
]);
add('Golden advice', [
  ['GOLD.adviceLevelUp', 'Enrolled owner advice jumps a stage', '0–1', ''],
  ['GOLD.minMsgs', 'Fitting replies in a row before golden advice', 'replies', 'A reply that doesn\'t fit starts over'],
  ['GOLD.chance', 'Chance per fitting reply once unlocked', '0–1', ''],
  ['GOLD.stayDays.0', 'Stays on after golden grad (min)', 'days', ''], ['GOLD.stayDays.1', 'Stays on after golden grad (max)', 'days', ''],
  ['GOLD.feeKeep', 'Fee for the extra stay', 'share', 'Share of the old fee'],
  ['GOLD.veteranGrow', 'Veteran learning speed', '×', ''],
]);
add('Chat mood', [
  ['MOOD.min', 'Lowest mood', 'points', ''], ['MOOD.max', 'Highest mood', 'points', ''],
  ['MOOD.learn', 'Learning change per mood point', 'share', 'Happier owner = slower cat (0.08 → +5 mood = ×0.6)'],
  ['MOOD.payPerPoint', 'Graduation bonus per mood point', 'share of fee', 'Positive mood only'],
  ['MOOD.returnAt', 'Mood for an owner to come back', 'points', ''],
  ['MOOD.returnDays.0', 'Comes back after (min)', 'days', ''], ['MOOD.returnDays.1', 'Comes back after (max)', 'days', ''],
  ['MOOD.repeatGrow', 'Repeat cat learning speed', '×', ''],
  ['MOOD.repeatComfort', 'Repeat cat extra confidence per stage', 'points', ''],
  ['MOOD.carry', 'Mood a returning owner brings back', 'share', ''],
  ['MOOD.loyalFee', 'Returning owners pay more', 'share', ''],
  ['MOOD.complaint', 'Mood change: owner complains', 'points', ''],
  ['MOOD.praise', 'Mood change: owner praises', 'points', ''],
  ['MOOD.msgTilt', 'Mood tilts their messages', 'per point', 'Happy owners praise more, grumpy ones complain more'],
]);
for (const k of ['mid', 'welcome', 'hi', 'warm', 'warmAgain', 'warmMeh', 'joke', 'jokeBad', 'thanks', 'thankBad', 'takeAgain', 'soothed', 'brag', 'bragAgain', 'bragNo', 'bragMiss', 'haggleYes', 'haggleNo', 'squeeze', 'dazzleYes', 'dazzleNo', 'dazzleDone', 'about', 'aboutBad', 'mixGood', 'mixBad', 'gift'])
  add('Chat mood', [[`MOOD.react.${k}`, `Mood change: owner answers "${k}"`, 'points', k === 'mid' ? 'The safe reply' : '']]);
add('Home practice', [
  ['PREP.maxStages', 'Head start at full mood', 'stages', 'Client in line at mood +5 checks in this many stages ahead'],
  ['PREP.comfort', 'Extra confidence at full mood', 'points', ''],
]);
add('Twins', [
  ['TWIN.chance', 'New client is a twin', '0–1', ''], ['TWIN.fromDay', 'Twins can appear from day', 'day', ''],
  ['TWIN.feeBonus', 'Twin owners pay more', 'share', ''], ['TWIN.haggleBonus', 'Twin owners: a haggle that doesn\'t fit still works', '0–1', ''],
  ['TWIN.dazzleChance', 'Twin owners: donate even when Treats? doesn\'t fit', '0–1', ''], ['TWIN.talkChance', 'Next message is about the twin', '0–1', ''],
  ['TWIN.giftPct', 'Reunion gift: coins', 'share of fee', 'Each owner'],
  ['TWIN.giftTreats', 'Reunion gift: treats', 'treats', 'Each owner'], ['TWIN.giftDays', 'Reunion gift: days', 'days', 'Each owner'],
  ['TWIN.comfort', 'Reunited cat extra confidence', 'points', ''], ['TWIN.mood', 'Reunion mood boost', 'points', ''],
]);
add('Treat rush', [
  ['TREAT_RUSH.radius', 'Circle size', '% floor width', ''], ['TREAT_RUSH.speed', 'Other cats run at', '× walk', ''],
  ['TREAT_RUSH.demandSec', 'Seconds to give the treat', 'real sec', ''], ['TREAT_RUSH.sulkDays', 'Sulk lasts', 'days', ''],
  ['TREAT_RUSH.sulkGrow', 'Learning while sulking', '×', ''], ['TREAT_RUSH.holdSec', 'Treated cat stays put up to', 'real sec', ''],
]);
add('Sound', [
  ['GIFTTREAT_VOL', 'Owner gives treats volume', '0–1+', 'Other sound effects play at 0.6'],
  ['SWEEP_VOL', 'Broom sweep volume', '0–1', 'Other sound effects play at 0.6'],
  ['BUZZ_VOL', 'Phone buzz (upset owner text) volume', '0–1', 'Other sound effects play at 0.6'],
  ['STAR_VOL', 'Star sound volume', '0–1+', 'Other sound effects play at 0.6'],
  ['STAR_EQ.midHz', 'Star sound: mid boost centre', 'Hz', 'Done at playback; the file is untouched'], ['STAR_EQ.midDb', 'Star sound: mid boost', 'dB', ''], ['STAR_EQ.midQ', 'Star sound: mid boost width (Q)', 'Q', 'Lower = wider'],
  ['STAR_EQ.highHz', 'Star sound: high boost from', 'Hz', ''], ['STAR_EQ.highDb', 'Star sound: high boost', 'dB', ''],
  ['SFX_DUCK', 'Other sound effects during the star sound', '× volume', 'Turned down while the star sound plays'],
  ['WHISPER_MUSIC.fadeIn', 'Whisper theme fade in', 'seconds', 'Main theme crossfades to the whisper version when the Cat whisperer starts'],
  ['WHISPER_MUSIC.fadeOut', 'Whisper theme fade out', 'seconds', 'Back to the main theme when the Cat whisperer runs out'],
]);
add('Back-to-back graduations', [
  ['GRAD_COMBO.withinHours', 'Next graduate counts as back-to-back within', 'game hours', '2nd = phase 2 sound, 3rd = Friends Forever card'], ['GRAD_COMBO.trioSec', 'Friends Forever card stays up', 'sec', 'Before the sparkle flies to the 🎓 count'],
]);
add('New stall celebration', [
  ['STALLUP.delay', 'Shows up after the flush', 'ms', 'The stall pops on the floor first'], ['STALLUP.show', 'Stays up', 'ms', 'Taps close it after the runway; ✕ any time'],
  ['STALLUP.showReduce', 'Stays up with reduced motion', 'ms', ''],
  ['CELEB_RUNWAY.taps', 'Star / stall card: taps that do nothing first', 'taps', 'So mashing buttons does not close it; ✕ always closes'], ['CELEB_RUNWAY.sec', 'Star / stall card: taps do nothing for the first', 'sec', ''],
]);
add('Late game', [
  ['LATE.day', 'Cats become pros on day', 'day', ''], ['LATE.grow', 'Pro learning speed', '×', ''],
  ['LATE.rushEvery', 'Rush day every', 'days', ''], ['LATE.rushDays', 'Rush day lasts', 'days', ''],
  ['LATE.rushCats', 'Cats that get a Rush', 'cats', 'Picked at random, one Rush each'],
  ['LATE.rushSteps', 'Stages a Rush jumps', 'stages', ''], ['LATE.rushChance', 'Rush works', '0–1', ''],
  ['LATE.rushGap', 'Time between the jumps', 'ms', 'Just the animation'],
]);
add('Escapes', [
  ['ESCAPE.idleSec', 'Idle time before cats sneak out', 'real sec', ''],
  ['ESCAPE.fromDay', 'First day cats can sneak out', 'day', 'After the practice round (Claude\'s pick)'],
  ['ESCAPE.gap.0', 'Between escape attempts (min)', 'real sec', ''], ['ESCAPE.gap.1', 'Between escape attempts (max)', 'real sec', ''],
  ['ESCAPE.runSec', 'Time an escaping cat takes to get out the door', 'real sec', 'Phill, 2026-11-29'], ['ESCAPE.repLoss', 'Star points lost per escape', 'points', ''],
]);
add('Tutorial', [
  ['TUTORIAL.days.0', 'Free play before T3', 'game days', 'Claude\'s pick; T2 starts at the first practice graduate'],
  ['TUTORIAL.days.1', 'Free play before T4', 'game days', 'Claude\'s pick'], ['TUTORIAL.days.2', 'Free play before T5', 'game days', 'Claude\'s pick'],
  ['TUTORIAL.gapHours', 'Breather between tutorial cards (from T2)', 'game hours', 'Also after the first graduation before T2. Claude\'s pick'],
]);
add('Advance spam', [
  ['SPAM.presses', 'Presses that count as spam', 'presses', 'On one cat, within the window (Claude\'s pick)'], ['SPAM.windowSec', 'Spam window', 'real sec', 'Claude\'s pick'],
  ['SPAM.napBeforeDays', 'Nap lasts until', 'days before deadline', ''], ['SPAM.hardMult', 'Odds after the nap', '×', 'Claude\'s pick'],
  ['SPAM.runStars', 'Stars lost when it runs away', 'stars', ''], ['SPAM.practiceNapDays', 'Corner & Panela nap', 'days', 'Claude\'s pick'],
]);
add('Levels', [
  ['LEVELS.1.spots', 'Level 1: most stalls', 'stalls', 'Same as CFG.maxStalls'],
  ['LEVELS.2.spots', 'Level 2: toilets in all (open + locked)', 'toilets', '4 new (Phill, 2026-11-29)'], ['LEVELS.2.open', 'Level 2: toilets open at the start', 'toilets', 'Your 4 + 1 bonus (Phill)'],
  ['LEVELS.2.price', 'Level 2: unlocking a toilet costs', 'coins', "Claude's pick"],
  ['LEVELS.3.spots', 'Level 3: toilets in all', 'toilets', '2 new, locked (Phill)'], ['LEVELS.3.price', 'Level 3: unlocking a toilet costs', 'coins', "Claude's pick"],
  ['LEVELS.4.spots', 'Level 4: toilets in all', 'toilets', '1 new, locked (Phill)'], ['LEVELS.4.price', 'Level 4: unlocking a toilet costs', 'coins', "Claude's pick"],
  ['LEVELS.5.spots', 'Level 5: toilets in all', 'toilets', "1 new, locked: Claude's pick"],
  ['LEVELS.5.prices.whisper', 'Level 5: Cat whisperer price', 'coins', 'Phill'], ['LEVELS.5.prices.bath', 'Level 5: stall price', 'coins', 'Phill'],
]);
add('Empty academy', [
  ['WALKOUT.everyHours', 'A client walks away every', 'game hours', 'Only while no cat is in the academy'],
  ['WALKOUT.firstPairStars', 'Stars lost: first 2 walk away', 'stars', ''], ['WALKOUT.pairStars', 'Stars lost: every 2 after that', 'stars', 'Claude\'s pick'],
  ['WALKOUT.backPerDay', 'Clients coming back per day', 'clients', 'Once cats are in again'],
  ['CFG.skipArriveDays', 'Skipped tutorial: a new client every', 'days', 'The street starts empty (Phill)'],
  ['CFG.lineStart', 'Line size when you get started', 'clients', 'After the tutorial (or skip). Claude\'s pick'], ['CFG.lineGrowDays', 'Line grows by one client every', 'days', 'Up to the full line; until then taken clients aren\'t replaced right away. Claude\'s pick'],
  ['CALM.quietSec', 'No client message after a tutorial card for', 'seconds', 'Claude\'s pick'], ['CALM.days', 'Only nice client messages for up to', 'days after the tutorial', 'Or until the dirty litter and sweeping cards have shown. Claude\'s pick'],
  ['CALM.slow', 'Client messages that much rarer meanwhile', 'times', 'Claude\'s pick'],
  ['TREAT_SPAM.windowSec', 'Treats in a row: counts as again within', 'seconds', 'Same cat. Claude\'s pick'], ['TREAT_SPAM.mult', 'Treats in a row: each gives this share of the last', 'share', 'Claude\'s pick'],
  ['TREAT_SPAM.minShare', 'Treats in a row: never less than', 'share of a full treat', 'Claude\'s pick'],
]);

const get = (obj, key) => key.split('.').reduce((o, k) => {
  if (o == null) return undefined;
  if (Array.isArray(o) && !/^\d+$/.test(k)) return o.find(x => x && x.id === k);
  return o[k];
}, obj);

/* ---- CSV ---- */
const q = v => { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
function parseCSV(text) {
  text = text.replace(/^﻿/, ''); const rows = []; let row = [], f = '', inq = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inq) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else inq = false; } else f += ch; }
    else if (ch === '"') inq = true;
    else if (ch === ',' || ch === '\t') { row.push(f); f = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += ch;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

/* ---- find a number inside config.js by its key (skipping strings and comments) ---- */
function skip(src, i) { // past whitespace / comments
  for (;;) {
    while (/\s/.test(src[i])) i++;
    if (src.startsWith('//', i)) { i = src.indexOf('\n', i); if (i < 0) return src.length; continue; }
    if (src.startsWith('/*', i)) { i = src.indexOf('*/', i) + 2; continue; }
    return i;
  }
}
function scan(src, i, onTop) { // walks one {...} or [...] starting at i; onTop(pos) at each depth-1 token start; returns index after the close
  const open = src[i]; let depth = 0;
  for (let p = i; p < src.length; p++) {
    const ch = src[p];
    if (ch === '"' || ch === "'" || ch === '`') { const e = ch; p++; while (p < src.length && src[p] !== e) { if (src[p] === '\\') p++; p++; } continue; }
    if (src.startsWith('//', p)) { p = src.indexOf('\n', p); continue; }
    if (src.startsWith('/*', p)) { p = src.indexOf('*/', p) + 1; continue; }
    if (ch === '{' || ch === '[') { depth++; if (depth === 1) continue; }
    else if (ch === '}' || ch === ']') { depth--; if (depth === 0) return p + 1; }
    if (depth === 1 && onTop && onTop(p) === true) return -1;
  }
  throw new Error('unbalanced ' + open);
}
function locate(src, key) {
  const segs = key.split('.'), head = segs.shift();
  const m = new RegExp('\\bconst\\s+' + head + '\\s*=').exec(src); if (!m) throw new Error('no ' + head);
  let p = skip(src, m.index + m[0].length);
  for (const seg of segs) {
    const ch = src[p]; let found = -1;
    if (ch === '{') {
      let expectKey = true;
      scan(src, p, pos => {
        if (src[pos] === ',') { expectKey = true; return; }
        if (expectKey && /[A-Za-z_$]/.test(src[pos]) && (pos === p + 1 || /[\s,{]/.test(src[pos - 1]))) {
          const km = /^([A-Za-z_$][\w$]*)\s*:/.exec(src.slice(pos, pos + 60));
          if (km) { expectKey = false; if (km[1] === seg) { found = skip(src, pos + km[0].length); return true; } }
        }
      });
    } else if (ch === '[') {
      let idx = 0, start = skip(src, p + 1);
      const want = /^\d+$/.test(seg) ? +seg : null, elems = [start];
      scan(src, p, pos => { if (src[pos] === ',') elems.push(skip(src, pos + 1)); });
      if (want != null) found = elems[want];
      else found = elems.find(e => src[e] === '{' && new RegExp("^\\{\\s*id\\s*:\\s*['\"]" + seg + "['\"]").test(src.slice(e, e + 40)));
      if (found == null) found = -1;
    }
    if (found < 0) throw new Error(`can't find ${key} (at ${seg})`);
    p = found;
  }
  const nm = /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?/.exec(src.slice(p));
  if (!nm) throw new Error(`${key} is not a plain number in config.js`);
  return [p, p + nm[0].length];
}

/* ---- commands ---- */
const [cmd, file] = process.argv.slice(2);
const src = fs.readFileSync(CONFIG, 'utf8'), G = load(src);
if (cmd === 'export') {
  const out = ['Key,Group,Setting,Value,New value,Unit,What it does'];
  for (const [key, group, label, unit, what] of P) {
    const v = get(G, key); if (typeof v !== 'number') throw new Error(`${key} is ${v}`);
    locate(src, key); // make sure it can be written back
    out.push([key, group, label, v, '', unit, what].map(q).join(','));
  }
  const dest = file || path.join(__dirname, '..', 'tuning', 'parameters.csv');
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, '﻿' + out.join('\r\n') + '\r\n');
  console.log(`wrote ${P.length} settings to ${path.relative(process.cwd(), dest)}`);
} else if (cmd === 'apply') {
  if (!file) throw new Error('usage: node tools/tuning.js apply file.csv');
  const rows = parseCSV(fs.readFileSync(file, 'utf8')), head = rows.shift().map(h => h.trim().toLowerCase());
  const ki = head.indexOf('key'), vi = head.indexOf('value'), ni = head.indexOf('new value');
  if (ki < 0 || (vi < 0 && ni < 0)) throw new Error('the sheet needs a Key column and a Value or New value column');
  let s = src; const changes = [], skipped = [];
  for (const r of rows) {
    const key = (r[ki] || '').trim(); if (!key) continue;
    const raw = ((ni >= 0 && (r[ni] || '').trim()) || (vi >= 0 ? (r[vi] || '').trim() : '')).replace(/%$/, '');
    if (raw === '') continue;
    const v = Number(raw.replace(',', '.')); if (!isFinite(v)) { skipped.push(`${key}: "${raw}" is not a number`); continue; }
    const cur = get(load(s), key); if (cur === undefined) { skipped.push(`${key}: not in config.js`); continue; }
    if (cur === v) continue;
    const [a, b] = locate(s, key); s = s.slice(0, a) + String(v) + s.slice(b); changes.push(`${key}: ${cur} → ${v}`);
  }
  const after = load(s); // re-read to prove every change landed
  for (const c of changes) { const [key, , , v] = c.split(/: | → /); const got = get(after, key.trim()); if (got !== Number(c.split(' → ')[1])) throw new Error(`${key} did not apply`); }
  fs.writeFileSync(CONFIG, s);
  console.log(changes.length ? `changed ${changes.length} setting(s):\n  ` + changes.join('\n  ') : 'no changes');
  if (skipped.length) console.log('skipped:\n  ' + skipped.join('\n  '));
} else {
  console.log('usage: node tools/tuning.js export [file.csv] | apply file.csv');
}
