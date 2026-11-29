/* Chat le Tub — the tutorial. Words live in TUTORIAL (config.js); saved as S.tut = {seen:{card:true}, practiceDone, off}.
   PRACTICE: on a new game the player just plays with Corner and Panela. Cards pop up when things happen (first Advance, the litter,
   a dirty litter, the first graduate…), and a few moments are set up on cue (CUES, one at a time with free play between) so every
   player meets them: an owner's text, a French owner, a treat, litter on the floor, the lid left down, the shop. Practice ends with a
   card once both practice cats have graduated and every cue has played.
   AFTER: a card still pops up the FIRST time the player meets anything new (EVENTS: dogs, escapes, twins, treat rush, Rush day…).
   Skip tutorial turns every card off. The game clock waits while a card is up. Each card dims the screen around what it explains. */
let tutCur=null,tutDoor=false,tutLast=0,tutGap=0,tutPending=null; // tutCur: the card on screen; tutDoor: we opened the door page (Fold inner); tutLast: when the last card closed or cue played; tutGap: no card before this; tutPending: a card that comes next
const tutOn=()=>TUTORIAL.on&&!!S.tut&&!S.tut.off;
function tutPause(){return !!tutCur&&tutOn();}
const tutSeen=k=>!!(S.tut.seen&&S.tut.seen[k]);
function tutMark(k){(S.tut.seen=S.tut.seen||{})[k]=true;save();}
/* ===== WHAT A CARD POINTS AT ===== */
const noteId=()=>{const p=$('phone'),b=p.classList.contains('show')&&p.querySelector('[data-act="openchat"]');return b?b.dataset.id:null;};
const clientIn=()=>S.slots.map(s=>s.cat).filter(c=>c&&!c.tutorial&&!c.graduating);
const byId=k=>()=>tutCur&&tutCur.id?k.replace('ID',tutCur.id):null;
const TUT_AT={pips:'#catdetail .pips',portrait:'#portrait',pers:'#catdetail .ccpers .tag',advance:'#catdetail .actions .advance',treat:'#dt',
  stall:'#stalls .stall:not(.locked)',scrub:'.scrub',phone:'#phone.show',quick:'#chatsheet .quick, #dualchat .quick, #catdetail .quick',
  pile:'.pile',napbtn:'#catdetail .advance.nap',street:'#clients .client',expel:'#catdetail .expel',chatbtn:'.tabs .chattab, #catdetail .seg.chat, #dualchat .quick, #catdetail .panel .quick',lid:'#catdetail .advance.lid',stars:'#stars',take:'#catdetail .doorstack .take:not([disabled]), #door .take:not([disabled])',
  deadline:'#dd',shop:'#ups',shoo:'.catchme.shoo',catch:'.catchme:not(.shoo):not(.dogshoo)',dogshoo:'.catchme.dogshoo',
  reunite:'.reunitebtn, #phone .reunite, .giftcard.twin',prep:'.nums .num[title^="Home practice"]',odds:'#dc',rushbtn:'#catdetail .rush',
  cat:byId('.walker[data-id="ID"]'),twin:byId('#clients .client[data-id="ID"]'),smell:byId('#clients .client[data-id="ID"]'),frclient:byId('#clients .client[data-id="ID"]'),back:byId('#clients .client[data-id="ID"]')};
const tutSel=k=>{const s=TUT_AT[k];return typeof s==='function'?s():s;};
/* the first match that can be seen (inside the academy, which pans on phones, only the part in view counts) */
function tutRect(el){const b=el.getBoundingClientRect(),yw=el.closest('.yardwrap')||el.closest('.swipe');if(!yw)return b;const w=yw.getBoundingClientRect(); // only the part in view counts (the academy pans; the cat/chat panels swipe)
  return{left:Math.max(b.left,w.left),top:Math.max(b.top,w.top),right:Math.min(b.right,w.right),bottom:Math.min(b.bottom,w.bottom)};}
function tutFind(sel){if(!sel)return null;for(const el of document.querySelectorAll(sel)){const r=tutRect(el);
  if(r.right-r.left>8&&r.bottom-r.top>8&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth&&getComputedStyle(el).visibility!=='hidden')return el;}return null;}
function tutFill(t){const c=selCatObj()||{};return t.replaceAll('{cat}',esc(tutCur&&tutCur.name||c.name||'Corner')).replaceAll('{treat}',CFG.treatCost)
  .replaceAll('{dirty}',LITTER.dirtyAfter).replaceAll('{taps}',LITTER.cleanTaps).replaceAll('{shoo}',DOG.shooTaps).replace(/\*\*(.+?)\*\*/g,'<b class="tutkey">$1</b>');} // **key word** → bold
function tutEl(){let el=$('tut');if(!el){el=document.createElement('div');el.id='tut';el.innerHTML='<div class="tutspot"></div><div class="tutcard" role="dialog" aria-live="polite"></div>';document.body.appendChild(el);}return el;}
/* the screen the card explains: phones open the right tab, the Fold inner screen opens the door page, the academy pans to the spot */
function tutPrep(d){
  if((stacked.matches||demoL())&&d.tab)$('side').dataset.tab=d.tab;
  if(d.tab==='cats'&&d.at!=='chatbtn'&&view!=='cat'){view='cat';lastKey='';render();} // the cat's profile, not its chat
  const wantDoor=d.tab==='door'&&squareQ.matches&&!book.matches;
  if(wantDoor&&!doorPage){doorPage=true;tutDoor=true;lineChat=null;lastKey='';render();}
  else if(!wantDoor&&tutDoor){tutDoor=false;doorPage=false;lastKey='';render();}
  if(['stall','scrub','pile','cat','shoo','catch','dogshoo'].includes(d.at)){const sel=tutSel(d.at),t=sel&&(tutFind(sel)||document.querySelector(sel));if(t){const fr=$('floor').getBoundingClientRect(),r=t.getBoundingClientRect();
    if(fr.width)panTo((r.left+r.width/2-fr.left)/fr.width*100,(r.top+r.height/2-fr.top)/fr.height*100,true);}}
  if(['twin','smell','back','street','frclient'].includes(d.at))panTo(45,-6,true);} // the street
/* ===== STILL PICTURES: the treat rush and the dog get explained with a snapshot before the action plays ===== */
const tutCat=(c,x,y,k,flip)=>`<g transform="translate(${x} ${y}) scale(${flip?-k:k} ${k})">${catArt(0,0,c)}</g>`;
const tutPill=(x,y,t,w)=>`<g transform="translate(${x} ${y})"><rect x="${-w/2}" y="-9" width="${w}" height="16" rx="8" fill="#ffd34d" stroke="#fff" stroke-width="2"/><text y="3.5" text-anchor="middle" class="tutpill">${t}</text></g>`;
const tutZone=(x,y)=>`<ellipse cx="${x}" cy="${y}" rx="34" ry="15" fill="rgba(255,214,79,.25)" stroke="#f2b400" stroke-width="2" stroke-dasharray="5 4"/>`;
function tutPics(key){const P=TUTORIAL.pics[key];if(!P)return '';const live=S.slots.map(s=>s.cat).filter(Boolean),fb={pers:'steady',color:'#a9adb3',stripe:'#5f646b'};
  const cat=k=>live[k%Math.max(1,live.length)]||fb;let a='',b='';
  if(key==='rush'){const h=(feast&&live.find(c=>c.id===feast.id))||cat(0),o=live.filter(c=>c!==h),r1=o[0]||cat(1),r2=o[1]||r1;
    a=`${tutZone(80,72)}${tutCat(r1,22,76,.62,false)}<text x="2" y="62" class="tutfx">💨</text>${tutCat(r2,140,76,.62,true)}<text x="146" y="62" class="tutfx">💨</text>${tutCat(h,80,78,.72)}${tutPill(80,18,'👋 Shoo!',62)}`;
    b=`${tutZone(80,72)}${tutCat(h,62,78,.66)}${tutCat(r1,100,78,.66,true)}${tutPill(100,18,'🐟 Treat?',62)}`;}
  if(key==='dog'){const d=(dogs[0]&&dogs[0].o)||{dog:true,color:'#c98a3e',stripe:'#7e5129'},v=live.find(c=>!c.tutorial)||cat(0);
    a=`${tutCat(d,48,80,.72)}${tutCat(v,122,80,.62,true)}<text x="128" y="26" class="tutfx">😱</text><text x="76" y="56" class="tutfx">💨</text>${tutPill(48,16,'👋 Shoo! ×'+DOG.shooTaps,74)}`;
    b=`${tutCat(d,80,90,1.15)}<path d="M38 30 L62 46" class="tutarrow"/><text x="36" y="24" text-anchor="middle" class="tutlbl">${P[2]}</text>
      <path d="M124 70 L86 52" class="tutarrow"/><text x="128" y="82" text-anchor="middle" class="tutlbl">${P[3]}</text>`;}
  const fig=(svg,cap)=>`<figure><svg viewBox="0 0 160 92" aria-hidden="true">${svg}</svg><figcaption>${cap}</figcaption></figure>`;
  return `<div class="tutpics">${fig(a,P[0])}${fig(b,P[1])}</div>`;}
/* ===== SHOWING A CARD ===== */
function tutShow(key,o={}){const d=TUTORIAL.cards[key];if(!d)return;tutCur={key,d,name:o.name,id:o.id,placed:0};tutPrep(d);if(d.at!=='phone')hushOff();
  const el=tutEl(),btn=key==='done'?TUTORIAL.finish:TUTORIAL.ok;
  el.querySelector('.tutcard').innerHTML=`<b class="tuttitle">${tutFill(d.title)}</b>${tutPics(key)}<p>${tutFill(d.text)}</p><div class="tutfoot">
    <button class="tutskip" data-act="tutskip">${TUTORIAL.skip}</button>${d.wait?'':`<button class="tutnext" data-act="tutnext">${btn}</button>`}</div>`;
  el.classList.toggle('waiting',!!d.wait);el.hidden=false;document.body.classList.add('tutup');tutPlace(true);
  if(!o.quiet)playSound('tutorial'); // a card pops up (silent slot until Phill sends a file)
  const nb=el.querySelector('.tutnext');if(nb&&!stacked.matches)nb.focus({preventScroll:true});}
function tutHide(){tutCur=null;const el=$('tut');if(el)el.hidden=true;document.body.classList.remove('tutup');}
const absHour=()=>S.day*24+(S.hour||0);
function tutClose(){if(!tutCur)return;const {key,d}=tutCur;tutMark(key);tutHide();tutLast=Date.now();S.tut.lastHour=absHour(); // breathing room before the next card (TUTORIAL.gapHours)
  if(tutDoor){tutDoor=false;doorPage=false;lastKey='';render();}
  if((stacked.matches||demoL())&&d.tab&&d.tab!=='cats')$('side').dataset.tab='cats';
  if(d.at==='phone'&&key!=='text')setTimeout(()=>{if(!tutCur)hushOff();},TIP_SHOW*1000);
  if(key==='done'){S.tut.stage=6;S.tut.doneDay=S.day;S.tut.practiceDone=true;save();}}
function tutSkip(){S.tut.off=true;S.tut.skipDay=S.day;save();lastKey='';render(); // everything is on now; the street starts empty and a client comes every CFG.skipArriveDays days (Phill)
  tutHide();tutPending=null;if(tutDoor){tutDoor=false;doorPage=false;lastKey='';render();}}
/* where the card goes: next to what it points at, inside the screen half it's on (foldables open like a book or a laptop) */
function tutArea(x,y){const W=innerWidth,H=innerHeight,v=window.viewport&&window.viewport.segments;
  if(v&&v.length>1){const sg=v.find(r=>x>=r.x&&x<r.x+r.width&&y>=r.y&&y<r.y+r.height)||v[v.length-1];return{l:sg.x,t:sg.y,r:sg.x+sg.width,b:sg.y+sg.height};}
  if(book.matches)return x<W/2?{l:0,t:0,r:W/2,b:H}:{l:W/2,t:0,r:W,b:H};
  if(matchMedia('(vertical-viewport-segments: 2)').matches)return y<H/2?{l:0,t:0,r:W,b:H/2}:{l:0,t:H/2,r:W,b:H};
  return{l:0,t:0,r:W,b:H};}
/* the spot follows its target every tick; the card only settles while the screen settles, so it doesn't chase a running cat */
function tutPlace(card){if(!tutCur)return;const el=$('tut'),spot=el.querySelector('.tutspot'),cd=el.querySelector('.tutcard'),d=tutCur.d;
  const t=d.at&&tutFind(tutSel(d.at));el.classList.toggle('nospot',!t);
  let r=null;if(t){const b=tutRect(t),p=6;r={left:Math.max(2,b.left-p),top:Math.max(2,b.top-p),right:Math.min(innerWidth-2,b.right+p),bottom:Math.min(innerHeight-2,b.bottom+p)};
    Object.assign(spot.style,{left:r.left+'px',top:r.top+'px',width:(r.right-r.left)+'px',height:(r.bottom-r.top)+'px'});}
  if(!card)return;
  const a=r?tutArea((r.left+r.right)/2,(r.top+r.bottom)/2):tutArea(innerWidth*.75,innerHeight/4),m=10;
  cd.style.width=Math.min(360,a.r-a.l-2*m)+'px';const cw=cd.offsetWidth,ch=cd.offsetHeight;let x,y;
  if(!r){x=(a.l+a.r-cw)/2;y=(a.t+a.b-ch)/2;}
  else{x=(r.left+r.right-cw)/2;const below=a.b-r.bottom,above=r.top-a.t;
    if(below>=ch+m*2)y=r.bottom+m;else if(above>=ch+m*2)y=r.top-m-ch;
    else{const right=a.r-r.right,left=r.left-a.l; // no room above or below: beside it, or else at the far end of the screen
      if(right>=cw+m*2){x=r.right+m;y=(r.top+r.bottom-ch)/2;}else if(left>=cw+m*2){x=r.left-m-cw;y=(r.top+r.bottom-ch)/2;}
      else y=below>=above?a.b-ch-m:a.t+m;}}
  cd.style.left=Math.round(Math.max(a.l+m,Math.min(a.r-cw-m,x)))+'px';cd.style.top=Math.round(Math.max(a.t+m,Math.min(a.b-ch-m,y)))+'px';}
/* ===== THE TUTORIAL, T1 TO T5 (Phill 2026-11-28) =====
   T1 basics with Corner and Panela (nobody outside, no messages) → T2 the first client arrives, chatting with an owner → T3 the line outside,
   haggling, advice, cancelling, expelling → T4 escapes and treat rushes → T5 French owners and twins. Nothing shows up before its tutorial. */
function tutAdvanced(){} // (the Advance result cards are gone: T1 is just the basics)
const plain=o=>o&&!o.dog&&!o.french&&!twinOf(o);
function tutClient(){let o=newOffer();for(let n=0;n<30&&!plain(o);n++)o=newOffer();Object.assign(o,{dog:false,french:false});delete o.dog;S.queue.push(o);save();lastKey='';render();return o;}
const anyCat=()=>S.slots.map(s=>s.cat).find(x=>x&&!x.graduating&&!x.blocked);
const idleClientW=()=>[...walkers.values()].find(w=>{const c=catOfW(w);return c&&!c.tutorial&&!c.graduating&&!c.blocked&&!c.stayAsk&&!w.mode&&!celebrating.has(w.id)&&w.el.style.visibility!=='hidden';});
const selClientCat=()=>{const c=clientIn()[0];if(c&&selCat!==c.id){selCat=c.id;view='cat';lineChat=null;lastKey='';render();}return c;};
/* each stage: its cards in order. show(): put the card up now; cue(): set the moment up once (its card comes from EVENTS); ready(): wait for this */
const STEPS={
  1:[{k:'hi'},{k:'treat'},{k:'stars'}],
  2:[{k:'arrive',ready:()=>{if(!S.queue.some(plain)&&!clientIn().length)tutClient();return S.queue.some(plain);}}, /* the first client walks up after the breather */{k:'chat',ready:()=>!!selClientCat()}],
  3:[{k:'line',ready:()=>S.queue.length>0},{k:'expel',ready:()=>!!selClientCat()}],
  4:[{k:'rush',show(){tutShow('rush');if(!feast&&tutCur){tutCur.d={...tutCur.d,at:null};tutPlace(true);}}}, /* explained with its pictures; the real thing comes later */ {k:'escape',ready:()=>!!idleClientW(),cue(){startEscape(idleClientW());}}],
  5:[{k:'french',cue(){let o=S.queue.find(q=>q.french&&!q.dog);
      if(!o){o=newOffer();for(let n=0;n<30&&(o.dog||twinOf(o));n++)o=newOffer();delete o.dog;Object.assign(o,{french:true,char:null,who:null,name:pick(FRENCH.names),fee:Math.round(feeFor(o.pers,true))});
        if(S.queue.length>=CFG.queueSize)S.queue[S.queue.length-1]=o;else S.queue.unshift(o);}save();lastKey='';render();}}, /* a French client joins the line (no texts in the tutorial) */
    {k:'twins',ready:()=>clientIn().some(c=>!c.reunited&&!twinOf(c)),cue(){const t=clientIn().find(c=>!c.reunited&&!twinOf(c));let o=newOffer();for(let n=0;n<30&&o.dog;n++)o=newOffer();
      delete o.dog;Object.assign(o,{french:false,pers:t.pers,color:t.color,stripe:t.stripe,char:t.char,name:pick(NAMES.filter(n=>n!==t.name&&!castNames().has(n))),fee:Math.round(feeFor(t.pers,false)*(1+TWIN.feeBonus))});
      if(S.queue.length>=CFG.queueSize)S.queue[S.queue.length-1]=o;else S.queue.unshift(o);save();lastKey='';render();}}]};
/* days of free play before the next stage starts (TUTORIAL.days: after T2, T3, T4) */
function stageReady(st){if(st===2)return (S.tutGrads||0)>=1;const d=TUTORIAL.days[st-3];return S.tut.stageDay!=null&&S.day>=S.tut.stageDay+d;}
function nextStage(){S.tut.stage++;if(S.tut.stage===2)S.tut.lastHour=absHour(); // T2: the first client comes a little after the graduation
  S.tut.stageDay=null;S.tut.cued={};save();if(S.tut.stage===3)tutClient();}
/* when a card pops up: each test returns {name, id} (or true) when its moment is on screen; the number is the first stage it can show in (6 = after the tutorial) */
const nameOf=o=>o&&{name:o.name,id:o.id};
const EVENTS=[
  ['nap',()=>{const c=S.slots.map(s=>s.cat).find(x=>x&&napping(x));if(c&&selCat!==c.id){selCat=c.id;view='cat';lastKey='';render();}return nameOf(c);},1], // only if the player actually spams
  ['escape',()=>{const w=[...walkers.values()].find(x=>x.mode==='escape');return nameOf(w&&catOfW(w));},4],
  ['rush',()=>!!feast,4],
  ['sulk',()=>nameOf(S.slots.map(s=>s.cat).find(x=>x&&x.sulkUntil>S.day)),4],
  ['french',()=>nameOf(S.queue.find(q=>q.french&&!q.dog)),5],
  ['twins',()=>{const o=S.queue.find(q=>twinOf(q));return o&&{name:twinOf(o).name,id:o.id};},5],
  ['reunite',()=>tutFind(TUT_AT.reunite),5],
  ['missed',()=>(S.missed||0)>0,2],
  ['whisper',()=>whisperOn()&&tutFind(TUT_AT.odds),1],
  ['dirty',()=>!!document.querySelector(TUT_AT.scrub),6],
  ['golden',()=>{const o=who(noteId());return o&&o.goldenOffer&&nameOf(o);},6],
  ['gift',()=>{const o=who(noteId());return o&&o.giftOffer&&nameOf(o);},6],
  ['mess',()=>!!S.event&&!!document.querySelector(TUT_AT.pile),6],
  ['lid',()=>{const c=S.slots.map(s=>s.cat).find(x=>x&&x.blocked);if(c&&selCat!==c.id){selCat=c.id;view='cat';lastKey='';render();}return nameOf(c);},6],
  ['dog',()=>dogs.some(d=>d.mode==='chase'),6],
  ['smell',()=>nameOf(S.queue.find(q=>q.smelled)),6],
  ['back',()=>nameOf(S.queue.find(q=>(q.visits||1)>1)),6],
  ['prep',()=>tutFind(TUT_AT.prep),3],
  ['rushday',()=>tutFind(TUT_AT.rushbtn),6],
  ['pros',()=>lateGame()&&S.lateShown,6]];
/* a card with no Next button is done once the player has done the thing. arrive moves straight on; the rest stay up with a closing line (TUTORIAL.after) until Got it */
const DONE={arrive:()=>clientIn().length>0||!S.queue.some(plain),
  mess:()=>!S.event,lid:()=>!S.slots.some(s=>s.cat&&s.cat.blocked),escape:()=>![...walkers.values()].some(w=>w.mode==='escape')};
/* the moment is over: say how it went and wait for Got it */
function tutAfter(){const k=tutCur.key,A=TUTORIAL.after;let line=A[k];
  if(k==='escape'&&!S.slots.some(s=>s.cat&&s.cat.id===tutCur.id))line=A.escapeGone;
  tutCur.done=true;tutCur.placed=0;const cd=$('tut').querySelector('.tutcard');
  cd.querySelector('p').insertAdjacentHTML('afterend',`<p class="tutafter">${tutFill(line||'')}</p>`);
  cd.querySelector('.tutfoot').insertAdjacentHTML('beforeend',`<button class="tutnext" data-act="tutnext">${TUTORIAL.ok}</button>`);
  const nb=cd.querySelector('.tutnext');if(nb&&!stacked.matches)nb.focus({preventScroll:true});}
const tutBusy=()=>celebrating.size||STARUP.length||document.querySelector('.starup')||stallShow||levelUntil>Date.now()||openModal||reuniting;
function tutWatch(){if(!tutOn()){if(tutCur)tutHide();return;}const now=Date.now();
  if(tutCur){if(tutCur.d.at==='phone')clearTimeout(noteTimer); // the message stays up while its card explains it
    const k=tutCur.key;const f=!tutCur.done&&DONE[k];if(f&&f()){if(k==='arrive'){tutClose();return;}tutAfter();}
    tutPlace(++tutCur.placed<5);return;}
  if(now<tutGap||tutBusy())return;
  if(!$('chatsheet').hidden)return; // phones: an open chat fills the screen
  const st=Math.min(6,S.tut.stage||1),rest=st>=2&&S.tut.lastHour!=null&&absHour()<S.tut.lastHour+TUTORIAL.gapHours; // from T2: give the player a breather between cards
  for(const[k,f,from]of EVENTS){if(from>st||tutSeen(k))continue;if(rest&&TUTORIAL.waitKeys.includes(k)&&!(S.tut.cued&&S.tut.cued[k]))continue;const r=f();if(r){tutShow(k,r===true?{}:r);return;}}
  if(st>=6)return;
  /* the stage's next card */
  const step=STEPS[st].find(s=>!tutSeen(s.k));
  if(step){S.tut.cued=S.tut.cued||{};if(S.tut.cued[step.k]||rest||(step.ready&&!step.ready()))return;
    if(step.cue){if(now-tutLast<1500)return;S.tut.cued[step.k]=true;save();step.cue();return;} // its card comes up from EVENTS
    step.show?step.show():tutShow(step.k);return;}
  /* every card of this stage seen: free play, then the next stage */
  if(st===2&&!clientIn().length&&!S.queue.some(plain))tutClient(); // cancelled the only client: here's another
  if(S.tut.stageDay==null){S.tut.stageDay=S.day;save();}
  if(st===5){tutShow('done');return;}
  if(stageReady(st+1))nextStage();}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
  if(a==='tutnext')tutClose();else if(a==='tutskip')tutSkip();
  else if(a==='treat'&&tutCur&&tutCur.key==='treat')tutCur.treated=true;});
/* tapping the thing a card points at also moves the tutorial on (the tap still does its own job, e.g. Advance advances) */
document.addEventListener('click',e=>{if(!tutCur||e.target.closest('#tut'))return;const el=$('tut');if(!el.querySelector('.tutnext')||el.classList.contains('nospot'))return;
  const t=tutCur.d.at&&tutFind(tutSel(tutCur.d.at));if(!t||!t.contains(e.target))return;const k=tutCur.key;setTimeout(()=>{if(tutCur&&tutCur.key===k)tutClose();},0);},true);
addEventListener('resize',()=>tutPlace(true));
setInterval(tutWatch,250);
