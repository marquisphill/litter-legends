/* Litter Legends — builds the screen from game state, handles clicks, moves cats, runs the clock. */
const $=id=>document.getElementById(id);
/* stall positions, % of floor width: wide screens vs phones */
const narrow=matchMedia('(max-width: 600px)');
const geo=()=>narrow.matches?{left:[3,27,51,75],w:22}:{left:[19,35,51,67],w:15};
const ENTRY={x:9,y:6};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let selCat=null,selClient=null,resetArm=0,lastKey='',tick=0;
const walkers=new Map(),arriving=new Set(),celebrating=new Set();
let shownGrads=null; // the wall count lags until the graduation sprite lands

const clockLabel=h=>`${(h+11)%12+1} ${h<12?'AM':'PM'}`;

/* ===== STATIC PARTS (rebuilt only when something structural changes) ===== */
function render(){
  if(!S.queue.find(o=>o.id===selClient))selClient=S.queue[0]&&S.queue[0].id;
  if(!S.slots.some(s=>s.cat&&s.cat.id===selCat)){const f=S.slots.find(s=>s.cat);selCat=f?f.cat.id:null;}
  const fl=flash&&flash.until>Date.now()?flash:null;
  const key=JSON.stringify([S.slots.map(s=>s.cat&&[s.cat.id,s.cat.stage,s.cat.blocked,!!s.cat.graduating]),S.queue.map(o=>o.id),selClient,selCat,S.up,
    S.event&&S.event.spots.length,S.grads.length,S.won,fl&&fl.i+fl.type]);
  if(key!==lastKey){lastKey=key;
    $('alerts').innerHTML=(S.won?`<div class="alert win">🏆 Legend!</div>`:'')+(S.event?`<div class="alert">🧹 Sweep!</div>`:'');
    $('clients').innerHTML=S.queue.map(o=>`<button class="client ${o.id===selClient?'sel':''}" data-act="client" data-id="${o.id}" aria-label="Client with ${esc(o.name)}">${personArt(o)}</button>`).join('');
    $('stalls').innerHTML=Array.from({length:CFG.maxStalls},(_,i)=>{const sl=S.slots[i],locked=!sl,c=sl&&sl.cat;
      return `<div class="stall ${locked?'locked':''} ${fl&&fl.i===i?fl.type:''}" style="left:${geo().left[i]}%;width:${geo().w}%">${stallArt(c||null,locked)}
</div>`}).join('');
    $('mess').innerHTML=S.event?S.event.spots.map((p,k)=>`<button class="pile" data-act="sweep" data-k="${k}" style="left:${p.x}%;top:${p.y}%" aria-label="Sweep litter">${messArt()}</button>`).join(''):'';
    $('door').innerHTML=doorCard();
    const cats=S.slots.map((s,i)=>[s.cat,i]).filter(x=>x[0]);
    $('catpick').innerHTML=cats.map(([c])=>`<button class="pick ${selCat===c.id?'sel':''}" data-act="select" data-id="${c.id}" aria-label="${esc(c.name)}" title="${esc(c.name)}">${walkerArt(c,false)}</button>`).join('');
    const pick=cats.find(([c])=>c.id===selCat);
    $('catdetail').innerHTML=pick?catDetail(pick[0],pick[1],fl):'<p class="empty">Take a cat from the line outside ↑</p>';
    $('ups').innerHTML=UPS.map(u=>{const l=S.up[u.id],max=l>=u.cost.length,ic=UP_ICON[u.id];
      return `<button class="up ${max?'owned':''}" data-act="buy" data-id="${u.id}" id="b-${u.id}" ${max?'disabled':''} title="${u.name}: ${u.desc}" aria-label="${u.name}${max?' (owned)':', '+u.cost[l]+' coins'}">
        <span class="ico">${ic[0]}</span><span class="uname">${ic[1]}</span><span class="cost">${max?'✓':'🪙'+u.cost[l]}</span></button>`}).join('');
    syncWalkers();
  }
  playFX();live();
}
const UP_ICON={bath:['🚪','Stall'],litter:['✨','Litter'],whisper:['🔮','Whisper'],flush:['🚽','Flush']};
function doorCard(){const o=S.queue.find(q=>q.id===selClient);if(!o)return'';const p=PERS[o.pers],free=freeSlot()>=0;
  return `<div class="door" title="${esc(o.name)}">
    <div class="doorcat">${walkerArt(o)}</div>
    <div class="doorinfo"><span class="tag" title="${p.hint}">${p.name}</span>
      <div class="nums"><span title="Pays">🪙 ${o.fee}</span><span title="Deadline">⏳ ${o.days}d</span></div></div>
    <div class="doorbtns"><button class="take" data-act="accept" data-id="${o.id}" ${free?'':'disabled'} aria-label="Take ${esc(o.name)}">${free?'Take':'Full'}</button>
      <button class="pass" data-act="pass" data-id="${o.id}" aria-label="Send away">✕</button></div></div>`;}
function catDetail(c,i,fl){const p=PERS[c.pers];
  return `<div class="detail ${fl&&fl.i===i?fl.type:''}">
    <div class="portrait">
      <div class="ptop"><b class="pname">${esc(c.name)}</b><span class="tag" title="${p.hint}">${p.name}</span></div>
      <div class="walker ${c.graduating?'celebrate':''}" id="portrait">${walkerArt(c)}</div>
      <div class="pchips"><span title="Pays">🪙 ${c.tutorial?60:c.fee+'+'}</span><span id="dd" title="Deadline">${c.tutorial?'⏳ ∞':''}</span></div>
    </div>
    <ol class="pips" aria-label="Stage ${c.stage+1} of 7" title="${STAGES[c.stage]}">${STAGES.map((s,k)=>`<li class="${k<c.stage?'done':k===c.stage?'now':''}">${k+1}</li>`).join('')}</ol>
    <p class="cue" id="dc"></p>
    ${c.graduating?`<div class="gradbanner">🎓</div>`:c.blocked?`<button class="advance lid" data-act="lid" data-i="${i}">Lift lid</button>`
      :`<div class="actions"><button class="advance" data-act="adv" data-i="${i}">${c.stage===6?'Graduate':'Advance'}</button><button class="treat" data-act="treat" data-i="${i}" id="dt" aria-label="Treat, ${CFG.treatCost} coins">🐟<small>${CFG.treatCost}</small></button></div>`}
  </div>`;}

/* ===== POP-UP SHEETS: help, graduation wall, history ===== */
function modalHTML(m){
  if(m==='wall')return `<h2>Graduation wall</h2>`+(S.grads.length?`<div class="wall">${S.grads.slice(0,30).map(g=>`<div class="chip"><b><span class="dot" style="background:${esc(g.color)}"></span>${esc(g.name)}</b><span>${g.days} days · +${g.pay} coins</span></div>`).join('')}</div>`
    :'<p class="empty">No graduates yet. Every cat who makes it to the toilet goes here.</p>');
  if(m==='log')return `<h2>What happened</h2><ul class="log">${S.log.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
  return `<h2>How to play</h2>
  <p><b>Goal:</b> build a 5-star cat toilet-training academy.</p>
  <ul><li><b>Take clients.</b> Click someone waiting outside to see their cat, the pay and the deadline. Each open stall holds one cat.</li>
  <li><b>Watch the cat.</b> Ready cats hang out by their stall, wag fast, stand tall and hop while they wait. Nervous cats roam, crouch with flat ears and drag their tail. Personalities can fool you: Divas look readier than they are, Scaredy cats look worse.</li>
  <li><b>Advance or wait.</b> Too early and there's an accident (cleanup costs coins, and the cat may slip back). Too late and the deadline passes.</li>
  <li><b>Treats</b> cost ${CFG.treatCost} coins and boost confidence right away.</li>
  <li><b>Graduate</b> a cat for the fee, a tip for every day early, and a star point. A missed deadline loses a point.</li>
  <li>Click litter piles to sweep them. Lift the lid if someone leaves it down.</li></ul>
  <h3>Sound</h3>
  <label class="vol">Sound effects <input type="range" min="0" max="1" step="0.05" data-vol="sfx" value="${Audio_.settings.sfx}"></label>
  <label class="vol">Music <input type="range" min="0" max="1" step="0.05" data-vol="music" value="${Audio_.settings.music}"></label>
  <p class="fine">Progress saves in this browser. The game pauses when the tab is closed.</p>
  <button class="ghost" data-act="reset" id="resetBtn">${resetArm>Date.now()?'Click again to reset everything':'Reset game'}</button>`;}
let openModal=null;
function syncMute(){const m=Audio_.settings.muted,b=$('mutebtn');b.textContent=m?'🔇':'🔊';b.setAttribute('aria-label',m?'Unmute sound':'Mute sound');}
document.addEventListener('input',e=>{const k=e.target.dataset&&e.target.dataset.vol;if(k){setVolume(k,+e.target.value);if(k==='sfx')playSound('stay');}});
function showModal(m){openModal=m;$('modalbody').innerHTML=modalHTML(m);$('modal').hidden=false;$('modal').querySelector('.close').focus();}
function closeModal(){openModal=null;$('modal').hidden=true;}

/* ===== NUMBERS THAT CHANGE EVERY TICK ===== */
function live(){const st=stars();
  $('day').textContent=S.day;$('clock').textContent=clockLabel(S.hour);$('coins').textContent=S.coins;
  $('stars').textContent='★'.repeat(st)+'☆'.repeat(5-st);if(shownGrads===null)shownGrads=S.grads.length;$('gradcount').textContent=shownGrads;
  const need=st<5?CFG.starAt[st]-S.rep:0;
  $('repnext').textContent=st>=5?'Max rating':`${need} grad${need>1?'s':''} to next star`;
  const sel=S.slots.find(s=>s.cat&&s.cat.id===selCat),c=sel&&sel.cat;
  if(c){const ce=$('dc');if(ce)ce.textContent=c.blocked?'🚽 Lid down':S.up.whisper?`🔮 ${Math.round(odds(c)*100)}%`:'';
    const d=$('dd');if(d&&!c.tutorial){const l=daysLeft(c);d.textContent=l<=0?'⏳ today!':`⏳ ${l}d`;d.classList.toggle('late',l<=5);}
    const t=$('dt');if(t)t.disabled=S.coins<CFG.treatCost;
    const pe=$('portrait');if(pe){const r=c.graduating?1:c.blocked?0:readiness(c);pe.style.setProperty('--tail',(SIGNS.tailSlow-(SIGNS.tailSlow-SIGNS.tailFast)*r).toFixed(2)+'s');
      pe.classList.toggle('tense',r<SIGNS.tenseBelow);pe.classList.toggle('eager',r>SIGNS.eagerAbove);pe.classList.add('atstall');}}
  UPS.forEach(u=>{const b=$('b-'+u.id),l=S.up[u.id];if(b&&l<u.cost.length)b.disabled=S.coins<u.cost[l];});
  $('ticker').textContent=S.log[0]||'';
  if(openModal==='log')$('modalbody').innerHTML=modalHTML('log');
  for(const w of walkers.values())mood(w);}

/* ===== FLOATING TEXT OVER STALLS ===== */
function playFX(){while(FX.length){const f=FX.shift(),el=document.createElement('span');
  el.className='float'+(f.bad?' bad':'');el.textContent=f.text;el.style.left=(geo().left[f.slot]+geo().w/2)+'%';
  $('fx').appendChild(el);setTimeout(()=>el.remove(),1400);}}

/* ===== WANDERING CATS ===== */
/* ready cats choose their own stall more often and linger there */
const newTarget=(w,i)=>{const g=geo(),r=w.r||0;w.toStall=Math.random()<SIGNS.stallMin+(SIGNS.stallMax-SIGNS.stallMin)*r&&g.left[i]!=null;
  if(w.toStall){w.tx=g.left[i]+g.w/2+rand(-3,3);w.ty=rand(64,70);}else{w.tx=rand(8,92);w.ty=rand(18,58);}};
function mood(w){const c=S.slots[w.slot]&&S.slots[w.slot].cat;if(!c)return;const r=c.graduating?1:c.blocked?0:readiness(c);w.r=r;
  w.el.style.setProperty('--tail',(SIGNS.tailSlow-(SIGNS.tailSlow-SIGNS.tailFast)*r).toFixed(2)+'s');
  w.el.classList.toggle('tense',r<SIGNS.tenseBelow);w.el.classList.toggle('eager',r>SIGNS.eagerAbove);
  if(reduce){const g=geo(),near=r>.5;if(near!==w.near){w.near=near;w.x=near?g.left[w.slot]+g.w/2:rand(10,90);w.y=near?66:rand(20,55);place(w);}}}
function syncWalkers(){const ids=new Set();
  S.slots.forEach((sl,i)=>{const c=sl.cat;if(!c)return;ids.add(c.id);let w=walkers.get(c.id);
    if(!w){const el=document.createElement('button');el.className='walker';el.dataset.act='select';el.dataset.id=c.id;
      el.setAttribute('aria-label',c.name);el.innerHTML=walkerArt(c);
      const fromDoor=arriving.has(c.id);arriving.delete(c.id);
      w={id:c.id,el,x:fromDoor?ENTRY.x:rand(10,90),y:fromDoor?ENTRY.y:rand(20,58),wait:fromDoor?0:rand(0,2),face:1,blocked:c.blocked};
      w.slot=i;mood(w);newTarget(w,i);$('cats').appendChild(el);walkers.set(c.id,w);}
    if(w.blocked!==c.blocked){w.blocked=c.blocked;w.el.innerHTML=walkerArt(c);}
    w.slot=i;mood(w);w.el.classList.toggle('sel',selCat===c.id);place(w);});
  for(const[id,w]of walkers)if(!ids.has(id)){const el=w.el;walkers.delete(id);el.classList.add('leave');setTimeout(()=>el.remove(),reduce?0:600);}}
function place(w){w.el.style.left=w.x+'%';w.el.style.top=w.y+'%';w.el.style.setProperty('--face',w.face);w.el.style.zIndex=Math.round(w.y);}
let last=performance.now();
function frame(now){const dt=Math.min(.1,(now-last)/1000);last=now;
  if(!reduce&&!document.hidden)for(const w of walkers.values()){
    if(w.blocked){const g=geo();w.tx=g.left[w.slot]+g.w/2;w.ty=66;}
    if(celebrating.has(w.id))continue;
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

/* ===== CLIENT TIPS (speech bubbles on the street) ===== */
let tipTimer=null;
function scheduleTip(){clearTimeout(tipTimer);tipTimer=setTimeout(showTip,rand(TIP_EVERY[0],TIP_EVERY[1])*1000);}
function showTip(){
  if(document.hidden||!S.queue.length){scheduleTip();return;}
  const k=Math.floor(Math.random()*S.queue.length),o=S.queue[k];
  const pool=(TIPS[o.pers]||[]).concat(Math.random()<.25?TIPS.any:[]);const line=pick(pool).replaceAll('{name}',o.name);
  const btn=$('clients').children[k],tip=$('tip');if(!btn){scheduleTip();return;}
  tip.textContent=line;tip.style.left=(btn.offsetLeft+$('clients').offsetLeft+btn.offsetWidth*.85)+'px';
  tip.classList.remove('show');void tip.offsetWidth;tip.classList.add('show');btn.classList.add('talking');
  setTimeout(()=>{tip.classList.remove('show');btn.classList.remove('talking');scheduleTip();},TIP_SHOW*1000);}
scheduleTip();

/* ===== GRADUATION CEREMONY =====
   1) the cat celebrates and holds its pose  2) it glows  3) a sprite flies from its heart to the 🎓 stat
   4) the stat glows and the count goes up  5) a second later everything settles and the cat leaves */
const CEREMONY={celebrate:1300,glow:700,fly:1150,settle:1000};
const visible=el=>el&&el.offsetParent!==null;
function ceremonyTarget(c){const p=$('portrait');if(selCat===c.id&&visible(p))return p;const w=walkers.get(c.id);return w&&w.el;}
function celebrate(c){celebrating.add(c.id);render();
  const w=walkers.get(c.id);if(w){w.el.classList.add('celebrate');mood(w);}
  const t0=ceremonyTarget(c);if(t0){t0.classList.add('celebrate');if(!reduce)confetti(t0);}
  const T=reduce?{celebrate:0,glow:200,fly:0,settle:600}:CEREMONY;
  setTimeout(()=>{const t=ceremonyTarget(c);t&&t.classList.add('glow');w&&w.el.classList.add('glow');
    setTimeout(()=>{flySprite(ceremonyTarget(c),$('gradbtn'),T.fly,()=>{
      shownGrads=S.grads.length;live();const g=$('gradbtn');g.classList.add('glow','pop');
      setTimeout(()=>{g.classList.remove('glow','pop');celebrating.delete(c.id);releaseGraduate(c.id);render();},T.settle);});},T.glow);},T.celebrate);}
function centerOf(el,fy=.5){const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height*fy};}
function confetti(el){const o=centerOf(el,.45),cols=['#ff7ab6','#ffd36e','#7ef0c8','#7ab8ff','#c99bff'];
  for(let k=0;k<18;k++){const d=document.createElement('span');d.className='confetti';d.style.background=cols[k%cols.length];document.body.appendChild(d);
    const a=rand(0,Math.PI*2),dist=rand(40,110),x=o.x+Math.cos(a)*dist,y=o.y+Math.sin(a)*dist*.7-30;
    d.animate([{transform:`translate(${o.x}px,${o.y}px) rotate(0)`,opacity:1},{transform:`translate(${x}px,${y+60}px) rotate(${rand(-540,540)}deg)`,opacity:0}],
      {duration:rand(900,1400),easing:'cubic-bezier(.2,.7,.4,1)'}).onfinish=()=>d.remove();}}
function flySprite(from,to,dur,done){if(!from||!to||!dur){done();return;}
  const a=centerOf(from,.62),b=centerOf(to),mx=(a.x+b.x)/2+rand(-60,60),my=Math.min(a.y,b.y)-90;
  const s=document.createElement('span');s.className='sprite';document.body.appendChild(s);
  const anim=s.animate([
    {transform:`translate(${a.x}px,${a.y}px) scale(.2)`,opacity:0},
    {transform:`translate(${a.x}px,${a.y-24}px) scale(1.3)`,opacity:1,offset:.18},
    {transform:`translate(${mx}px,${my}px) scale(1)`,opacity:1,offset:.6},
    {transform:`translate(${b.x}px,${b.y}px) scale(.55)`,opacity:1}],{duration:dur,easing:'ease-in-out'});
  const trail=setInterval(()=>{const r=s.getBoundingClientRect(),p=document.createElement('span');p.className='spark';document.body.appendChild(p);
    const x=r.left+r.width/2,y=r.top+r.height/2;
    p.animate([{transform:`translate(${x}px,${y}px) scale(1)`,opacity:.9},{transform:`translate(${x+rand(-8,8)}px,${y+rand(4,16)}px) scale(.2)`,opacity:0}],{duration:600}).onfinish=()=>p.remove();},45);
  anim.onfinish=()=>{clearInterval(trail);s.remove();done();};}

/* ===== CLICKS ===== */
$('modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&openModal)closeModal();});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,i=+b.dataset.i;
  if(a==='adv'){const c=S.slots[i]&&S.slots[i].cat,out=advance(i);
    if(out==='stay')playSound('stay');
    else if(out==='back')playSound(SOUNDS.back?'back':'stay'); // placeholder until the slip-back sound arrives
    else if(out==='up'&&SOUNDS.up)playSound('up');if(c&&c.graduating&&!celebrating.has(c.id)){celebrate(c);return;}}else if(a==='treat')treat(i);else if(a==='lid')liftLid(i);
  else if(a==='client'){selClient=b.dataset.id;$('side').dataset.tab='door';}
  else if(a==='accept'){const before=S.queue.find(o=>o.id===b.dataset.id);const slot=accept(b.dataset.id);
    if(slot>=0){const c=S.slots[slot].cat;arriving.add(c.id);selCat=c.id;$('side').dataset.tab='cats';}}
  else if(a==='pass')sendAway(b.dataset.id);
  else if(a==='sweep')sweep(+b.dataset.k);
  else if(a==='buy')buy(b.dataset.id);
  else if(a==='select'){if(e.target.closest('button')&&e.target.closest('button')!==b)return;selCat=b.dataset.id;$('side').dataset.tab='cats';
    render();return;}
  else if(a==='tab'){$('side').dataset.tab=b.dataset.t;return;}
  else if(a==='modal'){showModal(b.dataset.m);return;}
  else if(a==='mute'){setMuted(!Audio_.settings.muted);syncMute();return;}
  else if(a==='close'){closeModal();return;}
  else if(a==='reset'){if(resetArm>Date.now()){fresh();shownGrads=null;celebrating.clear();resetArm=0;selCat=null;for(const w of walkers.values())w.el.remove();walkers.clear();save();closeModal();}
    else{resetArm=Date.now()+3000;showModal('help');setTimeout(()=>{if(openModal==='help')showModal('help')},3100);return;}}
  render();});

/* ===== GAME CLOCK ===== */
setInterval(()=>{if(document.hidden)return;tick++;if(tick<CFG.secPerHour)return;tick=0;
  S.hour++;if(S.hour>=24){S.hour=0;nextDay();render();}else{save();live();}},1000);
render();save();syncMute();
