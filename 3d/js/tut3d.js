/* Chat le Tub 3D — the tutorial (Phill 2026-12-03). Words and numbers in TUT3 (config.js); the phase rules are in game.js
   (t3Step, t3Kept, t3Giant…); saved as S.t3 = {ph, seen:{tip:true}, show:{hud piece:true}, cg, elig, rels, kitsIn, giantOn, off}.
   Each tip is one short line (with an optional "More") that pops up the moment its event happens (Phill 2026-12-04: "As things happen, the
   cards happen. Never randomly show a card"). Events are caught as they happen (t3Watch, t3Event); a card held back by another card or a big
   moment shows as soon as the screen is free, and is dropped if its moment has passed (TUT3.liveSec of free play, or the thing is over).
   The game holds still while a tip is up. The HUD shows a little more in each phase (html.t3-hide… classes, CSS in game3d.css).
   It reuses the old tutorial's card (#tut, js/tutorial.js), which is switched off in 3D. */
let t3Cur=null,t3Last=0,t3Ref=null,t3Arm=0,t3Prev=null;const t3Flags={};
const t3Gap=()=>TUT3.gapSec*1000;
function t3Restart(){t3Last=Date.now()-t3Gap()+TUT3.firstSec*1000;t3Ref=S.t3;t3Prev=null;for(const k in t3Flags)delete t3Flags[k];}
t3Restart();
/* the game waits while a tip is up (frame(), the clock, the drop-off and the giant all ask tutPause) */
/* except the live ones (Phill 2026-12-05): the first kitten drop-off, the first client and the first escape play on while the tip shows,
   with the camera on them (startShot in game3d.js) */
const T3_LIVE={kittens:'drop',client:'client',escape:'escape'};
{const _tp=tutPause;tutPause=function(){return _tp()||!!(t3Cur&&!T3_LIVE[t3Cur.key]);};}
{const _th=tutHide;tutHide=function(){_th();t3Cur=null;document.body.classList.remove('t3live');};}
/* a failed Advance: the treat tip (once treats are out, with the first client cat) */
/* before treats are out (the practice cats) the same moment gets the "not yet" card without the treat line (Phill 2026-12-05: it must show
   the first time an Advance fails) */
{const _ta=tutAdvanced;tutAdvanced=function(out){_ta(out);if((out==='stay'||out==='back')&&t3on()){const c=selCatObj();if(c)t3Event(t3cl()?'treat':'notyet',c,{id:c.id});}};}
/* something happened that has a tip: ding / kitten (x.id = the walker whose countdown runs), treat. A tip whose moment has passed is
   dropped (t3Live) and waits for the next time it happens */
function t3Event(k,c,x){if(!t3on()||(S.t3.seen||{})[k])return;t3Flags[k]={name:c&&c.name,n:DING.max,age:0,...(x||{})};}
/* client texts: the "talk to the owner" card comes with the first one */
{const _n=notify;notify=function(o,...a){const r=_n(o,...a);if(r&&o&&!o.tutorial&&!o.orphan&&!o.dog&&t3on())t3Event('haggle',o,{id:o.id,text:1});return r;};}
const t3Counting=f=>{const w=f&&f.id&&walkers.get(f.id);return !!(w&&w.dingLeft!=null);};
const t3CatIn=id=>S.slots.some(s=>s.cat&&s.cat.id===id&&!s.cat.graduating);
/* is the moment still on? (the cat is still there, the room still dirty, the countdown still running…) */
const T3_STILL={ding:t3Counting,kitten:t3Counting,treat:f=>t3CatIn(f.id),notyet:f=>t3CatIn(f.id),orphan:f=>t3CatIn(f.id),days:f=>t3CatIn(f.id),
  dirty:()=>(S.roomDirty||[]).some(Boolean),client:()=>S.queue.length>0,
  shop:()=>{const p=t3Price('treats');return p!=null&&S.coins>=p;},whisper:()=>{const p=t3Price('whisper');return p!=null&&S.coins>=p&&!whisperOn();}};
function t3Live(k){const f=t3Flags[k];if(!f)return null;const st=T3_STILL[k];
  if(f.age>TUT3.liveSec*1000||(st&&!st(f))){delete t3Flags[k];return null;}return f;}
/* catch the moments that are a change in the game (a room gets dirty, a kitten grows up, a cat's days run low…) as they happen */
function t3Watch(){if(!t3on())return;const t=S.t3,cl=S.slots.map(s=>s.cat).filter(c=>c&&!c.tutorial&&!c.orphan&&c.due!=null),tp=t3Price('treats'),wp=t3Price('whisper');
  const now={dirty:(S.roomDirty||[]).filter(Boolean).length,orph:new Set(S.slots.map(s=>s.cat).filter(c=>c&&c.orphan).map(c=>c.id)),
    low:new Set(cl.filter(c=>daysLeft(c)>=0&&daysLeft(c)<=TUT3.daysAt).map(c=>c.id)),kits:!!t.kitsIn||!!(S.dropper&&S.dropper.tut),q:S.queue.length,cg:t.cg||0,
    shop:t3show('treats')&&tp!=null&&S.coins>=tp,whisper:t3show('whisper')&&wp!=null&&S.coins>=wp&&!whisperOn()};
  const p=t3Prev;t3Prev=now;if(!p)return; // a reload: what was already true before isn't news
  if(now.dirty>p.dirty)t3Event('dirty');
  for(const id of now.orph)if(!p.orph.has(id)){const c=S.slots.map(s=>s.cat).find(x=>x&&x.id===id);if(c&&!c.orphanAsk)t3Event('orphan',c,{id});}
  for(const id of now.low)if(!p.low.has(id)){const c=cl.find(x=>x.id===id);t3Event('days',c,{id,n:c.due});}
  if(now.kits&&!p.kits&&S.dropper&&S.dropper.tut)t3Event('kittens',null,{id:S.dropper.id,kit:S.dropper.kit.id}); // the first drop-off person has set off (Phill 2026-12-05)
  if(now.q>p.q&&t.ph===3&&!cl.length&&!now.cg)t3Event('client',null,{id:S.queue[S.queue.length-1].id});
  if(now.cg>p.cg)t3Event('paid');
  if(now.shop&&!p.shop)t3Event('shop');
  if(now.whisper&&!p.whisper)t3Event('whisper');}
/* ===== WHICH TIP IS DUE ===== */
const t3Practice=()=>S.slots.map(s=>s.cat).filter(c=>c&&c.tutorial&&!c.orphan&&!c.graduating);
const t3Cats=()=>S.slots.map(s=>s.cat).filter(c=>c&&!c.graduating);
const T3_AT={advance:'#catdetail .actions .advance',treat:'#dt',pen:'.viewbtns > .penbtn3d',clean:'.clean3d:not([hidden])',keep:'#catdetail .attkeep',
  release:'#catdetail .attrelease',door:'.side>.tabs [data-t=door]',day:'.hud .stat.day',chat:'.side>.tabs .chattab',stars:'#stars',shop:'.side>.tabs [data-t=ups], #ups',
  catch:'#cats .catchme[data-act=catch]'};
const t3Price=id=>{const u=UPS.find(x=>x.id===id);return u?upPrice(u):undefined;};
/* the first card whose moment is here: [key, {name, n, sel (a cat to select), now (shows even over a big moment: it's about to happen)}].
   Every card is tied to its event: either something that just happened (a flag from t3Watch / t3Event, dropped once its moment passes)
   or a moment that is on right now (a cat slipping out, a treat rush, a graduate waiting for Keep, a cat that looks ready) */
function t3Due(){const t=S.t3,ph=t.ph,seen=k=>!!(t.seen||{})[k],flag=k=>!seen(k)&&t3Live(k);let f;
  if(!seen('hi'))return['hi']; // the game has just started
  /* about to happen: these show even mid-escape or mid-rush */
  if(!seen('escape')){const w=[...walkers.values()].find(x=>x.mode==='escape'),c=w&&catOfW(w);if(c)return['escape',{name:c.name,id:c.id,now:true}];}
  if(f=flag('kitten'))return['kitten',{...f,sel:f.id,now:true}];
  if(f=flag('ding'))return['ding',{...f,now:true}];
  if(!seen('rush')&&typeof feast!=='undefined'&&feast){const h=S.slots.map(s=>s.cat).find(c=>c&&c.id===feast.id);return['rush',{name:h&&h.name,now:true}];}
  if(!seen('giant')&&S.giant&&S.giant.tut)return['giant',{name:S.giant.cat.name,now:true}];
  /* just happened */
  if(f=flag('treat'))return['treat',f];
  if(f=flag('notyet'))return['notyet',f];
  if(f=flag('days'))return['days',{...f,sel:f.id}];
  if(f=flag('kittens'))return['kittens',{...f,now:true}];
  if(f=flag('dirty'))return['dirty'];
  if(f=flag('orphan'))return['orphan',{...f,sel:f.id}];
  if(f=flag('client'))return['client',f];
  if(f=flag('haggle'))return['haggle',{name:f.name,sel:f.id&&t3CatIn(f.id)?f.id:null}];
  if(f=flag('paid'))return['paid'];
  if(f=flag('shop'))return['shop'];
  if(f=flag('whisper'))return['whisper'];
  /* on right now */
  if(!seen('ready')){const s=selCatObj(),c=[s,...t3Practice()].find(x=>x&&x.tutorial&&!x.orphan&&!x.graduating&&readiness(x)>=TUT3.readyAt&&!napping(x));if(c)return['ready',{name:c.name,sel:c.id}];}
  if(ph>=2){const orph=t3Cats().filter(c=>c.orphan);
    if(!seen('keep')){const c=orph.find(x=>x.orphanAsk&&x.keepOnly);if(c)return['keep',{name:c.name,sel:c.id}];}
    if(!seen('release')&&(t.elig||0)>=2){const c=orph.find(x=>x.orphanAsk&&!x.keepOnly);if(c)return['release',{name:c.name,sel:c.id}];}}
  if(ph>=5&&t.giantOn&&!S.giant)return['done']; // the first giant has just gone
  return null;}
/* ===== SHOWING A TIP ===== */
/* the small toilet-and-sparkle mark in a tip's title row (ChatGPT's porcelain card design, Phill 2026-12-05); decorative only */
const T3_MARK='<svg class="tutmark" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="5" y="3" width="10" height="13" rx="3" fill="#EEE4FC" stroke="#9879BC" stroke-width="1.5"/><path d="M8 7h4" stroke="#D5A03D" stroke-width="2" stroke-linecap="round"/><path d="M6 16h21v2c0 5-4 8-9 8h-1v3H9l2-5c-3-2-5-4-5-8Z" fill="#F4EDFB" stroke="#9879BC" stroke-width="1.5" stroke-linejoin="round"/><path d="M5 16h23" stroke="#9879BC" stroke-width="2.5" stroke-linecap="round"/><path d="M25 4v6m-3-3h6" stroke="#D5A03D" stroke-width="1.5" stroke-linecap="round"/></svg>';
const t3Fill=(s,o)=>esc(s).replaceAll('{cat}',esc(o.name||'')).replaceAll('{n}',o.n!=null?o.n:'').replace(/\*\*(.+?)\*\*/g,'<b class="tutkey">$1</b>');
function t3Show(key,o={}){const d=TUT3.tips[key];if(!d)return;
  if(o.sel&&selCat!==o.sel){selCat=o.sel;view='cat';lineChat=null;lastKey='';render();}
  if((stacked.matches||demoL())&&$('side').dataset.tab!=='cats')$('side').dataset.tab='cats';
  if(key!=='haggle')hushOff();t3Cur={key,d,o,placed:0}; // the haggle card leaves the owner's text showing
  const el=tutEl();el.classList.add('t3');el.classList.remove('waiting');
  el.querySelector('.tutcard').innerHTML=`<b class="tuttitle"><span class="tuttext">${t3Fill(d.title,o)}</span>${T3_MARK}</b><p>${t3Fill(d.text,o)}${d.more?` <button class="t3morebtn" data-act="t3more">${esc(TUT3.moreBtn)}</button>`:''}</p>`+
    `<div class="tutfoot">${key==='done'?'':`<button class="tutskip" data-act="t3skip">${esc(TUT3.skip)}</button>`}<span class="tutn"></span><button class="tutnext" data-act="t3ok">${esc(TUT3.ok)}</button></div>`;
  const live=T3_LIVE[key];el.classList.toggle('live',!!live);document.body.classList.toggle('t3live',!!live);
  el.hidden=false;document.body.classList.add('tutup');t3Place(true);playSound('tutorial'); // silent slot until Phill sends a file
  if(live&&window.__g3d&&window.__g3d.startShot)window.__g3d.startShot(live,o.id,o.kit);
  if(key==='dirty'&&window.__g3d&&window.__g3d.startRoomShot){const i=(S.roomDirty||[]).findIndex(Boolean);if(i>=0){window.__g3d.startRoomShot(i);t3Cur.placed=0;}} // inside the messy room (Phill 2026-12-05)
  const nb=el.querySelector('.tutnext');if(nb&&!stacked.matches)nb.focus({preventScroll:true});}
function t3Close(){if(!t3Cur)return;const k=t3Cur.key;(S.t3.seen=S.t3.seen||{})[k]=true;if(k==='kitten')S.t3.seen.ding=true; // the kitten warning already explains dings
  delete t3Flags[k];t3Cur=null;
  const el=$('tut');if(el){el.hidden=true;el.classList.remove('t3','live');}document.body.classList.remove('tutup','t3live');t3Last=Date.now();tutLast=Date.now(); // client texts wait a little after a tip too
  if(k==='dirty'&&window.__g3d&&window.__g3d.endRoomShot)window.__g3d.endRoomShot(); // back to the map, wide view
  if(k==='done')t3Finish();save();lastKey='';render();t3Hud();}
function t3More(){if(!t3Cur||!t3Cur.d.more)return;const p=$('tut').querySelector('.tutcard p'),b=p&&p.querySelector('.t3morebtn');if(!b)return;
  b.outerHTML=`<span class="t3more">${t3Fill(t3Cur.d.more,t3Cur.o)}</span>`;t3Place(true);}
function t3SkipTap(b){if(t3Arm<Date.now()){t3Arm=Date.now()+3000;b.classList.add('armed');b.textContent=TUT3.skipSure;
    setTimeout(()=>{if(t3Arm<=Date.now()&&b.isConnected){b.classList.remove('armed');b.textContent=TUT3.skip;}},3100);return;}
  t3Arm=0;t3Skip();if(t3Cur){t3Cur=null;const el=$('tut');if(el){el.hidden=true;el.classList.remove('t3','live');}document.body.classList.remove('tutup','t3live');}
  lastKey='';render();t3Hud();}
/* the card goes next to what it points at (the old tutorial's placement, for this card) */
function t3Place(card){if(!t3Cur)return;const el=$('tut'),spot=el.querySelector('.tutspot'),cd=el.querySelector('.tutcard'),at=t3Cur.d.at;
  const tg=at&&tutFind(T3_AT[at]);el.classList.toggle('nospot',!tg);
  let r=null;if(tg){const b=tutRect(tg),p=6;r={left:Math.max(2,b.left-p),top:Math.max(2,b.top-p),right:Math.min(innerWidth-2,b.right+p),bottom:Math.min(innerHeight-2,b.bottom+p)};
    Object.assign(spot.style,{left:r.left+'px',top:r.top+'px',width:(r.right-r.left)+'px',height:(r.bottom-r.top)+'px'});}
  if(!card)return;
  const a=r?tutArea((r.left+r.right)/2,(r.top+r.bottom)/2):tutArea(innerWidth/2,innerHeight/2),m=10;
  cd.style.width=Math.min(matchMedia(DESK_Q).matches?Math.round(Math.max(340,Math.min(460,innerHeight*.45))):340,a.r-a.l-2*m)+'px';const cw=cd.offsetWidth,ch=cd.offsetHeight;let x,y;
  if(!r){x=(a.l+a.r-cw)/2;y=(a.t+a.b-ch)/2;}
  else{x=(r.left+r.right-cw)/2;const below=a.b-r.bottom,above=r.top-a.t;
    if(below>=ch+m*2)y=r.bottom+m;else if(above>=ch+m*2)y=r.top-m-ch;
    else{const right=a.r-r.right,left=r.left-a.l;if(right>=cw+m*2){x=r.right+m;y=(r.top+r.bottom-ch)/2;}else if(left>=cw+m*2){x=r.left-m-cw;y=(r.top+r.bottom-ch)/2;}else y=below>=above?a.b-ch-m:a.t+m;}}
  /* a live tip (the camera is on someone in the middle of the academy) keeps clear of the middle: it goes to the top or bottom of the academy window */
  if(T3_LIVE[t3Cur.key]){const h=document.querySelector('.hole3d'),hr=h&&h.getBoundingClientRect();
    if(hr&&hr.height>0){const mid=(hr.top+hr.bottom)/2,band=hr.height*.18;if(y<mid+band&&y+ch>mid-band){x=(a.l+a.r-cw)/2;const up=hr.top+m,down=hr.bottom-ch-m;y=r&&(r.top+r.bottom)/2<mid?down:up;}}}
  cd.style.left=Math.round(Math.max(a.l+m,Math.min(a.r-cw-m,x)))+'px';cd.style.top=Math.round(Math.max(a.t+m,Math.min(a.b-ch-m,y)))+'px';}
/* ===== THE HUD, A LITTLE MORE EACH PHASE ===== */
let t3SkipBtn=null;
function t3Hud(){const h=document.documentElement,on=t3on();
  [['stars','stars'],['day','day'],['coins','coins'],['cats','cats'],['door','door'],['nf','nf'],['giant','giant'],['stall','stall'],['treats','treats'],['whisper','whisper']].forEach(([k,c])=>{const v=!t3show(k);if(h.classList.contains('t3-hide'+c)!==v)h.classList.toggle('t3-hide'+c,v);});
  const ns=!t3show('shop');if(h.classList.contains('t3-noshop')!==ns)h.classList.toggle('t3-noshop',ns);
  if(!t3SkipBtn){const row=document.querySelector('.hud .hudrow:not(.icons)');if(row){t3SkipBtn=document.createElement('button');t3SkipBtn.type='button';t3SkipBtn.className='t3skipbtn';t3SkipBtn.dataset.act='t3skip';t3SkipBtn.textContent=TUT3.skip;row.appendChild(t3SkipBtn);}}
  if(t3SkipBtn&&t3SkipBtn.hidden===on)t3SkipBtn.hidden=!on;}
/* ===== EVERY TICK: move the phases on, show a due tip ===== */
function t3Tick(){if(!S)return;if(S.t3!==t3Ref)t3Restart(); // a new game (Reset): the tutorial starts over
  t3Hud();
  if(!t3on()){if(t3Cur){t3Cur=null;const el=$('tut');if(el){el.hidden=true;el.classList.remove('t3','live');}document.body.classList.remove('tutup','t3live');}return;}
  const ph=t3Step();if(ph){lastKey='';render();t3Hud();}
  t3Watch();
  if(t3Cur){t3Place(++t3Cur.placed<5);return;}
  if(document.hidden||openModal||!$('chatsheet').hidden)return;
  const busy=busyMoment(),dt=Date.now()-(t3Tick.last||Date.now());t3Tick.last=Date.now();
  const shotOn=!!(window.__g3d&&window.__g3d.shot);
  if(!busy&&!shotOn)for(const k in t3Flags)t3Flags[k].age=(t3Flags[k].age||0)+dt; // a held-back card's moment runs out only while the screen is free
  const due=t3Due();if(!due)return;const o=due[1]||{};
  if(!o.now&&busy)return; // waits for the big moment to end; the about-to-happen ones show over it
  if(!o.now&&shotOn)return; // and for a tutorial camera shot to finish (the kitten on its way to the pen)
  if(Date.now()-t3Last<(o.now?0:t3Gap()))return;t3Show(due[0],o);}
setInterval(t3Tick,250);
/* buttons: Got it, More, Skip tutorial; the greyed Shop; tapping what a tip points at also closes it (and still does its job) */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act^="t3"]');
  if(b){e.stopPropagation();const a=b.dataset.act;if(a==='t3ok')t3Close();else if(a==='t3more')t3More();else if(a==='t3skip')t3SkipTap(b);return;}
  if(!t3show('shop')&&e.target.closest('.side>.tabs [data-t=ups], #ups')){e.stopPropagation();e.preventDefault();const s=e.target.closest('[data-t=ups]')||e.target.closest('#ups');
    if(s&&typeof floatAt==='function')floatAt(s,'🔒 The shop opens later',false);return;}
  if(t3Cur&&t3Cur.d.at){const tg=tutFind(T3_AT[t3Cur.d.at]);if(tg&&tg.contains(e.target))t3Close();}
},true);
