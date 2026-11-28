/* Litter Legends — builds the screen from game state, handles clicks, runs the day clock. */
/* ===== RENDER ===== */
function stationHTML(sl,i,fl){
  const c=sl.cat;
  if(!c){const o=sl.offer,p=PERS[o.pers];
    return `<article class="station">${sceneArt(null)}<div class="info">
    <div class="row"><h2>New client: ${esc(o.name)}</h2><span class="tag">${p.name}</span></div>
    <p class="hint">${p.hint}</p>
    <div class="deal"><span>Pays ${o.fee} coins</span><span>Deadline: ${o.days} days</span></div>
    <div class="btns"><button data-act="accept" data-i="${i}">Take this cat</button><button class="alt" data-act="reroll" data-i="${i}">Next client</button></div></div></article>`;}
  const p=PERS[c.pers];
  return `<article class="station ${fl&&fl.i===i?fl.type:''}">${sceneArt(c)}<div class="info">
    <div class="row"><h2>${esc(c.name)}</h2><span class="tag">${p.name}</span></div>
    <p class="hint">${p.hint}</p>
    <div class="deal">${c.tutorial?'<span>Your cat · pays 60 coins · no deadline</span>':`<span>Pays ${c.fee} + tip</span><span class="due" id="d${i}"></span>`}</div>
    <p class="stg">Stage ${c.stage+1} of 7 · ${STAGES[c.stage]}</p>
    <ol class="track" aria-hidden="true">${STAGES.map((s,k)=>`<li class="${k<c.stage?'done':k===c.stage?'now':''}"></li>`).join('')}</ol>
    <p class="cue"><small>Today ${esc(c.name)}…</small><span id="c${i}"></span></p>
    ${c.blocked?`<button class="warn" data-act="lid" data-i="${i}">Lift the lid</button>`
      :`<div class="btns"><button data-act="adv" data-i="${i}">${c.stage===6?'Try graduation':'Advance to stage '+(c.stage+2)}</button><button class="alt" data-act="treat" data-i="${i}" id="t${i}">Treat · ${CFG.treatCost}</button></div>`}
  </div></article>`;}
function render(){
  const fl=flash&&flash.until>Date.now()?flash:null;
  const key=JSON.stringify([S.slots.map(s=>s.cat?[s.cat.name,s.cat.start,s.cat.stage,s.cat.blocked]:s.offer),S.up,S.event,S.grads.length,S.won,fl&&fl.i+fl.type,resetArm>Date.now()]);
  if(key!==lastKey){lastKey=key;
    let a='';
    if(S.won)a+=`<div class="alert win"><span>🏆 Five-star academy. You're a Litter Legend. Keep going for a bigger wall.</span></div>`;
    if(S.event&&S.event.type==='litter')a+=`<div class="alert"><span>🧹 Litter is all over the house. No cat improves until it's clean.</span><button data-act="sweep">Sweep (${S.event.left} left)</button></div>`;
    document.getElementById('alerts').innerHTML=a;
    document.getElementById('stations').innerHTML=S.slots.map((sl,i)=>stationHTML(sl,i,fl)).join('');
    document.getElementById('ups').innerHTML=UPS.map(u=>{const l=S.up[u.id],max=l>=u.cost.length;
      return `<div class="panel"><h3>${u.name}</h3><span class="lvl">${u.cost.length>1?`Owned ${l} of ${u.cost.length}`:(max?'Owned':'Not owned')}</span>
      <p>${u.desc}</p><button data-act="buy" data-id="${u.id}" id="b-${u.id}" ${max?'disabled':''}>${max?'Maxed':'Buy · '+u.cost[l]+' coins'}</button></div>`}).join('');
    document.getElementById('wall').innerHTML=S.grads.length?`<div class="wall">${S.grads.slice(0,12).map(g=>`<div class="chip"><b><span class="dot" style="background:${esc(g.color)}"></span>${esc(g.name)}</b><span>${g.days} days · +${g.pay} coins</span></div>`).join('')}</div>`
      :'<p class="empty">No graduates yet. Every cat who makes it to the toilet goes here.</p>';
    document.getElementById('resetBtn').textContent=resetArm>Date.now()?'Click again to reset everything':'Reset game';}
  live();}
function live(){
  const st=stars();
  document.getElementById('day').textContent=S.day;
  document.getElementById('coins').textContent=S.coins;
  document.getElementById('stars').textContent='★'.repeat(st)+'☆'.repeat(5-st);
  document.getElementById('repnext').textContent=st>=5?'Academy rating: max':`Rating · ${CFG.starAt[st]-S.rep} grad${CFG.starAt[st]-S.rep>1?'s':''} to next ★`;
  S.slots.forEach((sl,i)=>{const c=sl.cat;if(!c)return;
    const ce=document.getElementById('c'+i);if(ce)ce.textContent=c.blocked?"Can't get to the toilet. The lid is down.":CUES[c.cue]+(S.up.whisper?` (real odds ${Math.round(odds(c)*100)}%)`:'');
    const d=document.getElementById('d'+i);if(d){const l=daysLeft(c);d.textContent=l<=0?'Due today!':`Due in ${l} day${l>1?'s':''}`;d.classList.toggle('late',l<=5);}
    const t=document.getElementById('t'+i);if(t)t.disabled=S.coins<CFG.treatCost;});
  UPS.forEach(u=>{const b=document.getElementById('b-'+u.id),l=S.up[u.id];if(b&&l<u.cost.length)b.disabled=S.coins<u.cost[l];});
  document.getElementById('log').innerHTML=S.log.map(m=>`<li>${esc(m)}</li>`).join('');}

document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,i=+b.dataset.i;
  if(a==='adv')advance(i);else if(a==='treat')treat(i);else if(a==='accept')accept(i);
  else if(a==='reroll'){S.slots[i].offer=newOffer();save();render();}
  else if(a==='lid'){const c=S.slots[i].cat;if(c){c.blocked=false;log(`You lifted the lid. ${c.name} is back to business.`);save();render();}}
  else if(a==='sweep'&&S.event){S.event.left--;if(S.event.left<=0){S.event=null;log('All swept up.');}save();render();}
  else if(a==='buy')buy(b.dataset.id);
  else if(a==='reset'){if(resetArm>Date.now()){fresh();resetArm=0;save();}else{resetArm=Date.now()+3000;setTimeout(render,3100);}render();}});

const loop=setInterval(()=>{if(document.hidden)return;tickAcc++;if(tickAcc>=CFG.secPerDay){tickAcc=0;nextDay();}},1000);
render();save();
