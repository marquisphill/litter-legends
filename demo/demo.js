/* Chat le Tub — art-style demo of the academy view.
   One playable scene in the style of Phill's master canvas. Numbers and lines come from js/config.js (the real game's),
   sounds from js/audio.js (Phill's files, byte-identical; silent slots stay silent). Nothing is saved: reload = fresh demo. */
'use strict';
var S={}; // audio.js looks at S + whisperOn() to crossfade the whisper music
function whisperOn(){return D.whisperUntil>D.day;}

/* ===== demo setup (Claude's picks for the demo, not game rules) ===== */
const DEMO={
  startCoins:260,   // enough to try the New stall right away; the Cat whisperer needs a couple of graduations
  startTreats:3,
  lineStart:4,      // clients waiting outside at the start (one more arrives each day, up to CFG.queueSize)
  textEvery:[22,40],// seconds between owners texting on their own
  litterSec:3.4,    // how long a cat sits in the litter
  stallPrice:UPS[1].cost[0],whisperPrice:UPS[2].cost[0],whisperDays:UPS[2].days,
  families:['Dupont','Martin','Moreau','Laurent','Lefèvre','Okafor','Nguyen','Rossi','Bernard','Garcia','Petit','Haddad'],
  titles:['Mme.','M.','Mme.','M.'],
  replies:[ // the four quick replies on the art canvas
    {t:"You're welcome!",them:OWNER_LINES.welcome},
    {t:'Keep it up!',them:["We will! {name} is so proud.","Merci! I'll tell {name} you said so.","Ha! {name} says the same to you."]},
    {t:'Any questions?',them:["Just one: is {name} eating well?","Only that I miss {name}!","Nope. You clearly know cats."]},
    {t:'See you soon!',them:["Can't wait to see {name}!","À bientôt!","See you at graduation!"]}],
  gift:{text:"Merci! Here's a little something for the academy.",treats:5,after:2}, // a happy owner's treat gift (after this many friendly replies, once)
};
/* world: the academy picture is 1476 × 948; everything below is in its pixels */
const W=1476,H=948;
const STALL_X=[372,667,957,1245],STALL_FLOOR=903,APPROACH_Y=694;
const FIX=[{f:'s1',w:196,perch:884},{f:'s2',w:182,perch:860},{f:'s3',w:150,perch:836},{f:'s4',w:126,perch:846},{f:'s5',w:126,perch:846},{f:'s6',w:126,perch:846},{f:'s7',w:126,perch:846}];
const OWNER_X=i=>652+i*136,OWNER_BOTTOM=240,DOOR={x:205,y:468};
const CAT_H=112,CAT_H_STALL=96,SPEED=78;
const SPRITE_FOR={diva:[0,5],steady:[1],scaredy:[2,3],gremlin:[4]}; // which street owner holds a cat that looks like this one

const $=id=>document.getElementById(id);
const rand=(a,b)=>a+Math.random()*(b-a),ri=(a,b)=>Math.floor(rand(a,b+1)),pick=a=>a[Math.floor(Math.random()*a.length)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let uidN=1;const uid=()=>uidN++;

/* ===== state ===== */
const D={day:1,hour:8,coins:DEMO.startCoins,treats:DEMO.startTreats,rep:0,grads:0,contractNo:41,whisperUntil:0,
  stalls:[{open:true},{open:true},{open:true},{open:false}].map(s=>({...s,cat:null,uses:0,scrub:0})),
  cats:[],line:[],chats:{},unread:{},sel:null,selOwner:null,sheet:null,chatWith:null,follow:true,glowUntil:0};

const stars=()=>CFG.starAt.filter(t=>D.rep>=t).length;
const odds=c=>Math.min(CFG.maxOdds,c.comfort/100);
const readiness=c=>clamp((odds(c)+PERS[c.pers].bias*.2+(c.jit||0)-.15)/.75,0,1);
const updateCue=c=>{c.jit=PERS[c.pers].noise?rand(-.25,.25):rand(-.05,.05);};
const grow=c=>c.practice?CFG.tutorialPerDay:CFG.growBase/(1+c.stage*CFG.stageSlow)*PERS[c.pers].grow;
const messy=()=>D.stalls.some(s=>s.open&&s.uses>=LITTER.dirtyAfter);
const slipChance=()=>Math.min(1,CFG.regressChance*(messy()?CFG.messyRegress:1));
const catById=id=>D.cats.find(c=>c.id===id);
const selCat=()=>catById(D.sel);
const daysLeft=c=>c.due==null?null:c.due-D.day;
const fill=(t,o)=>t.replaceAll('{name}',o.name||'').replaceAll('{days}',o.days||'').replaceAll('{fee}',o.fee||'');
function pickPers(){const e=Object.entries(PERS),tot=e.reduce((s,[,p])=>s+p.weight,0);let r=Math.random()*tot;for(const[k,p]of e){r-=p.weight;if(r<=0)return k;}return 'steady';}
function newClient(){const pers=pickPers(),p=PERS[pers],fam=pick(DEMO.families);
  const used=new Set([...D.line.map(o=>o.sprite),...D.cats.filter(c=>c.owner).map(c=>c.owner.sprite)]);
  const opts=SPRITE_FOR[pers].filter(s=>!used.has(s));const sprite=opts.length?pick(opts):[0,1,2,3,4,5].find(s=>!used.has(s))??pick(SPRITE_FOR[pers]);
  const names=NAMES.filter(n=>!D.cats.some(c=>c.name===n)&&!D.line.some(o=>o.name===n));
  return{id:uid(),name:pick(names),pers,sprite,family:fam,title:pick(DEMO.titles),no:++D.contractNo,
    fee:CFG.feeBase+CFG.feePerStar*stars()+ri(0,CFG.feeSpread)+(p.fee||0),days:ri(CFG.deadlineMin,CFG.deadlineMax)-(p.days||0),mood:0,friendly:0,gifted:false};}
function newCat(src,practice){const c={id:uid(),name:src.name,pers:src.pers,practice,stage:src.stage||0,comfort:CFG.startComfort,
  fee:practice?null:src.fee,due:practice?null:D.day+src.days,start:D.day,owner:practice?null:src,sprite:src.sprite_||src.pers,
  x:DOOR.x,y:DOOR.y,state:'idle',wait:rand(.5,2),path:[],stall:-1};updateCue(c);return c;}

/* ===== the world: sprites ===== */
const world=$('world');
function el(cls,html){const e=document.createElement('div');e.className='sprite '+cls;if(html)e.innerHTML=html;world.appendChild(e);return e;}
function place(e,x,y,w,h,z){e.style.width=w+'px';e.style.height=h+'px';e.style.transform=`translate(${x-w/2}px,${y-h}px)`;e.style.zIndex=Math.round(z);}
const IMG={};function preload(src){if(IMG[src])return;const i=new Image();i.src=src;IMG[src]=i;}
['steady','diva','scaredy','gremlin','corner','panela'].forEach(k=>preload(`demo/img/cat_${k}.webp`));
for(let i=0;i<7;i++)preload(`demo/img/fix_s${i+1}.webp`);
const catImg=c=>`demo/img/cat_${c.sprite}.webp`;
const aspect={};function sizeOf(src,h){const i=IMG[src];const a=i&&i.naturalWidth?i.naturalWidth/i.naturalHeight:.8;return[h*a,h];}

/* stalls: fixture per stage, the locked door, stink + scrub */
function buildStalls(){D.stalls.forEach((s,i)=>{
  s.fx=el('fixture','<img alt="">');s.lock=el('lockdoor',`<img src="demo/img/fix_lock.webp" alt=""><span class="price">🔒 ${DEMO.stallPrice}</span>`);
  s.lock.dataset.act='shopstall';s.stink=el('stink','〰️<br>〰️');s.scrubEl=el('scrub','');s.scrubEl.dataset.act='scrub';s.scrubEl.dataset.i=i;
  drawStall(i);});}
function drawStall(i,swap){const s=D.stalls[i],c=s.cat!=null&&catById(s.cat),st=c?c.stage:0,f=FIX[st],src=`demo/img/fix_${f.f}.webp`;
  const im=s.fx.querySelector('img');if(im.getAttribute('src')!==src)im.src=src;
  const [w,h]=sizeOf(src,0);const a=IMG[src]&&IMG[src].naturalWidth?IMG[src].naturalHeight/IMG[src].naturalWidth:.6;
  place(s.fx,STALL_X[i],STALL_FLOOR,f.w,f.w*a,800);s.fx.style.display=s.open?'':'none';s.fx.style.opacity=c?1:.75;
  if(swap){s.fx.classList.remove('swap');void s.fx.offsetWidth;s.fx.classList.add('swap');}
  place(s.lock,STALL_X[i],STALL_FLOOR+2,150,183,801);s.lock.style.display=s.open?'none':'';
  const dirty=s.open&&s.uses>=LITTER.dirtyAfter;
  place(s.stink,STALL_X[i],STALL_FLOOR-f.w*a+10,80,80,802);s.stink.style.display=dirty?'':'none';
  place(s.scrubEl,STALL_X[i]+f.w/2+10,STALL_FLOOR-20,64,64,1300);s.scrubEl.style.display=dirty?'':'none';
  s.scrubEl.innerHTML=`<b class="sp">🧽<small>${LITTER.cleanTaps-s.scrub}</small></b>`;}

/* street clients */
function drawLine(){D.line.forEach((o,k)=>{if(!o.el){o.el=el('owner arrive idle',`<img src="demo/img/owner${o.sprite}.webp" alt=""><span class="tag"><img src="demo/img/i_coin.webp" alt="">${o.fee}</span>`);
    o.el.dataset.act='owner';o.el.dataset.id=o.id;setTimeout(()=>o.el&&o.el.classList.remove('arrive'),900);}
  o.el.querySelector('.tag').lastChild.textContent=o.fee;
  place(o.el,OWNER_X(k),OWNER_BOTTOM,150,150,100+k);o.el.style.transition='transform .8s ease,opacity .6s';o.el.classList.toggle('sel',D.selOwner===o.id);});
  $('linebadge').textContent=D.line.length;$('linebadge').classList.toggle('on',D.line.length>0);}

/* cats */
const HUES=[0,-38,38,150]; // a second or third cat with the same personality gets a different coat tint so you can tell them apart
function buildCat(c){const same=D.cats.filter(x=>x!==c&&!x.gone&&x.sprite===c.sprite).map(x=>x.hue||0);c.hue=HUES.find(h=>!same.includes(h))??0;
  c.el=el('cat',`<div class="ring"></div><div class="shadow"></div><div class="body"><div class="bob"><div class="swish"><img src="${catImg(c)}" alt=""></div></div></div><div class="litterbar"><i></i></div>`);
  c.el.dataset.act='cat';c.el.dataset.id=c.id;if(c.hue)c.el.querySelector('img').style.filter=`hue-rotate(${c.hue}deg)`;}
const hueStyle=c=>c.hue?` style="filter:hue-rotate(${c.hue}deg)"`:'';
function drawCat(c){const inStall=c.state==='litter'||c.state==='hop'||c.state==='linger';const h=inStall?CAT_H_STALL:CAT_H;
  const[w]=sizeOf(catImg(c),h);let y=c.y;if(c.hopT!=null)y-=Math.sin(c.hopT*Math.PI)*90;
  place(c.el,c.x,y,w,h,inStall?c.y+200:c.y);
  const r=readiness(c);c.el.style.setProperty('--tail',(SIGNS.tailSlow+(SIGNS.tailFast-SIGNS.tailSlow)*r).toFixed(2)+'s');
  const cl=c.el.classList;cl.toggle('sel',D.sel===c.id);cl.toggle('walking',c.state==='walk'||c.state==='leave');
  const still=c.state==='idle'||c.state==='linger'||c.state==='litter';
  cl.toggle('tense',still&&r<SIGNS.tenseBelow);cl.toggle('eager',still&&r>SIGNS.eagerAbove&&c.state!=='litter');
  cl.toggle('using',c.state==='litter');cl.toggle('flip',!!c.flip);
  if(c.state==='litter')c.el.querySelector('.litterbar i').style.width=clamp(100*(1-c.wait/DEMO.litterSec),0,100)+'%';}

/* ===== cat movement ===== */
function floorPoint(){for(let n=0;n<40;n++){const x=rand(470,1320),y=rand(505,690);if(x>1225&&y<560)continue;if(x<500&&y<540)continue;return{x,y};}return{x:800,y:600};}
function go(c,pts,next){c.path=pts.slice();c.state='walk';c.after=next;}
function think(c){ // what a cat does next (SIGNS: readier cats visit their own stall more and wait there longer)
  if(c.graduating)return;const r=readiness(c);
  if(c.stall>=0&&Math.random()<SIGNS.stallMin+(SIGNS.stallMax-SIGNS.stallMin)*r){go(c,[{x:STALL_X[c.stall]+rand(-30,30),y:APPROACH_Y}],'hopin');return;}
  go(c,[floorPoint()],'idle');}
function step(c,dt){
  if(c.state==='walk'||c.state==='leave'){const t=c.path[0];if(!t){arrive(c);return;}
    const dx=t.x-c.x,dy=t.y-c.y,d=Math.hypot(dx,dy),v=SPEED*(c.state==='leave'?1.3:1)*(c.eagerWalk?1.2:1)*dt;
    if(Math.abs(dx)>2)c.flip=dx<0;
    if(d<=v){c.x=t.x;c.y=t.y;c.path.shift();if(!c.path.length)arrive(c);}else{c.x+=dx/d*v;c.y+=dy/d*v;}return;}
  if(c.state==='hop'){c.hopT+=dt/.55;const a=c.hopFrom,b=c.hopTo,t=Math.min(1,c.hopT);c.x=a.x+(b.x-a.x)*t;c.y=a.y+(b.y-a.y)*t;
    if(t>=1){c.hopT=null;c.x=b.x;c.y=b.y;c.state=c.hopNext;c.wait=c.state==='litter'?DEMO.litterSec:rand(.6,1.4);if(c.state==='idle')c.wait=rand(.4,1.2);}return;}
  if(c.state==='idle'||c.state==='linger'||c.state==='litter'){c.wait-=dt;if(c.wait>0)return;
    if(c.state==='litter'){litterDone(c);c.state='linger';c.wait=1+SIGNS.stallLinger*readiness(c)*.5;return;}
    if(c.state==='linger'){hop(c,{x:c.x,y:APPROACH_Y},'idle');return;}
    think(c);}}
function hop(c,to,next){c.state='hop';c.hopFrom={x:c.x,y:c.y};c.hopTo=to;c.hopT=0;c.hopNext=next;}
function arrive(c){
  if(c.state==='leave'){c.el.style.transition='opacity .5s';c.el.style.opacity=0;setTimeout(()=>{c.el.remove();},500);D.cats=D.cats.filter(x=>x!==c);c.gone=true;return;}
  if(c.after==='hopin'&&c.stall>=0){const s=D.stalls[c.stall];const f=FIX[c.stage];hop(c,{x:STALL_X[c.stall]+(c.stage<3?rand(-14,14):0),y:f.perch},'litter');return;}
  c.state='idle';c.wait=rand(1.5,4.5)*(1.4-readiness(c)*.6);}

/* ===== game rules (the real game's formulas, from js/game.js) ===== */
function litterDone(c){const s=D.stalls[c.stall];if(!s)return;const dirty=s.uses>=LITTER.dirtyAfter,p=PERS[c.pers];s.uses++;
  const real=Math.max(1,Math.round(rand(...LITTER.gain)*(dirty?LITTER.dirtyGain:1)));c.comfort=Math.min(100,c.comfort+real);updateCue(c);
  let shown=real*(1+(p.bias||0)*LITTER.showBias);if(p.noise)shown*=rand(1-LITTER.showNoise,1+LITTER.showNoise);
  playSound('litterdone'); // silent slot until Phill's file arrives
  floatAt(c.x,c.y-CAT_H_STALL-10,'+'+Math.max(1,Math.round(shown))+' 💪');
  if(D.sel===c.id)D.glowUntil=Date.now()+LITTER.hintSec*1000;
  drawStall(c.stall);renderCard();}
function advance(){const c=selCat();if(!c||c.graduating)return;
  if(Math.random()<odds(c)){
    if(c.stage===6){graduate(c);return;}
    c.stage++;c.comfort=CFG.startComfort;updateCue(c);playSound('up');react(c,'yay');floatAt(c.x,c.y-hNow(c)-20,'Stage '+(c.stage+1)+'!','gold');
    drawStall(c.stall,true);renderCard(true);
  }else{c.comfort=Math.max(5,c.comfort-CFG.accidentLoss);
    if(!c.practice&&c.stage>0&&Math.random()<slipChance()){c.stage--;c.comfort=CFG.startComfort+CFG.slipBackComfort;playSound('back');
      say(c,pick(CAT_SLIPPED));floatAt(c.x,c.y-hNow(c)-20,'Back to stage '+(c.stage+1),'bad');drawStall(c.stall,true);}
    else{playSound('purr');say(c,pick(CAT_NOT_READY[c.pers]));}
    updateCue(c);react(c,'oops');renderCard();}}
function treat(){const c=selCat();if(!c||c.graduating)return;
  if(D.treats>0)D.treats--;else if(D.coins>=CFG.treatCost){D.coins-=CFG.treatCost;bump('coins');}else{playSound('notreats');say(c,'No treats? 😿');return;}
  const now=Date.now(),again=c.treatT&&now-c.treatT<TREAT_SPAM.windowSec*1000;c.treatN=again?(c.treatN||0)+1:0;c.treatT=now;
  const share=Math.max(TREAT_SPAM.minShare,Math.pow(TREAT_SPAM.mult,c.treatN));c.comfort=Math.min(100,c.comfort+CFG.treatBoost*share);updateCue(c);
  playSound('treat');bump('treats');react(c,'yay');heartAt(c);if(share<1)floatAt(c.x,c.y-hNow(c)-30,'Not as tasty…','bad');renderCard();hud();}
function graduate(c){c.graduating=true;const tip=c.practice?0:Math.max(0,daysLeft(c))*CFG.tipPerDay,pay=c.practice?CFG.tutorialPay:c.fee+tip;
  const before=stars();D.coins+=pay;D.rep++;D.grads++;playSound('graduate');setTimeout(()=>playSound('bank'),2600);
  c.state='idle';c.wait=99;react(c,'yay');raysAt(c.x,c.y-hNow(c)/2);confettiAt(c.x,c.y-hNow(c));floatAt(c.x,c.y-hNow(c)-30,'🎓 +'+pay,'gold');bump('coins');
  renderCard();hud();
  setTimeout(()=>{if(stars()>before)starCard(stars());},3300);
  setTimeout(()=>{const s=D.stalls[c.stall];if(s){s.cat=null;s.uses=s.uses;drawStall(c.stall);}c.stall=-1;
    c.state='leave';c.path=[{x:c.x,y:APPROACH_Y-30},{x:420,y:560},{x:DOOR.x,y:DOOR.y}];
    if(D.sel===c.id){const n=D.cats.find(x=>x!==c&&!x.graduating);D.sel=n?n.id:null;}
    renderAll();},3000);}
function takeClient(id){const k=D.line.findIndex(o=>o.id===id),i=D.stalls.findIndex(s=>s.open&&s.cat==null);if(k<0)return;
  if(i<0){toast('No free stall. Buy one in the Shop!');playSound('notreats');return;}
  const o=D.line.splice(k,1)[0];o.el.style.opacity=0;o.el.style.transform+=' translateX(-160px)';const oe=o.el;setTimeout(()=>oe.remove(),700);o.el=null;
  playSound('door');const c=newCat(o,false);D.cats.push(c);D.stalls[i].cat=c.id;c.stall=i;buildCat(c);
  c.state='walk';c.path=[{x:330,y:560},floorPoint()];c.after='idle';D.sel=c.id;D.selOwner=null;
  sysMsg(o,`🐾 ${o.name} checked in. Due on day ${c.due}.`);closeSheet();renderAll();}
function passClient(id){const k=D.line.findIndex(o=>o.id===id);if(k<0)return;const o=D.line.splice(k,1)[0];
  o.el.style.opacity=0;o.el.style.transform+=' translateX(160px)';const oe=o.el;setTimeout(()=>oe.remove(),700);o.el=null;if(D.selOwner===id)D.selOwner=null;renderAll();renderSheet();}
function scrub(i){const s=D.stalls[i];if(!s||s.uses<LITTER.dirtyAfter)return;s.scrub++;playSound('litterscrub');
  if(s.scrub>=LITTER.cleanTaps){s.uses=0;s.scrub=0;playSound('litterchange');floatAt(STALL_X[i],STALL_FLOOR-120,'✨ Fresh litter!','gold');}drawStall(i);}
function buy(id){
  if(id==='treats'){if(D.coins<CFG.treatCost)return no();D.coins-=CFG.treatCost;D.treats++;bump('treats');bump('coins');}
  if(id==='stall'){const i=D.stalls.findIndex(s=>!s.open);if(i<0||D.coins<DEMO.stallPrice)return no();D.coins-=DEMO.stallPrice;D.stalls[i].open=true;
    playSound('flush');drawStall(i,true);confettiAt(STALL_X[i],STALL_FLOOR-100);setTimeout(()=>stallCard(),900);closeSheet();}
  if(id==='whisper'){if(whisperOn()||D.coins<DEMO.whisperPrice)return no();D.coins-=DEMO.whisperPrice;D.whisperUntil=D.day+DEMO.whisperDays;bump('coins');}
  hud();renderCard();renderSheet();renderShopRow();}
function no(){playSound('notreats');toast('Not enough coins');}

/* ===== the clock ===== */
let hourAcc=0;
function hourTick(){D.hour++;
  D.cats.forEach(c=>{if(c.practice&&!c.graduating){c.comfort=Math.min(100,c.comfort+grow(c)/24);updateCue(c);}});
  if(D.hour>=24){D.hour=0;nextDay();}}
function nextDay(){D.day++;
  D.cats.slice().forEach(c=>{if(c.graduating)return;if(!c.practice)c.comfort=Math.min(100,c.comfort+grow(c));updateCue(c);
    if(c.due!=null&&D.day>c.due){D.rep=Math.max(0,D.rep-CFG.missedRepLoss);floatAt(c.x,c.y-hNow(c)-20,'⏰ −1 point','bad');
      sysMsg(c.owner,`⏰ Time's up. ${c.owner.title} ${c.owner.family} took ${c.name} home.`);
      const s=D.stalls[c.stall];if(s){s.cat=null;drawStall(c.stall);}c.stall=-1;c.graduating=true;
      c.state='leave';c.hopT=null;c.path=[{x:c.x,y:Math.min(c.y,APPROACH_Y)},{x:420,y:560},{x:DOOR.x,y:DOOR.y}];if(D.sel===c.id){const n=D.cats.find(x=>x!==c&&!x.graduating);D.sel=n?n.id:null;}}});
  if(D.line.length<CFG.queueSize){D.line.push(newClient());}
  if(D.whisperUntil===D.day)toast('🔮 The Cat whisperer wore off.');
  renderAll();}

/* ===== owners text (notifications + chat) ===== */
const thread=o=>D.chats[o.id]=D.chats[o.id]||[];
function sysMsg(o,t){if(o)thread(o).push({from:'sys',text:t});}
function ownerSays(o,text,gift){thread(o).push({from:'them',text});if(gift)thread(o).push({from:'gift',n:gift});
  const open=D.sheet==='chat'&&D.chatWith===o.id;if(!open){D.unread[o.id]=(D.unread[o.id]||0)+1;notify(o,text);}
  playSound(gift?'gifttreat':'happytext');renderSheet();badges();}
function randomText(){const owners=[...D.cats.filter(c=>c.owner&&!c.graduating).map(c=>c.owner),...D.line];
  if(owners.length&&!document.hidden&&!$('celeb').classList.contains('show')){const o=pick(owners);
    const line=Math.random()<.65?pick(TIPS[o.pers]||TIPS.any):Math.random()<.5?pick(TIPS.any):pick(PRAISE);ownerSays(o,fill(line,o));}
  setTimeout(randomText,rand(...DEMO.textEvery)*1000);}
function reply(k){const o=ownerById(D.chatWith);if(!o||o.typing)return;const r=DEMO.replies[k];thread(o).push({from:'me',text:r.t});o.typing=true;renderSheet();
  setTimeout(()=>{o.typing=false;o.friendly++;o.mood=Math.min(2,o.mood+.5);
    if(!o.gifted&&o.friendly>=DEMO.gift.after){o.gifted=true;D.treats+=DEMO.gift.treats;bump('treats');ownerSays(o,DEMO.gift.text,DEMO.gift.treats);hud();}
    else ownerSays(o,fill(pick(r.them),o));renderCard();},1200);}
function ownerById(id){return D.line.find(o=>o.id===id)||(D.cats.find(c=>c.owner&&c.owner.id===id)||{}).owner;}
let notifTimer=0,notifOwner=null;
function notify(o,text){const n=$('notif');notifOwner=o.id;
  n.innerHTML=`<span class="face"><img src="demo/img/owner${o.sprite}.webp" alt=""></span><span class="t"><b>${o.title} ${o.family} · ${o.name}'s owner</b><span>${esc(text)}</span></span>`;
  n.classList.add('show');clearTimeout(notifTimer);notifTimer=setTimeout(()=>n.classList.remove('show'),TIP_SHOW*1000+1500);}
const esc=s=>String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));

/* ===== effects ===== */
const hNow=c=>c.state==='litter'||c.state==='linger'?CAT_H_STALL:CAT_H;
function floatAt(x,y,text,kind){const e=document.createElement('div');e.className='float '+(kind||'');e.textContent=text;e.style.left=x+'px';e.style.top=y+'px';world.appendChild(e);setTimeout(()=>e.remove(),1700);}
function heartAt(c){const e=document.createElement('div');e.className='heart';e.textContent='💜';e.style.left=c.x+'px';e.style.top=(c.y-hNow(c)-10)+'px';world.appendChild(e);setTimeout(()=>e.remove(),1500);}
function say(c,t){const b=document.createElement('div');b.className='bubble';b.textContent=t;c.el.querySelectorAll('.bubble').forEach(x=>x.remove());c.el.appendChild(b);setTimeout(()=>b.remove(),2300);}
function react(c,k){c.el.classList.remove('yay','oops');void c.el.offsetWidth;c.el.classList.add(k);setTimeout(()=>c.el.classList.remove(k),700);}
function raysAt(x,y){const e=document.createElement('div');e.className='rays';e.style.left=x+'px';e.style.top=y+'px';e.style.zIndex=2500;world.appendChild(e);setTimeout(()=>e.remove(),3100);}
function confettiAt(x,y){const cols=['#ff8fab','#ffd166','#8be0a4','#7cc6ff','#c39bff','#fff'];for(let k=0;k<26;k++){const e=document.createElement('div');e.className='confetti';
  e.style.left=x+'px';e.style.top=y+'px';e.style.background=pick(cols);e.style.zIndex=2600;const a=rand(0,Math.PI*2),d=rand(80,220);
  e.style.setProperty('--dx',Math.cos(a)*d+'px');e.style.setProperty('--dy',(Math.sin(a)*d+120)+'px');e.style.setProperty('--r',rand(-400,400)+'deg');world.appendChild(e);setTimeout(()=>e.remove(),2300);}}
function bump(id){const e=$(id)&&$(id).closest('.chip');if(!e)return;e.classList.remove('bump');void e.offsetWidth;e.classList.add('bump');}
let toastT=0;function toast(t){const n=$('notif');notifOwner=null;n.innerHTML=`<span class="t"><span>${esc(t)}</span></span>`;n.classList.add('show');clearTimeout(notifTimer);notifTimer=setTimeout(()=>n.classList.remove('show'),2200);}
const STAR_SVG=(fill,id)=>`<svg viewBox="0 0 24 24"><defs><clipPath id="${id}"><rect x="0" y="0" width="${24*fill}" height="24"/></clipPath></defs>
  <path d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7-6.3-3.5-6.3 3.5 1.3-7L1.8 9.2l7.1-.9z" fill="#5a4a72" stroke="#2a2040" stroke-width="1.2"/>
  <path clip-path="url(#${id})" d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7-6.3-3.5-6.3 3.5 1.3-7L1.8 9.2l7.1-.9z" fill="#ffd34d" stroke="#c98a1e" stroke-width="1.2"/>
  <path clip-path="url(#${id})" d="M8 7.5l3-.4" stroke="#fff6c8" stroke-width="1.6" stroke-linecap="round"/></svg>`;
function starCard(n){showCeleb(`<div class="bigstar">${STAR_SVG(1,'bs')}</div><h3>${n} star${n>1?'s':''}!</h3><p>Your academy is now ${n} star${n>1?'s':''}. Clients will pay more.</p>`,'star');}
function stallCard(){showCeleb(`<img src="demo/img/fix_s7.webp" alt="" style="height:120px;margin:0 auto"><h3>New stall!</h3><p>One more cat can train at a time. Take a client from the line.</p>`,'newstall');}
let celebAt=0;function showCeleb(html,snd){const c=$('celeb');c.innerHTML=`<div class="card"><button class="x" data-act="celebx">✕</button>${html}<div class="tap">Tap to close</div></div>`;
  c.classList.add('show');celebAt=Date.now();playSound(snd);}

/* ===== drawing the panel ===== */
function hud(){$('day').textContent=D.day;$('coins').textContent=D.coins.toLocaleString();$('treats').textContent=D.treats;
  const n=stars(),lo=n?CFG.starAt[n-1]:0,hi=CFG.starAt[n];let h='';
  for(let k=0;k<5;k++){const f=k<n?1:k===n&&hi?clamp((D.rep-lo)/(hi-lo),0,1):0;h+=`<span class="star${D.popStar===k?' pop':''}">${STAR_SVG(f,'st'+k)}</span>`;}
  if($('stars').dataset.k!==h){$('stars').innerHTML=h;$('stars').dataset.k=h;}
  $('starnote').textContent=hi?`${hi-D.rep} more grad${hi-D.rep>1?'s':''} for ★${n+1}`:'Five stars!';
  $('mute').textContent=Audio_.settings.muted?'🔇':'🔊';}
function cueOf(c){const r=readiness(c);
  if(c.graduating)return{cls:'',t:'🎓 Graduating!'};
  if(c.state==='litter')return{cls:'mid',t:'🚽 Using the litter…'};
  if(r>SIGNS.eagerAbove)return{cls:'',t:'✨ Ready for Next Step!'};
  if(r>=SIGNS.tenseBelow)return{cls:'mid',t:'🤔 Getting there…'};
  return{cls:'low',t:'😿 Nervous, ears back'};}
let cardKey='';
function renderCard(popDot){const c=selCat(),card=$('catcard'),ct=$('contract');
  if(!c){card.innerHTML=`<div class="empty">No cat selected. Tap a cat on the floor, or take a client from the line.</div>`;
    ct.innerHTML=`<span class="av"><img src="demo/img/i_contracts.webp" alt=""></span><span class="t"><b>Contracts</b><span>${D.line.length} client${D.line.length===1?'':'s'} waiting outside</span></span><img class="medal" src="demo/img/i_medal.webp" alt="">`;cardKey='';return;}
  const dl=daysLeft(c),cue=cueOf(c),whisper=whisperOn();
  const key=JSON.stringify([c.id,c.stage,cue.t,dl,c.graduating,whisper&&Math.round(odds(c)*100),D.whisperUntil-D.day,c.owner&&c.owner.mood,Date.now()<D.glowUntil,D.treats>0,D.coins>=CFG.treatCost]);
  if(key===cardKey&&!popDot)return;cardKey=key;
  const o=c.owner;
  ct.innerHTML=o?`<span class="av"><img src="demo/img/owner${o.sprite}.webp" alt=""></span><span class="t"><b>Contract #${String(o.no).padStart(3,'0')}</b><span>The ${o.family} Family · ${c.name}</span></span><img class="medal" src="demo/img/i_medal.webp" alt="">`
    :`<span class="av cat"><img src="${catImg(c)}" alt=""></span><span class="t"><b>Practice cat</b><span>${c.name} is your own cat: no deadline</span></span><img class="medal" src="demo/img/i_medal.webp" alt="">`;
  let dots='';for(let k=0;k<7;k++)dots+=`<span class="dot${k<c.stage?' done':k===c.stage?' now':''}${popDot&&k===c.stage-1?' pop':''}"></span>`;
  card.innerHTML=`<div class="cc-top"><div class="portrait">${c.graduating?'<i class="prays"></i>':''}<img src="${catImg(c)}"${hueStyle(c)} alt=""></div>
    <div class="cc-info"><div class="cc-name">${c.name}<span class="heart2">${o&&o.mood>=1?'♥':'♡'}</span></div>
      <div class="cc-pers">${PERS[c.pers].name} · ${c.practice?'Practice cat':'Client cat'}</div>
      <div class="cc-line"><img src="demo/img/i_coin.webp" alt="">Fee: <b>${c.practice?CFG.tutorialPay:c.fee}</b></div>
      <div class="cc-line"><img src="demo/img/i_day.webp" alt="">${c.practice?'Deadline: none ∞':`Deadline: Day ${c.due} <span class="${dl<=5?'late':''}">(${dl<=0?'today!':dl+' left'})</span>`}</div></div></div>
    <div class="cc-prog"><b>Training Progress<span>${STAGES[c.stage]}</span></b><div class="dots">${dots}</div></div>
    ${whisper||c.graduating?`<div class="cue ${cue.cls}">${cue.t}${whisper?` · <span class="odds">🔮 ${Math.round(odds(c)*100)}% · ⏳ ${D.whisperUntil-D.day}d</span>`:''}</div>`:''}<!-- the readiness pill comes with the Cat whisperer only (Phill, 2026-11-29) -->
    <div class="btns"><button class="btn adv${Date.now()<D.glowUntil?' glow':''}" data-act="advance" ${c.graduating?'disabled':''}>Advance ▶</button>
      <button class="btn trt" data-act="treat" ${c.graduating?'disabled':''}>Treat ♥ <small>${D.treats>0?'×'+D.treats:CFG.treatCost+'¢'}</small></button></div>`;}
function renderShopRow(){const r=$('shoprow');const st=D.stalls.find(s=>!s.open);
  r.innerHTML=`<h4>Shop</h4><div class="sgrid">
    <button data-act="buy" data-id="treats"><span class="ic"><img src="demo/img/i_shoptreat.webp" alt=""></span>Treat · ${CFG.treatCost}</button>
    <button data-act="buy" data-id="stall" ${st?'':'disabled'}><span class="ic">🚽</span>${st?'Stall · '+DEMO.stallPrice:'Sold out'}</button>
    <button data-act="buy" data-id="whisper" ${whisperOn()?'disabled':''}><span class="ic">🔮</span>${whisperOn()?`${D.whisperUntil-D.day} days`:'Whisper · '+DEMO.whisperPrice}</button></div>
    <p class="howto">Tap a cat, read its tail, ears and stall visits, then press <b>Advance</b> when it looks ready. Tap a client on the street to take their cat.</p>`;}
function badges(){const n=Object.values(D.unread).reduce((a,b)=>a+b,0);$('chatbadge').textContent=n;$('chatbadge').classList.toggle('on',n>0);}

/* ===== sheets ===== */
function openSheet(k,opt){D.sheet=k;if(k==='chat'){const owners=chatOwners();D.chatWith=opt||(owners.find(o=>D.unread[o.id])||(selCat()&&selCat().owner)||owners[0]||{}).id||null;}
  $('sheet').classList.add('open');$('sheet').classList.toggle('chatmode',k==='chat');renderSheet();
  document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('on',b.dataset.sheet===k));}
function closeSheet(){D.sheet=null;$('sheet').classList.remove('open');document.querySelectorAll('.nav button').forEach(b=>b.classList.remove('on'));}
const chatOwners=()=>[...D.cats.filter(c=>c.owner&&!c.gone).map(c=>c.owner),...D.line];
const head=(icon,title)=>`<div class="sh-head"><h2><img src="demo/img/${icon}.webp" alt="">${title}</h2><button class="x" data-act="close">✕</button></div>`;
const facePic=o=>`<span class="pic person"><img src="demo/img/owner${o.sprite}.webp" alt=""></span>`;
function renderSheet(){const k=D.sheet,b=$('sheetbox');if(!k)return;
  if(k==='cats'){b.innerHTML=head('i_cats','Cats')+`<div class="sh-body">${D.cats.filter(c=>!c.gone).map(c=>{const dl=daysLeft(c);
      return`<button class="row${D.sel===c.id?' sel':''}" data-act="pickcat" data-id="${c.id}"><span class="pic"><img src="${catImg(c)}"${hueStyle(c)} alt=""></span>
      <span class="info"><b>${c.name} ${c.graduating?'🎓':''}</b><span>${PERS[c.pers].name} · Stage ${c.stage+1} of 7 · ${c.practice?'no deadline':dl+' day'+(dl===1?'':'s')+' left'}</span></span></button>`;}).join('')||'<div class="note">No cats inside yet. Take a client from the line.</div>'}
      <div class="note">Tap a cat to select it. Watch the tail, the ears and how often it visits its stall.</div></div>`;}
  if(k==='contracts'){const free=D.stalls.some(s=>s.open&&s.cat==null);
    b.innerHTML=head('i_contracts','Contracts')+`<div class="sh-body"><div class="note">Waiting outside (${D.line.length}/${CFG.queueSize})${free?'':' · no free stall, buy one in the Shop'}</div>
      ${D.line.map(o=>`<div class="row${D.selOwner===o.id?' sel':''}">${facePic(o)}<span class="info"><b>${o.name} · ${PERS[o.pers].name}</b>
        <span>#${String(o.no).padStart(3,'0')} · The ${o.family} Family</span><span>💰 ${o.fee} coins · ⏳ ${o.days} days</span></span>
        <button class="mini" data-act="take" data-id="${o.id}" ${free?'':'disabled'}>Take</button><button class="mini no" data-act="pass" data-id="${o.id}">Pass</button></div>`).join('')||'<div class="note">Nobody in line right now. A new client comes every day.</div>'}
      <div class="note">In the academy</div>
      ${D.cats.filter(c=>c.owner&&!c.gone).map(c=>`<button class="row${D.sel===c.id?' sel':''}" data-act="pickcat" data-id="${c.id}">${facePic(c.owner)}<span class="info"><b>#${String(c.owner.no).padStart(3,'0')} The ${c.owner.family} Family</b>
        <span>${c.name} · 💰 ${c.fee} · due day ${c.due}</span></span></button>`).join('')||'<div class="note">No client cats inside yet.</div>'}</div>`;}
  if(k==='shop'){const st=D.stalls.find(s=>!s.open);
    b.innerHTML=head('i_shop','Shop')+`<div class="sh-body"><div class="shopgrid">
      <button class="tile" data-act="buy" data-id="treats"><span class="ic"><img src="demo/img/i_shoptreat.webp" alt=""></span><span class="info"><b>Treats</b><span>${UPS[0].desc}</span></span><span class="price"><img src="demo/img/i_coin.webp" alt="">${CFG.treatCost}</span></button>
      <button class="tile" data-act="buy" data-id="stall" ${st?'':'disabled'}><span class="ic">🚽</span><span class="info"><b>New stall</b><span>${st?'Unlocks the locked stall, so one more cat can train.':'All 4 stalls are open (the most in Level 1).'}</span></span><span class="price">${st?`<img src="demo/img/i_coin.webp" alt="">${DEMO.stallPrice}`:'Sold out'}</span></button>
      <button class="tile" data-act="buy" data-id="whisper" ${whisperOn()?'disabled':''}><span class="ic">🔮</span><span class="info"><b>Cat whisperer</b><span>${whisperOn()?`On for ${D.whisperUntil-D.day} more days: the real odds show on the cat card.`:UPS[2].desc}</span></span><span class="price">${whisperOn()?'On':`<img src="demo/img/i_coin.webp" alt="">${DEMO.whisperPrice}`}</span></button>
      </div></div>`;}
  if(k==='chat'){const owners=chatOwners(),o=ownerById(D.chatWith);if(o)D.unread[o.id]=0;badges();
    const msgs=o?thread(o):[];
    b.innerHTML=head('i_chat',o?`${o.title} ${o.family}`:'Chat')+`<div class="who">${owners.map(w=>`<button class="${o&&w.id===o.id?'on':''}" data-act="chatwith" data-id="${w.id}"><span class="face"><img src="demo/img/owner${w.sprite}.webp" alt=""></span>${w.name}${D.unread[w.id]?'<i class="dotu"></i>':''}</button>`).join('')}</div>
      <div class="thread" id="thread">${o?'':'<div class="msg sys">No owners to text yet. Take a client from the line.</div>'}${o?`<div class="msg sys">${o.name}'s owner · ${D.cats.some(c=>c.owner===o)?'cat in the academy':'waiting outside'}</div>`:''}
      ${msgs.map(m=>m.from==='gift'?`<div class="gift"><span>🎁</span>Gift Received!<br>+${m.n} Treats</div>`:`<div class="msg ${m.from}">${esc(m.text)}</div>`).join('')}${o&&o.typing?'<div class="typing">•••</div>':''}</div>
      <div class="chips2">${DEMO.replies.map((r,i)=>`<button data-act="reply" data-k="${i}" ${!o||o.typing?'disabled':''}>${r.t}</button>`).join('')}</div>`;
    const t=$('thread');t.scrollTop=t.scrollHeight;}}

/* ===== layout: fit the academy (whole picture on wide screens; swipe around on phones) ===== */
let scale=1,cover=false;
function layout(){const box=$('yardbox'),bw=box.clientWidth,bh=box.clientHeight;if(!bw||!bh)return;
  const c=Math.min(bw/W,bh/H),k=Math.max(bw/W,bh/H);cover=k/c>1.3;scale=cover?k:c;
  $('sizer').style.width=W*scale+'px';$('sizer').style.height=H*scale+'px';world.style.transform=`scale(${scale})`;
  world.style.setProperty('--ui',Math.min(1.6,Math.max(1,.62/scale)).toFixed(2));$('yardwrap').classList.toggle('cover',cover);$('follow').classList.toggle('on',D.follow);}
function camera(dt){if(!cover||!D.follow||dragging)return;const c=selCat();if(!c)return;const box=$('yardbox');
  const tx=clamp(c.x*scale-box.clientWidth/2,0,W*scale-box.clientWidth),ty=clamp((c.y-60)*scale-box.clientHeight/2,0,H*scale-box.clientHeight);
  const e=1-Math.exp(-CFG.camEase*dt);box.scrollLeft+= (tx-box.scrollLeft)*e;box.scrollTop+=(ty-box.scrollTop)*e;}
let dragging=false,dragT=0;
$('yardbox').addEventListener('pointerdown',()=>{dragging=true;});
addEventListener('pointerup',()=>{if(dragging){dragging=false;}});
$('yardbox').addEventListener('wheel',()=>{D.follow=false;layout();},{passive:true});
$('yardbox').addEventListener('touchmove',()=>{D.follow=false;$('follow').classList.remove('on');},{passive:true});

/* ===== input ===== */
document.addEventListener('click',e=>{const t=e.target.closest('[data-act]');
  if($('celeb').classList.contains('show')){if(t&&t.dataset.act==='celebx'||Date.now()-celebAt>CELEB_RUNWAY.sec*1000){$('celeb').classList.remove('show');}return;}
  if(!t){if(e.target===$('sheet'))closeSheet();return;}
  const before=SOUND_CALLS,a=t.dataset.act,id=+t.dataset.id;
  if(a==='cat'){const c=catById(id);if(c&&!c.gone){D.sel=id;D.selOwner=null;D.follow=true;layout();renderAll();}}
  else if(a==='owner'){D.selOwner=id;drawLine();openSheet('contracts');}
  else if(a==='advance')advance();
  else if(a==='treat')treat();
  else if(a==='sheet'){const k=t.dataset.sheet;D.sheet===k?closeSheet():openSheet(k);}
  else if(a==='close')closeSheet();
  else if(a==='pickcat'){D.sel=id;D.follow=true;closeSheet();layout();renderAll();}
  else if(a==='take')takeClient(id);
  else if(a==='pass')passClient(id);
  else if(a==='buy')buy(t.dataset.id);
  else if(a==='shopstall')openSheet('shop');
  else if(a==='scrub')scrub(+t.dataset.i);
  else if(a==='chatwith'){D.chatWith=id;renderSheet();}
  else if(a==='reply')reply(+t.dataset.k);
  else if(a==='notif'){if(notifOwner){openSheet('chat',notifOwner);}$('notif').classList.remove('show');}
  else if(a==='mute'){setMuted(!Audio_.settings.muted);hud();}
  else if(a==='follow'){D.follow=!D.follow;layout();}
  if(SOUND_CALLS===before&&a!=='cat'&&a!=='owner'&&a!=='scrub')playSound('click');});

function renderAll(){hud();drawLine();D.stalls.forEach((s,i)=>drawStall(i));renderCard();renderShopRow();renderSheet();badges();}

/* ===== start ===== */
function start(){
  const corner=newCat({name:'Corner',pers:'steady',stage:3,sprite_:'corner'},true),panela=newCat({name:'Panela',pers:'scaredy',stage:1,sprite_:'panela'},true);
  const first=newClient();first.pers='diva';first.sprite=0;const biscuit=newCat(first,false);
  [corner,panela,biscuit].forEach((c,i)=>{D.cats.push(c);D.stalls[i].cat=c.id;c.stall=i;const p=[{x:880,y:640},{x:640,y:540},{x:1120,y:610}][i];c.x=p.x;c.y=p.y;c.state='idle';c.wait=rand(.5,2.5);});
  corner.comfort=80;updateCue(corner);
  thread(first).push({from:'them',text:fill(pick(OWNER_LINES.hi),first)});
  for(let k=0;k<DEMO.lineStart;k++)D.line.push(newClient());
  buildStalls();D.cats.forEach(buildCat);D.sel=corner.id;
  renderAll();layout();
  const box=$('yardbox');box.scrollLeft=(W*scale-box.clientWidth)/2;box.scrollTop=H*scale-box.clientHeight;
  setTimeout(randomText,9000);
  let last=performance.now();
  function frame(now){const dt=Math.min(.1,(now-last)/1000);last=now;
    const paused=document.hidden||$('celeb').classList.contains('show');
    if(!paused){hourAcc+=dt;while(hourAcc>=CFG.secPerHour){hourAcc-=CFG.secPerHour;hourTick();}
      $('clock').style.width=((D.hour+hourAcc/CFG.secPerHour)/24*100).toFixed(1)+'%';
      D.cats.slice().forEach(c=>{step(c,dt);if(!c.gone)drawCat(c);});camera(dt);
      if(D.sel)renderCard();}
    requestAnimationFrame(frame);}
  requestAnimationFrame(frame);}
addEventListener('resize',()=>{layout();});if(window.ResizeObserver)new ResizeObserver(()=>layout()).observe($('yardbox'));
Promise.all(Object.values(IMG).map(i=>i.decode().catch(()=>{}))).then(start);
