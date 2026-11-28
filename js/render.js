/* Litter Legends — builds the screen from game state, handles clicks, moves cats, runs the clock. */
const $=id=>document.getElementById(id);
/* stall positions, % of floor width: wide screens vs phones */
const narrow=matchMedia('(max-width: 600px)');
const geo=()=>narrow.matches?{left:[3,27,51,75],w:22}:{left:[19,35,51,67],w:15};
const ENTRY={x:9,y:6};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let unread=new Set(),expelArm=null,chatId=null,catSay=null,levelUntil=0,view='cat',typing=false,bumped=null,bump=null,selCat=null,selClient=null,resetArm=0,lastKey='',tick=0;
const walkers=new Map(),arriving=new Set(),celebrating=new Set();
let shownGrads=null; // the wall count lags until the graduation sprite lands

const clockLabel=h=>`${(h+11)%12+1} ${h<12?'AM':'PM'}`;

/* ===== STATIC PARTS (rebuilt only when something structural changes) ===== */
function render(){
  if(!S.queue.find(o=>o.id===selClient))selClient=S.queue[0]&&S.queue[0].id;
  if(!S.slots.some(s=>s.cat&&s.cat.id===selCat)){const f=S.slots.find(s=>s.cat);selCat=f?f.cat.id:null;}
  const fl=flash&&flash.until>Date.now()?flash:null;
  const key=JSON.stringify([S.slots.map(s=>s.cat&&[s.cat.id,s.cat.stage,s.cat.blocked,!!s.cat.graduating]),S.queue.map(o=>o.id+':'+o.fee+':'+o.days+':'+(o.chat?o.chat.length:0)),selClient,chatId,unread.size,expelArm,S.slots.map(s=>s.cat&&!s.cat.tutorial&&[s.cat.fee,s.cat.due,(s.cat.chat||[]).length,s.cat.goldenOffer,s.cat.veteran]),typing,bump&&bump.id+bump.field,catSay&&catSay.until>Date.now()&&catSay.id,selCat,S.up,
    S.event&&S.event.spots.length,S.grads.length,S.won,levelUntil>Date.now(),fl&&fl.i+fl.type]);
  if(key!==lastKey){lastKey=key;
    $('alerts').innerHTML=(levelUntil>Date.now()?`<div class="alert win">⬆ Level up! New stall</div>`:'')+(S.won?`<div class="alert win">🏆 Legend!</div>`:'')+(S.event?`<div class="alert">🧹 Sweep!</div>`:'');
    $('clients').innerHTML=S.queue.map(o=>`<button class="client ${o.id===selClient?'sel':''} ${o.upset&&!o.french?'upset':''}" data-act="client" data-id="${o.id}" aria-label="Client with ${esc(o.name)}${o.upset?' (upset)':''}">${personArt(o)}${o.upset?'<span class="mood" aria-hidden="true">😤</span>':''}</button>`).join('');
    $('stalls').innerHTML=Array.from({length:CFG.maxStalls},(_,i)=>{const sl=S.slots[i],locked=!sl,c=sl&&sl.cat;
      return `<div class="stall ${locked?'locked':''} ${fl&&fl.i===i?fl.type:''}" style="left:${geo().left[i]}%;width:${geo().w}%">${stallArt(c||null,locked)}
</div>`}).join('');
    $('mess').innerHTML=S.event?S.event.spots.map((p,k)=>`<button class="pile" data-act="sweep" data-k="${k}" style="left:${p.x}%;top:${p.y}%" aria-label="Sweep litter">${messArt()}</button>`).join(''):'';
    $('door').innerHTML=doorCard();
    const cats=S.slots.map((s,i)=>[s.cat,i]).filter(x=>x[0]);
    const chips=cats.map(([c])=>`<button class="pick ${selCat===c.id?'sel':''}" data-act="select" data-id="${c.id}" aria-label="${esc(c.name)}" title="${esc(c.name)}">${walkerArt(c,false)}</button>`).join('');
    const pick=cats.find(([c])=>c.id===selCat),chatO=who(chatId)||S.queue.find(o=>o.id===selClient);$('catpick').hidden=true;
    /* two panels side by side: swipe (or tap 🐱 / 💬) between the cat profile and the selected client's chat */
    const un=unread.size;
    $('catdetail').innerHTML=`<div class="swipenav" role="tablist"><button class="seg cat" data-act="view" data-v="cat" role="tab">🐱 Cat</button><button class="seg chat" data-act="view" data-v="chat" role="tab">💬 Chat${un?`<span class="badge">${un}</span>`:''}</button></div>
      <div class="swipe" id="swipe"><section class="panel" aria-label="Cat profile"><div class="chips">${chips}</div>${pick?catDetail(pick[0],pick[1],fl):'<p class="empty">Take a cat from the line outside ↑</p>'}</section>
      <section class="panel" aria-label="Owner chat">${chatO?chatView(chatO):'<p class="empty">No one to text yet</p>'}</section></div>`;
    hookSwipe();
    $('ups').innerHTML=UPS.map(u=>{const l=S.up[u.id],max=l>=u.cost.length,ic=UP_ICON[u.id];
      return `<button class="up ${max?'owned':''}" data-act="buy" data-id="${u.id}" id="b-${u.id}" ${max?'disabled':''} title="${u.name}: ${u.desc}" aria-label="${u.name}${max?' (owned)':', '+u.cost[l]+' coins'}">
        <span class="ico">${ic[0]}</span><span class="uname">${ic[1]}</span><span class="cost">${max?'✓':'🪙'+u.cost[l]}</span></button>`}).join('');
    syncWalkers();
  }
  playFX();live();
}
/* a number that just changed swells up with its +/− so the player sees what happened */
function numSpan(o,field,title,txt){const b=bump&&bump.id===o.id&&bump.field===field;
  return `<span title="${title}" class="num ${b?'bump '+(bump.delta>0?'gain':'loss'):''}">${txt}${b?`<em class="delta">${bump.delta>0?'+':''}${bump.delta}${field==='days'?'d':''}</em>`:''}</span>`;}
const UP_ICON={bath:['🚪','Stall'],litter:['✨','Litter'],whisper:['🔮','Whisper'],flush:['🚽','Flush']};
function doorCard(){const o=S.queue.find(q=>q.id===selClient);if(!o)return'';const p=PERS[o.pers],free=freeSlot()>=0;
  return `<div class="door" title="${esc(o.name)}">
    <div class="doorcat">${walkerArt(o)}</div>
    <div class="doorinfo"><span class="tag" title="${p.hint}">${p.name}${o.french?' · 🇫🇷':''}</span>
      <div class="nums">${numSpan(o,'fee','Pays',`🪙 ${o.fee}`)}${numSpan(o,'days','Deadline',`⏳ ${o.days}d`)}</div>${bump&&bump.id===o.id?`<span class="why ${bump.delta>0?'gain':'loss'}">${bump.why}</span>`:''}</div>
    <div class="doorbtns"><button class="take" data-act="accept" data-id="${o.id}" ${free?'':'disabled'} aria-label="Take ${esc(o.name)}">${free?'Take':'Full'}</button>
      <button class="talkbtn ${view==='chat'?'on':''}" data-act="chat" data-id="${o.id}" aria-label="Text ${esc(o.name)}'s owner" aria-pressed="${view==='chat'}">💬</button>
      <button class="pass" data-act="pass" data-id="${o.id}" aria-label="Send away">✕</button></div>
  </div>`;}
/* iPhone-style text thread with a client's owner (shown in the cat profile area) */
const REPLY_CHIPS=[['haggle','💰','Haggle'],['dazzle','🐟','Ask for treats'],['warm','😻','So excited'],['about','🐾','About'],['brag','⭐','Brag'],['joke','😹','Joke'],['thank','🙏','Thanks']];
function giftCard(o){if(o.giftOffer)return `<div class="giftcard"><b>🎁 Cadeau</b><span>🪙 +${o.giftOffer.fee}</span><span>🐟 +${o.giftOffer.treats}</span><span>⏳ +${o.giftOffer.days}d</span>
    <button class="acceptgift" data-act="acceptgift" data-id="${o.id}">Accept</button></div>`;return o.gifted?'<div class="giftcard done">🎁 Gift accepted ✓</div>':'';}
/* accepting the French grand gift: the gifts are revealed one by one over a little song */
function giftReveal(o,g){playGiftSong();const box=document.createElement('div');box.className='giftreveal';box.setAttribute('role','status');
  box.innerHTML=`<div class="giftbox"><div class="gtitle">🇫🇷 Merci, ${esc(o.name)}'s owner!</div><div class="gitems"><span>🪙 +${g.fee}</span><span>🐟 +${g.treats}</span><span>⏳ +${g.days}d</span></div></div>`;
  $('floor').appendChild(box);const items=box.querySelectorAll('.gitems span');
  items.forEach((it,i)=>setTimeout(()=>{it.classList.add('on');if(!reduce)confetti(it,14);},reduce?0:350+i*330));
  const ts=$('treatstat');setTimeout(()=>{ts.classList.remove('gift');void ts.offsetWidth;ts.classList.add('gift');},1100);
  setTimeout(()=>{box.classList.add('out');setTimeout(()=>box.remove(),500);},reduce?1800:3600);box.addEventListener('click',()=>box.remove());}
/* friendly-chat streak toward golden advice (enrolled owners only) */
function streakChip(o){if(!enrolled(o)||o.golden)return '';const p=o.pos||0,n=o.neg||0;
  if(o.goldenOffer)return ' · <span class="streak gold" title="They have a secret for you">✨ secret!</span>';
  if(n)return ' · <span class="streak off" title="Haggling broke the friendly streak">💔</span>';
  return ` · <span class="streak" title="Friendly texts in a row (golden advice unlocks at ${GOLD.minMsgs})">💛 ${Math.min(p,GOLD.minMsgs)}/${GOLD.minMsgs}</span>`;}
function goldenCard(o){return o.goldenOffer?`<div class="giftcard golden"><b>✨ Secret advice</b><button class="acceptgift" data-act="golden" data-id="${o.id}">Take advice</button></div>`:'';}
/* the chat is shown on a little phone; tapping the cat in the header jumps to its profile */
function chatView(o){const msgs=(o.chat||[]),now=new Date(),hh=`${(now.getHours()+11)%12+1}:${String(now.getMinutes()).padStart(2,'0')}`;
  return `<div class="phoneframe"><div class="phonescreen">
    <div class="statusbar"><span>${hh}</span><span class="island" aria-hidden="true"></span><span>▂▄▆ 🔋</span></div>
    <div class="chathead"><button class="chatav" data-act="tocat" data-id="${o.id}" aria-label="See ${esc(o.name)}'s profile">${walkerArt(o,false)}</button>
      <div><b>${esc(o.name)}'s owner${o.french?' 🇫🇷':''}</b><small class="nums mini">${numSpan(o,'fee','Pays',`🪙 ${o.fee}`)} · ${numSpan(o,'days','Deadline',`⏳ ${daysOf(o)}d`)}${streakChip(o)}</small></div></div>
    <div class="msgs" role="log" aria-live="polite">${msgs.length?'':`<p class="chatempty">Say hi to ${esc(o.name)}'s owner 👋</p>`}
      ${msgs.map((m,mi)=>`<div class="msg ${m.from}${m.mix?' mix '+m.mix:''}${m.golden?' goldmsg':''}">${esc(m.text)}</div>`+(m.gift?giftCard(o):'')+(m.golden&&mi===msgs.map(x=>!!x.golden).lastIndexOf(true)?goldenCard(o):'')).join('')}${typing?'<div class="msg owner typing"><i></i><i></i><i></i></div>':''}</div>
    <div class="quick">${REPLY_CHIPS.map(c=>!msgs.length&&c[0]==='warm'?['hi','👋','Say hi']:c).map(([k,ic,t])=>`<button class="qr" data-act="send" data-k="${k}" data-id="${o.id}" ${typing?'disabled':''}>${ic} ${k==='about'?'About '+esc(o.name):t}</button>`).join('')}</div>
    <div class="homebar" aria-hidden="true"></div>
  </div></div>`;}
/* keep the swipe panels on the current view; track the view when the player swipes */
function syncViewUI(){document.querySelectorAll('.swipenav button').forEach(b=>{const on=b.dataset.v===view;b.classList.toggle('on',on);b.setAttribute('aria-selected',on);});
  const t=document.querySelector('.talkbtn');if(t){t.classList.toggle('on',view==='chat');t.setAttribute('aria-pressed',view==='chat');}}
function showView(v,smooth){view=v;if(v==='chat'&&chatId&&unread.delete(chatId))lastKey='';const sw=$('swipe');if(sw)sw.scrollTo({left:v==='chat'?sw.scrollWidth-sw.clientWidth:0,behavior:smooth&&!reduce?'smooth':'auto'});syncViewUI();}
function hookSwipe(){const sw=$('swipe');if(!sw)return;sw.scrollLeft=view==='chat'?sw.scrollWidth-sw.clientWidth:0;syncViewUI();
  const ms=sw.querySelector('.msgs');if(ms)ms.scrollTop=ms.scrollHeight;let t;
  sw.addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(()=>{const v=sw.scrollLeft>(sw.scrollWidth-sw.clientWidth)/2?'chat':'cat';if(v!==view){view=v;syncViewUI();}},90);},{passive:true});}
function catDetail(c,i,fl){const p=PERS[c.pers];
  return `<div class="detail ${fl&&fl.i===i?fl.type:''}">
    <div class="portrait">
      <div class="ptop"><b class="pname">${esc(c.name)}${c.veteran?' <span class="vet" title="Veteran: learns faster">🏅</span>':''}</b><span class="ptags"><span class="tag" title="${p.hint}">${p.name}</span>${c.tutorial||c.graduating?'':`<button class="expel ${expelArm===c.id?'armed':''}" data-act="expel" data-id="${c.id}" title="Cancel the contract: ${esc(c.name)} and their owner leave">${expelArm===c.id?'Tap again to expel':'🚪 Expel'}</button>`}</span></div>
      ${catSay&&catSay.id===c.id&&catSay.until>Date.now()?`<div class="catsay" role="status">${esc(catSay.text)}</div>`:''}
      ${c.graduating&&!reduce?'<span class="rays" style="left:50%;top:58%;width:170%"></span>':''}<div class="walker ${c.graduating?'celebrate'+(celebrating.has(c.id)&&c.glowing?' glow':''):''}" id="portrait">${walkerArt(c)}</div>
      <div class="pchips"><span title="Pays">🪙 ${c.tutorial?60:c.fee+'+'}</span><span id="dd" title="Deadline">${c.tutorial?'⏳ ∞':''}</span></div>
    </div>
    <ol class="pips" aria-label="Stage ${c.stage+1} of 7" title="${STAGES[c.stage]}">${STAGES.map((s,k)=>`<li class="${k<c.stage?'done':k===c.stage?'now':''}">${k+1}</li>`).join('')}</ol>
    <p class="cue" id="dc"></p>
    ${c.graduating?`<div class="gradbanner">🎓</div>`:c.blocked?`<button class="advance lid" data-act="lid" data-i="${i}">Lift lid</button>`
      :`<div class="actions"><button class="advance" data-act="adv" data-i="${i}">${c.stage===6?'Graduate':'Advance'}</button><button class="treat" data-act="treat" data-i="${i}" id="dt"><b>🐟 Give treat</b><small id="dtl"></small></button></div>`}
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
document.addEventListener('input',e=>{const k=e.target.dataset&&e.target.dataset.vol;if(k){setVolume(k,+e.target.value);if(k==='sfx')playSound('purr');}});
function showModal(m){openModal=m;$('modalbody').innerHTML=modalHTML(m);$('modal').hidden=false;$('modal').querySelector('.close').focus();}
function closeModal(){openModal=null;$('modal').hidden=true;}

/* ===== NUMBERS THAT CHANGE EVERY TICK ===== */
function live(){const st=stars();
  $('day').textContent=S.day;$('treatcount').textContent=S.treats||0;$('clock').textContent=clockLabel(S.hour);$('coins').textContent=S.coins;
  $('stars').textContent=`⭐ ${st}/5`;$('stars').title=`Academy rating: ${st} of 5 stars`;if(shownGrads===null)shownGrads=S.grads.length;$('gradcount').textContent=shownGrads;
  const need=st<5?CFG.starAt[st]-S.rep:0;
  $('repnext').textContent=st>=5?'Max rating':`${need} grad${need>1?'s':''} to next star`;
  const sel=S.slots.find(s=>s.cat&&s.cat.id===selCat),c=sel&&sel.cat;
  if(c){const ce=$('dc');if(ce)ce.textContent=c.blocked?'🚽 Lid down':S.up.whisper?`🔮 ${Math.round(odds(c)*100)}%`:'';
    const d=$('dd');if(d&&!c.tutorial){const l=daysLeft(c);d.textContent=l<=0?'⏳ today!':`⏳ ${l}d`;d.classList.toggle('late',l<=5);}
    const t=$('dt');if(t){const st=S.treats||0,empty=!st&&S.coins<CFG.treatCost;const lb=$('dtl');lb.className='tcost '+(st?'free':empty?'out':'paid');lb.textContent=st?`FREE · ${st} left`:empty?'Out of treats':`Costs ${CFG.treatCost} 🪙`;
      t.classList.toggle('empty',empty);t.setAttribute('aria-label',empty?'Give treat: no treats left and not enough coins':'Give treat');}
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

/* ===== ACADEMY FLOOR: furniture + walkable grid ===== */
const GRID={c:56,r:40};let blockedCells=null,walkMaxY=70;
function floorAspect(){const f=$('floor');return f&&f.clientHeight?f.clientWidth/f.clientHeight:1.75;}
function renderDecor(){$('decor').innerHTML=ACADEMY.map(f=>`<div class="furn ${f.t}" style="left:${f.x}%;top:${f.y}%;width:${f.w}%;height:${f.h}%">${furnitureArt(f)}</div>`).join('');}
/* rebuild which grid cells cats can stand in (furniture + walls + the stall row are off limits) */
function buildGrid(){const g=geo(),stallTop=100-g.w*floorAspect()-1;walkMaxY=Math.max(40,stallTop-3);
  const pad={x:1.6,y:2.6},obs=ACADEMY.filter(f=>f.block);blockedCells=new Uint8Array(GRID.c*GRID.r);
  for(let j=0;j<GRID.r;j++)for(let i=0;i<GRID.c;i++){const x=(i+.5)*100/GRID.c,y=(j+.5)*100/GRID.r;
    let b=x<3||x>97||y<5||y>walkMaxY;
    if(!b)for(const f of obs)if(x>f.x-pad.x&&x<f.x+f.w+pad.x&&y>f.y-pad.y&&y<f.y+f.h+pad.y){b=true;break;}
    blockedCells[j*GRID.c+i]=b?1:0;}}
const cellOf=(x,y)=>[Math.min(GRID.c-1,Math.max(0,Math.floor(x/100*GRID.c))),Math.min(GRID.r-1,Math.max(0,Math.floor(y/100*GRID.r)))];
const cellFree=(i,j)=>i>=0&&j>=0&&i<GRID.c&&j<GRID.r&&!blockedCells[j*GRID.c+i];
const cellPt=(i,j)=>({x:(i+.5)*100/GRID.c,y:(j+.5)*100/GRID.r});
function nearestFree(i,j){if(cellFree(i,j))return[i,j];
  for(let r=1;r<Math.max(GRID.c,GRID.r);r++)for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++)
    if((Math.abs(di)===r||Math.abs(dj)===r)&&cellFree(i+di,j+dj))return[i+di,j+dj];return[i,j];}
function randomFreePoint(){for(let k=0;k<200;k++){const i=Math.floor(Math.random()*GRID.c),j=Math.floor(Math.random()*GRID.r);
  if(cellFree(i,j)){const p=cellPt(i,j);return{x:p.x+rand(-.6,.6),y:p.y+rand(-.6,.6)};}}return{x:50,y:walkMaxY-5};}
function lineFree(a,b){const n=Math.ceil(Math.hypot(b.x-a.x,(b.y-a.y))/0.8);
  for(let k=0;k<=n;k++){const t=k/Math.max(1,n),[i,j]=cellOf(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);if(!cellFree(i,j))return false;}return true;}
/* A* over the grid (y distances weighted by the floor's aspect), then smoothed to straight lines where possible */
function findPath(x0,y0,x1,y1){const A=floorAspect()>0?1/floorAspect()*1.75:1;
  const [si,sj]=nearestFree(...cellOf(x0,y0)),[ti,tj]=nearestFree(...cellOf(x1,y1)),W=GRID.c,key=(i,j)=>j*W+i;
  const g=new Float32Array(W*GRID.r).fill(Infinity),from=new Int32Array(W*GRID.r).fill(-1),closed=new Uint8Array(W*GRID.r);
  const h=(i,j)=>Math.hypot(i-ti,(j-tj)*A*.7);const open=[[h(si,sj),si,sj]];g[key(si,sj)]=0;
  while(open.length){let bi=0;for(let k=1;k<open.length;k++)if(open[k][0]<open[bi][0])bi=k;const[,i,j]=open.splice(bi,1)[0],kk=key(i,j);
    if(closed[kk])continue;closed[kk]=1;if(i===ti&&j===tj)break;
    for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){if(!di&&!dj)continue;const ni=i+di,nj=j+dj;if(!cellFree(ni,nj))continue;
      if(di&&dj&&(!cellFree(i+di,j)||!cellFree(i,j+dj)))continue;const nk=key(ni,nj),ng=g[kk]+Math.hypot(di,dj*A*.7);
      if(ng<g[nk]){g[nk]=ng;from[nk]=kk;open.push([ng+h(ni,nj),ni,nj]);}}}
  const pts=[];let k=key(ti,tj);if(from[k]<0&&k!==key(si,sj))return[{x:x1,y:y1}];
  while(k>=0){pts.unshift(cellPt(k%W,Math.floor(k/W)));if(k===key(si,sj))break;k=from[k];}
  pts[pts.length-1]={x:x1,y:y1};if(cellFree(...cellOf(x1,y1))===false)pts[pts.length-1]=cellPt(ti,tj);
  const out=[];let cur={x:x0,y:y0},idx=0;
  while(idx<pts.length){let far=idx;for(let m=pts.length-1;m>idx;m--)if(lineFree(cur,pts[m])){far=m;break;}out.push(pts[far]);cur=pts[far];idx=far+1;}
  return out;}
new ResizeObserver(()=>{buildGrid();for(const w of walkers.values())if(!w.wait)newTarget(w,w.slot,w.blocked);}).observe($('floor'));

/* ===== WANDERING CATS ===== */
/* ready cats choose their own stall more often and linger there; everyone walks around the furniture */
function stallSpot(i){const g=geo();return{x:g.left[i]+g.w/2+rand(-2,2),y:walkMaxY-rand(.5,2.5)};}
function newTarget(w,i,force){const g=geo(),r=w.r||0;
  w.toStall=!!force||(Math.random()<SIGNS.stallMin+(SIGNS.stallMax-SIGNS.stallMin)*r&&g.left[i]!=null);
  const t=w.toStall?stallSpot(i):randomFreePoint();w.path=findPath(w.x,w.y,t.x,t.y);}
function mood(w){const c=S.slots[w.slot]&&S.slots[w.slot].cat;if(!c)return;const r=c.graduating?1:c.blocked?0:readiness(c);w.r=r;
  w.el.style.setProperty('--tail',(SIGNS.tailSlow-(SIGNS.tailSlow-SIGNS.tailFast)*r).toFixed(2)+'s');
  w.el.classList.toggle('tense',r<SIGNS.tenseBelow);w.el.classList.toggle('eager',r>SIGNS.eagerAbove);
  if(reduce){const near=r>.5;if(near!==w.near){w.near=near;const p=near?stallSpot(w.slot):randomFreePoint();w.x=p.x;w.y=p.y;place(w);}}}
function syncWalkers(){if(!blockedCells)buildGrid();const ids=new Set();
  S.slots.forEach((sl,i)=>{const c=sl.cat;if(!c)return;ids.add(c.id);let w=walkers.get(c.id);
    if(!w){const el=document.createElement('button');el.className='walker';el.dataset.act='select';el.dataset.id=c.id;
      el.setAttribute('aria-label',c.name);el.innerHTML=walkerArt(c);
      const fromDoor=arriving.has(c.id);arriving.delete(c.id);const p=fromDoor?ENTRY:randomFreePoint();
      w={id:c.id,el,x:p.x,y:p.y,wait:fromDoor?0:rand(0,2),face:1,blocked:c.blocked,path:[]};
      w.slot=i;mood(w);newTarget(w,i,c.blocked);$('cats').appendChild(el);walkers.set(c.id,w);}
    if(w.blocked!==c.blocked){w.blocked=c.blocked;w.el.innerHTML=walkerArt(c);if(c.blocked)newTarget(w,i,true);}
    w.slot=i;mood(w);w.el.classList.toggle('sel',selCat===c.id);place(w);});
  for(const[id,w]of walkers)if(!ids.has(id)){const el=w.el;walkers.delete(id);if(el.style.visibility==='hidden'){el.remove();continue;}el.classList.add('leave');setTimeout(()=>el.remove(),reduce?0:600);}}
function place(w){w.el.style.left=w.x+'%';w.el.style.top=w.y+'%';w.el.style.setProperty('--face',w.face);w.el.style.zIndex=Math.round(w.y)+10;}
let last=performance.now();
function frame(now){const dt=Math.min(.1,(now-last)/1000);last=now;const A=floorAspect();
  if(!reduce&&!document.hidden)for(const w of walkers.values()){
    if(celebrating.has(w.id))continue;
    if(w.wait>0){w.wait-=dt;continue;}
    const t=w.path&&w.path[0];
    if(!t){if(!w.blocked)newTarget(w,w.slot);continue;}
    const dx=t.x-w.x,dy=(t.y-w.y)/A*1.75*0.57,dist=Math.hypot(dx,dy),stepLen=CFG.walkSpeed*dt;
    if(dist<=stepLen){w.x=t.x;w.y=t.y;w.path.shift();
      if(!w.path.length){const atStall=w.toStall||w.blocked;w.el.classList.toggle('atstall',atStall);
        w.wait=atStall?rand(1,2)+w.r*SIGNS.stallLinger:rand(1,3.5)*(1-.5*w.r);
        if(!w.blocked)newTarget(w,w.slot);}}
    else{if(w.el.classList.contains('atstall'))w.el.classList.remove('atstall');const f=stepLen/dist;w.x+=dx*f;w.y+=(t.y-w.y)*f;if(Math.abs(dx)>.3)w.face=dx<0?-1:1;}
    place(w);}
  requestAnimationFrame(frame);}
requestAnimationFrame(frame);
narrow.addEventListener('change',()=>{lastKey='';buildGrid();render();});
renderDecor();

/* ===== CLIENT TIPS (speech bubbles on the street) ===== */
let tipTimer=null;
function scheduleTip(){clearTimeout(tipTimer);tipTimer=setTimeout(showTip,rand(TIP_EVERY[0],TIP_EVERY[1])*1000);}
/* a client says something in a speech bubble; buzz=true for unprompted tips (phone buzz) */
let sayTimer=null,sayBtn=null;
function say(k,line,buzz,kind='praise'){const btn=$('clients').children[k],tip=$('tip');if(!btn)return false;
  clearTimeout(sayTimer);if(sayBtn)sayBtn.classList.remove('talking');sayBtn=btn;
  const o=S.queue[k],frB=o.french&&['advice','praise','complaint'].includes(kind),btnHTML=frB?`<button class="tiphaggle" data-act="tiptake" data-id="${o.id}">👍 Take advice</button><button class="tiphaggle" data-act="tiphaggle" data-id="${o.id}">💰 Haggle</button>`:kind==='gift'&&o.giftOffer?`<button class="tiphaggle gift" data-act="acceptgift" data-id="${o.id}">🎁 Accept gift</button>`:kind==='advice'?`<button class="tiphaggle" data-act="tiptake" data-id="${o.id}">👍 Take advice</button>`
    :kind==='praise'?`<button class="tiphaggle" data-act="tiphaggle" data-id="${o.id}" aria-label="Haggle with ${esc(o.name)}'s owner">💰 Haggle</button>`:'';
  tip.innerHTML=`<span class="tiptext"></span>${btnHTML}`;tip.classList.toggle('complaint',kind==='complaint'&&!o.french);
  tip.querySelector('.tiptext').textContent=line;
  /* the bubble fills the open street to the right of the line; its tail points back at the speaker */
  const cl=$('clients'),start=cl.offsetLeft+cl.offsetWidth+14;tip.style.left=start+'px';tip.style.setProperty('--tail',Math.max(8,start-(cl.offsetLeft+btn.offsetLeft+btn.offsetWidth*.6))+'px');
  tip.classList.remove('show');void tip.offsetWidth;tip.classList.add('show');btn.classList.add('talking');if(buzz)playSound('talk');
  sayTimer=setTimeout(()=>{tip.classList.remove('show');btn.classList.remove('talking');sayBtn=null;},TIP_SHOW*1000);return true;}
/* who's talking: a client in line gets the street bubble; an enrolled cat's owner texts (phone notification) */
function sayOwner(o,line,buzz,kind){if(!(view==='chat'&&chatId===o.id))unread.add(o.id);const k=S.queue.indexOf(o);if(k>=0)return say(k,line,buzz,kind);return phoneNote(o,line,buzz,kind);}
let noteTimer=null;
function phoneNote(o,line,buzz,kind){const el=$('phone');if(!el)return false;clearTimeout(noteTimer);
  const btn=kind==='golden'?`<button class="tiphaggle golden" data-act="golden" data-id="${o.id}">✨ Take advice</button>`
    :kind==='gift'&&o.giftOffer?`<button class="tiphaggle gift" data-act="acceptgift" data-id="${o.id}">🎁 Accept gift</button>`
    :o.french&&['advice','praise','complaint'].includes(kind)?`<button class="tiphaggle" data-act="tiptake" data-id="${o.id}">👍 Take advice</button><button class="tiphaggle" data-act="tiphaggle" data-id="${o.id}">💰 Haggle</button>`
    :kind==='advice'?`<button class="tiphaggle" data-act="tiptake" data-id="${o.id}">👍 Take advice</button>`
    :kind==='praise'?`<button class="tiphaggle" data-act="tiphaggle" data-id="${o.id}">💰 Haggle</button>`:'';
  el.innerHTML=`<button class="noteopen" data-act="openchat" data-id="${o.id}" aria-label="Open chat with ${esc(o.name)}'s owner"><span class="noteav">${walkerArt(o,false)}</span>
    <span class="notebody"><b>📱 ${esc(o.name)}'s owner</b><span class="notetext"></span></span></button>${btn}`;el.querySelector('.notetext').textContent=line;
  el.classList.toggle('complaint',kind==='complaint');el.classList.toggle('goldnote',kind==='golden');
  el.classList.remove('show');void el.offsetWidth;el.classList.add('show');if(buzz)playSound('talk');
  noteTimer=setTimeout(()=>el.classList.remove('show'),(kind==='golden'?TIP_SHOW*2:TIP_SHOW)*1000);return true;}
function showTip(){scheduleTip();
  if(document.hidden||sayBtn)return;
  const owners=S.slots.map(s=>s.cat).filter(c=>c&&!c.tutorial&&!c.graduating);
  const o=owners.length&&(Math.random()<.4||!S.queue.length)?pick(owners):S.queue.length?pick(S.queue):null;if(!o)return;
  {const g=maybeGolden(o);if(g){if(sayOwner(o,g.line,true,'golden')){o.chat.push({from:'owner',text:g.line,tr:g.tr,golden:true});save();lastKey='';render();}return;}}
  {const g=maybeGift(o);if(g){if(sayOwner(o,g.line,true,'gift')){(o.chat=o.chat||[]).push({from:'owner',text:g.line,tr:g.tr,gift:true});save();lastKey='';render();}return;}}
  let r=Math.random(),kind='advice';for(const[t,w]of Object.entries(MSG_MIX)){if(r<w){kind=t;break;}r-=w;}
  let line,tr;const nm=t=>t.replaceAll('{name}',o.name);
  if(kind==='advice'){if(o.french){const[a,b]=pick((FR_TIPS[o.pers]||[]).concat(FR_TIPS.any));line=nm(a);tr=nm(b);}else line=nm(pick((TIPS[o.pers]||[]).concat(TIPS.any)));}
  else if(kind==='praise'){if(o.french){const[a,b]=pick(FR_PRAISE);line=nm(a);tr=nm(b);}else line=nm(pick(PRAISE));}
  else{if(o.french){const[a,b]=pick(FR_COMPLAINTS);line=nm(a);tr=nm(b);}else line=nm(pick(COMPLAINTS));o.upset=true;}
  if(o.french)o.frKind=kind;
  if(sayOwner(o,line,true,kind)){(o.chat=o.chat||[]).push({from:'owner',text:line,tr,kind});save();lastKey='';render();}}
/* the player texts an owner: their message, typing dots, then the owner's answer (also shown in the street bubble) */
/* why a number changed, in a few words */
function whyFor(kind,r,field,delta){if(r.mix)return r.mix==='good'?'Lost in translation 🍀':'Lost in translation 😬';
  if(field==='treats')return '🐟 Donation!';if(kind==='take')return '👍 Took their advice';
  if(kind==='haggle')return delta>0?'💰 Haggle worked':'😤 Pushed too hard';if(kind==='warm')return '😻 They loved that';if(kind==='brag')return '⭐ Reputation bonus';return delta>0?'Nice!':'Ouch';}
function sendReply(id,kind){const o=who(id);if(!o||typing)return;(o.chat=o.chat||[]);
  if(GOLD.positive.includes(kind))o.pos=(o.pos||0)+1;else if(GOLD.negative.includes(kind))o.neg=(o.neg||0)+1;
  o.chat.push({from:'me',text:fill(pick(PLAYER_LINES[kind]),o)});save();typing=true;render();
  setTimeout(()=>{typing=false;const before={fee:o.fee,days:daysOf(o),treats:S.treats||0};const r=reply(id,kind);if(!r||!who(id)){render();return;}
    const now={fee:o.fee,days:daysOf(o),treats:S.treats||0},field=['fee','days','treats'].find(f=>now[f]!==before[f]);
    if(field==='fee'&&o.fee>before.fee)playSound('coins');else if(field==='treats')playSound('gifttreat');
    if(field&&field!=='treats'){const delta=now[field]-before[field];bump={id,field,delta,why:whyFor(kind,r,field,delta)};clearTimeout(bump.t);
      setTimeout(()=>{if(bump&&bump.id===id&&bump.field===field){bump=null;render();}},2400);}
    o.chat.push({from:'owner',text:r.line,tr:r.tr,mix:r.mix,gift:r.gift});save();sayOwner(o,r.line,false,r.gift?'gift':'reply');
    if(r.lvl){const i=S.slots.findIndex(s=>s.cat===o);playSound('up');flash={i,type:'yay',until:Date.now()+700};FX.push({slot:i,text:'💡 Stage '+(o.stage+1)+'!'});lastKey='';}
    /* a long, all-friendly chat can unlock golden advice */
    if(GOLD.positive.includes(kind))setTimeout(()=>{const g=maybeGolden(o);if(g){o.chat.push({from:'owner',text:g.line,tr:g.tr,golden:true});save();sayOwner(o,g.line,true,'golden');lastKey='';render();}},1300);
    if(r.ch==='mood'){lastKey='';}
    else if(field==='treats'){const ts=$('treatstat'),d=(S.treats||0)-before.treats;ts.classList.remove('gift');void ts.offsetWidth;ts.classList.add('gift');if(!reduce)confetti(ts);floatAt(ts,`+${d} 🐟 ${whyFor(kind,r,'treats',d)}`,true);}log(`${o.name}'s owner: "${r.tr||r.line}"${r.mix?(r.mix==='good'?' (lost in translation, in your favor!)':' (lost in translation…)'):''}`);render();},reduce?150:800);}
scheduleTip();

/* ===== GRADUATION CEREMONY =====
   1) the cat celebrates and holds its pose  2) it glows  3) a sprite flies from its heart to the 🎓 stat
   4) the stat glows and the count goes up  5) a second later everything settles and the cat leaves */
const CEREMONY={celebrate:1300,glow:700,fly:1150,settle:1000};
const visible=el=>el&&el.offsetParent!==null;
function ceremonyTarget(c){const p=$('portrait');if(selCat===c.id&&visible(p))return p;const w=walkers.get(c.id);return w&&w.el;}
/* soft-but-bright rainbow used only for ceremonies, so they pop against the pastel blues */
const CER_COLORS=['#ff6fae','#ff9f68','#ffd64f','#5fdba6','#5ab8ff','#a98bff'];
function celebrate(c){celebrating.add(c.id);playSound('graduate');render();
  const w=walkers.get(c.id);if(w){w.el.classList.add('celebrate');mood(w);rays(w.el);}
  const t0=ceremonyTarget(c);if(t0){t0.classList.add('celebrate');if(t0!==(w&&w.el))rays(t0);if(!reduce)confetti(t0,40);}
  const T=reduce?{celebrate:0,glow:200,fly:0,settle:600}:CEREMONY;
  setTimeout(()=>{c.glowing=true;const t=ceremonyTarget(c);t&&t.classList.add('glow');w&&w.el.classList.add('glow');if(t&&!reduce)twinkles(t,T.glow+T.fly);
    setTimeout(()=>{flySprite(ceremonyTarget(c),$('gradbtn'),T.fly,()=>{
      shownGrads=S.grads.length;live();const g=$('gradbtn');g.classList.add('glow','pop');if(!reduce){ripple(g);confetti(g,22);}
      setTimeout(()=>{g.classList.remove('glow','pop');celebrating.delete(c.id);document.querySelectorAll('.rays').forEach(r=>r.remove());
        const res=releaseGraduate(c.id);if(res==='levelup')levelUp();
        else if(res&&res.stay){const w2=walkers.get(c.id);if(w2){w2.el.classList.remove('celebrate','glow');w2.wait=0;}lastKey='';render();sayOwner(c,res.line,true,'reply');return;}
        render();},T.settle);});},T.glow);},T.celebrate);}
function levelUp(){levelUntil=Date.now()+3500;newStall();setTimeout(render,3600);}
/* a new stall opens: flush + celebration sound, the stall pops with confetti */
function newStall(){playSound('levelup');playSound('flush');const i=S.slots.length-1;
  FX.push({slot:i,text:'⬆ New stall!'});setTimeout(()=>{const st=$('stalls').children[i];if(st){st.classList.add('yay');if(!reduce){confetti(st,36);ripple(st);}}},50);}
/* a short label that floats up from an element (e.g. "+5 🐟 Donation!") */
function floatAt(el,text,good){const c=centerOf(el,0),d=document.createElement('span');d.className='floatlabel '+(good?'gain':'loss');d.textContent=text;document.body.appendChild(d);
  const hw=d.offsetWidth/2+8;c.x=Math.min(innerWidth-hw,Math.max(hw,c.x)); // keep it on screen
  d.animate([{transform:`translate(${c.x}px,${c.y+6}px) translate(-50%,0) scale(.7)`,opacity:0},{transform:`translate(${c.x}px,${c.y-14}px) translate(-50%,0) scale(1.15)`,opacity:1,offset:.2},
    {transform:`translate(${c.x}px,${c.y-30}px) translate(-50%,0) scale(1)`,opacity:1,offset:.75},{transform:`translate(${c.x}px,${c.y-44}px) translate(-50%,0) scale(.95)`,opacity:0}],{duration:2200,easing:'ease-out'}).onfinish=()=>d.remove();}
/* a cat (and its owner) vanish in a puff of dust */
function poof(el){const c=centerOf(el,.6),r=el.getBoundingClientRect(),size=Math.max(40,r.width*.9);
  for(let k=0;k<11;k++){const d=document.createElement('span');d.className='dust';document.body.appendChild(d);const a=k/11*Math.PI*2+rand(-.3,.3),dist=size*rand(.35,.7),s=rand(.5,1.1);
    d.style.width=d.style.height=size*.45*s+'px';
    d.animate([{transform:`translate(${c.x}px,${c.y}px) translate(-50%,-50%) scale(.2)`,opacity:.95},{transform:`translate(${c.x+Math.cos(a)*dist}px,${c.y+Math.sin(a)*dist*.6-size*.2}px) translate(-50%,-50%) scale(1.4)`,opacity:0}],
      {duration:reduce?300:rand(650,1000),easing:'cubic-bezier(.2,.8,.3,1)'}).onfinish=()=>d.remove();}
  const t=document.createElement('span');t.className='pooftext';t.textContent='poof!';document.body.appendChild(t);
  t.animate([{transform:`translate(${c.x}px,${c.y}px) translate(-50%,-50%) scale(.5)`,opacity:0},{transform:`translate(${c.x}px,${c.y-20}px) translate(-50%,-50%) scale(1.1)`,opacity:1,offset:.3},{transform:`translate(${c.x}px,${c.y-36}px) translate(-50%,-50%) scale(1)`,opacity:0}],{duration:1100}).onfinish=()=>t.remove();}
function centerOf(el,fy=.5){const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height*fy};}
/* slowly turning rainbow rays behind the graduating cat */
function rays(el){if(reduce||!el)return;const box=el.closest('.portrait');if(box&&box.querySelector('.rays'))return;const r=document.createElement('span');r.className='rays';
  if(box){box.insertBefore(r,box.firstChild);r.style.cssText='left:50%;top:55%;width:150%;';}
  else{const fl=$('floor'),fr=fl.getBoundingClientRect(),c=centerOf(el,.55);$('fx').appendChild(r);
    r.style.cssText=`left:${(c.x-fr.left)/fr.width*100}%;top:${(c.y-fr.top)/fr.height*100}%;width:${el.getBoundingClientRect().width*3.2}px;`;}}
/* confetti in mixed shapes: dots, ribbons and little stars */
function confetti(el,count=18){const o=centerOf(el,.45);
  for(let k=0;k<count;k++){const d=document.createElement('span');d.className='confetti '+['dot','ribbon','star'][k%3];d.style.background=CER_COLORS[k%CER_COLORS.length];document.body.appendChild(d);
    const a=rand(0,Math.PI*2),dist=rand(50,150),x=o.x+Math.cos(a)*dist,y=o.y+Math.sin(a)*dist*.7-40;
    d.animate([{transform:`translate(${o.x}px,${o.y}px) rotate(0) scale(.4)`,opacity:1},{transform:`translate(${x}px,${y}px) rotate(${rand(-360,360)}deg) scale(1.1)`,opacity:1,offset:.45},
      {transform:`translate(${x+rand(-20,20)}px,${y+90}px) rotate(${rand(-720,720)}deg) scale(.9)`,opacity:0}],{duration:rand(1200,1900),easing:'cubic-bezier(.2,.7,.4,1)'}).onfinish=()=>d.remove();}}
/* four-point sparkles twinkling around the glowing cat */
function twinkles(el,dur){const end=Date.now()+dur;const iv=setInterval(()=>{if(Date.now()>end){clearInterval(iv);return;}
  const r=el.getBoundingClientRect(),t=document.createElement('span');t.className='twinkle';t.style.background=pick(CER_COLORS);document.body.appendChild(t);
  const x=r.left+rand(0,r.width),y=r.top+rand(0,r.height*.85);
  t.animate([{transform:`translate(${x}px,${y}px) scale(0) rotate(0)`,opacity:1},{transform:`translate(${x}px,${y}px) scale(1.2) rotate(45deg)`,opacity:1,offset:.5},{transform:`translate(${x}px,${y-10}px) scale(0) rotate(90deg)`,opacity:0}],{duration:700}).onfinish=()=>t.remove();},70);}
/* expanding rainbow ring */
function ripple(el){const c=centerOf(el),d=document.createElement('span');d.className='ripple';document.body.appendChild(d);
  d.animate([{transform:`translate(${c.x}px,${c.y}px) scale(.3)`,opacity:1},{transform:`translate(${c.x}px,${c.y}px) scale(2.6)`,opacity:0}],{duration:900,easing:'ease-out'}).onfinish=()=>d.remove();}
function flySprite(from,to,dur,done){if(!from||!to||!dur){done();return;}
  const a=centerOf(from,.62),b=centerOf(to),mx=(a.x+b.x)/2+rand(-60,60),my=Math.min(a.y,b.y)-110;
  const s=document.createElement('span');s.className='sprite';document.body.appendChild(s);
  const anim=s.animate([
    {transform:`translate(${a.x}px,${a.y}px) scale(.2)`,opacity:0},
    {transform:`translate(${a.x}px,${a.y-28}px) scale(1.5)`,opacity:1,offset:.18},
    {transform:`translate(${mx}px,${my}px) scale(1.1)`,opacity:1,offset:.6},
    {transform:`translate(${b.x}px,${b.y}px) scale(.6)`,opacity:1}],{duration:dur,easing:'ease-in-out'});
  let n=0;const trail=setInterval(()=>{const r=s.getBoundingClientRect(),p=document.createElement('span');p.className='spark';p.style.background=CER_COLORS[n++%CER_COLORS.length];document.body.appendChild(p);
    const x=r.left+r.width/2,y=r.top+r.height/2;
    p.animate([{transform:`translate(${x}px,${y}px) scale(1.2)`,opacity:1},{transform:`translate(${x+rand(-10,10)}px,${y+rand(6,22)}px) scale(.2)`,opacity:0}],{duration:700}).onfinish=()=>p.remove();},35);
  anim.onfinish=()=>{clearInterval(trail);s.remove();done();};}

/* ===== CLICKS ===== */
$('modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&openModal)closeModal();});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,i=+b.dataset.i;
  if(a==='adv'){const c=S.slots[i]&&S.slots[i].cat,out=advance(i);
    if(out==='stay'||out==='back'){catSay={id:c.id,text:out==='stay'?pick(CAT_NOT_READY[c.pers]||CAT_NOT_READY.steady):pick(CAT_SLIPPED),until:Date.now()+1900};
      selCat=c.id;view='cat';setTimeout(()=>{lastKey='';render();},1950);}
    if(out==='stay')playSound('purr');
    else if(out==='back')playSound('back');
    else if(out==='up'&&SOUNDS.up)playSound('up');if(c&&c.graduating&&!celebrating.has(c.id)){celebrate(c);return;}}else if(a==='treat'){const before=(S.treats||0)+S.coins;treat(i);if((S.treats||0)+S.coins!==before)playSound('treat');
    else{playSound('notreats');b.classList.remove('nope');void b.offsetWidth;b.classList.add('nope');return;}}else if(a==='lid')liftLid(i);
  else if(a==='client'){selClient=b.dataset.id;chatId=b.dataset.id;view='chat';$('side').dataset.tab='cats';render();showView('chat',true);return;}
  else if(a==='chat'){chatId=b.dataset.id;$('side').dataset.tab='cats';render();showView(view==='chat'?'cat':'chat',true);return;}
  else if(a==='ownerchat'||a==='openchat'){chatId=b.dataset.id;$('side').dataset.tab='cats';$('phone').classList.remove('show');render();showView('chat',true);return;}
  else if(a==='golden'){const id=b.dataset.id,o=who(id);if(!o||!o.goldenOffer)return;$('phone').classList.remove('show');
    o.chat.push({from:'me',text:"Omg, trying it right now! Thank you!! 🥹"});save();chatId=id;selCat=id;
    if(goldenGraduate(id)){view='cat';render();showView('cat',false);celebrate(o);}return;}
  else if(a==='view'){if(b.dataset.v==='chat'&&!chatId){const c=S.slots.map(s=>s.cat).find(x=>x&&x.id===selCat&&!x.tutorial);chatId=c?c.id:selClient;render();}
    showView(b.dataset.v,true);return;}
  else if(a==='tocat'){const c=S.slots.map(s=>s.cat).find(x=>x&&x.id===b.dataset.id);if(c){selCat=c.id;view='cat';render();}showView('cat',true);return;}
  else if(a==='expel'){const id=b.dataset.id;if(expelArm!==id){expelArm=id;render();setTimeout(()=>{if(expelArm===id){expelArm=null;render();}},2500);return;}
    expelArm=null;const w=walkers.get(id),pe=$('portrait'),c=who(id);if(pe)poof(pe);if(w){poof(w.el);w.el.style.visibility='hidden';}
    if(c)expel(id);if(chatId===id)chatId=null;unread.delete(id);playSound('poof');}
  else if(a==='send'){sendReply(b.dataset.id,b.dataset.k);return;}
  else if(a==='tiphaggle'){if(S.queue.some(q=>q.id===b.dataset.id))selClient=b.dataset.id;sendReply(b.dataset.id,'haggle');return;}
  else if(a==='acceptgift'){const id=b.dataset.id,o=who(id),g=acceptGift(id);
    if(g){if(S.queue.includes(o))selClient=id;const[fr,en]=pick(FR_LINES.giftThanks);o.chat.push({from:'me',text:'Merci beaucoup!! 😭'},{from:'owner',text:fr,tr:en});
      sayOwner(o,fr,false,'reply');bump={id,field:'fee',delta:g.fee,why:'🎁 Grand gift!'};setTimeout(()=>{if(bump&&bump.id===id){bump=null;render();}},2400);save();lastKey='';render();giftReveal(o,g);}return;}
  else if(a==='tiptake'){if(S.queue.some(q=>q.id===b.dataset.id))selClient=b.dataset.id;sendReply(b.dataset.id,'take');return;}
  else if(a==='accept'){const before=S.queue.find(o=>o.id===b.dataset.id);const slot=accept(b.dataset.id);
    if(slot>=0){const c=S.slots[slot].cat;arriving.add(c.id);selCat=c.id;$('side').dataset.tab='cats';}}
  else if(a==='pass'){sendAway(b.dataset.id);}
  else if(a==='sweep')sweep(+b.dataset.k);
  else if(a==='buy'){const n=S.slots.length;buy(b.dataset.id);if(S.slots.length>n){render();newStall();return;}}
  else if(a==='select'){if(e.target.closest('button')&&e.target.closest('button')!==b)return;selCat=b.dataset.id;$('side').dataset.tab='cats';view='cat';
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
  S.hour++;hourTick();if(S.hour>=24){S.hour=0;nextDay();render();}else{save();live();}},1000);
render();save();syncMute();
