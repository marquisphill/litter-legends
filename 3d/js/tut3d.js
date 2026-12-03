/* Chat le Tub 3D — the tutorial (Phill 2026-12-03). Words and numbers in TUT3 (config.js); the phase rules are in game.js
   (t3Step, t3Kept, t3Giant…); saved as S.t3 = {ph, seen:{tip:true}, show:{hud piece:true}, cg, elig, rels, kitsIn, giantOn, off}.
   Each tip is one short line (with an optional "More") that pops up when its moment happens, at least TUT3.gapSec seconds after the last one.
   The game holds still while a tip is up. The HUD shows a little more in each phase (html.t3-hide… classes, CSS in game3d.css).
   It reuses the old tutorial's card (#tut, js/tutorial.js), which is switched off in 3D. */
let t3Cur=null,t3Last=0,t3Ref=null,t3Arm=0;const t3Flags={};
const t3Gap=()=>TUT3.gapSec*1000;
function t3Restart(){t3Last=Date.now()-t3Gap()+TUT3.firstSec*1000;t3Ref=S.t3;for(const k in t3Flags)delete t3Flags[k];}
t3Restart();
/* the game waits while a tip is up (frame(), the clock, the drop-off and the giant all ask tutPause) */
{const _tp=tutPause;tutPause=function(){return _tp()||!!t3Cur;};}
{const _th=tutHide;tutHide=function(){_th();t3Cur=null;};}
/* a failed Advance: the treat tip (once treats are out, with the first client cat) */
{const _ta=tutAdvanced;tutAdvanced=function(out){_ta(out);if((out==='stay'||out==='back')&&t3on()&&t3cl()){const c=selCatObj();if(c)t3Event('treat',c);}};}
/* something happened that has a tip: ding / kitten (x.id = the walker whose countdown runs), treat. A tip whose moment has passed is
   dropped (t3Live) and waits for the next time it happens */
function t3Event(k,c,x){if(!t3on()||(S.t3.seen||{})[k])return;t3Flags[k]={name:c&&c.name,n:DING.max,at:Date.now(),...(x||{})};}
const t3Counting=f=>{const w=f&&f.id&&walkers.get(f.id);return !!(w&&w.dingLeft!=null);};
function t3Live(k){const f=t3Flags[k];if(!f)return null;
  const ok=k==='treat'?Date.now()-f.at<TUT3.treatSec*1000:(k==='ding'||k==='kitten')?t3Counting(f):true;
  if(!ok){delete t3Flags[k];return null;}return f;}
/* ===== WHICH TIP IS DUE ===== */
const t3Practice=()=>S.slots.map(s=>s.cat).filter(c=>c&&c.tutorial&&!c.orphan&&!c.graduating);
const t3Cats=()=>S.slots.map(s=>s.cat).filter(c=>c&&!c.graduating);
const T3_AT={advance:'#catdetail .actions .advance',treat:'#dt',pen:'.viewbtns > .penbtn3d',clean:'.clean3d:not([hidden])',keep:'#catdetail .attkeep',
  release:'#catdetail .attrelease',door:'.side>.tabs [data-t=door]',day:'.hud .stat.day',chat:'.side>.tabs .chattab',stars:'#stars',shop:'.side>.tabs [data-t=ups], #ups',
  catch:'#cats .catchme[data-act=catch]'};
const t3Price=id=>{const u=UPS.find(x=>x.id===id);return u?upPrice(u):undefined;};
/* the first tip whose moment is here: [key, {name, n, sel (a cat to select), soon (may come 10 s after the last tip), now (shows at once:
   it's about to happen)}]. The phases only gate the big beats (kittens, the first client, the giant); the rest wait for their moment */
function t3Due(){const t=S.t3,ph=t.ph,seen=k=>!!(t.seen||{})[k];
  if(!seen('hi'))return['hi'];
  /* about to happen: these don't wait */
  if(!seen('escape')){const w=[...walkers.values()].find(x=>x.mode==='escape'),c=w&&catOfW(w);if(c)return['escape',{name:c.name,now:true}];}
  if(!seen('kitten')){const f=t3Live('kitten');if(f)return['kitten',{...f,sel:f.id,now:true}];}
  if(!seen('ding')){const f=t3Live('ding');if(f)return['ding',{...f,now:true}];}
  if(!seen('rush')&&typeof feast!=='undefined'&&feast){const h=S.slots.map(s=>s.cat).find(c=>c&&c.id===feast.id);return['rush',{name:h&&h.name,now:true}];}
  if(!seen('giant')&&S.giant&&S.giant.tut)return['giant',{name:S.giant.cat.name,now:true}];
  const cls=t3Cats().filter(c=>!c.tutorial&&!c.orphan&&c.due!=null),dl=cls.find(c=>daysLeft(c)>=0&&daysLeft(c)<=TUT3.daysAt);
  if(!seen('days')&&dl)return['days',{name:dl.name,n:dl.due,sel:dl.id,soon:true}];
  if(!seen('treat')){const f=t3Live('treat');if(f)return['treat',{...f,soon:true}];}
  if(!seen('ready')){const s=selCatObj(),c=[s,...t3Practice()].find(x=>x&&x.tutorial&&!x.orphan&&!x.graduating&&readiness(x)>=TUT3.readyAt&&!napping(x));if(c)return['ready',{name:c.name,sel:c.id}];}
  /* the beats, in order */
  if(ph>=2){
    if(!seen('kittens')&&t.kitsIn)return['kittens'];
    if(!seen('dirty')&&seen('kittens')&&(S.roomDirty||[]).some(Boolean))return['dirty'];
    const orph=t3Cats().filter(c=>c.orphan);
    if(!seen('orphan')&&seen('kittens')){const c=orph.find(x=>!x.orphanAsk);if(c)return['orphan',{name:c.name,sel:c.id}];}
    if(!seen('keep')){const c=orph.find(x=>x.orphanAsk&&x.keepOnly);if(c)return['keep',{name:c.name,sel:c.id,soon:true}];}
    if(!seen('release')&&(t.elig||0)>=2){const c=orph.find(x=>x.orphanAsk&&!x.keepOnly);if(c)return['release',{name:c.name,sel:c.id,soon:true}];}}
  if(ph>=3&&!seen('client')&&S.queue.length&&!cls.length&&!t.cg)return['client',{soon:true}];
  if(!seen('haggle')&&cls.length)return['haggle',{name:cls[0].name,sel:cls[0].id}];
  if(!seen('paid')&&t.cg)return['paid',{soon:true}];
  const tp=t3Price('treats'),wp=t3Price('whisper');
  if(!seen('shop')&&t3show('treats')&&tp!=null&&S.coins>=tp)return['shop'];
  if(!seen('whisper')&&t3show('whisper')&&wp!=null&&S.coins>=wp&&!whisperOn())return['whisper'];
  if(ph>=5&&t.giantOn&&!S.giant)return['done',{soon:true}];
  return null;}
/* ===== SHOWING A TIP ===== */
const t3Fill=(s,o)=>esc(s).replaceAll('{cat}',esc(o.name||'')).replaceAll('{n}',o.n!=null?o.n:'').replace(/\*\*(.+?)\*\*/g,'<b class="tutkey">$1</b>');
function t3Show(key,o={}){const d=TUT3.tips[key];if(!d)return;
  if(o.sel&&selCat!==o.sel){selCat=o.sel;view='cat';lineChat=null;lastKey='';render();}
  if((stacked.matches||demoL())&&$('side').dataset.tab!=='cats')$('side').dataset.tab='cats';
  hushOff();t3Cur={key,d,o,placed:0};const el=tutEl();el.classList.add('t3');el.classList.remove('waiting');
  el.querySelector('.tutcard').innerHTML=`<b class="tuttitle">${t3Fill(d.title,o)}</b><p>${t3Fill(d.text,o)}${d.more?` <button class="t3morebtn" data-act="t3more">${esc(TUT3.moreBtn)}</button>`:''}</p>`+
    `<div class="tutfoot">${key==='done'?'':`<button class="tutskip" data-act="t3skip">${esc(TUT3.skip)}</button>`}<span class="tutn"></span><button class="tutnext" data-act="t3ok">${esc(TUT3.ok)}</button></div>`;
  el.hidden=false;document.body.classList.add('tutup');t3Place(true);playSound('tutorial'); // silent slot until Phill sends a file
  const nb=el.querySelector('.tutnext');if(nb&&!stacked.matches)nb.focus({preventScroll:true});}
function t3Close(){if(!t3Cur)return;const k=t3Cur.key;(S.t3.seen=S.t3.seen||{})[k]=true;if(k==='kitten')S.t3.seen.ding=true; // the kitten warning already explains dings
  delete t3Flags[k];t3Cur=null;
  const el=$('tut');if(el){el.hidden=true;el.classList.remove('t3');}document.body.classList.remove('tutup');t3Last=Date.now();tutLast=Date.now(); // client texts wait a little after a tip too
  if(k==='done')t3Finish();save();lastKey='';render();t3Hud();}
function t3More(){if(!t3Cur||!t3Cur.d.more)return;const p=$('tut').querySelector('.tutcard p'),b=p&&p.querySelector('.t3morebtn');if(!b)return;
  b.outerHTML=`<span class="t3more">${t3Fill(t3Cur.d.more,t3Cur.o)}</span>`;t3Place(true);}
function t3SkipTap(b){if(t3Arm<Date.now()){t3Arm=Date.now()+3000;b.classList.add('armed');b.textContent=TUT3.skipSure;
    setTimeout(()=>{if(t3Arm<=Date.now()&&b.isConnected){b.classList.remove('armed');b.textContent=TUT3.skip;}},3100);return;}
  t3Arm=0;t3Skip();if(t3Cur){t3Cur=null;const el=$('tut');if(el){el.hidden=true;el.classList.remove('t3');}document.body.classList.remove('tutup');}
  lastKey='';render();t3Hud();}
/* the card goes next to what it points at (the old tutorial's placement, for this card) */
function t3Place(card){if(!t3Cur)return;const el=$('tut'),spot=el.querySelector('.tutspot'),cd=el.querySelector('.tutcard'),at=t3Cur.d.at;
  const tg=at&&tutFind(T3_AT[at]);el.classList.toggle('nospot',!tg);
  let r=null;if(tg){const b=tutRect(tg),p=6;r={left:Math.max(2,b.left-p),top:Math.max(2,b.top-p),right:Math.min(innerWidth-2,b.right+p),bottom:Math.min(innerHeight-2,b.bottom+p)};
    Object.assign(spot.style,{left:r.left+'px',top:r.top+'px',width:(r.right-r.left)+'px',height:(r.bottom-r.top)+'px'});}
  if(!card)return;
  const a=r?tutArea((r.left+r.right)/2,(r.top+r.bottom)/2):tutArea(innerWidth/2,innerHeight/2),m=10;
  cd.style.width=Math.min(340,a.r-a.l-2*m)+'px';const cw=cd.offsetWidth,ch=cd.offsetHeight;let x,y;
  if(!r){x=(a.l+a.r-cw)/2;y=(a.t+a.b-ch)/2;}
  else{x=(r.left+r.right-cw)/2;const below=a.b-r.bottom,above=r.top-a.t;
    if(below>=ch+m*2)y=r.bottom+m;else if(above>=ch+m*2)y=r.top-m-ch;
    else{const right=a.r-r.right,left=r.left-a.l;if(right>=cw+m*2){x=r.right+m;y=(r.top+r.bottom-ch)/2;}else if(left>=cw+m*2){x=r.left-m-cw;y=(r.top+r.bottom-ch)/2;}else y=below>=above?a.b-ch-m:a.t+m;}}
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
  if(!t3on()){if(t3Cur){t3Cur=null;const el=$('tut');if(el){el.hidden=true;el.classList.remove('t3');}document.body.classList.remove('tutup');}return;}
  const ph=t3Step();if(ph){lastKey='';render();t3Hud();}
  if(t3Cur){t3Place(++t3Cur.placed<5);return;}
  if(document.hidden||openModal||!$('chatsheet').hidden)return;
  const due=t3Due();if(!due)return;if(!(due[1]||{}).now&&busyMoment())return; // a tip about something about to happen shows even mid-escape or mid-rush
  const o=due[1]||{},wait=o.now?0:o.soon?Math.min(t3Gap(),10000):t3Gap();
  if(Date.now()-t3Last<wait)return;t3Show(due[0],o);}
setInterval(t3Tick,250);
/* buttons: Got it, More, Skip tutorial; the greyed Shop; tapping what a tip points at also closes it (and still does its job) */
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act^="t3"]');
  if(b){e.stopPropagation();const a=b.dataset.act;if(a==='t3ok')t3Close();else if(a==='t3more')t3More();else if(a==='t3skip')t3SkipTap(b);return;}
  if(!t3show('shop')&&e.target.closest('.side>.tabs [data-t=ups], #ups')){e.stopPropagation();e.preventDefault();const s=e.target.closest('[data-t=ups]')||e.target.closest('#ups');
    if(s&&typeof floatAt==='function')floatAt(s,'🔒 The shop opens later',false);return;}
  if(t3Cur&&t3Cur.d.at){const tg=tutFind(T3_AT[t3Cur.d.at]);if(tg&&tg.contains(e.target))t3Close();}
},true);
