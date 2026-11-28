/* Litter Legends — builds the screen from game state, handles clicks, moves cats, runs the clock. */
const $=id=>document.getElementById(id);
/* stall positions, % of floor width: wide screens vs phones */
const narrow=matchMedia('(max-width: 600px)');
const geo=()=>narrow.matches?{left:[3,27,51,75],w:22}:{left:[19,35,51,67],w:15};
const ENTRY={x:9,y:6};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let selCat=null,selClient=null,resetArm=0,lastKey='',tick=0;
const walkers=new Map(),arriving=new Set();

const clockLabel=h=>`${(h+11)%12+1} ${h<12?'AM':'PM'}`;

/* ===== STATIC PARTS (rebuilt only when something structural changes) ===== */
function render(){
  if(!S.queue.find(o=>o.id===selClient))selClient=S.queue[0]&&S.queue[0].id;
  const fl=flash&&flash.until>Date.now()?flash:null;
  const key=JSON.stringify([S.slots.map(s=>s.cat&&[s.cat.id,s.cat.stage,s.cat.blocked]),S.queue.map(o=>o.id),selClient,selCat,S.up,
    S.event&&S.event.spots.length,S.grads.length,S.won,fl&&fl.i+fl.type,resetArm>Date.now()]);
  if(key!==lastKey){lastKey=key;
    $('alerts').innerHTML=(S.won?`<div class="alert win">🏆 Five-star academy. You're a Litter Legend. Keep going for a bigger wall.</div>`:'')+
      (S.event?`<div class="alert">🧹 Litter is all over the floor. No cat improves until you click every pile.</div>`:'');
    $('clients').innerHTML=S.queue.map(o=>`<button class="client ${o.id===selClient?'sel':''}" data-act="client" data-id="${o.id}" aria-label="Client with ${esc(o.name)}">${personArt(o)}</button>`).join('');
    $('stalls').innerHTML=Array.from({length:CFG.maxStalls},(_,i)=>{const sl=S.slots[i],locked=!sl,c=sl&&sl.cat;
      return `<div class="stall ${locked?'locked':''} ${fl&&fl.i===i?fl.type:''}" style="left:${geo().left[i]}%;width:${geo().w}%">${stallArt(c||null,locked)}
      ${c?`<span class="plate">${esc(c.name)}</span>`:''}</div>`}).join('');
    $('mess').innerHTML=S.event?S.event.spots.map((p,k)=>`<button class="pile" data-act="sweep" data-k="${k}" style="left:${p.x}%;top:${p.y}%" aria-label="Sweep litter">${messArt()}</button>`).join(''):'';
    $('door').innerHTML=doorCard();
    const cats=S.slots.map((s,i)=>[s.cat,i]).filter(x=>x[0]);
    $('cards').innerHTML=cats.length?cats.map(([c,i])=>catCard(c,i,fl)).join(''):'<p class="empty">No cats yet. Take a client from the line outside.</p>';
    $('ups').innerHTML=UPS.map(u=>{const l=S.up[u.id],max=l>=u.cost.length;
      return `<div class="up"><div><h3>${u.name}</h3><p>${u.desc}</p></div><button data-act="buy" data-id="${u.id}" id="b-${u.id}" ${max?'disabled':''}>${max?'Owned':u.cost[l]+' coins'}</button></div>`}).join('');
    $('wall').innerHTML=S.grads.length?`<div class="wall">${S.grads.slice(0,12).map(g=>`<div class="chip"><b><span class="dot" style="background:${esc(g.color)}"></span>${esc(g.name)}</b><span>${g.days} days · +${g.pay} coins</span></div>`).join('')}</div>`
      :'<p class="empty">No graduates yet. Every cat who makes it to the toilet goes here.</p>';
    $('resetBtn').textContent=resetArm>Date.now()?'Click again to reset everything':'Reset game';
    syncWalkers();
  }
  playFX();live();
}
function doorCard(){const o=S.queue.find(q=>q.id===selClient);if(!o)return'';const p=PERS[o.pers],free=freeSlot()>=0;
  return `<div class="card door"><span class="kicker">At the door</span>
    <div class="row"><h3>${esc(o.name)}</h3><span class="tag">${p.name}</span></div>
    <p class="hint">${p.hint}</p>
    <div class="deal"><span>Pays ${o.fee} coins</span><span>Deadline: ${o.days} days</span></div>
    <div class="btns"><button data-act="accept" data-id="${o.id}" ${free?'':'disabled'}>${free?'Take this cat':'No open stall'}</button><button class="alt" data-act="pass" data-id="${o.id}">Send away</button></div></div>`;}
function catCard(c,i,fl){const p=PERS[c.pers];
  return `<div class="card ${selCat===c.id?'sel':''} ${fl&&fl.i===i?fl.type:''}" id="card-${c.id}" data-act="select" data-id="${c.id}">
    <div class="row"><h3><span class="dot" style="background:${esc(c.color)}"></span>${esc(c.name)}</h3><span class="tag">${p.name}</span></div>
    <div class="deal">${c.tutorial?'<span>Your cat · 60 coins · no deadline</span>':`<span>Pays ${c.fee} + tip</span><span class="due" id="d${i}"></span>`}</div>
    <p class="stg">Stage ${c.stage+1} of 7 · ${STAGES[c.stage]}</p>
    <ol class="track" aria-hidden="true">${STAGES.map((s,k)=>`<li class="${k<c.stage?'done':k===c.stage?'now':''}"></li>`).join('')}</ol>
    <p class="cue" id="c${i}"></p>
    ${c.blocked?`<button class="warn wide" data-act="lid" data-i="${i}">Lift the lid</button>`
      :`<div class="btns"><button data-act="adv" data-i="${i}">${c.stage===6?'Try graduation':'Advance'}</button><button class="alt" data-act="treat" data-i="${i}" id="t${i}">Treat · ${CFG.treatCost}</button></div>`}
  </div>`;}

/* ===== NUMBERS THAT CHANGE EVERY TICK ===== */
function live(){const st=stars();
  $('day').textContent=S.day;$('clock').textContent=clockLabel(S.hour);$('coins').textContent=S.coins;
  $('stars').textContent='★'.repeat(st)+'☆'.repeat(5-st);
  const need=st<5?CFG.starAt[st]-S.rep:0;
  $('repnext').textContent=st>=5?'Max rating':`${need} grad${need>1?'s':''} to next star`;
  S.slots.forEach((sl,i)=>{const c=sl.cat;if(!c)return;
    const ce=$('c'+i);if(ce)ce.textContent=c.blocked?"Can't reach the toilet. The lid is down.":S.up.whisper?`Whisperer says: ${Math.round(odds(c)*100)}% chance right now`:'';
    const d=$('d'+i);if(d){const l=daysLeft(c);d.textContent=l<=0?'Due today!':`Due in ${l} day${l>1?'s':''}`;d.classList.toggle('late',l<=5);}
    const t=$('t'+i);if(t)t.disabled=S.coins<CFG.treatCost;});
  UPS.forEach(u=>{const b=$('b-'+u.id),l=S.up[u.id];if(b&&l<u.cost.length)b.disabled=S.coins<u.cost[l];});
  $('log').innerHTML=S.log.map(m=>`<li>${esc(m)}</li>`).join('');
  for(const w of walkers.values())mood(w);}

/* ===== FLOATING TEXT OVER STALLS ===== */
function playFX(){while(FX.length){const f=FX.shift(),el=document.createElement('span');
  el.className='float'+(f.bad?' bad':'');el.textContent=f.text;el.style.left=(geo().left[f.slot]+geo().w/2)+'%';
  $('fx').appendChild(el);setTimeout(()=>el.remove(),1400);}}

/* ===== WANDERING CATS ===== */
/* ready cats choose their own stall more often and linger there */
const newTarget=(w,i)=>{const g=geo(),r=w.r||0;w.toStall=Math.random()<SIGNS.stallMin+(SIGNS.stallMax-SIGNS.stallMin)*r&&g.left[i]!=null;
  if(w.toStall){w.tx=g.left[i]+g.w/2+rand(-3,3);w.ty=rand(64,70);}else{w.tx=rand(8,92);w.ty=rand(18,58);}};
function mood(w){const c=S.slots[w.slot]&&S.slots[w.slot].cat;if(!c)return;const r=c.blocked?0:readiness(c);w.r=r;
  w.el.style.setProperty('--tail',(SIGNS.tailSlow-(SIGNS.tailSlow-SIGNS.tailFast)*r).toFixed(2)+'s');
  w.el.classList.toggle('tense',r<SIGNS.tenseBelow);w.el.classList.toggle('eager',r>SIGNS.eagerAbove);
  if(reduce){const g=geo(),near=r>.5;if(near!==w.near){w.near=near;w.x=near?g.left[w.slot]+g.w/2:rand(10,90);w.y=near?66:rand(20,55);place(w);}}}
function syncWalkers(){const ids=new Set();
  S.slots.forEach((sl,i)=>{const c=sl.cat;if(!c)return;ids.add(c.id);let w=walkers.get(c.id);
    if(!w){const el=document.createElement('button');el.className='walker';el.dataset.act='select';el.dataset.id=c.id;
      el.setAttribute('aria-label',c.name);el.innerHTML=walkerArt(c);
      const fromDoor=arriving.has(c.id);arriving.delete(c.id);
      w={el,x:fromDoor?ENTRY.x:rand(10,90),y:fromDoor?ENTRY.y:rand(20,58),wait:fromDoor?0:rand(0,2),face:1,blocked:c.blocked};
      w.slot=i;mood(w);newTarget(w,i);$('cats').appendChild(el);walkers.set(c.id,w);}
    if(w.blocked!==c.blocked){w.blocked=c.blocked;w.el.innerHTML=walkerArt(c);}
    w.slot=i;mood(w);w.el.classList.toggle('sel',selCat===c.id);place(w);});
  for(const[id,w]of walkers)if(!ids.has(id)){w.el.remove();walkers.delete(id);}}
function place(w){w.el.style.left=w.x+'%';w.el.style.top=w.y+'%';w.el.style.setProperty('--face',w.face);w.el.style.zIndex=Math.round(w.y);}
let last=performance.now();
function frame(now){const dt=Math.min(.1,(now-last)/1000);last=now;
  if(!reduce&&!document.hidden)for(const w of walkers.values()){
    if(w.blocked){const g=geo();w.tx=g.left[w.slot]+g.w/2;w.ty=66;}
    if(w.wait>0){w.wait-=dt;continue;}
    const dx=w.tx-w.x,dy=(w.ty-w.y)*1.6,dist=Math.hypot(dx,dy),stepLen=CFG.walkSpeed*dt;
    if(dist<stepLen){w.x=w.tx;w.y=w.ty;const atStall=w.toStall||w.blocked;w.el.classList.toggle('atstall',atStall);
      w.wait=atStall?rand(1,2)+w.r*SIGNS.stallLinger:rand(1,3.5)*(1-.5*w.r);
      if(!w.blocked)newTarget(w,w.slot);}
    else{if(w.el.classList.contains('atstall'))w.el.classList.remove('atstall');w.x+=dx/dist*stepLen;w.y+=dy/dist*stepLen/1.6;if(Math.abs(dx)>.5)w.face=dx<0?-1:1;}
    place(w);}
  requestAnimationFrame(frame);}
requestAnimationFrame(frame);
narrow.addEventListener('change',()=>{lastKey='';render();});

/* ===== CLICKS ===== */
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,i=+b.dataset.i;
  if(a==='adv')advance(i);else if(a==='treat')treat(i);else if(a==='lid')liftLid(i);
  else if(a==='client')selClient=b.dataset.id;
  else if(a==='accept'){const before=S.queue.find(o=>o.id===b.dataset.id);const slot=accept(b.dataset.id);
    if(slot>=0){const c=S.slots[slot].cat;arriving.add(c.id);selCat=c.id;}}
  else if(a==='pass')sendAway(b.dataset.id);
  else if(a==='sweep')sweep(+b.dataset.k);
  else if(a==='buy')buy(b.dataset.id);
  else if(a==='select'){if(e.target.closest('button')&&e.target.closest('button')!==b)return;selCat=b.dataset.id;
    render();const card=$('card-'+selCat);if(card&&b.classList.contains('walker'))card.scrollIntoView({block:'nearest',behavior:reduce?'auto':'smooth'});return;}
  else if(a==='reset'){if(resetArm>Date.now()){fresh();resetArm=0;selCat=null;for(const w of walkers.values())w.el.remove();walkers.clear();save();}
    else{resetArm=Date.now()+3000;setTimeout(render,3100);}}
  render();});

/* ===== GAME CLOCK ===== */
setInterval(()=>{if(document.hidden)return;tick++;if(tick<CFG.secPerHour)return;tick=0;
  S.hour++;if(S.hour>=24){S.hour=0;nextDay();render();}else{save();live();}},1000);
render();save();
