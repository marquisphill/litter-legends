/* Litter Legends — mechanics and saved state. No drawing here. */
/* ===== GAME STATE ===== */
const KEY='litter-legends-v2';
const rand=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
const esc=v=>String(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const stars=()=>CFG.starAt.filter(t=>S.rep>=t).length;
function newCat(t,tutorial){return{name:t.name,color:t.color,stripe:t.stripe,pers:t.pers,stage:0,comfort:CFG.startComfort,
  blocked:false,tutorial:!!tutorial,fee:t.fee||0,due:t.due||null,start:S?S.day:1,cue:0};}
function newOffer(){const st=stars(),[color,stripe]=pick(COATS);
  const pool=st>=2?['steady','steady','diva','scaredy','gremlin']:['steady','steady','diva','scaredy'];
  const pers=pick(pool),days=Math.round(rand(CFG.deadlineMin,CFG.deadlineMax))-(pers==='gremlin'?2:0);
  return{name:pick(NAMES),color,stripe,pers,days,fee:Math.round(CFG.feeBase+st*CFG.feePerStar+rand(0,40)+(pers==='gremlin'?40:0))};}
function fresh(){S=null;const s={day:1,coins:CFG.startCoins,rep:0,up:{bath:0,litter:0,whisper:0,flush:0},grads:[],event:null,won:false,
  log:['Welcome to your academy. Start with your own cats, Corner and Panela. No deadline, no pressure.']};
  S=s;s.slots=STARTERS.map(t=>({cat:newCat(t,true),offer:null}));s.nextEvt=s.day+Math.round(rand(CFG.evtMinDays,CFG.evtMaxDays));
  S.slots.forEach(sl=>updateCue(sl.cat));return s;}
let S=null,flash=null,resetArm=0,lastKey='',tickAcc=0;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const log=m=>{S.log.unshift(m);S.log=S.log.slice(0,8)};

const odds=c=>Math.min(CFG.maxOdds,c.comfort/100);
function updateCue(c){const p=PERS[c.pers];
  const real=odds(c)<.4?0:odds(c)<.6?1:odds(c)<.8?2:3;
  let shown=real+p.bias+(p.noise?Math.round(rand(-1,1)):0);c.cue=Math.max(0,Math.min(3,shown));}
const grow=c=>CFG.growBase/(1+c.stage*.15)*PERS[c.pers].grow*(1+.3*S.up.litter);
const daysLeft=c=>c.due==null?null:c.due-S.day;

/* load saved game or start fresh (after all helpers exist) */
try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){S=null}
if(!S||!S.slots)S=fresh();

function nextDay(){S.day++;
  const litterMess=S.event&&S.event.type==='litter';
  S.slots.forEach(sl=>{const c=sl.cat;if(!c)return;
    if(!c.blocked&&!litterMess)c.comfort=Math.min(100,c.comfort+grow(c));
    updateCue(c);
    if(c.due!=null&&S.day>c.due){S.rep=Math.max(0,S.rep-1);log(`⏰ ${c.name}'s owner picked them up unfinished. You lost a star point.`);sl.cat=null;sl.offer=newOffer();}});
  if(S.day>=S.nextEvt){disaster();S.nextEvt=S.day+Math.round(rand(CFG.evtMinDays,CFG.evtMaxDays))-(S.slots.some(s=>s.cat&&PERS[s.cat.pers].chaos)?4:0);}
  save();render();}

function advance(i){const sl=S.slots[i],c=sl&&sl.cat;if(!c||c.blocked)return;
  if(Math.random()<odds(c)){
    if(c.stage===6)return graduate(i);
    c.stage++;c.comfort=CFG.startComfort;updateCue(c);log(`${c.name} nailed it. Now on: ${STAGES[c.stage].toLowerCase()}.`);flash={i,type:'yay',until:Date.now()+600};
  }else{const cost=Math.min(S.coins,CFG.cleanup);S.coins-=cost;c.comfort=Math.max(5,c.comfort-20);
    let msg=`💦 Accident! ${c.name} wasn't ready. −${cost} coins for cleanup.`;
    if(c.stage>0&&Math.random()<CFG.regressChance){c.stage--;c.comfort=CFG.startComfort+20;msg+=` Back to: ${STAGES[c.stage].toLowerCase()}.`;}
    updateCue(c);log(msg);flash={i,type:'oops',until:Date.now()+600};}
  save();render();}
function graduate(i){const sl=S.slots[i],c=sl.cat,before=stars();let pay,tip=0;
  if(c.tutorial)pay=CFG.tutorialPay;else{tip=Math.max(0,daysLeft(c))*CFG.tipPerDay;pay=c.fee+tip;}
  S.coins+=pay;S.rep++;S.grads.unshift({name:c.name,color:c.color,days:S.day-c.start,pay});
  log(`🎓 ${c.name} graduated in ${S.day-c.start} days! +${pay} coins${tip?` (including a ${tip}-coin tip)`:''} and a star point.`);
  if(stars()>before)log(`⭐ Your academy is now ${stars()} star${stars()>1?'s':''}. Clients will pay more.`);
  if(stars()>=5&&!S.won){S.won=true;log('🏆 Five stars. You are a Litter Legend.');}
  sl.cat=null;sl.offer=newOffer();flash={i,type:'yay',until:Date.now()+600};save();render();}
function treat(i){const c=S.slots[i].cat;if(!c||S.coins<CFG.treatCost)return;S.coins-=CFG.treatCost;c.comfort=Math.min(100,c.comfort+CFG.treatBoost);updateCue(c);
  log(`${c.name} got a treat and perked up.`);save();render();}
function accept(i){const sl=S.slots[i],o=sl.offer;if(!o)return;const c=newCat(o,false);c.start=S.day;c.due=S.day+o.days;c.fee=o.fee;updateCue(c);
  sl.cat=c;sl.offer=null;log(`${c.name} (${PERS[c.pers].name}) checked in. Due in ${o.days} days for ${o.fee} coins.`);save();render();}
function disaster(){const lidable=S.slots.map(s=>s.cat).filter(c=>c&&c.stage>=3&&!c.blocked);
  if(lidable.length&&Math.random()<.55){const c=pick(lidable);
    if(S.up.flush){log(`Someone tried to leave the lid down. Auto-flush said no.`);return;}
    c.blocked=true;log(`🚽 Someone left the lid down. ${c.name} is stuck and losing days.`);}
  else if(!S.event){S.event={type:'litter',left:3};log('🧹 Litter got tracked across the house. No cat improves until you sweep.');}}
function buy(id){const u=UPS.find(x=>x.id===id),l=S.up[id];if(l>=u.cost.length||S.coins<u.cost[l])return;
  S.coins-=u.cost[l];S.up[id]++;if(id==='bath')S.slots.push({cat:null,offer:newOffer()});log(`Bought ${u.name}.`);save();render();}
