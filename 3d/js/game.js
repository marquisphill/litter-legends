/* Litter Legends — mechanics and saved state. No drawing here. */
const KEY='chat-le-tub-3d';
const rand=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
const uid=()=>Math.random().toString(36).slice(2,9);
const esc=v=>String(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
let S=null,flash=null;
const FX=[]; // short-lived effects for the renderer, e.g. {slot, text}
const GONE=[]; // cats whose owners just took them home (deadline passed): the renderer walks them out the door
const STARUP=[]; // the academy just earned a star (the number): the renderer celebrates it in the middle of the screen

const stars=()=>CFG.starAt.filter(t=>S.rep>=t).length;
/* tutorial stages T1–T5 (S.tut.stage): nothing shows up before its tutorial; 6 = done. Off, skipped or old saves: everything is on */
const tutDone=()=>!TUTORIAL.on||!S.tut||!!S.tut.off||(S.tut.stage||0)>5;
/* still learning: the tutorial just ended and its first-time cards for dirty litter and sweeping haven't all shown (CALM) */
const calm=()=>!tutDone()||(TUTORIAL.on&&!!S.tut&&!S.tut.off&&S.tut.doneDay!=null&&S.day<S.tut.doneDay+CALM.days&&!CALM.cards.filter(k=>SWEEP_ON||k!=='mess').every(k=>S.tut.seen&&S.tut.seen[k]));
/* how many clients the line can hold now: few as the player gets started, growing to CFG.queueSize (Phill: throttle) */
function lineCap(){const t=S.tut;if(!TUTORIAL.on||!t)return S.openDay!=null?Math.min(CFG.queueSize,CFG.lineStart+Math.floor((S.day-S.openDay)/CFG.lineGrowDays)):CFG.queueSize; // 3D: after the opening the line grows like the tutorial's throttle
  if(!tutDone())return CFG.lineStart;
  const base=t.doneDay!=null?t.doneDay:t.skipDay;if(base==null)return CFG.queueSize; // older saves: full line
  return Math.min(CFG.queueSize,CFG.lineStart+Math.floor((S.day-base)/CFG.lineGrowDays));}
const lineFull=()=>lineCap()>=CFG.queueSize; // ramp done: a client you take is replaced right away again
const tutAt=n=>tutDone()||(S.tut.stage||1)>=n;
/* 3D tutorial (TUT3, js/tut3d.js): S.t3.ph is the phase 1–5 while it runs, 6 = done. Off, skipped or a save from before it: everything is on */
const t3on=()=>TUT3.on&&!!S.t3&&!S.t3.off&&(S.t3.ph||1)<6;
const t3ph=()=>t3on()?(S.t3.ph||1):6;
const t3show=k=>!t3on()||!!(S.t3.show&&S.t3.show[k]); // a HUD piece the tutorial has revealed (cats, chat, door, nf, day, coins, stars, shop, stall, giant)
const t3cl=()=>t3show('client'); // a client cat has come into the academy: treats, escapes, dings and treat rushes can start (Phill 2026-12-03)
function t3reveal(...ks){if(!t3on())return;const sh=S.t3.show=S.t3.show||{};ks.forEach(k=>{sh[k]=true;});}
const napping=c=>c.napUntil!=null&&S.day<c.napUntil;
const odds=c=>Math.min(CFG.maxOdds,c.comfort/100)*(c.spammed&&!napping(c)?SPAM.hardMult:1);
/* lose stars (x can be .5): a whole star is the number of graduations your last star took */
function loseStars(x){const n=CFG.starAt.filter(t=>S.rep>=t).length;if(!n)return 0;const hi=CFG.starAt[n-1],lo=n>1?CFG.starAt[n-2]:0,pts=Math.ceil((hi-lo)*x);S.rep=Math.max(0,S.rep-pts);return pts;}
/* chat mood bends learning speed (grumpy owner = faster, smitten owner = slower); repeat academy cats learn much faster */
const learnMult=c=>(1-MOOD.learn*(c.mood||0))*((c.visits||1)>1?MOOD.repeatGrow:1);
const lateGame=()=>S.day>=LATE.day;
/* the practice part of the tutorial is running (js/tutorial.js) */
const tutPractice=()=>TUTORIAL.on&&!!S.tut&&!S.tut.off&&!S.tut.practiceDone; // from day 100 every cat is an old pro
const grow=c=>c.tutorial&&!c.orphan?CFG.tutorialPerDay:CFG.growBase/(1+c.stage*CFG.stageSlow)*PERS[c.pers].grow*(c.veteran?GOLD.veteranGrow:1)*learnMult(c)*(lateGame()?LATE.grow:1)*(c.sulkUntil>S.day?TREAT_RUSH.sulkGrow:1);
/* confidence a cat starts each stage with (repeat cats start higher) */
const baseComfort=c=>CFG.startComfort+((c.visits||1)>1?MOOD.repeatComfort:0);
function moodShift(o,d){if(!o||!d)return 0;const b=o.mood||0;o.mood=Math.max(MOOD.min,Math.min(MOOD.max,b+d));return o.mood-b;}
const daysLeft=c=>c.due==null?null:c.due-S.day;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const log=m=>{S.log.unshift(m);S.log=S.log.slice(0,8)};

function newCat(o,tutorial){const visits=o.visits||1;return{id:uid(),name:o.name,color:o.color,stripe:o.stripe,pers:o.pers,char:o.char,stage:0,
  comfort:CFG.startComfort+(visits>1?MOOD.repeatComfort:0),visits,
  blocked:false,tutorial:!!tutorial,fee:o.fee||0,due:tutorial?null:S.day+o.days,start:S.day,cue:0};}
/* home practice: how far ahead a client's cat arrives, from how happy the chat in line left them */
function headStart(o){const p=Math.max(0,Math.min(1,(o.mood||0)/MOOD.max));return{p,stages:Math.floor(p*PREP.maxStages+1e-9),comfort:Math.round(p*PREP.comfort)};}
const feeFor=(pers,french)=>CFG.feeBase+stars()*CFG.feePerStar+rand(0,CFG.feeSpread)+(PERS[pers].fee||0)+(french?FRENCH.feeBonus:0);
const daysFor=pers=>Math.round(rand(CFG.deadlineMin,CFG.deadlineMax))-(PERS[pers].days||0);
/* a new client's cat: personalities by weight, once the academy has the stars for them */
function pickPers(){const st=stars(),opts=Object.entries(PERS).filter(([,p])=>st>=(p.fromStars||0)&&p.weight>0);
  let r=Math.random()*opts.reduce((t,[,p])=>t+p.weight,0);for(const[k,p]of opts){if((r-=p.weight)<0)return k;}return opts[0][0];}
/* ===== IDENTICAL TWINS: same personality + same coat ===== */
const lookOf=o=>o.pers+o.color+o.stripe+(o.dog?'dog':''); // V2: a character's coat colour is its own (CAST dot), so the look still tells twins apart
/* V2: Phill's characters in play (line + academy, practice cats too); a free one fits a new client by personality */
const castInPlay=()=>new Set(S.queue.concat(S.slots.map(s=>s.cat).filter(Boolean)).map(o=>o.char).filter(Boolean));
const freeCast=pers=>{const used=castInPlay();const f=Object.keys(CAST).filter(k=>CAST[k].pers===pers&&!used.has(k));return f.length?pick(f):null;};
/* only Phill's characters (Phill 2026-11-30: no V1 drawings): a free character with this personality, else the one of them least in play right now */
const inPlayCount=(k,f)=>S.queue.concat(S.slots.map(s=>s.cat).filter(Boolean)).filter(o=>o[f]===k).length;
const leastUsed=(keys,f)=>{const n=keys.map(k=>inPlayCount(k,f)),m=Math.min(...n);return pick(keys.filter((k,i)=>n[i]===m));};
const castFor=pers=>{const f=Object.keys(CAST).filter(k=>CAST[k].pers===pers);return leastUsed(f.length?f:Object.keys(CAST),'char');};
const freeClientArt=()=>leastUsed(CLIENT_ART,'who'); // one of Phill's three clients: a free one, else the one least in line
const castNames=()=>new Set(Object.values(CAST).map(c=>c.name)); // a character's name is only ever that character's: V1-drawn cats never borrow it
/* every client cat on screen: waiting in line, or enrolled (not the starter cats, not mid-ceremony) */
/* line clients who started texting the player on their own (still in line) */
const lineTalkers=()=>S.queue.filter(q=>q.lineTalk);
/* may this line client text the player on their own right now? (one already chatting may go on; a new one waits its turn) */
function lineMayTalk(o){if(!S.queue.includes(o))return true;if(S.day<LINE_TALK.fromDay||o.leaveSec!=null||o.backSec!=null)return false;if(o.lineTalk)return true;
  return lineTalkers().length<LINE_TALK.max&&(S.lineTalkDay==null||S.day-S.lineTalkDay>=LINE_TALK.gapDays);}
const nowH=()=>S.day*24+S.hour;
/* a line client stopped texting (LINE_TALK.quietHours with nothing either way): they start walking away, which frees their spot */
function lineQuietTick(){if(!tutDone())return;for(const q of S.queue)if(q.lineTalk&&q.leaveSec==null&&nowH()-(q.talkH??nowH())>=LINE_TALK.quietHours){
  q.lineTalk=false;q.leaveSec=LINE_TALK.walkSec;log(LINE_TALK.leaveLog.replaceAll('{name}',q.name));}save();}
/* every real second (while the game runs): walkers get further away; a called-back client waits. Returns the clients who left */
function lineLeaveTick(){const gone=[];for(const q of[...S.queue]){
  if(q.backSec!=null){q.backSec--;if(q.backSec<=0){delete q.backSec;q.leaveSec=LINE_TALK.walkSec;q.final=true;}}
  else if(q.leaveSec!=null){q.leaveSec--;if(q.leaveSec<=0){S.queue.splice(S.queue.indexOf(q),1);gone.push(q);log(LINE_TALK.goneLog.replaceAll('{name}',q.name));}}}
  if(gone.length||S.queue.some(q=>q.leaveSec!=null||q.backSec!=null))save();return gone;}
/* call a walking-away client back (once): they wait LINE_TALK.backSec for a text */
function callBack(id){const q=S.queue.find(x=>x.id===id);if(!q||q.leaveSec==null||q.final)return null;delete q.leaveSec;q.backSec=LINE_TALK.backSec;q.talkH=nowH();
  log(LINE_TALK.backLog.replaceAll('{name}',q.name).replace('{s}',LINE_TALK.backSec));save();return q;}
/* the player texted a line client: the quiet clock restarts, and a called-back client stays */
function lineTexted(o){if(!S.queue.includes(o))return;o.talkH=nowH();delete o.backSec;}
/* a line client sends their first message on their own: their chat counts toward the limit */
function lineStart(o){if(S.queue.includes(o)&&!o.lineTalk){o.lineTalk=true;S.lineTalkDay=S.day;o.talkH=nowH();}}
const clientCats=()=>S.queue.concat(S.slots.map(s=>s.cat).filter(c=>c&&!c.tutorial&&!c.graduating));
function twinOf(o){if(!o||o.tutorial||o.reunited||o.dog)return null;const k=lookOf(o);return clientCats().find(x=>x!==o&&!x.reunited&&lookOf(x)===k)||null;}
/* the reunite option opens only once the player has seen BOTH owners bring up the lost twin in their chats
   (twinHeard: set when that owner's chat is on screen with a twin message in it, or when they answer about it) */
/* the player has seen this owner say their cat is looking for its twin: the cat glows soft red so it's easy to spot (Phill, 2026-11-29) */
const twinGlow=o=>!!o&&!!o.twinHeard&&!!twinOf(o);
const canReunite=o=>{const t=twinOf(o);return !!t&&!!o.twinHeard&&!!t.twinHeard;};
function twinLine(o){if(o.french){const[a,b]=pick(TWIN.fr);return[fill(a,o),fill(b,o)];}return[fill(pick(TWIN.lines),o),null];}
function newOffer(){
  /* a happy owner from before comes back with the same cat */
  const k=tutDone()?(S.alumni||[]).findIndex(a=>a.at<=S.day):-1;if(k>=0)return returningOffer(S.alumni.splice(k,1)[0]);
  const st=stars(),[skin,shirt]=pick(PEOPLE),here=clientCats();let[color,stripe]=pick(COATS);
  /* a dog in a cat costume (never a twin) */
  const practice=S.slots.some(s=>s.cat&&s.cat.tutorial&&!s.cat.orphan);let pers=pickPers(),twin=null;const dog=!practice&&tutDone()&&Math.random()<DOG.chance; // no dogs during practice: they start once Corner and Panela are done (Phill)
  const lonely=S.day>=TWIN.fromDay&&!dog&&tutAt(5)?here.filter(x=>!x.dog&&!x.reunited&&!twinOf(x)):[];
  if(lonely.length&&Math.random()<TWIN.chance){twin=pick(lonely);({color,stripe,pers}=twin);}
  else{const taken=new Set(here.map(lookOf));for(let n=0;n<20&&taken.has(pers+color+stripe);n++)[color,stripe]=pick(COATS);} // no look-alikes by accident
  const french=tutAt(5)&&Math.random()<FRENCH.chance,taken=castNames(),names0=(french?FRENCH.names:NAMES).filter(n=>(!twin||n!==twin.name)&&!taken.has(n)),names=names0.length?names0:NAMES;
  /* V2: a free Phill character with this personality (twins copy their twin's look; French owners and dogs keep the V1 drawings) */
  const fresh1=twin||dog?null:freeCast(pers),char=twin?twin.char:dog?null:fresh1||castFor(pers),who=freeClientArt();
  if(char&&!twin){color=CAST[char].dot;stripe=fresh1?CAST[char].dot:CAST[char].dot+'.'+uid();} // a second cat of the same character keeps its own look (never mistaken for a twin)
  const o={id:uid(),name:fresh1&&!french?CAST[char].name:pick(names),color,stripe,pers,days:daysFor(pers),skin,shirt,french,...(char?{char}:{}),...(who?{who}:{}),
    fee:Math.round(feeFor(pers,french)*(twin?1+TWIN.feeBonus:1)),...(dog?{dog:true}:{})};
  /* dirty litter: the more stalls need cleaning, the likelier a new client smells it and lowers their price (that's the only effect) */
  const dirty=dirtyStalls();if(dirty&&Math.random()<Math.min(1,dirty*LITTER.smellChance)){o.smelled=true;o.fee=Math.max(10,Math.round(o.fee*(1-LITTER.smellFeeCut)));}
  return o;}
/* stalls whose litter needs cleaning */
const dirtyStalls=()=>(S.roomDirty||[]).filter(Boolean).length; // 3D: dirty rooms (the name is kept so the smell/slip rules read the same)
const roomDirty=(stage)=>!!(S.roomDirty&&S.roomDirty[stage]);
/* one tap cleans a dirty room (Phill) */
function cleanRoom(stage){if(!roomDirty(stage))return false;S.roomDirty[stage]=0;log(`✨ Room ${stage+1} is clean.`);save();return true;}
function returningOffer(a){log(`🔁 ${a.name} is back! Repeat academy cats learn much faster.`);
  return{id:uid(),name:a.name,color:a.color,stripe:a.stripe,pers:a.pers,char:a.char,who:a.who,days:daysFor(a.pers),skin:a.skin,shirt:a.shirt,french:a.french,
    fee:Math.round(feeFor(a.pers,a.french)*(1+MOOD.loyalFee)),mood:a.mood,visits:a.visits,chat:a.chat,greet:true};}
/* owners who loved the academy come back later with the same cat */
function queueReturn(c){if(c.tutorial||c.staying||(c.mood||0)<MOOD.returnAt)return false;
  const chat=(c.chat||[]).slice(-12).map(m=>({from:m.from,text:m.text,tr:m.tr}));chat.push({from:'sys',text:'🔁 Back again'});
  (S.alumni=S.alumni||[]).push({name:c.name,color:c.color,stripe:c.stripe,pers:c.pers,char:c.char,who:c.who,skin:c.skin,shirt:c.shirt,french:c.french,
    mood:Math.round((c.mood||0)*MOOD.carry*2)/2,visits:(c.visits||1)+1,chat,at:S.day+Math.round(rand(...MOOD.returnDays))});return true;}
/* what the player sees: real odds, bent by personality, plus a little daily wobble */
function updateCue(c){c.jit=PERS[c.pers].noise?rand(-.25,.25):rand(-.05,.05);}
const readiness=c=>{const shown=odds(c)+PERS[c.pers].bias*.2+(c.jit||0);return Math.max(0,Math.min(1,(shown-.15)/.75));};
function fresh(){
  S={day:1,hour:8,coins:CFG.startCoins,rep:0,up:{bath:0,whisper:0},ups4:true,grads:[],event:null,won:false,slots:[],queue:[],alumni:[],
    log:[OPENING.welcome]};
  S.slots=[];STARTERS.forEach(t=>S.slots.push({cat:newCat({...t,char:castFor(t.pers)},true)}));
  S.dropNext=S.day+KITTEN.everyDays;S.giantPool=[];S.giantNext=S.day+GIANT.everyDays;S.giant=null;S.kittens=[];S.attendants=[];S.rooms=Array(ROOMS.count).fill(ROOMS.startStalls);S.roomDirty=Array(ROOMS.count).fill(0);fitRooms(); // 3D: one house per stage; the academy holds as many cats as the rooms have stalls
  S.tut={seen:{},stage:1};S.queue=[]; // 3D opening (Phill 2026-12-03): nobody outside until the first orphan graduates
  S.opened=false;S.dropNext=null;S.dropper={id:uid(),look:pick(KITTEN.people),kit:kittenOf({}),t:0,first:true}; // the first kitten is on its way (can't be turned away)
  S.nextEvt=S.day+Math.round(rand(CFG.evtMinDays,CFG.evtMaxDays));
  if(TUT3.on){S.t3={ph:1,seen:{},show:{},cg:0,elig:0,rels:[]};S.dropper=null;S.log=[TUT3.welcome];} // 3D tutorial: the first kittens come when a practice cat reaches stage 4
  S.slots.forEach(sl=>{if(sl.cat)updateCue(sl.cat);});return S;}

/* practice cats learn a little every hour, so the tutorial moves fast */
function hourTick(){const mess=S.event&&S.event.type==='litter';S.slots.forEach(sl=>{const c=sl.cat;if(!c||!c.tutorial||c.orphan||c.graduating||c.blocked||mess||napping(c))return;
  c.comfort=Math.min(100,c.comfort+grow(c)/24);updateCue(c);});return walkTick();}
/* the tutorial is over (or skipped, or off): everything in the game is on */

/* nobody in the academy: every half day a random client walks away; every pair costs stars; nobody left = game over */
function walkTick(){if(!tutDone()||S.over||!S.opened)return null; // 3D opening: no clients yet, so nobody walks off and no game over
  if(S.slots.some(s=>s.cat)){S.idleH=0;S.walked=0;return null;}
  if(!S.queue.length){if(!GAMEOVER_ON)return null;S.over=true;save();return{over:true};} // game over off: nobody left to walk off, so nothing happens
  S.idleH=(S.idleH||0)+1;if(S.idleH<WALKOUT.everyHours)return null;S.idleH=0;
  const o=S.queue.splice(Math.floor(Math.random()*S.queue.length),1)[0];S.walked=(S.walked||0)+1;log(WALKOUT.log.replaceAll('{name}',o.name));
  let lost=0,st=0;if(S.walked%2===0){st=S.walked===2?WALKOUT.firstPairStars:WALKOUT.pairStars;lost=loseStars(st);
    log(WALKOUT.loss.replace('{n}',S.walked).replace('{s}',st===.5?'half a':st===1?'a':st));}
  if(!S.queue.length&&GAMEOVER_ON)S.over=true;save();return{o,lost,st,over:!!S.over};}
function nextDay(){S.day++;if(S.whisperUntil===S.day)log('🔮 The Cat whisperer wore off. Buy it again in the shop to keep seeing the odds.');
  const mess=S.event&&S.event.type==='litter';
  S.slots.forEach((sl,i)=>{const c=sl.cat;if(!c||c.graduating)return;
    if(!c.blocked&&!mess&&(!c.tutorial||c.orphan)&&!napping(c)&&!c.stayAsk&&!c.orphanAsk)c.comfort=Math.min(100,c.comfort+grow(c));
    updateCue(c);
    if(c.due!=null&&S.day>c.due){S.rep=Math.max(0,S.rep-CFG.missedRepLoss);log(`⏰ ${c.name}'s owner picked them up unfinished.${CFG.missedRepLoss?` You lost ${CFG.missedRepLoss} star point${CFG.missedRepLoss>1?'s':''}.`:''}`);sl.cat=null;S.missed=(S.missed||0)+1;FX.push({slot:i,text:'⏰ −1 point',bad:true});GONE.push(c);giantWaits(c);}});
  const skipWait=S.tut&&S.tut.skipDay!=null&&TUTORIAL.on&&(S.day-S.tut.skipDay)%CFG.skipArriveDays!==0; // skipped the tutorial: a client every few days
  if(skipWait||!S.opened);else if(tutDone()?S.slots.some(s=>s.cat):tutAt(4))for(let k=0;k<WALKOUT.backPerDay&&S.queue.length<lineCap();k++)S.queue.push(newOffer()); // clients come back one a day once cats are in again (in the tutorial: from T4)
  if(S.day>=S.nextEvt){if(tutDone())disaster(); // the practice tutorial sets up its own trouble
    S.nextEvt=S.day+Math.round(rand(CFG.evtMinDays,CFG.evtMaxDays))-(S.slots.some(s=>s.cat&&PERS[s.cat.pers].chaos)?CFG.chaosEventDays:0);}
  kittenDay(); // 3D: kitten droppers, kittens growing up, released orphans coming back, attendants' focus ending
  save();}

/* returns what happened: 'up' | 'grad' | 'stay' (accident, same stage) | 'back' (accident, slipped a stage) */
const SPAM_LOG=new Map(); // Advance presses per cat (real time, not saved)
function spamCheck(c){const now=Date.now(),a=(SPAM_LOG.get(c.id)||[]).filter(t=>now-t<SPAM.windowSec*1000);a.push(now);SPAM_LOG.set(c.id,a);
  if(a.length<SPAM.presses)return null;SPAM_LOG.delete(c.id);const f=t=>t.replaceAll('{name}',c.name).replaceAll('{day}',c.napUntil);
  if(c.tutorial){c.napUntil=S.day+SPAM.practiceNapDays;log(f(SPAM.nap));save();return 'nap';}
  if(!c.spammed){c.spammed=true;const until=c.due-SPAM.napBeforeDays;if(until>S.day){c.napUntil=until;log(f(SPAM.nap));save();return 'nap';}log(f(SPAM.noNap));save();return 'grumpy';}
  return 'runaway';}
function runAway(i){const c=S.slots[i].cat;S.slots[i].cat=null;const pts=loseStars(SPAM.runStars);log(SPAM.run.replaceAll('{name}',c.name));FX.push({slot:i,text:'🏃 Ran away!',bad:true});save();return{runaway:true,c,pts};}
function advance(i){const c=S.slots[i]&&S.slots[i].cat;if(!c||c.blocked||c.graduating||c.stayAsk||c.orphanAsk||napping(c))return null;
  {const sp=spamCheck(c);if(sp==='runaway')return runAway(i);if(sp)return sp;}
  if(Math.random()<odds(c)){
    if(c.stage===6){graduate(i);return 'grad';}
    c.stage++;c.comfort=baseComfort(c);updateCue(c);log(`${c.name} nailed it. Now on: ${STAGES[c.stage].toLowerCase()}.`);
    flash={i,type:'yay',until:Date.now()+700};FX.push({slot:i,text:'Stage '+(c.stage+1)+'!'});save();return 'up';
  }else{let out='stay';c.comfort=Math.max(5,c.comfort-CFG.accidentLoss);
    let msg=`💦 ${c.name} wasn't ready yet.`;
    if((!c.tutorial||c.orphan)&&c.stage>0&&Math.random()<slipChance()){out='back';c.stage--;c.comfort=baseComfort(c)+CFG.slipBackComfort;msg+=` Back to: ${STAGES[c.stage].toLowerCase()}.`;}
    updateCue(c);log(msg);flash={i,type:'oops',until:Date.now()+700};FX.push({slot:i,text:'Not yet',bad:true});save();return out;}}
/* chance a failed Advance slips a client's cat back a stage: higher while the academy is messy (a dirty stall or litter on the floor to sweep) */
/* the Cat whisperer lasts UPS.whisper.days game days after you buy it */
const whisperOn=()=>(S.whisperUntil||0)>S.day,whisperLeft=()=>Math.max(0,(S.whisperUntil||0)-S.day);
const messy=()=>SWEEP_ON&&!!(S.event&&S.event.type==='litter'); // 3D: a dirty room doesn't count (Phill's rule: the smell price is dirt's only effect)
const slipChance=()=>Math.min(1,CFG.regressChance*(messy()?CFG.messyRegress:1));
function graduate(i){const sl=S.slots[i],c=sl.cat,before=stars();let pay,tip=0,bonus=0;
  if(c.orphan){S.grads.unshift({name:c.name,color:c.color,days:S.day-c.start,pay:0});log(`🎓 ${c.name} the orphan graduated! Keep them as an attendant or release them.`);
    c.graduating=true;flash={i,type:'yay',until:Date.now()+700};FX.push({slot:i,text:'🎓 Graduated!'});save();return;} // orphans: only the attendant / release choice (Phill)
  if(c.tutorial)pay=CFG.tutorialPay;else{tip=Math.max(0,daysLeft(c))*CFG.tipPerDay;bonus=Math.round(c.fee*MOOD.payPerPoint*Math.max(0,c.mood||0));pay=c.fee+tip+bonus;}
  if(c.tutorial)S.tutGrads=(S.tutGrads||0)+1;
  else if(t3on()){S.t3.cg=(S.t3.cg||0)+1;t3reveal('coins','stars');} // 3D tutorial: client graduations move it on (phase 4, then the giant)
  S.coins+=pay;if(!c.tutorial)S.rep++;S.grads.unshift({name:c.name,color:c.color,days:S.day-c.start,pay});
  const extra=[tip&&`a ${tip}-coin tip`,bonus&&`a ${bonus}-coin happy-owner bonus`].filter(Boolean).join(' and ');
  log(`🎓 ${c.name} graduated in ${S.day-c.start} days! +${pay} coins${extra?` (including ${extra})`:''}${c.tutorial?'':' and a star point'}.`); // 3D (Phill 2026-12-03): stars come from client cats only
  if(queueReturn(c)){c.willReturn=true;log(`💌 ${c.name}'s owner loved it here. They'll be back with ${c.name} in a few days.`);}
  if(stars()>before){log(`⭐ Your academy is now ${stars()} star${stars()>1?'s':''}. Clients will pay more.`);STARUP.push(stars());}
  if(stars()>=5&&!S.won){S.won=true;log('🏆 Five stars. You are a Litter Legend.');}
  checkLevel();
  c.graduating=true; // the renderer plays the ceremony, then calls releaseGraduate()
  flash={i,type:'yay',until:Date.now()+700};FX.push({slot:i,text:'+'+pay+' coins'});save();}
/* returns 'levelup' when this release finishes the tutorial (both starter cats graduated): a free extra stall */
function releaseGraduate(id){const sl=S.slots.find(s=>s.cat&&s.cat.id===id);if(!sl)return null;
  if(sl.cat.staying)return askStay(sl.cat);
  if(sl.cat.orphan){Object.assign(sl.cat,{graduating:false,glowing:false,orphanAsk:true}); // waits for Keep / Release
    if(t3on()){S.t3.elig=(S.t3.elig||0)+1;if(S.t3.elig===1)sl.cat.keepOnly=true;} // 3D tutorial (Phill): the first orphan can only be kept; Release unlocks with the next one
    save();return null;}
  sl.cat=null;
  if((S.tutGrads||0)>=STARTERS.length&&!S.tutorialReward){S.tutorialReward=true;S.rooms[0]++;fitRooms(); // 3D: the free stall goes in Room 1, where every cat starts
    log('⬆ Corner and Panela both graduated. You earned a free extra stall in Room 1.');save();return 'levelup';}
  save();return null;}
/* expel a cat / cancel its owner's contract: both simply leave (no pay, no penalty) */
function expel(id){const sl=S.slots.find(s=>s.cat&&s.cat.id===id);if(!sl||sl.cat.graduating)return false;const c=sl.cat;sl.cat=null;
  log(`🚪 You cancelled ${c.name}'s contract. ${c.name} and their owner left.`);save();return c;}
/* a client cat slipped out the door while nobody was watching: the contract is over */
function escapeCat(id){const i=S.slots.findIndex(s=>s.cat&&s.cat.id===id),c=i>=0&&S.slots[i].cat;if(!c||c.tutorial||c.graduating)return null;
  S.slots[i].cat=null;S.rep=Math.max(0,S.rep-ESCAPE.repLoss);
  log(`🐾 ${c.name} escaped while nobody was watching!${ESCAPE.repLoss?` You lost ${ESCAPE.repLoss} star point${ESCAPE.repLoss>1?'s':''}.`:''}`);
  FX.push({slot:i,text:'🐾 Escaped!',bad:true});save();return c;}
/* treat rush: a cat that made it into the circle and got no treat sulks (slips a stage, learns slower for a while) */
function treatTantrum(id){const c=S.slots.map(s=>s.cat).find(x=>x&&x.id===id);if(!c||c.graduating)return null;
  const back=c.stage>0;if(back)c.stage--;c.comfort=baseComfort(c);c.sulkUntil=S.day+TREAT_RUSH.sulkDays;updateCue(c);
  log(`😾 ${c.name} wanted a treat too and didn't get one${back?`: back to ${STAGES[c.stage].toLowerCase()}`:''}. Harder to train for ${TREAT_RUSH.sulkDays} days.`);save();return{back,c};}
/* golden graduation: the cat graduates now, then its owner asks you to keep it longer (as a fast-learning veteran) */
function goldenGraduate(id){const i=S.slots.findIndex(s=>s.cat&&s.cat.id===id);if(i<0)return false;const c=S.slots[i].cat;
  c.staying=true;c.goldenOffer=false;graduate(i);return true;}
/* after the ceremony the owner asks to leave the cat longer; you can say yes (it stays as a veteran) or no (the owner picks it up) */
function askStay(c){const days=Math.round(rand(...GOLD.stayDays));Object.assign(c,{graduating:false,staying:false,glowing:false,stayAsk:days,due:null});
  const[en,tr]=c.french?pick(GOLD.stayFr):[pick(GOLD.stay),null];const f=t=>t&&t.replaceAll('{name}',c.name).replaceAll('{days}',days);
  (c.chat=c.chat||[]).push({from:'owner',text:f(en),tr:f(tr)});save();return{stay:true,line:f(en),tr:f(tr),days};}
function stayYes(id){const c=S.slots.map(s=>s.cat).find(x=>x&&x.id===id);if(!c||!c.stayAsk)return null;c.chat.push({from:'me',text:STAY_ASK.meYes.replaceAll('{name}',c.name)});return reenroll(c,c.stayAsk);}
function stayNo(id){const i=S.slots.findIndex(s=>s.cat&&s.cat.id===id),c=i>=0&&S.slots[i].cat;if(!c||!c.stayAsk)return null;
  const[en,tr]=c.french?pick(STAY_ASK.ownerNoFr):[pick(STAY_ASK.ownerNo),null];const f=t=>t&&t.replaceAll('{name}',c.name);
  c.chat.push({from:'me',text:STAY_ASK.meNo},{from:'owner',text:f(en),tr:f(tr)});S.slots[i].cat=null;log(`👋 You said no. ${c.name}'s owner picked them up.`);save();return{c,line:f(en)};}
function reenroll(c,d){const days=d||Math.round(rand(...GOLD.stayDays));Object.assign(c,{graduating:false,staying:false,glowing:false,stayAsk:null,stage:0,comfort:baseComfort(c),
  start:S.day,due:S.day+days,fee:Math.round(c.fee*GOLD.feeKeep),veteran:true,stays:(c.stays||0)+1,pos:0,neg:0,golden:false});updateCue(c);
  log(`🏠 ${c.name} is staying ${days} more days as a veteran (learns ${GOLD.veteranGrow}× faster).`);save();return{stay:true,days};}
/* ⚡ Rush day: every 100 days a couple of cats (picked at random when the day starts) get one Rush each, for that day only.
   A Rush has a chance to push the cat several stages in rapid succession */
const rushStart=()=>{const k=Math.floor(S.day/LATE.rushEvery)*LATE.rushEvery;return k>=LATE.rushEvery&&S.day-k<LATE.rushDays?k:null;}; // the day this Rush window opened, or null
function rushOffer(){const k=rushStart();if(k==null)return null;
  if(!S.rushOffer||S.rushOffer.day!==k){const pool=S.slots.map(s=>s.cat).filter(c=>c&&!c.graduating),ids=[];
    while(ids.length<LATE.rushCats&&pool.length)ids.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0].id);
    S.rushOffer={day:k,ids,used:[]};save();}
  return S.rushOffer;}
function canRush(c){const o=rushOffer();return !!(o&&c&&o.ids.includes(c.id)&&!o.used.includes(c.id)&&!c.graduating&&!c.blocked);}
function rushTry(i){const c=S.slots[i]&&S.slots[i].cat;if(!canRush(c))return null;S.rushOffer.used.push(c.id);
  const ok=Math.random()<LATE.rushChance;if(!ok)log(`⚡ ${c.name} couldn't keep up with the rush.`);save();return ok;}
/* one stage of a successful rush: 'up', or 'grad' when it was already on the last stage */
function rushStep(i){const c=S.slots[i]&&S.slots[i].cat;if(!c||c.graduating)return null;if(c.stage===6){graduate(i);return 'grad';}
  c.stage++;c.comfort=baseComfort(c);updateCue(c);log(`⚡ Rush! ${c.name} is on: ${STAGES[c.stage].toLowerCase()}.`);save();return 'up';}
/* uses a donated treat from the stash if there is one, otherwise buys one */
function treat(i){const c=S.slots[i]&&S.slots[i].cat;if(!c||c.graduating||napping(c))return; // no treats for a napping cat (Phill)
  if(S.treats>0)S.treats--;else if(S.coins>=CFG.treatCost)S.coins-=CFG.treatCost;else return;
  const now=Date.now(),again=c.treatT&&now-c.treatT<TREAT_SPAM.windowSec*1000;c.treatN=again?(c.treatN||0)+1:0;c.treatT=now; // treats in a row give less (TREAT_SPAM)
  const share=Math.max(TREAT_SPAM.minShare,Math.pow(TREAT_SPAM.mult,c.treatN));
  c.comfort=Math.min(100,c.comfort+CFG.treatBoost*share);updateCue(c);log(`${c.name} got a treat and perked up${share<1?' a little':''}.`);save();return share;}
/* a client's cat needs a spot: as many as the rooms have stalls (orphans don't count) */
const clientsIn=()=>S.slots.filter(s=>s.cat&&!s.cat.orphan).length;
const freeSlot=()=>clientsIn()<roomTotal()?S.slots.findIndex(s=>!s.cat):-1;
function orphanSlot(){let i=S.slots.findIndex(s=>!s.cat);if(i<0){S.slots.push({cat:null});i=S.slots.length-1;}return i;}
function accept(id){const k=S.queue.findIndex(o=>o.id===id),i=freeSlot();if(k<0||i<0)return -1;
  const o=S.queue.splice(k,1)[0],c=newCat(o,false);updateCue(c);S.slots[i].cat=c;if(tutAt(4)&&lineFull()&&S.opened)S.queue.push(newOffer());t3reveal('day','client','treats','shop','coins'); // 3D tutorial: the first client cat brings treats (Phill) and the shop; the first client is the only one until their cat graduates // T2–T3 bring clients one at a time
  /* the owner's chat (and mood) follows the cat into the academy */
  Object.assign(c,{chat:o.chat||[],french:o.french,skin:o.skin,shirt:o.shirt,who:o.who,happy:o.happy,pos:o.pos||0,neg:o.neg||0,gifted:o.gifted,
    mood:o.mood||0,twinHeard:o.twinHeard,reunited:o.reunited});
  if(o.released)Object.assign(c,{human:true,released:true,ownerName:o.ownerName,ownerChar:o.ownerChar}); // a released orphan's little human
  c.no=S.contractNo=(S.contractNo||40)+1; // V2: contract number on the cat card's strip (the demo's "Contract #041")
  log(`${c.name} (${PERS[c.pers].name}) checked in. Due in ${o.days} days for ${o.fee} coins.`);
  /* the owner practiced at home: the cat starts ahead */
  const h=headStart(o);if(h.stages||h.comfort){c.stage=Math.min(5,h.stages);c.comfort=Math.min(100,c.comfort+h.comfort);updateCue(c);c.practiced=h;
    log(`🏋️ ${c.name} practiced at home${h.stages?` and starts on stage ${c.stage+1}`:''} (+${h.comfort} confidence).`);}
  save();return i;}
/* replying to a client in line: returns the owner's answer and what changed */
const fill=(line,o)=>line.replaceAll('{name}',o.name).replaceAll('{fee}',o.fee).replaceAll('{days}',o.days);
/* a French client misreads the player's text: sometimes a windfall, sometimes a setback */
function frenchMix(o,forced){const good=forced!=null?forced:Math.random()<FRENCH.goodChance,[fr,en,eff]=pick(good?FR_LINES.mixGood:FR_LINES.mixBad);let n=0;
  if(eff==='fee')o.fee=Math.max(10,Math.round(o.fee*(good?1+rand(...FRENCH.goodFeePct):1-rand(...FRENCH.badFeePct))));
  else if(eff==='days')o.days=good?o.days+Math.round(rand(...FRENCH.goodDays)):Math.max(REPLY.minDays,o.days-Math.round(rand(...FRENCH.badDays)));
  else{n=FRENCH.goodTreats;S.treats=(S.treats||0)+n;}
  save();const f=t=>fill(t,o).replaceAll('{n}',n+(n===1?' friandise':' friandises'));
  return{line:f(fr),tr:fill(en,o).replaceAll('{n}',n+' treats'),ch:eff,mix:good?'good':'bad',n,key:good?'mixGood':'mixBad'};}
/* rare French grand gift: offered once per owner; nothing changes until the player accepts it */
/* anyone you can text: a client in line, or the owner of an enrolled cat (not your own starter cats) */
const who=id=>S.queue.find(q=>q.id===id)||S.slots.map(s=>s.cat).find(c=>c&&c.id===id&&!c.tutorial);
const enrolled=o=>!!(o&&o.due!=null);
const daysOf=o=>enrolled(o)?o.due-S.day:o.days;
/* golden advice unlocks after a long, friendly chat with an enrolled cat's owner */
function maybeGolden(o){if(!tutDone()||!enrolled(o)||o.golden||o.goldenOffer||o.graduating)return null;
  if((o.pos||0)<GOLD.minMsgs||Math.random()>=GOLD.chance)return null;
  o.goldenOffer=true;save();const f=t=>t&&t.replaceAll('{name}',o.name);if(o.french){const[a,b]=pick(GOLD.fr);return{line:f(a),tr:f(b)};}return{line:f(pick(GOLD.lines))};}
function maybeGift(o){if(!tutDone()||!o.french||o.gifted||o.giftOffer||Math.random()>=FRENCH.giftChance)return null;
  o.giftOffer={fee:Math.round(o.fee*rand(...FRENCH.giftFeePct)),treats:Math.round(rand(...FRENCH.giftTreats)),days:Math.round(rand(...FRENCH.giftDays))};save();
  const[a,b]=pick(FR_LINES.gift);return{line:fill(a,o),tr:fill(b,o),gift:true,ch:null};}
/* a cat finished in the litter: it really gains a little confidence; returns {real, shown}, where shown is the number the player
   sees, bent by personality (Diva bigger, Scaredy smaller, Gremlin random; never below 1) */
function litterDone(id,together=0){const sl=S.slots.find(s=>s.cat&&s.cat.id===id),c=sl&&sl.cat;if(!c||c.graduating)return null;
  /* 3D: a dirty room gives less; the room may get dirty when other cats were using its stalls at the same time (ROOMDIRT) */
  const st=c.stage|0,dirty=roomDirty(st),p=PERS[c.pers];
  if(!dirty&&together>0&&tutDone()&&t3ph()>=2&&Math.random()<together*ROOMDIRT.perCat){S.roomDirty[st]=1;log(`💩 Room ${st+1} got dirty: tap it clean.`);}
  const real=Math.max(1,Math.round(rand(...LITTER.gain)*1 /* 3D: a dirty room gives the full gain (price is dirt's only effect) */));c.comfort=Math.min(100,c.comfort+real);updateCue(c);
  let shown=real*(1+(p.bias||0)*LITTER.showBias);if(p.noise)shown*=rand(1-LITTER.showNoise,1+LITTER.showNoise);save();
  return{real,shown:Math.max(1,Math.round(shown)),dirty};}
/* taking a dog in a cat costume: it never gets a stall, it's loose in the academy (the renderer runs the chase) and its owner leaves */
function acceptDog(id){const k=S.queue.findIndex(o=>o.id===id);if(k<0||!S.queue[k].dog)return null;const o=S.queue.splice(k,1)[0];if(tutAt(4)&&lineFull()&&S.opened)S.queue.push(newOffer());
  log(`🐶 That was no cat! ${o.name} is a dog in a cat costume, and it's chasing your cats!`);save();return o;}
/* the dog caught a cat: it loses DOG.stages stages (back to the start at worst). Returns how many it lost */
function dogScare(id){const c=S.slots.map(s=>s.cat).find(x=>x&&x.id===id);if(!c||c.graduating)return null;const from=c.stage;
  c.stage=Math.max(0,c.stage-DOG.stages);if(c.stage<from)c.comfort=baseComfort(c)+CFG.slipBackComfort;updateCue(c);
  log(`😱 The dog caught ${c.name}!${c.stage<from?` Back to: ${STAGES[c.stage].toLowerCase()}.`:''}`);save();return from-c.stage;}
function acceptGift(id){const o=who(id);if(!o||!o.giftOffer)return null;const g=o.giftOffer;
  o.fee+=g.fee;if(enrolled(o))o.due+=g.days;else o.days+=g.days;S.treats=(S.treats||0)+g.treats;o.gifted=true;o.happy=true;delete o.giftOffer;moodShift(o,MOOD.react.gift);
  log(`🎁 ${o.name}'s owner gave a grand gift: +${g.fee} coins, +${g.treats} treats, +${g.days} days!`);save();return g;}
/* ===== CHAT PATHS: which replies fit what the owner just said (CHAT in config.js) ===== */
const KIND_CODE={H:'haggle',T:'dazzle',E:'warm',A:'about',B:'brag',J:'joke',K:'thank',S:'hi',X:'take'};
/* the owner message the player is answering: their latest one */
const ctxMsg=o=>[...(o.chat||[])].reverse().find(x=>x.from==='owner');
/* a reply can only fit when it's possible: treats once per owner, bragging needs the stars */
const canFit=(o,k)=>k==='dazzle'?!o.donated:k==='brag'?stars()>=REPLY.bragStars:true;
const fitCodes=(o,codes)=>[...codes].map(c=>KIND_CODE[c]).filter(k=>k&&canFit(o,k));
function fitNow(o){const m=ctxMsg(o);let codes;
  if(o.upset&&!(m&&m.kind==='complaint'))codes=CHAT.fits.complaint;
  else if(!m)codes=CHAT.fits.start;
  else if(m.fit)codes=m.fit;
  else codes=CHAT.fits[m.twin?'twin':m.golden?'golden':m.back?'back':m.gift?'gift':m.kind]||CHAT.fits.any;
  const f=fitCodes(o,codes);
  if(twinOf(o)&&!f.includes('about'))f.push('about'); // a twin's owner always wants to talk about their cat (and the lost twin)
  return f;}
/* how many of the 7 reply buttons fit the owner's next line: fewer the happier they are, more the grumpier */
const goodCount=o=>Math.max(CHAT.goodMin,Math.min(CHAT.goodMax,Math.round(CHAT.goodBase-CHAT.goodPerMood*(o.mood||0))));
/* is a reward one fitting reply away? Then the owner's next line is a tricky one */
function rewardNext(o){const m=o.mood||0;
  if(enrolled(o)&&tutDone()&&!o.golden&&!o.goldenOffer&&!o.graduating&&(o.pos||0)>=GOLD.minMsgs-1)return true;
  if(m<MOOD.returnAt&&m+1>=MOOD.returnAt)return true;
  if(!enrolled(o)&&headStart({mood:Math.min(MOOD.max,m+1)}).stages>headStart(o).stages)return true;
  return false;}
/* the owner's next line: one whose fitting replies number about goodCount (tricky ones right before a reward) */
function nextPrompt(o){const tricky=rewardNext(o),want=tricky?Math.min(goodCount(o),CHAT.trickyGood):goodCount(o);
  const choose=seen=>{let best=[],bs=1e9;CHAT.prompts.forEach((p,i)=>{if((o.french&&!p.fr)||seen.includes(i)||(p.sorry&&(o.mood||0)>=0))return;const n=fitCodes(o,p.fit).length;if(!n)return;
    const sc=Math.abs(n-want)*2+(!!p.tricky!==tricky?1:0);if(sc<bs){bs=sc;best=[i];}else if(sc===bs)best.push(i);});return best;};
  let best=choose(o.seenP||[]);if(!best.length){o.seenP=[];best=choose([]);}if(!best.length)return null;
  const i=pick(best),p=CHAT.prompts[i];o.seenP=[...(o.seenP||[]),i].slice(-CHAT.noRepeat);
  return o.french?{line:fill(p.fr[0],o),tr:fill(p.fr[1],o),fit:p.fit,mid:p.mid}:{line:fill(p.t,o),fit:p.fit,mid:p.mid};}
/* the owner's own messages (advice, praise, complaints, twin talk) follow the same rule: pick the line or closer
   whose fitting replies number about goodCount (fewer right before a reward) */
function pickByFit(o,list){const want=rewardNext(o)?Math.min(goodCount(o),CHAT.trickyGood):goodCount(o);let best=[],bs=1e9;
  for(const p of list){if((o.french&&!p.fr)||(p.sorry&&(o.mood||0)>=0))continue;const n=fitCodes(o,p.fit).length;if(!n)continue;
    const sc=Math.abs(n-want);if(sc<bs){bs=sc;best=[p];}else if(sc===bs)best.push(p);}return best.length?pick(best):null;}
const txt=(o,p)=>o.french?[fill(p.fr[0],o),fill(p.fr[1],o)]:[fill(p.t,o),null];
/* returns {line,tr,fit}; base = [text, translation] for advice / twin talk */
function ownerMsg(o,kind,base){
  if(kind==='praise'||kind==='complaint'){const p=pickByFit(o,CHAT.own[kind]);if(!p)return null;const[a,b]=txt(o,p);return{line:a,tr:b,fit:p.fit};}
  const p=pickByFit(o,CHAT.own[kind+'End']);if(!p)return{line:base[0],tr:base[1]};const[a,b]=txt(o,p);
  return{line:base[0]+' '+a,tr:base[1]&&b?base[1]+' '+b:null,fit:p.fit+(kind==='advice'?'X':'')};}
/* a tip about the cat (what About and the owner's advice messages say) */
function tipMsg(o){const base=o.french?(([a,b])=>[fill(a,o),fill(b,o)])(pick((FR_TIPS[o.pers]||[]).concat(FR_TIPS.any))):[fill(pick((TIPS[o.pers]||[]).concat(TIPS.any)),o),null];
  return ownerMsg(o,'advice',base);}
function twinMsg(o){return ownerMsg(o,'twin',twinLine(o));}
/* what the safe reply is answering: the owner's latest message (an upset owner always gets an apology) */
function midContext(o){if(o.upset)return 'complaint';const m=ctxMsg(o);
  if(!m)return 'start';return m.twin?'twin':m.golden?'golden':m.back?'back':m.mid&&MID.me[m.mid]?m.mid:MID.me[m.kind]?m.kind:'any';}
const midSay=o=>{const c=midContext(o);return o.french?pick(MID.meFr[c]||MID.meFr.any):fill(pick(MID.me[c]||MID.me.any),o);};
/* what the player texts for a reply: some replies have lines that match what the owner said */
function playerLine(o,kind){const m=ctxMsg(o),mid=m&&m.mid,k=kind==='warm'&&enrolled(o)&&!(mid&&PLAYER_LINES['warm_'+mid])?'warmIn':kind;
  return fill(pick(PLAYER_LINES[k+'_'+mid]||PLAYER_LINES[k]),o);}
/* enrolled cats track a due day; reply logic works in "days left", so convert around it */
function reply(id,kind){const o=who(id);if(!o)return null;const en=enrolled(o);if(en)o.days=o.due-S.day;
  const r=replyCore(o,kind);if(en){o.due=S.day+o.days;delete o.days;}
  /* the owner's answer moves their mood (twin owners are too generous to mind haggling) */
  if(r&&r.key&&!(r.key==='haggleYes'&&twinOf(o)))r.md=moodShift(o,MOOD.react[r.key]||0);
  /* fitting replies in a row lead to golden advice; one that doesn't fit starts over */
  if(r&&r.fit===true)o.pos=(o.pos||0)+1;else if(r&&r.fit===false){o.pos=0;o.neg=(o.neg||0)+1;}
  /* then the owner says something new (unless their answer already is something to reply to) */
  if(r&&r.fit===true)r.golden=maybeGolden(o);
  if(r&&!r.golden&&!r.prompt)r.next=nextPrompt(o);
  save();return r;}
function replyCore(o,kind){o.h=o.h||0;let key,ch=null;const inLine=!enrolled(o),twin=twinOf(o); // in line: friendliness becomes home practice, not money or time
  const fr=k=>{const[a,b]=pick(FR_LINES[k]);return{line:fill(a,o),tr:fill(b,o)};};
  {const g=maybeGift(o);if(g)return{...g,prompt:true};}
  /* the safe reply: fits whatever they said, changes nothing, settles an upset owner */
  if(kind==='mid'){const c=midContext(o);o.upset=false;save();
    if(o.french){const[a,b]=pick(MID.ownerFr[c]||MID.ownerFr.any);return{line:fill(a,o),tr:fill(b,o),ch:c==='complaint'?'mood':null,key:'mid',fit:null};}
    return{line:fill(pick(MID.owner[c]||MID.owner.any),o),ch:c==='complaint'?'mood':null,key:'mid',fit:null};}
  /* taking advice (the tip button) always fits */
  if(kind==='take'){let lvl=false;o.upset=false;
    if(enrolled(o)&&!o.graduating&&o.stage<6&&Math.random()<GOLD.adviceLevelUp){o.stage++;o.comfort=baseComfort(o);updateCue(o);lvl=true;
      log(`💡 ${o.name}'s owner's advice worked: ${o.name} jumped to ${STAGES[o.stage].toLowerCase()}!`);}
    if(lvl){const r=o.french?fr('thanks'):{line:fill(pick(OWNER_LINES.thanks),o)};if(!o.advised){o.advised=true;o.happy=true;o.days+=ADVICE_DAYS;return{...r,ch:'days',lvl,key:'thanks',fit:true};}return{...r,ch:null,lvl,key:'takeAgain',fit:true};}
    if(!o.advised&&inLine){o.advised=true;o.happy=true;save();return{...prepLine('thanks',o),ch:'prep',key:'thanks',fit:true};}
    if(!o.advised){o.advised=true;o.happy=true;o.days+=ADVICE_DAYS;save();const r=o.french?fr('thanks'):{line:fill(pick(OWNER_LINES.thanks),o)};return{...r,ch:'days',key:'thanks',fit:true};}
    save();return o.french?{...fr('soothed'),key:'takeAgain',fit:true}:{line:fill(pick(OWNER_LINES.soothed),o),ch:null,key:'takeAgain',fit:true};}
  const m=ctxMsg(o),mid=m&&m.mid;let fit=fitNow(o).includes(kind);
  /* twins' owners are generous: they may go along with a haggle or a treat request anyway */
  if(!fit&&twin&&kind==='haggle'&&Math.random()<TWIN.haggleBonus)fit=true;
  if(!fit&&twin&&kind==='dazzle'&&!o.donated&&Math.random()<TWIN.dazzleChance)fit=true;
  /* a French owner misreads a reply that doesn't fit: lost in translation */
  if(o.french&&!fit)return{...frenchMix(o),fit:false};
  if(fit&&o.upset){o.upset=false;o.happy=true;save();const r=o.french?fr('soothed'):{line:fill(pick(OWNER_LINES.soothed),o)};return{...r,ch:'mood',key:'soothed',fit:true};}
  if(kind==='haggle'){o.h++;
    if(fit){o.fee=Math.round(o.fee*(1+rand(...REPLY.hagglePct)));key='haggleYes';ch='fee';}
    else if(!twin&&o.h>REPLY.squeezeAfter&&Math.random()<REPLY.squeezeChance&&o.days>REPLY.minDays){
      o.days=Math.max(REPLY.minDays,o.days-Math.round(rand(...REPLY.squeezeDays)));key='squeeze';ch='days';}
    else key='haggleNo';}
  else if(kind==='warm'){if(!fit)key='warmMeh';else if(!o.warmed){o.happy=true;o.warmed=true;if(inLine){save();return{...prepLine('warm',o),ch:'prep',key:'warm',fit};}
      o.days+=Math.round(rand(...REPLY.warmDays));key='warm';ch='days';}else key='warmAgain';}
  else if(kind==='brag'){if(!fit)key=stars()<REPLY.bragStars?'bragNo':'bragMiss';else if(!o.bragged){o.bragged=true;if(inLine){save();return{...prepLine('brag',o),ch:'prep',key:'brag',fit};}
      o.fee=Math.round(o.fee*(1+REPLY.bragPct*stars()));key='brag';ch='fee';}else key='bragAgain';}
  else if(kind==='joke'){if(fit){o.happy=true;key='joke';}else key='jokeBad';}
  else if(kind==='hi'){o.happy=o.happy||Math.random()<.5;key='hi';}
  else if(kind==='thank'){if(fit){o.happy=true;key='welcome';}else key='thankBad';}
  else if(kind==='dazzle'){if(!fit)key=o.donated?'dazzleDone':'dazzleNo';else{let r=Math.random(),n=1;
      for(const[t,w]of REPLY.dazzleGifts){if(r<w){n=t;break;}r-=w;}S.treats=(S.treats||0)+n;o.donated=true;save();
      if(o.french){const[fr,en]=pick(FR_LINES.dazzleYes);return{line:fill(fr,o).replaceAll('{n}',n+(n===1?' friandise':' friandises')),tr:fill(en,o).replaceAll('{n}',n+(n===1?' treat':' treats')),ch:'treats',n,key:'dazzleYes',fit};}
      return{line:fill(pick(OWNER_LINES.dazzleYes),o).replaceAll('{n}',n+(n===1?' treat':' treats')),ch:'treats',n,key:'dazzleYes',fit};}}
  else if(kind==='about'){if(!fit)key='aboutBad';else{save();
    /* a twin's owner can't stop talking about the lost twin */
    if(twin){o.twinHeard=true;const t=twinMsg(o);return{line:t.line,tr:t.tr,msgFit:t.fit,ch:null,key:'about',twin:true,fit,prompt:true};}
    /* a tip about the cat: the owner's answer is advice, which is the next thing to reply to */
    const t=tipMsg(o);return{line:t.line,tr:t.tr,msgFit:t.fit,ch:null,key:'about',kind:'advice',fit,prompt:true};}}
  save();if(o.french&&FR_LINES[key]){const[fr,en]=pick(FR_LINES[key]);return{line:fill(fr,o),tr:fill(en,o),ch,key,fit};}
  return{line:fill(pick(OWNER_LINES[key+'_'+mid]||OWNER_LINES[key]),o),ch,key,fit};}
/* what an owner in line says when a friendly reply makes them want to practice at home */
function prepLine(k,o){if(o.french){const[a,b]=pick(PREP.fr[k]);return{line:fill(a,o),tr:fill(b,o)};}return{line:fill(pick(PREP.lines[k]),o)};}
/* reunite two identical cats: both owners are overjoyed and generous. Returns the gifts, or null */
function reunite(id){const a=who(id),b=twinOf(a);if(!a||!b||!canReunite(a))return null;let coins=0,treats=0;
  for(const o of[a,b]){coins+=Math.round(o.fee*TWIN.giftPct);treats+=TWIN.giftTreats;
    if(enrolled(o)){o.due+=TWIN.giftDays;o.comfort=Math.min(100,o.comfort+TWIN.comfort);updateCue(o);}else o.days+=TWIN.giftDays;
    o.reunited=true;o.happy=true;o.upset=false;moodShift(o,TWIN.mood);
    /* each owner's thread shows the reunion and what they gave you */
    const tw=o===a?b:a,c=Math.round(o.fee*TWIN.giftPct);(o.chat=o.chat||[]).push({from:'sys',text:`💞 ${o.name} and ${tw.name} reunited`,gotTitle:'Reunion gifts',
      got:[['🪙',`+${c} coins`],['🐟',`+${TWIN.giftTreats} treat${TWIN.giftTreats===1?'':'s'}`],['⏳',`+${TWIN.giftDays} day${TWIN.giftDays===1?'':'s'}`]].concat(enrolled(o)&&TWIN.comfort?[['💪',`+${TWIN.comfort} confidence`]]:[])});}
  S.coins+=coins;S.treats=(S.treats||0)+treats;
  log(`💞 ${a.name} and ${b.name} are reunited! Their owners gave ${coins} coins, ${treats} treats and ${TWIN.giftDays} extra days each.`);save();
  return{a,b,coins,treats,days:TWIN.giftDays};}
function sendAway(id){const k=S.queue.findIndex(o=>o.id===id);if(k<0)return;const o=S.queue.splice(k,1)[0];if(tutAt(4)&&lineFull()&&S.opened)S.queue.push(newOffer());
  log(`You passed on ${o.name}. Someone new got in line.`);save();}
function liftLid(i){const c=S.slots[i]&&S.slots[i].cat;if(!c)return;c.blocked=false;log(`You lifted the lid. ${c.name} is back to business.`);save();}
/* tapping a dirty litter: LITTER.cleanTaps taps clean it (free). Returns taps left (0 = clean now), or -1 if it wasn't dirty */
function scrubLitter(i){const sl=S.slots[i];if(!sl||(sl.uses||0)<LITTER.dirtyAfter)return -1;sl.scrub=(sl.scrub||0)+1;
  if(sl.scrub>=LITTER.cleanTaps){sl.uses=0;sl.scrub=0;log('✨ Fresh litter in that stall.');save();return 0;}save();return LITTER.cleanTaps-sl.scrub;}
function sweep(k){if(!S.event||!S.event.spots)return;S.event.spots.splice(k,1);if(!S.event.spots.length){S.event=null;log('All swept up.');}save();}
function disaster(){const lidable=S.slots.map(s=>s.cat).filter(c=>c&&c.stage>=3&&!c.blocked&&!c.graduating);
  if(lidable.length&&Math.random()<CFG.lidChance){const c=pick(lidable);
    c.blocked=true;log(`🚽 Someone left the lid down. ${c.name} is stuck and losing days.`);}
  else if(!S.event&&SWEEP_ON){S.event={type:'litter',spots:Array.from({length:CFG.litterPiles},()=>({x:rand(12,88),y:rand(22,58)}))};
    log('🧹 Litter got tracked across the floor. No cat improves until you sweep up every pile.');}}
/* ===== LEVELS (LEVELS in config.js) ===== */
const LAST_LEVEL=LEVELS.length-1;
const lvl=()=>S.level||1;
const levelInfo=(n=lvl())=>LEVELS[Math.min(n,LAST_LEVEL)];
/* 3D: the academy holds as many cats as all seven rooms have stalls; each academy spot (S.slots) is a place for one cat */
const roomTotal=()=>(S.rooms||[]).reduce((a,b)=>a+b,0);
const stallCap=()=>S.slots.length; // academy spots drawn (room stalls + orphans, who wander in without taking a client's spot)
function fitRooms(){while(S.slots.length<roomTotal())S.slots.push({cat:null});}
/* add a stall to a room (0 = Room 1), bought inside the room view */
function buyRoomStall(stage){if(!S.rooms||S.rooms[stage]==null||S.coins<ROOMS.stallPrice)return false;
  S.coins-=ROOMS.stallPrice;S.rooms[stage]++;fitRooms();log(`🚽 New stall in Room ${stage+1}: ${S.rooms[stage]} stalls there now.`);save();return true;}
/* dings (Phill, 2026-12-01): a cat that finds its room full loses one. It has DING.max at each stage; losing the last drops it a stage.
   They come back in full when its stage changes (c.dingStage remembers the stage they were counted at) */
const dingsLeft=c=>DING.max-(c.dingStage===c.stage?c.dings||0:0);
function dingCat(c){if(!t3cl())return 'wait'; // 3D tutorial: no dings before the first client cat is in (the cat just waits its turn)
  if(c.dingStage!==c.stage){c.dingStage=c.stage;c.dings=0;}c.dings++;
  if(c.dings<DING.max){save();return 'ding';}
  c.dings=0; // Phill: at stage 1 the 3rd ding will turn it into a kitten (next feature); until then it stays on stage 1 with fresh dings
  if(c.tutorial&&!c.orphan){log(`🔔 ${c.name} found Room ${c.stage+1} full three times.`);save();return 'max';}
  if(c.stage===0)return toKitten(c)?'kitten':'max'; // Phill: a stage-1 cat's 3rd ding turns it into a kitten
  c.stage--;c.dingStage=c.stage;c.comfort=baseComfort(c);updateCue(c);
  log(`🔔 ${c.name} found the room full three times. Back to: ${STAGES[c.stage].toLowerCase()}.`);save();return 'back';}
/* the price of a shop item right now; null = sold out / already owned; undefined = not in the shop in this level */
function upPrice(u){if(u.fromLevel&&lvl()<u.fromLevel)return undefined;
  if(u.id==='sweep'&&!SWEEP_ON)return undefined; // sweeping hidden (SWEEP_ON in config.js)
  if(u.id==='bath'&&S.slots.length>=stallCap())return null;
  const L=levelInfo(),cheap=(L.prices||{})[u.id];
  if(u.id==='whisper')return whisperOn()?null:cheap!=null?cheap:u.cost[0]; // lasts UPS.whisper.days, then you can buy it again
  if(cheap!=null)return cheap; // Level 5 prices replace the old ones
  if(u.id==='bath'&&L.price!=null)return L.price; // unlocking a level's locked toilet
  const l=u.repeat?0:S.up[u.id]||0;return l<u.cost.length?u.cost[l]:null;}
/* Sweep all (Level 5 shop): clears the floor litter and every dirty toilet (messy() is above) */
function sweepAll(){if(!messy())return false;if(S.event&&S.event.type==='litter')S.event=null;S.slots.forEach(s=>{if((s.uses||0)>=LITTER.dirtyAfter){s.uses=0;s.scrub=0;}});
  log('🧹 Swept all: the floor and every toilet are clean.');return true;}
/* returns true if bought. Repeat items (treats) never sell out */
function buy(id){const u=UPS.find(x=>x.id===id);if(!u)return false;const price=upPrice(u);if(u.soon||price==null||S.coins<price)return false;
  if(id==='sweep'&&!messy())return false;
  S.coins-=price;if(id==='treats'){S.treats=(S.treats||0)+1;save();return true;}
  S.up[id]=(S.up[id]||0)+1;
  if(id==='sweep'){sweepAll();save();return true;}
  if(id==='whisper'){const d=levelInfo().whisperDays||u.days;S.whisperUntil=S.day+d;log(`🔮 Bought the Cat whisperer: you see the real odds for ${d} days.`);save();return true;}
  if(id==='bath')S.slots.push({cat:null});log(id==='bath'&&lvl()>1?'🔓 You unlocked a toilet.':`Bought ${u.name}.`);checkLevel();save();return true;}
/* Level 1 is done with four stalls and a 5-star academy; Levels 2 to 5 when every locked toilet is unlocked */
const levelDone=()=>lvl()===1?S.slots.length>=CFG.maxStalls&&stars()>=5:lvl()<=LAST_LEVEL&&S.slots.length>=stallCap();
function checkLevel(){return false; // 3D: no levels (Phill, 2026-12-01: you keep taking clients, raising kittens and getting attendants, up to a limit still to come)
  if(lvl()>LAST_LEVEL||!(lvl()===1&&S.level1||levelDone()))return false;
  if(lvl()===1&&!S.level1){S.level1=S.day;log('🏁 Level 1 complete! Four stalls and a 5-star academy.');}
  if(lvl()>1)log(`🏁 Level ${lvl()} complete! Every toilet is unlocked.`);
  startLevel(lvl()+1);return true;}
/* a new level starts: its open toilets come in empty, the rest are locked; past the last level the game says more is coming */
function startLevel(n){const from=S.slots.length;S.level=n;
  if(n>LAST_LEVEL){log(`🏁 Level ${n} coming soon!`);STARUP.push({level:n,from,got:0});save();return;}
  const L=levelInfo(n);while(S.slots.length<(L.open||0))S.slots.push({cat:null});const got=S.slots.length-from,locked=L.spots-S.slots.length;
  log(`⬆ Welcome to Level ${n}!`+(got?` A bonus toilet: ${S.slots.length} open.`:'')+(locked?` ${locked} locked toilet${locked>1?'s':''} to unlock in the shop.`:'')+(L.prices?' New items in the shop.':''));
  STARUP.push({level:n,from,got,locked,open:S.slots.length});save();}

/* load saved game or start fresh */
try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){S=null}
if(!S||!S.slots||!S.queue)fresh();
S.slots.forEach(s=>{if(s.cat&&s.cat.graduating){if(s.cat.staying)askStay(s.cat);else s.cat=null;}}); // finish any ceremony cut off by a reload (a golden cat that was staying stays)
/* saves from before the four upgrades: Auto-flush, "Better litter" and stalls past four are gone, and their coins come back */
if(!S.ups4){const was={flush:[120],litter:[80,200],bath:[150,350,600,900,1300,1800]},paid=(k,from)=>was[k].slice(from,S.up[k]||0).reduce((a,b)=>a+b,0);
  let back=paid('flush',0)+paid('litter',0);
  while(S.slots.length>CFG.maxStalls){const k=S.slots.findIndex(s=>!s.cat);if(k<0)break;S.slots.splice(k,1);}
  const extra=S.slots.splice(CFG.maxStalls).map(s=>s.cat).filter(Boolean);
  if((S.up.bath||0)>2){back+=paid('bath',2);S.up.bath=2;}
  S.up={bath:S.up.bath||0,whisper:S.up.whisper||0};if(back)S.coins+=back;S.ups4=true;
  log(`🛠 The shop now has three upgrades: Treats, New stall (up to four) and Cat whisperer.${back?` You got ${back} coins back for upgrades that are gone.`:''}`
    +(extra.length?` ${extra.map(c=>c.name).join(' and ')} went home (only four stalls now).`:''));save();}
if(!SWEEP_ON&&S.event&&S.event.type==='litter')S.event=null; // sweeping hidden (SWEEP_ON): litter left on the floor in a save is gone
if(!S.tut)S.tut={seen:{},off:true}; // saves from before the tutorial: no tutorial
else if(S.tut.step!=null)S.tut={seen:{}}; // the first tutorial (one card after another) was in progress: start the new one
else if(S.tut.done)S.tut={seen:{},practiceDone:true}; // finished or skipped the first tutorial: first-time cards from here on
if(S.up&&S.up.whisper&&S.whisperUntil==null)S.whisperUntil=S.day+UPS.find(u=>u.id==='whisper').days; // saves from before the whisperer ran out: it lasts its full time from now
if(S.tut&&S.tut.stage==null)S.tut.stage=S.tut.practiceDone||S.tut.off?6:1; // saves from before T1–T5: finished practice = done
/* saves from before "only Phill's characters": every cat and client gets one (twins, by their shared look, get the same character) */
{const by={},all=S.queue.concat(S.slots.map(s=>s.cat).filter(Boolean),S.alumni||[]);let ch=false;
  all.forEach(o=>{if(!o.char&&!o.dog){const k=lookOf(o);o.char=by[k]||(by[k]=castFor(o.pers));ch=true;}});
  S.queue.concat(S.alumni||[]).forEach(o=>{if(!o.who){o.who=freeClientArt();ch=true;}});if(ch)save();}
if(!S.roomDirty){S.roomDirty=Array(ROOMS.count).fill(0);S.slots.forEach(s=>{s.uses=0;s.scrub=0;});save();} // 3D: dirty rooms replace dirty stalls
if(!S.rooms){S.rooms=Array(ROOMS.count).fill(ROOMS.startStalls);const extra=S.slots.length-roomTotal();if(extra>0)S.rooms[0]+=extra;fitRooms();save();} // saves from before the rooms: extra spots go in Room 1
checkLevel();

/* ===== 3D: KITTENS, ORPHANS, ATTENDANTS (Phill, 2026-12-01; numbers in KITTEN / ATTEND in config.js) ===== */
function kittenOf(o){return{id:uid(),name:o.name||pick(NAMES),char:o.char||castFor('steady'),coat:o.coat||pick(KITTEN.coats),born:S.day,grows:S.day+KITTEN.growDays,from:o.from||'drop'};} // a function, so fresh() can use it before this line runs
/* a kitten dropper walks up to the front gate every KITTEN.everyDays days; you can turn KITTEN.turnAways away in any KITTEN.perDays days */
const turnsLeft=()=>Math.max(0,KITTEN.turnAways-(S.turned||[]).filter(d=>d>S.day-KITTEN.perDays).length);
function dropCheck(){if(!S.opened||S.dropper||S.day<(S.dropNext||0))return false; // 3D opening: no drop-offs until the first orphan graduates
  S.dropper={id:uid(),look:pick(KITTEN.people),kit:kittenOf({}),t:0};S.dropNext=S.day+KITTEN.everyDays;save();return true;}
function dropArrive(){const d=S.dropper;if(!d)return null;S.dropper=null;(S.kittens=S.kittens||[]).push(d.kit);
  const more=(d.more||[]).map(k=>{S.kittens.push(k);return k.name;}); // the tutorial's first drop-off brings more than one (TUT3.firstKits)
  if(d.tut&&S.t3)S.t3.kitsIn=true;
  log(more.length?`🐣 Someone left ${[d.kit.name,...more].join(' and ')} at the front gate.`:`🐣 Someone left a kitten, ${d.kit.name}, at the front gate.`);save();return d.kit;}
function dropTurnAway(){if(!S.dropper||S.dropper.first||!turnsLeft())return false;S.dropper=null; // the first kitten can't be turned away
  (S.turned=S.turned||[]).push(S.day);
  S.turned=S.turned.filter(d=>d>S.day-KITTEN.perDays);log('🙅 You turned a kitten dropper away.');save();return true;}
/* a cat on stage 1 runs out of dings: it's a kitten again. A client's owner leaves (for now) and its deadline is gone (Phill) */
function toKitten(c){const i=S.slots.findIndex(s=>s.cat===c);if(i<0)return false;S.slots[i].cat=null;
  (S.kittens=S.kittens||[]).push(kittenOf({name:c.name,char:c.char,coat:c.coat,from:'ding'}));
  log(c.orphan?`🐣 ${c.name} found Room 1 full three times and is a kitten again.`:`🐣 ${c.name} found Room 1 full three times and turned into a kitten. Their owner left; ${c.name} stays with you.`);save();return true;}
/* kittens grow up into orphans: no deadline, no owner; they wander in until a stall in their room is free */
function growKittens(){const k=S.kittens||[],grown=k.filter(x=>S.day>=x.grows);if(!grown.length)return [];
  S.kittens=k.filter(x=>S.day<x.grows);
  return grown.map(x=>{const c=newCat({name:x.name,char:x.char,pers:KITTEN.pers,color:CAST[x.char]?CAST[x.char].dot:'#ccc',stripe:'orphan.'+x.id},true);
    Object.assign(c,{orphan:true,kitId:x.id,coat:x.coat||pick(KITTEN.coats)});updateCue(c);S.slots[orphanSlot()].cat=c;log(`🐈 ${c.name} grew up! An orphan now, training in the rooms with no deadline.`);return c;});}
/* a graduated orphan: keep as an attendant, or release (they come back as a client with a little human) */
function keepAttendant(id){const i=S.slots.findIndex(s=>s.cat&&s.cat.id===id),c=i>=0&&S.slots[i].cat;if(!c||!c.orphanAsk)return null;S.slots[i].cat=null;
  const a={id:c.id,name:c.name,char:c.char,coat:c.coat,focus:null,until:0,last:-99};(S.attendants=S.attendants||[]).push(a);
  log(`🧹 ${c.name} is an attendant now. Open a room and send them there to boost the cats in it.`);if(t3on())t3Kept();else openUp();save();return a;}
function releaseOrphan(id){const i=S.slots.findIndex(s=>s.cat&&s.cat.id===id),c=i>=0&&S.slots[i].cat;if(!c||!c.orphanAsk||(c.keepOnly&&t3on()))return null;S.slots[i].cat=null;
  (S.released=S.released||[]).push({name:c.name,char:c.char,coat:c.coat,at:S.day+KITTEN.releaseBackDays});
  if(t3on())(S.t3.rels=S.t3.rels||[]).push({name:c.name,char:c.char,coat:c.coat,day:S.day}); // the tutorial's first giant is a cat you released
  log(`👋 ${c.name} went out into the world. They'll be back with a human of their own.`);if(!t3on())openUp();save();return c;}
/* 3D opening (Phill 2026-12-03): the first orphan's Keep / Release opens the academy: clients start lining up and drop-offs start */
function openUp(){if(S.opened)return false;S.opened=true;S.openDay=S.day;S.dropNext=S.day+KITTEN.everyDays;
  for(let k=0;k<lineCap();k++)S.queue.push(newOffer());log(OPENING.open);return true;}
/* ===== 3D TUTORIAL: what moves it from phase to phase (TUT3; the tips and the HUD are in js/tut3d.js) ===== */
function t3Kittens(){S.dropper={id:uid(),look:pick(KITTEN.people),kit:kittenOf({}),t:0,first:true,tut:true, // can't be turned away, like the first one before
  more:Array.from({length:Math.max(0,TUT3.firstKits-1)},()=>kittenOf({}))};}
/* a plain client (no dog, no French owner, no twin) for the tutorial's first contract */
function t3Client(){let o=newOffer();for(let n=0;n<30&&(o.dog||o.french||twinOf(o)||o.released||o.visits>1);n++)o=newOffer();delete o.dog;delete o.greet;o.french=false;S.queue.push(o);return o;}
/* the first orphan was kept: phase 3, one client comes (no texts, no more clients, no drop-offs until their cat graduates) */
function t3Kept(){if(!t3on()||S.t3.ph!==2)return false;S.t3.ph=3;t3reveal('chat','door','nf');t3Client();log('🚶 Your first client is at the gate.');return true;}
/* checked every tick (and by tests): returns the new phase when it changes */
function t3Step(){if(!t3on())return null;const t=S.t3;
  if(!(t.show||{}).client&&(t.ph>=4||t.cg||S.slots.some(x=>x.cat&&!x.cat.tutorial&&!x.cat.orphan)))t3reveal('client','treats','shop','coins','day'); // saves from before treats waited for the first client cat
  if(t.ph>=4&&!(t.show||{}).whisper)t3reveal('whisper');
  if(t.ph===1){const hi=Math.max(-1,...S.slots.map(s=>s.cat&&s.cat.tutorial&&!s.cat.orphan?s.cat.stage|0:-1));
    if(hi>=TUT3.kitsAt){t.ph=2;t3reveal('cats');t3Kittens();for(let k=0;k<hi&&k<ROOMS.count;k++)S.roomDirty[k]=1; // Phill: the rooms the practice cats used all get dirty
      log('💩 The rooms your cats have used got dirty.');save();return 2;}}
  if(t.ph===3){if(t.cg>=1){t.ph=4;t3reveal('shop','whisper','stall','coins','stars','day');openUp();save();return 4;} // clients line up, drop-offs start, the shop opens
    if(!S.queue.length&&!S.slots.some(s=>s.cat&&!s.cat.tutorial)){t3Client();save();}} // the first client was sent away (or ran off): another one comes
  if(t.ph===4&&(t.cg||0)>=TUT3.giantAfter&&!S.giant){t.ph=5;t3reveal('giant');t3Giant();save();return 5;}
  return null;}
/* phase 5: the first giant is a cat you released a while ago (Phill). Never released one: a cat that missed its deadline, else a stray */
function t3Giant(){const t=S.t3,inLine=new Set(S.queue.filter(o=>o.released).map(o=>o.ownerName)),r=(t.rels||[]).find(x=>!inLine.has(x.name));let cat;
  if(r){const k=(S.released||[]).findIndex(x=>x.name===r.name);if(k>=0)S.released.splice(k,1); // it comes back big instead of with a human
    cat={id:uid(),name:r.name,char:r.char,coat:r.coat,orphan:true,pers:'steady',stage:0};}
  else if((S.giantPool||[]).length){cat=S.giantPool.shift();delete cat.backDay;}
  else{const k=kittenOf({});cat={id:uid(),name:k.name,char:k.char,coat:k.coat,orphan:true,pers:'steady',stage:0};}
  S.giant={gid:uid(),cat,target:Math.floor(Math.random()*ROOMS.count),hit:false,taps:0,tut:true};t.giantOn=true;
  log(TUT3.giantLog.replaceAll('{name}',cat.name).replace('{room}',S.giant.target+1));}
function t3Finish(){if(!S.t3)return;S.t3.ph=6;if(!S.opened)openUp();save();}
function t3Skip(){if(!S.t3)return;S.t3.off=true;if(!S.opened)openUp();log('⏭ Tutorial skipped: everything is open.');save();}
/* a released orphan comes back as a client, holding a little human (one of Phill's clients) who trains like a cat */
function releasedOffer(r){const o=newOffer();if(o.dog){delete o.dog;}const who=freeClientArt()||pick(CLIENT_ART);
  Object.assign(o,{released:true,ownerName:r.name,ownerChar:r.char,ownerCoat:r.coat,who,char:undefined,name:KITTEN.humanNames[who]||pick(NAMES),stripe:'human.'+uid(),color:'#f0cfb4'});delete o.char;return o;}
function releasedTick(){if(t3ph()<4)return; // 3D tutorial: released cats come back once the academy is open (phase 4)
  const keep=t3on()&&S.t3.rels&&S.t3.rels[0]&&S.t3.rels[0].name; // the first cat released in the tutorial is saved for the first giant
  const r=S.released||[],due=r.filter(x=>S.day>=x.at&&x.name!==keep);due.forEach(x=>{if(S.queue.length<CFG.queueSize){S.queue.push(releasedOffer(x));S.released.splice(S.released.indexOf(x),1);
  log(`💌 ${x.name} is back, with a human for you to train!`);}});}
/* attendants: one focus room each for ATTEND.focusDays days; they boost a cat there by ATTEND.stages when they pass it (at random) */
const attFree=a=>a.focus==null||S.day>=a.until;
function setFocus(id,stage){const a=(S.attendants||[]).find(x=>x.id===id);if(!a||!attFree(a))return false;a.focus=stage;a.until=S.day+ATTEND.focusDays;
  log(`🧹 ${a.name} is looking after Room ${stage+1} for ${ATTEND.focusDays} days.`);save();return true;}
function attendantPass(id){const a=(S.attendants||[]).find(x=>x.id===id);if(!a||attFree(a)||S.day-a.last<ATTEND.coolDays||Math.random()>=ATTEND.chance)return null;
  const here=S.slots.map((s,i)=>({c:s.cat,i})).filter(({c})=>c&&c.stage===a.focus&&!c.graduating&&!c.blocked&&!c.orphanAsk&&!c.stayAsk&&c.stage<6);if(!here.length)return null;
  const {c,i}=pick(here),from=c.stage;c.stage=Math.min(6,c.stage+ATTEND.stages);c.comfort=baseComfort(c);updateCue(c);a.last=S.day;
  log(`🧹 ${a.name} helped ${c.name}: up to ${STAGES[c.stage].toLowerCase()}!`);FX.push({slot:i,text:`🧹 +${c.stage-from} stages`});save();return {a,c,from};}
function attendantDay(){(S.attendants||[]).forEach(a=>{if(a.focus!=null&&S.day===a.until)log(`🧹 ${a.name}'s ${ATTEND.focusDays} days in Room ${a.focus+1} are up. Pick their next room.`);});}
function kittenDay(){dropCheck();growKittens();releasedTick();attendantDay();giantDay();}
/* giants (GIANT, Phill 2026-12-01): cats that missed their deadline wait in S.giantPool; every GIANT.everyDays days one may come */
function giantWaits(c){if(!S.giantPool)S.giantPool=[];const{chat,...g}=c;const gc=JSON.parse(JSON.stringify(g));gc.backDay=S.day+GIANT.backDays;S.giantPool.push(gc);}
const giantChance=()=>{const n=(S.giantPool||[]).length;return n?Math.min(1,GIANT.chance+GIANT.perExtra*(n-1)):0;};
function giantDay(){if(S.giantNext==null)S.giantNext=S.day+GIANT.everyDays;if(t3ph()<5)return false; // 3D tutorial: no giants before phase 5 (it brings the first)
  if(S.giant||!(S.giantPool||[]).length)return false;
  /* a cat that missed its deadline comes back GIANT.backDays later for sure; the others roll every GIANT.everyDays days */
  let k=S.giantPool.findIndex(c=>c.backDay!=null&&S.day>=c.backDay);
  if(k<0){if(S.day<S.giantNext)return false;S.giantNext=S.day+GIANT.everyDays;if(Math.random()>=giantChance())return false;k=Math.floor(Math.random()*S.giantPool.length);}
  const c=S.giantPool.splice(k,1)[0];delete c.backDay;
  S.giant={gid:uid(),cat:c,target:Math.floor(Math.random()*ROOMS.count),hit:false,taps:0};log(`👣 ${c.name} came back as a giant! It's heading for Room ${S.giant.target+1}. Tap it ${GIANT.shooTaps} times to shoo it.`);save();return true;}
/* the giant touched its house: every stall in it goes */
function giantHit(){const g=S.giant;if(!g||g.hit)return false;g.hit=true;const n=S.rooms[g.target]||0;S.rooms[g.target]=0;
  log(`💥 The giant ${g.cat.name} wrecked Room ${g.target+1}: ${n} stall${n===1?'':'s'} gone.`);save();return true;}
function giantGone(){if(!S.giant)return;S.giant=null;save();}
/* one tap on the giant; returns taps left (0 = poof) */
function giantTap(){const g=S.giant;if(!g)return -1;g.taps=(g.taps||0)+1;if(g.taps>=GIANT.shooTaps){log(`💨 You shooed the giant ${g.cat.name} away.`);S.giant=null;save();return 0;}return GIANT.shooTaps-g.taps;}
if(!S.test1000){S.test1000=true;S.coins=Math.max(S.coins,CFG.startCoins);save();} // testing: a game already going gets topped up to the start coins once
if(!S.giantPool){S.giantPool=[];S.giantNext=S.day+GIANT.everyDays;save();} // 3D giants
if(!GAMEOVER_ON&&S.over){S.over=false;S.idleH=0;save();} // game over switched off: a save that ended in game over carries on
if(S.opened==null){S.opened=true;save();} // 3D opening: saves from before it already have clients, so they carry on as they were
if(S.dropNext==null&&S.opened){S.dropNext=S.day+KITTEN.everyDays;S.kittens=S.kittens||[];save();}
if(S.dropNext!=null&&S.dropNext>S.day+KITTEN.everyDays)S.dropNext=S.day+KITTEN.everyDays; // faster drop-offs (Phill): saves waiting on the old 9 days come sooner
(S.kittens||[]).forEach(k=>{if(k.grows>k.born+KITTEN.growDays)k.grows=k.born+KITTEN.growDays;}); // and kittens grow in the new time
