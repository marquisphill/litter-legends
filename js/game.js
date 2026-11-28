/* Litter Legends — mechanics and saved state. No drawing here. */
const KEY='litter-legends-v3';
const rand=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
const uid=()=>Math.random().toString(36).slice(2,9);
const esc=v=>String(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
let S=null,flash=null;
const FX=[]; // short-lived effects for the renderer, e.g. {slot, text}

const stars=()=>CFG.starAt.filter(t=>S.rep>=t).length;
const odds=c=>Math.min(CFG.maxOdds,c.comfort/100);
const grow=c=>c.tutorial?CFG.tutorialPerDay*(1+.3*S.up.litter):CFG.growBase/(1+c.stage*.15)*PERS[c.pers].grow*(1+.3*S.up.litter)*(c.veteran?GOLD.veteranGrow:1);
const daysLeft=c=>c.due==null?null:c.due-S.day;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const log=m=>{S.log.unshift(m);S.log=S.log.slice(0,8)};

function newCat(o,tutorial){return{id:uid(),name:o.name,color:o.color,stripe:o.stripe,pers:o.pers,stage:0,comfort:CFG.startComfort,
  blocked:false,tutorial:!!tutorial,fee:o.fee||0,due:tutorial?null:S.day+o.days,start:S.day,cue:0};}
function newOffer(){const st=stars(),[color,stripe]=pick(COATS),[skin,shirt]=pick(PEOPLE);
  const pool=st>=2?['steady','steady','diva','scaredy','gremlin']:['steady','steady','diva','scaredy'];
  const pers=pick(pool),days=Math.round(rand(CFG.deadlineMin,CFG.deadlineMax))-(pers==='gremlin'?2:0);
  const french=Math.random()<FRENCH.chance;
  return{id:uid(),name:french?pick(FRENCH.names):pick(NAMES),color,stripe,pers,days,skin,shirt,french,
    fee:Math.round(CFG.feeBase+st*CFG.feePerStar+rand(0,40)+(pers==='gremlin'?40:0)+(french?FRENCH.feeBonus:0))};}
/* what the player sees: real odds, bent by personality, plus a little daily wobble */
function updateCue(c){c.jit=PERS[c.pers].noise?rand(-.25,.25):rand(-.05,.05);}
const readiness=c=>{const shown=odds(c)+PERS[c.pers].bias*.2+(c.jit||0);return Math.max(0,Math.min(1,(shown-.15)/.75));};
function fresh(){
  S={day:1,hour:8,coins:CFG.startCoins,rep:0,up:{bath:0,litter:0,whisper:0,flush:0},grads:[],event:null,won:false,slots:[],queue:[],
    log:['Welcome to your academy. Corner and Panela are your own cats: no deadline, no pressure. Clients are lining up outside.']};
  S.slots=STARTERS.map(t=>({cat:newCat(t,true)}));
  for(let k=0;k<CFG.queueSize;k++)S.queue.push(newOffer());
  S.nextEvt=S.day+Math.round(rand(CFG.evtMinDays,CFG.evtMaxDays));
  S.slots.forEach(sl=>updateCue(sl.cat));return S;}

/* practice cats learn a little every hour, so the tutorial moves fast */
function hourTick(){const mess=S.event&&S.event.type==='litter';S.slots.forEach(sl=>{const c=sl.cat;if(!c||!c.tutorial||c.graduating||c.blocked||mess)return;
  c.comfort=Math.min(100,c.comfort+grow(c)/24);updateCue(c);});}
function nextDay(){S.day++;
  const mess=S.event&&S.event.type==='litter';
  S.slots.forEach((sl,i)=>{const c=sl.cat;if(!c||c.graduating)return;
    if(!c.blocked&&!mess&&!c.tutorial)c.comfort=Math.min(100,c.comfort+grow(c));
    updateCue(c);
    if(c.due!=null&&S.day>c.due){S.rep=Math.max(0,S.rep-1);log(`⏰ ${c.name}'s owner picked them up unfinished. You lost a star point.`);sl.cat=null;FX.push({slot:i,text:'−1 point',bad:true});}});
  if(S.day>=S.nextEvt){disaster();S.nextEvt=S.day+Math.round(rand(CFG.evtMinDays,CFG.evtMaxDays))-(S.slots.some(s=>s.cat&&PERS[s.cat.pers].chaos)?4:0);}
  save();}

/* returns what happened: 'up' | 'grad' | 'stay' (accident, same stage) | 'back' (accident, slipped a stage) */
function advance(i){const c=S.slots[i]&&S.slots[i].cat;if(!c||c.blocked||c.graduating)return null;
  if(Math.random()<odds(c)){
    if(c.stage===6){graduate(i);return 'grad';}
    c.stage++;c.comfort=CFG.startComfort;updateCue(c);log(`${c.name} nailed it. Now on: ${STAGES[c.stage].toLowerCase()}.`);
    flash={i,type:'yay',until:Date.now()+700};FX.push({slot:i,text:'Stage '+(c.stage+1)+'!'});save();return 'up';
  }else{let out='stay';const cost=c.tutorial?0:Math.min(S.coins,CFG.cleanup);S.coins-=cost;c.comfort=Math.max(5,c.comfort-20);
    let msg=c.tutorial?`💦 ${c.name} wasn't ready yet. (Practice cat: no cost.)`:`💦 Accident! ${c.name} wasn't ready. −${cost} coins for cleanup.`;
    if(!c.tutorial&&c.stage>0&&Math.random()<CFG.regressChance){out='back';c.stage--;c.comfort=CFG.startComfort+20;msg+=` Back to: ${STAGES[c.stage].toLowerCase()}.`;}
    updateCue(c);log(msg);flash={i,type:'oops',until:Date.now()+700};FX.push({slot:i,text:cost?'Oops! −'+cost:'Not yet',bad:true});save();return out;}}
function graduate(i){const sl=S.slots[i],c=sl.cat,before=stars();let pay,tip=0;
  if(c.tutorial)pay=CFG.tutorialPay;else{tip=Math.max(0,daysLeft(c))*CFG.tipPerDay;pay=c.fee+tip;}
  if(c.tutorial)S.tutGrads=(S.tutGrads||0)+1;
  S.coins+=pay;S.rep++;S.grads.unshift({name:c.name,color:c.color,days:S.day-c.start,pay});
  log(`🎓 ${c.name} graduated in ${S.day-c.start} days! +${pay} coins${tip?` (including a ${tip}-coin tip)`:''} and a star point.`);
  if(stars()>before)log(`⭐ Your academy is now ${stars()} star${stars()>1?'s':''}. Clients will pay more.`);
  if(stars()>=5&&!S.won){S.won=true;log('🏆 Five stars. You are a Litter Legend.');}
  c.graduating=true; // the renderer plays the ceremony, then calls releaseGraduate()
  flash={i,type:'yay',until:Date.now()+700};FX.push({slot:i,text:'+'+pay+' coins'});save();}
/* returns 'levelup' when this release finishes the tutorial (both starter cats graduated): a free extra stall */
function releaseGraduate(id){const sl=S.slots.find(s=>s.cat&&s.cat.id===id);if(!sl)return null;
  if(sl.cat.staying)return reenroll(sl.cat);sl.cat=null;
  if((S.tutGrads||0)>=STARTERS.length&&!S.tutorialReward&&S.slots.length<CFG.maxStalls){S.tutorialReward=true;S.up.bath++;S.slots.push({cat:null});
    log('⬆ Level up! Corner and Panela both graduated. You earned a free extra stall.');save();return 'levelup';}
  save();return null;}
/* expel a cat / cancel its owner's contract: both simply leave (no pay, no penalty) */
function expel(id){const sl=S.slots.find(s=>s.cat&&s.cat.id===id);if(!sl||sl.cat.graduating)return false;const c=sl.cat;sl.cat=null;
  log(`🚪 You cancelled ${c.name}'s contract. ${c.name} and their owner left.`);save();return c;}
/* golden graduation: the cat graduates now, then its owner asks you to keep it longer (as a fast-learning veteran) */
function goldenGraduate(id){const i=S.slots.findIndex(s=>s.cat&&s.cat.id===id);if(i<0)return false;const c=S.slots[i].cat;
  c.staying=true;c.goldenOffer=false;graduate(i);return true;}
function reenroll(c){const days=Math.round(rand(...GOLD.stayDays));Object.assign(c,{graduating:false,staying:false,glowing:false,stage:0,comfort:CFG.startComfort,
  start:S.day,due:S.day+days,fee:Math.round(c.fee*GOLD.feeKeep),veteran:true,stays:(c.stays||0)+1,pos:0,neg:0,golden:false});updateCue(c);
  const[en,tr]=c.french?pick(GOLD.stayFr):[pick(GOLD.stay),null];const f=t=>t&&t.replaceAll('{name}',c.name).replaceAll('{days}',days);
  c.chat.push({from:'owner',text:f(en),tr:f(tr)});log(`🏠 ${c.name} is staying ${days} more days as a veteran (learns ${GOLD.veteranGrow}× faster).`);save();return{stay:true,line:f(en),tr:f(tr),days};}
/* uses a donated treat from the stash if there is one, otherwise buys one */
function treat(i){const c=S.slots[i]&&S.slots[i].cat;if(!c||c.graduating)return;if(S.treats>0)S.treats--;else if(S.coins>=CFG.treatCost)S.coins-=CFG.treatCost;else return;
  c.comfort=Math.min(100,c.comfort+CFG.treatBoost);updateCue(c);log(`${c.name} got a treat and perked up.`);save();}
const freeSlot=()=>S.slots.findIndex(s=>!s.cat);
function accept(id){const k=S.queue.findIndex(o=>o.id===id),i=freeSlot();if(k<0||i<0)return -1;
  const o=S.queue.splice(k,1)[0],c=newCat(o,false);updateCue(c);S.slots[i].cat=c;S.queue.push(newOffer());
  /* the owner's chat (and mood) follows the cat into the academy */
  Object.assign(c,{chat:o.chat||[],french:o.french,skin:o.skin,shirt:o.shirt,happy:o.happy,pos:o.pos||0,neg:o.neg||0,gifted:o.gifted});
  log(`${c.name} (${PERS[c.pers].name}) checked in. Due in ${o.days} days for ${o.fee} coins.`);save();return i;}
/* replying to a client in line: returns the owner's answer and what changed */
const fill=(line,o)=>line.replaceAll('{name}',o.name).replaceAll('{fee}',o.fee).replaceAll('{days}',o.days);
/* a French client misreads the player's text: sometimes a windfall, sometimes a setback */
function frenchMix(o,forced){const good=forced!=null?forced:Math.random()<FRENCH.goodChance,[fr,en,eff]=pick(good?FR_LINES.mixGood:FR_LINES.mixBad);let n=0;
  if(eff==='fee')o.fee=Math.max(10,Math.round(o.fee*(good?1+rand(...FRENCH.goodFeePct):1-rand(...FRENCH.badFeePct))));
  else if(eff==='days')o.days=good?o.days+Math.round(rand(...FRENCH.goodDays)):Math.max(REPLY.minDays,o.days-Math.round(rand(...FRENCH.badDays)));
  else{n=FRENCH.goodTreats;S.treats=(S.treats||0)+n;}
  save();const f=t=>fill(t,o).replaceAll('{n}',n+(n===1?' friandise':' friandises'));
  return{line:f(fr),tr:fill(en,o).replaceAll('{n}',n+' treats'),ch:eff,mix:good?'good':'bad',n};}
/* rare French grand gift: offered once per owner; nothing changes until the player accepts it */
/* anyone you can text: a client in line, or the owner of an enrolled cat (not your own starter cats) */
const who=id=>S.queue.find(q=>q.id===id)||S.slots.map(s=>s.cat).find(c=>c&&c.id===id&&!c.tutorial);
const enrolled=o=>!!(o&&o.due!=null);
const daysOf=o=>enrolled(o)?o.due-S.day:o.days;
/* golden advice unlocks after a long, friendly chat with an enrolled cat's owner */
function maybeGolden(o){if(!enrolled(o)||o.golden||o.goldenOffer||o.graduating)return null;const pos=o.pos||0,neg=o.neg||0;
  if(pos+neg<GOLD.minMsgs||neg/(pos+neg)>GOLD.maxNeg||Math.random()>=GOLD.chance)return null;
  o.goldenOffer=true;save();const f=t=>t&&t.replaceAll('{name}',o.name);if(o.french){const[a,b]=pick(GOLD.fr);return{line:f(a),tr:f(b)};}return{line:f(pick(GOLD.lines))};}
function maybeGift(o){if(!o.french||o.gifted||o.giftOffer||Math.random()>=FRENCH.giftChance)return null;
  o.giftOffer={fee:Math.round(o.fee*rand(...FRENCH.giftFeePct)),treats:Math.round(rand(...FRENCH.giftTreats)),days:Math.round(rand(...FRENCH.giftDays))};save();
  const[a,b]=pick(FR_LINES.gift);return{line:fill(a,o),tr:fill(b,o),gift:true,ch:null};}
function acceptGift(id){const o=who(id);if(!o||!o.giftOffer)return null;const g=o.giftOffer;
  o.fee+=g.fee;if(enrolled(o))o.due+=g.days;else o.days+=g.days;S.treats=(S.treats||0)+g.treats;o.gifted=true;o.happy=true;delete o.giftOffer;
  log(`🎁 ${o.name}'s owner gave a grand gift: +${g.fee} coins, +${g.treats} treats, +${g.days} days!`);save();return g;}
/* enrolled cats track a due day; reply logic works in "days left", so convert around it */
function reply(id,kind){const o=who(id);if(!o)return null;const en=enrolled(o);if(en)o.days=o.due-S.day;
  const r=replyCore(o,kind);if(en){o.due=S.day+o.days;delete o.days;}save();return r;}
function replyCore(o,kind){o.h=o.h||0;let key,ch=null;
  const fr=k=>{const[a,b]=pick(FR_LINES[k]);return{line:fill(a,o),tr:fill(b,o)};};
  {const g=maybeGift(o);if(g)return g;}
  if(kind==='take'){let lvl=false;
    if(enrolled(o)&&!o.graduating&&o.stage<6&&Math.random()<GOLD.adviceLevelUp){o.stage++;o.comfort=CFG.startComfort;updateCue(o);lvl=true;
      log(`💡 ${o.name}'s owner's advice worked: ${o.name} jumped to ${STAGES[o.stage].toLowerCase()}!`);}
    if(lvl){const r=o.french?fr('thanks'):{line:fill(pick(OWNER_LINES.thanks),o)};if(!o.advised){o.advised=true;o.happy=true;o.days+=ADVICE_DAYS;return{...r,ch:'days',lvl};}return{...r,ch:null,lvl};}
    if(!o.advised){o.advised=true;o.happy=true;o.days+=ADVICE_DAYS;save();const r=o.french?fr('thanks'):{line:fill(pick(OWNER_LINES.thanks),o)};return{...r,ch:'days'};}
    save();return o.french?fr('soothed'):{line:fill(pick(OWNER_LINES.soothed),o),ch:null};}
  if(o.french&&o.frKind&&kind!=='about'){const want=FRENCH.rightReply[o.frKind]||[],ok=want.includes(kind);delete o.frKind;
    if(!ok)return frenchMix(o,false);if(o.upset){o.upset=false;o.happy=true;save();return{...fr('soothed'),ch:'mood'};}}
  if(o.upset&&kind!=='haggle'&&kind!=='dazzle'){o.upset=false;o.happy=true;save();const r=o.french?fr('soothed'):{line:fill(pick(OWNER_LINES.soothed),o)};return{...r,ch:'mood'};}
  if(o.french&&kind!=='about'&&Math.random()<FRENCH.mixChance)return frenchMix(o);
  if(kind==='haggle'){const odds=REPLY.haggleBase-REPLY.haggleDrop*o.h+(o.happy?REPLY.happyBonus:0)-(o.upset?UPSET_PENALTY:0);o.h++;
    if(Math.random()<odds){o.fee=Math.round(o.fee*(1+rand(...REPLY.hagglePct)));key='haggleYes';ch='fee';}
    else if(o.h>REPLY.squeezeAfter&&Math.random()<REPLY.squeezeChance&&o.days>REPLY.minDays){
      o.days=Math.max(REPLY.minDays,o.days-Math.round(rand(...REPLY.squeezeDays)));key='squeeze';ch='days';}
    else key='haggleNo';}
  else if(kind==='warm'){if(!o.warmed&&Math.random()<REPLY.warmChance){o.days+=Math.round(rand(...REPLY.warmDays));o.happy=true;key='warm';ch='days';}else key='warmMeh';o.warmed=true;}
  else if(kind==='brag'){if(!o.bragged&&stars()>=REPLY.bragStars){o.fee=Math.round(o.fee*(1+REPLY.bragPct*stars()));key='brag';ch='fee';}else key='bragNo';o.bragged=true;}
  else if(kind==='joke'){o.happy=true;key='joke';}
  else if(kind==='hi'){o.happy=o.happy||Math.random()<.5;key='hi';}
  else if(kind==='thank'){o.happy=true;key='welcome';}
  else if(kind==='dazzle'){if(o.donated)key='dazzleDone';else if(Math.random()<REPLY.dazzleChance){let r=Math.random(),n=1;
      for(const[t,w]of REPLY.dazzleGifts){if(r<w){n=t;break;}r-=w;}S.treats=(S.treats||0)+n;o.donated=true;save();
      if(o.french){const[fr,en]=pick(FR_LINES.dazzleYes);return{line:fill(fr,o).replaceAll('{n}',n+(n===1?' friandise':' friandises')),tr:fill(en,o).replaceAll('{n}',n+(n===1?' treat':' treats')),ch:'treats',n};}
      return{line:fill(pick(OWNER_LINES.dazzleYes),o).replaceAll('{n}',n+(n===1?' treat':' treats')),ch:'treats',n};}else key='dazzleNo';}
  else if(kind==='about'){save();if(o.french){const[fr,en]=pick(FR_TIPS[o.pers]||FR_TIPS.any);return{line:fill(fr,o),tr:fill(en,o),ch:null};}
    return{line:fill(pick(TIPS[o.pers]||TIPS.any),o),ch:null};}
  save();if(o.french&&FR_LINES[key]){const[fr,en]=pick(FR_LINES[key]);return{line:fill(fr,o),tr:fill(en,o),ch};}
  return{line:fill(pick(OWNER_LINES[key]),o),ch};}
function sendAway(id){const k=S.queue.findIndex(o=>o.id===id);if(k<0)return;const o=S.queue.splice(k,1)[0];S.queue.push(newOffer());
  log(`You passed on ${o.name}. Someone new got in line.`);save();}
function liftLid(i){const c=S.slots[i]&&S.slots[i].cat;if(!c)return;c.blocked=false;log(`You lifted the lid. ${c.name} is back to business.`);save();}
function sweep(k){if(!S.event||!S.event.spots)return;S.event.spots.splice(k,1);if(!S.event.spots.length){S.event=null;log('All swept up.');}save();}
function disaster(){const lidable=S.slots.map(s=>s.cat).filter(c=>c&&c.stage>=3&&!c.blocked&&!c.graduating);
  if(lidable.length&&Math.random()<.55){const c=pick(lidable);
    if(S.up.flush){log('Someone tried to leave the lid down. Auto-flush said no.');return;}
    c.blocked=true;log(`🚽 Someone left the lid down. ${c.name} is stuck and losing days.`);}
  else if(!S.event){S.event={type:'litter',spots:[0,1,2].map(()=>({x:rand(12,88),y:rand(22,58)}))};
    log('🧹 Litter got tracked across the floor. No cat improves until you sweep up every pile.');}}
function buy(id){const u=UPS.find(x=>x.id===id),l=S.up[id];if(l>=u.cost.length||S.coins<u.cost[l])return;
  S.coins-=u.cost[l];S.up[id]++;if(id==='bath')S.slots.push({cat:null});log(`Bought ${u.name}.`);save();}

/* load saved game or start fresh */
try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){S=null}
if(!S||!S.slots||!S.queue)fresh();
S.slots.forEach(s=>{if(s.cat&&s.cat.graduating)s.cat=null;}); // finish any ceremony cut off by a reload
