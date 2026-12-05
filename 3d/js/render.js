/* Litter Legends — builds the screen from game state, handles clicks, moves cats, runs the clock. */
const $=id=>document.getElementById(id);
/* stall positions, % of floor width: wide screens vs phones */
const book=matchMedia('(horizontal-viewport-segments: 2)');
/* V2 demo layout (Phill 2026-11-29): phones and desktops use the demo's layout (contract strip, cat card, Cats/Chat/Contracts/Shop opening sheets); foldables keep their own */
const tabletopQ=matchMedia('(vertical-viewport-segments: 2)');
const demoL=()=>!squareQ.matches&&!book.matches&&!tabletopQ.matches;
const tabletQ=matchMedia('(min-width: 700px) and (max-width: 1100px) and (max-aspect-ratio: 3/4) and (min-height: 540px)');
const sheetL=()=>stacked.matches||demoL(); // the chat opens as a sheet (phones, and the demo layout everywhere) // a foldable half-open like a book: two screens side by side
/* layouts (same queries as style.css): stacked = phones; square = nearly square screens like an unfolded Galaxy Z Fold.
   panView = the academy is a bigger map you swipe around (both) */
/* the unfolded Z Fold uses the phone layout too (Phill 2026-11-30): FOLD_Q picks out its few differences (a row of cat faces,
   one-row HUD and a two-column card when held wide); SQUARE_Q (the old fold-only layout) no longer matches anything */
const FOLD_Q='(min-width: 600px) and (max-width: 1000px) and (min-height: 540px) and (min-aspect-ratio: 751/1000) and (max-aspect-ratio: 7/5)';
const DESK_Q='(min-width: 600px) and (min-height: 540px) and (min-aspect-ratio: 751/1000) and (hover: hover)'; // 3D-v1: screens with a mouse use the fold layout too (Phill 2026-12-01)
const PHONE_Q='(max-width: 599px), (max-width: 699px) and (max-aspect-ratio: 3/4), (max-height: 539px) and (max-width: 1100px), (max-height: 539px) and (hover: hover), '+FOLD_Q+', '+DESK_Q;
const SQUARE_Q='(min-width: 99999px)';
const foldQ=matchMedia(FOLD_Q+', '+DESK_Q);
const narrow=matchMedia('(max-width: 600px)'),stacked=matchMedia(PHONE_Q),squareQ=matchMedia(SQUARE_Q),panView=matchMedia(PHONE_Q+', '+SQUARE_Q);
/* small floors get wider stalls; a zoomed-in phone floor is big enough for the normal ones */
const narrowFloor=()=>{const f=$('floor');return(f&&f.clientWidth||innerWidth)<480;};
/* stall spots along the bottom wall: four keep their old places; more (later levels) share the wall evenly and get narrower */
const geo=()=>{const n=S?stallCap():4;if(n<=4)return{left:[5.5,29.5,53.5,77.5],w:17}; // V2 scene: the stalls fill the fence row
  const gap=1.5,w=Math.min(22,(94-gap*(n-1))/n),x0=50-(n*w+(n-1)*gap)/2;
  return{left:Array.from({length:n},(_,i)=>+(x0+i*(w+gap)).toFixed(2)),w:+w.toFixed(2)};};
document.documentElement.style.setProperty('--yardw',CFG.mobileYard+'px');
const ENTRY={x:SCENE.door,y:2}; // the entrance door in the courtyard wall, % of the floor
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
/* unread: owner id → unread texts. lineChat: a client in line whose chat is open (their cat has no profile yet).
   view: 'cat' | 'chat' — the selected academy cat's profile, or its own owner's chat */
let unread=new Map(),expelArm=null,lineChat=null,catSay=null,levelUntil=0,view='cat',typing=false,bump=null,moodPop=null,selCat=null,selClient=null,resetArm=0,lastKey='',tick=0;
let lateUntil=0,lateText='',reuniting=false,lastCoins=null,coinHold=0,bankWhy='',greetT=null;
let catsOpen=false; // phones: the floating stack of cat faces over the academy is open
/* No follow lock (Phill 2026-12-01): while it's on, tapping a cat only picks it; the camera stays where it is. Kept per browser */
let noFollow=false;try{noFollow=localStorage.getItem('chat-le-tub-3d-nofollow')==='1';}catch(e){}
let listPop=null; // the See all / Contacts pop-up: 'cats' | 'contacts' | null
const ROW_MAX=10; // faces in the row before the See all tile (Phill)
let camLock=null,camHold=0,rushing=null,doorPage=false; // doorPage: unfolded foldables show the door page in the right column // rushing: the cat mid-⚡ Rush (buttons wait) // camLock: the cat the camera follows (null = free). camHold: big overlays that need the camera zoomed out
const cam={z:1,x:null,y:null};
const walkers=new Map(),arriving=new Set(),celebrating=new Set(),lent=new Set(); // lent: clients whose held cat is off at a reunion
const selCatObj=()=>S.slots.map(s=>s.cat).find(c=>c&&c.id===selCat)||null;
/* the chat on screen right now (null if none): a line client's, or the selected cat's owner's */
function openChatId(){if(lineChat&&S.queue.some(o=>o.id===lineChat))return lineChat;const c=selCatObj();return(view==='chat'||book.matches)&&c&&!c.tutorial?c.id:null;}
/* the chat on screen shows its owner talking about the lost twin: the player has now seen it. Reunite needs this for BOTH owners
   (a notification alone doesn't count; tapping it opens the chat, which does). Returns true when something new was heard */
function hearTwin(){let got=false;const sh=sheetChat();for(const id of[openChatId(),sh&&sh.id]){const o=id&&who(id);
  if(o&&!o.twinHeard&&twinOf(o)&&(o.chat||[]).some(m=>m.twin&&m.from==='owner')){o.twinHeard=true;got=true;if(canReunite(o))playSound('twins');}}if(got)save();return got;} // both owners heard: the Reunite button appears with Phill's "Twins spotted" sound
function markUnread(o){if(o&&o.orphan)return;if(openChatId()!==o.id)unread.set(o.id,(unread.get(o.id)||0)+1);}
/* phones: the open chat fills the screen (null when there's none, or on bigger screens where it sits in the panel) */
function sheetChat(){if(!stacked.matches&&!demoL())return null;const lc=lineChat&&S.queue.find(o=>o.id===lineChat);if(lc)return lc;const c=selCatObj();return view==='chat'&&c&&!c.tutorial?c:null;}
function closeChat(){const cs=$('chatsheet');if(cs.hidden){lineChat=null;view='cat';return;}cs.classList.add('closing');
  setTimeout(()=>{cs.classList.remove('closing');lineChat=null;view='cat';lastKey='';render();},reduce?0:200);}
let shownGrads=null; // the wall count lags until the graduation sprite lands

const clockLabel=h=>`${(h+11)%12+1} ${h<12?'AM':'PM'}`;

/* ===== STATIC PARTS (rebuilt only when something structural changes) ===== */
/* the HUD's row of cat faces (Phill: it must never jump): when the panel is rebuilt, the old row element is put back and only its faces
   are refreshed, so its scroll position is never touched */
function render(){const fr=document.querySelector('.catfaces'),x=fr?fr.scrollLeft:0;renderCore();const nf=document.querySelector('.catfaces');
  if(fr&&nf&&fr!==nf){if(fr.innerHTML!==nf.innerHTML)fr.innerHTML=nf.innerHTML;nf.replaceWith(fr);if(fr.scrollLeft!==x)fr.scrollLeft=x;}
  listPopRender();seeFloatRender();}
function renderCore(){document.documentElement.classList.toggle('demo',demoL());
  if(!S.queue.find(o=>o.id===selClient))selClient=S.queue[0]&&S.queue[0].id;
  if(lineChat&&!S.queue.some(o=>o.id===lineChat))lineChat=null;
  if(!S.slots.some(s=>s.cat&&s.cat.id===selCat)){const f=S.slots.find(s=>s.cat);selCat=f?f.cat.id:null;}
  {const sc=selCatObj();if(view==='chat'&&!(sc&&!sc.tutorial))view='cat';}
  {const sh=sheetChat();if(sh)unread.delete(sh.id);}
  hearTwin();
  if(camLock&&(!camAvail()||!S.slots.some(s=>s.cat&&s.cat.id===camLock&&!s.cat.graduating)))camLock=null; // the followed cat left (or the academy fits on screen): let go
  {const t=$('camtag'),al=!camLock&&window.__g3d&&window.__g3d.attLock,c=camLock?S.slots.map(s=>s.cat).find(x=>x&&x.id===camLock):al&&(S.attendants||[]).find(m=>m.id===al);t.hidden=!c;if(c){t.textContent=`🎯 Following ${c.name} ✕`;t.title=`The camera is following ${c.name}. Tap to stop`;t.setAttribute('aria-label',`Stop following ${c.name}`);}} // swipeable views: a small corner button
  const fl=flash&&flash.until>Date.now()?flash:null;
  const key=JSON.stringify([S.slots.map(s=>s.cat&&[s.cat.id,s.cat.stage,dingsLeft(s.cat),!!s.cat.orphanAsk,s.cat.blocked,!!s.cat.graduating,s.cat.stayAsk,napping(s.cat)&&s.cat.napUntil,!!s.cat.spammed]),S.slots.map(s=>(s.uses||0)+':'+(s.scrub||0)),S.queue.map(o=>o.id+':'+o.fee+':'+o.days+':'+(o.chat?o.chat.length:0)+':'+(o.mood||0)+':'+(o.leaveSec!=null?(o.final?'F':'L'):o.backSec!=null?'B':'')),selClient,lineChat,[...unread.keys()],expelArm,S.slots.map(s=>s.cat&&!s.cat.tutorial&&[s.cat.fee,s.cat.due,(s.cat.chat||[]).length,s.cat.goldenOffer,s.cat.veteran,s.cat.mood||0,s.cat.reunited]),typing,bump&&bump.id+bump.field,moodPop&&moodPop.id+moodPop.until,catSay&&catSay.until>Date.now()&&catSay.id,selCat,seeFloat,S.up,S.rooms,(S.attendants||[]).length,attSel()&&[selAtt,attSel().helped,attSel().cleaned,!!(window.__g3d&&window.__g3d.attLock)],
    clientCats().map(o=>(canReunite(o)?1:0)+(twinGlow(o)?2:0)).join(''),lent.size,stacked.matches,demoL(),book.matches,catsOpen,foldQ.matches,view,camLock,doorPage&&squareQ.matches,freeSlot()>=0,rushStart()&&[rushOffer().ids,rushOffer().used.length,rushing],[...walkers.values()].filter(w=>w.mode==='escape'||w.mode==='demand').map(w=>w.id+w.mode),S.event&&S.event.spots.length,S.grads.length,S.won,whisperLeft(),lvl(),stallCap(),messy(),levelUntil>Date.now(),lateUntil>Date.now(),fl&&fl.i+fl.type]);
  if(key!==lastKey){lastKey=key;
    $('alerts').innerHTML=(lateUntil>Date.now()?`<div class="alert win">${esc(lateText)}</div>`:'')+(levelUntil>Date.now()?`<div class="alert win">⬆ Level up! New stall</div>`:'')+(lvl()>LAST_LEVEL?`<div class="alert win">🏁 Level ${lvl()} coming soon</div>`:lvl()>1?`<div class="alert win">🏁 Level ${lvl()}</div>`:S.won?`<div class="alert win">🏆 Legend!</div>`:'')+(S.event?`<div class="alert">🧹 Sweep!</div>`:'');
    $('clients').innerHTML=S.queue.map(o=>o.leaveSec!=null?leaverBtn(o):`<button class="client ${o.backSec!=null?'calledback':''} ${o.id===selClient?'sel':''} ${o.upset&&!o.french?'upset':''} ${lent.has(o.id)?'lent':''} ${unread.has(o.id)?'unread':''} ${sayId?(o.id===sayId?'talking':'hush'):''} ${twinGlow(o)?'twinglow':''}" data-act="client" data-id="${o.id}" aria-label="Client with ${esc(o.name)}${o.upset?' (upset)':''}${unread.has(o.id)?' (new message)':''}">${twinGlow(o)?'<span class="glow" aria-hidden="true"></span>':''}${personArt(o)}${o.upset?'<span class="mood" aria-hidden="true">😤</span>':''}${canReunite(o)?'<span class="twinmark" aria-hidden="true">💗</span>':''}${o.backSec!=null?`<span class="backtimer" data-id="${o.id}" title="Text them before this runs out or they leave">⏳ ${o.backSec}s</span>`:''}</button>`).join('');
    if(stallCap()!==gridCap){gridCap=stallCap();renderDecor();buildGrid();}
    $('stalls').innerHTML=Array.from({length:stallCap()},(_,i)=>{const sl=S.slots[i],locked=!sl,c=sl&&sl.cat;
      const dirty=sl&&(sl.uses||0)>=LITTER.dirtyAfter,left=dirty?LITTER.cleanTaps-(sl.scrub||0):0,at=dirty&&(c&&c.blocked?[84,63]:litterSpot(c||null));
      return `<div class="stall ${locked?'locked':''} ${dirty?'dirty':''} ${fl&&fl.i===i?fl.type:''}" style="left:${geo().left[i]}%;width:${geo().w}%"${dirty?` title="Dirty litter: tap it ${LITTER.cleanTaps} times to clean it"`:''}>${stallArt(c||null,locked,sl,i)}
${dirty?`<button class="scrub" data-act="scrub" data-i="${i}" style="left:${(at[0]/1.2).toFixed(1)}%;top:${(at[1]/1.2).toFixed(1)}%" aria-label="Clean the dirty litter: ${plural(left,'tap')} left"><span class="sico" aria-hidden="true">🧽</span><b>${left}</b></button>`:''}</div>`}).join('');
    $('mess').innerHTML=S.event?S.event.spots.map((p,k)=>`<button class="pile" data-act="sweep" data-k="${k}" style="left:${p.x}%;top:${messY(p.y).toFixed(1)}%" aria-label="Sweep litter">${messArt()}</button>`).join(''):'';
    $('door').innerHTML=stacked.matches||demoL()?doorStack():squareQ.matches?doorBar():doorCard();
    const cats=S.slots.map((s,i)=>[s.cat,i]).filter(x=>x[0]);
    const chips=cats.map(([c])=>`<button class="pick ${selCat===c.id?'sel':''}" data-act="select" data-id="${c.id}" aria-label="${esc(c.name)}${unread.has(c.id)?' (new message from the owner)':''}" title="${esc(c.name)}">${walkerArt(c,false)}${unread.has(c.id)?'<span class="udot" aria-hidden="true"></span>':''}${canRush(c)?'<span class="rushdot" title="Can rush today">⚡</span>':''}</button>`).join('');
    const pick=cats.find(([c])=>c.id===selCat),lc=lineChat&&S.queue.find(o=>o.id===lineChat);$('catpick').hidden=true;
    const phone=stacked.matches,dual=book.matches&&!phone;
    /* book posture: the chat has its own screen (left), the profile stays on the right */
    {const dc=$('dualchat');dc.hidden=!dual;if(dual){const sc=pick&&pick[0],o=lc||(sc&&!sc.tutorial?sc:null);
      dc.innerHTML=o?chatView(o):'<p class="empty">Tap someone in line, or a cat, to chat 💬</p>';if(o)unread.delete(o.id);}else dc.innerHTML='';}
    if(dual){const sc=pick&&pick[0];
      $('catdetail').innerHTML=`<div class="swipe" id="swipe"><section class="panel" aria-label="Cat profile"><div class="chips">${chips}</div>${sc?catDetail(sc,pick[1],fl):'<p class="empty">Take a cat from the line outside ↑</p>'}</section></div>`;}
    else if(doorPage&&squareQ.matches&&!dual){$('catdetail').innerHTML=`<div class="swipenav doornav"><button class="seg back" data-act="closedoor">‹ Cat</button><b>🚪 At the door</b></div>${doorStack()}`;}
    else if(lc&&!phone&&!demoL()){
      /* a client still in line: their cat has no profile yet, so it's just the chat */
      $('catdetail').innerHTML=`<section class="solochat" aria-label="Chat with ${esc(lc.name)}'s owner">${chatView(lc)}</section>`;
    }else if(demoL()){
      /* V2 demo layout: the contract strip, then the cat card; Chat, Cats, Contracts and Shop open from the nav */
      const am=attSel(),sc=am?null:pick&&pick[0];
      $('catdetail').innerHTML=(phone?catRow(sc,cats,am):am?'':contractStrip(sc))+`<div class="${phone||tabletQ.matches?'stackmain ':''}demomain"><div class="swipe" id="swipe"><section class="panel" aria-label="${am?'Attendant profile':'Cat profile'}">${am?attDetail(am):sc?catDetail(sc,pick[1],fl):'<p class="empty">No cat selected. Tap a cat, or take a client from Contracts.</p>'}</section></div></div>`;
      placeStack();
      $('catlist').innerHTML=cats.length?cats.map(([c])=>stackCard(c)).join(''):'<p class="note">No cats inside yet. Take a client from Contracts.</p>';
    }else{
      /* an academy cat: swipe (or tap 🐱 / 💬) between its profile and its own owner's chat. Starter cats have no owner */
      const sc=pick&&pick[0],owner=sc&&!sc.tutorial,un=owner&&unread.get(sc.id);
      /* phones: every cat stacked down the left as a card; the selected one's profile beside it */
      $('catdetail').innerHTML=phone?`<div class="phonestack"><nav class="rail${S.slots.filter(x=>x.cat).length>4?' many':''}" aria-label="Cats in the academy">${stackCards()}</nav>
        <div class="stackmain">${sc?`${owner?`<button class="seg chat stackchat" data-act="view" data-v="chat">💬 Chat${un?`<span class="badge">${un}</span>`:''}</button>`:''}
          <div class="swipe" id="swipe"><section class="panel" aria-label="Cat profile">${catDetail(sc,pick[1],fl)}</section></div>`:'<p class="empty">Take a cat from the line outside ↑</p>'}</div></div>`:(owner?`<div class="swipenav" role="tablist"><button class="seg cat" data-act="view" data-v="cat" role="tab">🐱 Cat</button><button class="seg chat" data-act="view" data-v="chat" role="tab">💬 Chat${un?`<span class="badge">${un}</span>`:''}</button></div>`:'')+
        `<div class="swipe" id="swipe"><section class="panel" aria-label="Cat profile"><div class="chips">${chips}</div>${sc?catDetail(sc,pick[1],fl):'<p class="empty">Take a cat from the line outside ↑</p>'}</section>
        ${owner&&!phone?`<section class="panel" aria-label="Owner chat">${chatView(sc)}</section>`:''}</div>`;
    }
    /* phones: the chat itself opens full screen */
    {const cs=$('chatsheet'),sh=sheetChat();
      if(sh){if(cs.hidden){cs.hidden=false;cs.classList.add('open');setTimeout(()=>cs.classList.remove('open'),350);}cs.innerHTML=chatView(sh,true);}
      else if(!cs.hidden){cs.hidden=true;cs.innerHTML='';}}
    hookSwipe();
    {const sel=document.querySelector('.rail .stackcard.sel');if(sel)sel.scrollIntoView({block:'nearest'});} // phones: the selected card stays in view
    {const shop=UPS.filter(u=>upPrice(u)!==undefined);$('ups').style.setProperty('--n',shop.length); // Sweep all joins the shop in Level 5
    $('ups').innerHTML=shop.map(u=>{const ic=UP_ICON[u.id];
      if(u.soon)return `<button class="up soon" id="b-${u.id}" disabled title="${u.name}: ${u.desc} Coming soon." aria-label="${u.name}: coming soon"><span class="ico">${ic[0]}</span><span class="uname">${ic[1]}</span><span class="cost">Soon</span></button>`;
      const p=upPrice(u),max=p==null,idle=u.id==='sweep'&&!messy(),wl=u.id==='whisper'&&whisperOn()&&whisperLeft();
      return `<button class="up ${max?'owned':''}" data-act="buy" data-id="${u.id}" id="b-${u.id}" ${max||idle?'disabled':''} title="${u.name}: ${u.desc}${idle?' (Nothing to clean right now.)':''}" aria-label="${u.name}${wl?` (${plural(wl,'day')} left)`:max?' (owned)':', '+p+' coins'}">
        <span class="ico">${ic[0]}</span><span class="uname">${ic[1]}</span><span class="cost">${wl?plural(wl,'day'):max?'✓':'🪙'+p}</span></button>`}).join('');}
    syncWalkers();
  }
  playFX();live();playGone();greetReturners();
}
/* V2: the contract strip over the cat card (the demo's): who the cat belongs to; tap it for Contracts */
const contractNo=c=>String(c.no||(parseInt(String(c.id).replace(/\D/g,'').slice(-3)||'0',10)%900+100)).padStart(3,'0');
function ownerFace(c){const o={...c,who:c.who};return `<svg viewBox="8 0 48 44" aria-hidden="true">${personArt(o)}</svg>`;}
/* 3D (Phill 2026-12-03): the Contracts button only shows while there are clients (in line or with a cat in the academy) */
const hasClients=()=>clientCats().length>0;
function contractStrip(c){
  if(!c)return !hasClients()?'':`<button class="contract" data-act="tab" data-t="door"><span class="av">📜</span><span class="t"><b>Contracts</b><span>${plural(S.queue.length,'client')} waiting outside</span></span><span class="medal" aria-hidden="true">🏅</span></button>`;
  if(c.tutorial)return `<button class="contract" data-act="tab" data-t="door"><span class="av cat"><svg viewBox="-36 -66 72 72" aria-hidden="true">${catArt(0,0,c)}</svg></span><span class="t"><b>${c.orphan?'Orphan':'Practice cat'}</b><span>${esc(c.name)} is your own cat: no owner, no deadline</span></span><span class="medal" aria-hidden="true">🏅</span></button>`;
  return `<button class="contract" data-act="tab" data-t="door"><span class="av">${ownerFace(c)}</span><span class="t"><b>Contract #${contractNo(c)}</b><span>${esc(c.name)}'s owner · ${esc(c.name)}</span></span><span class="medal" aria-hidden="true">🏅</span></button>`;}
/* ===== PHONES: THE ROW UNDER THE ACADEMY (Phill 2026-11-30) — a 🐱 button that opens floating face boxes of the other academy cats
   (the unfolded fold shows every cat's face in a row instead, scrolling sideways), then Follow / Reunite or mood / Expel ===== */
function faceHTML(c){const ch=rigOf(c),F=ch&&CAT_FACE[ch];let cx=0,cy=-40,sd=31;
  if(F){const m=RIG[ch],W=(ch==='dog'?DOG_H:CAT_H)*m.w/m.h,H=ch==='dog'?DOG_H:CAT_H;cx=-W/2+W*F[0]/100;cy=-H+H*F[1]/100;sd=W*F[2]/100*1.3;}
  return `<svg viewBox="${(cx-sd/2).toFixed(1)} ${(cy-sd/2).toFixed(1)} ${sd.toFixed(1)} ${sd.toFixed(1)}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${catArt(0,0,c)}</svg>`;}
function catFace(c){return `<button class="catface ${c.id===selCat&&!attSel()?'sel':''} ${unread.has(c.id)?'dot':''}" data-act="catface" data-id="${c.id}" aria-label="${esc(c.name)}${unread.has(c.id)?' (new message)':''}">${faceHTML(c)}<i>${esc(c.name)}</i>${napping(c)?'<u aria-hidden="true">💤</u>':''}</button>`;}
function catRow(sc,cats,am){const all=cats.map(x=>x[0]);
  /* an attendant's profile (Phill 2026-12-05: no empty bar over it): the row holds Follow / Following for that attendant */
  const aOn=am&&window.__g3d&&window.__g3d.attLock===am.id;
  const acts=am?`<button class="rowbtn camlock ${aOn?'on':''}" data-act="attfollow" data-id="${am.id}" aria-pressed="${!!aOn}">🎯<span class="rl"> ${aOn?'Following':'Follow'}</span></button>`:sc&&!sc.graduating?`${camAvail()?`<button class="rowbtn camlock ${camLock===sc.id?'on':''}" data-act="camlock" data-id="${sc.id}" aria-pressed="${camLock===sc.id}">🎯<span class="rl"> ${camLock===sc.id?'Following':'Follow'}</span></button>`:''}${canReunite(sc)?`<button class="rowbtn reunitebtn" data-act="reunite" data-id="${sc.id}" aria-label="Reunite the twins">💞<span class="rl"> Reunite</span></button>`:moodChip(sc).replace('class="mchip','class="rowbtn mchip')}${sc.tutorial?'':`<button class="rowbtn expel ${expelArm===sc.id?'armed':''}" data-act="expel" data-id="${sc.id}" title="Cancel the contract: ${esc(sc.name)} and their owner leave">${expelArm===sc.id?'Tap again':'🚪<span class="rl"> Expel</span>'}</button>`}`:'';
  const nfBtn=''; // No follow lock is a floating pill with the camera buttons now (Phill 2026-12-03; game3d.js nfBtn)
  if(foldQ.matches)return `<div class="catrow fold"><div class="catfaces">${all.slice(0,ROW_MAX).map(catFace).join('')}${all.length>ROW_MAX?seeAllTile(all.length):''}</div>${all.length?'<span class="rowsep"></span>':''}<div class="rowacts">${acts}${nfBtn}</div></div>`;
  const others=all.filter(c=>c.id!==selCat);
  return `<div class="catrow"><button class="catsbtn ${catsOpen?'on':''}" data-act="catsopen" aria-expanded="${catsOpen}" aria-label="Cats in the academy" ${all.length?'':'disabled'}>🐱${all.length?`<b>${all.length}</b>`:''}</button><div class="rowacts">${acts}${nfBtn}</div>
    ${catsOpen&&others.length?`<div class="catstack">${others.slice(0,ROW_MAX).map(catFace).join('')}${others.length>ROW_MAX?seeAllTile(others.length):''}</div>`:''}</div>`;}
/* See all on a computer (Phill 2026-12-05, desktop only): instead of the pop-up, every cat's face floats in the free space right of the
   game (the grass beside the panel), and each face gets a blue tracker line to its cat on the map (placeTrackers in game3d.js).
   See all again or ✕ closes it; tapping a face picks that cat as usual and the faces stay. Claude's picks: 60 px faces in a grid,
   and when the screen has no room right of the game (under 140 px) the faces float inside the academy's right edge instead */
let seeFloat=false;const deskQ=matchMedia(DESK_Q);
function seeFloatRender(){let el=$('seefloat');const cats=S.slots.map(s=>s.cat).filter(c=>c&&!c.graduating);
  if(!seeFloat||!deskQ.matches||cats.length<=ROW_MAX){if(el)el.remove();if(seeFloat&&cats.length<=ROW_MAX)seeFloat=false;return;}
  if(!el){el=document.createElement('div');el.id='seefloat';el.className='seefloat';el.setAttribute('role','dialog');el.setAttribute('aria-label','All cats');document.body.appendChild(el);}
  const h=`<div class="sfhead"><b>All cats · ${cats.length}</b><button class="sfclose" data-act="seefloatclose" aria-label="Close">✕</button></div><div class="sfgrid">${cats.map(catFace).join('')}</div>`;
  if(el.dataset.h!==h){const g=el.querySelector('.sfgrid'),y=g?g.scrollTop:0;el.dataset.h=h;el.innerHTML=h;const ng=el.querySelector('.sfgrid');if(ng)ng.scrollTop=y;}
  placeSeeFloat();}
function placeSeeFloat(){const el=$('seefloat'),w=document.querySelector('.yardwrap');if(!el||!w)return;const r=w.getBoundingClientRect(),m=16,room=innerWidth-r.right;
  const inside=room<140;el.classList.toggle('inside',inside);
  const st={top:(r.top+(inside?50:m))+'px',bottom:(innerHeight-r.bottom+(inside?60:m))+'px',left:'',right:'',width:''};
  if(inside){st.right=(room+10)+'px';st.width='150px';}else{st.left=(r.right+m)+'px';st.width=Math.min(room-2*m,420)+'px';}
  const k=JSON.stringify(st);if(el.dataset.p!==k){el.dataset.p=k;Object.assign(el.style,st);}}
addEventListener('resize',()=>placeSeeFloat());
function seeAllTile(n){return `<button class="catface seeall${seeFloat&&deskQ.matches?' on':''}" data-act="seeall" aria-pressed="${seeFloat&&deskQ.matches}" aria-label="See all ${n} cats"><span class="sa">See all</span><i>${n} cats</i></button>`;}
/* ===== the See all and Contacts pop-ups (Phill 2026-12-01): tap a row to go to that cat or that client's chat ===== */
/* 3D attendants (Phill 2026-12-02): the first orphan kept is the Attendant Leader, the rest are Attendants; their own square at the far left of the HUD row opens the list */
const attTitle=m=>(S.attendants||[])[0]===m?'Attendant Leader':'Attendant';
const attLook=m=>({...m,orphan:true,pers:'steady'});
/* Phill 2026-12-05: tapping the square only swings the camera close up on an attendant (no more list pop-up); their profile, with their stats,
   shows in the cat card's place (attDetail). With more than one, each tap moves on to the next attendant (Claude's pick) */
let selAtt=null;
const attSel=()=>selAtt&&(S.attendants||[]).find(m=>m.id===selAtt);
function attBtn(){const L=S.attendants||[];if(!L.length)return '';const m=L[0];
  return `<button class="catface attbtn" data-act="attfloat" aria-label="Attendants (${L.length}): show ${esc(m.name)} up close" title="Attendants">${faceHTML(attLook(m))}<i>${esc(m.name)}</i>${L.length>1?`<b class="attn">${L.length}</b>`:''}</button>`;}
function catKind(c){return c.human?'Little human':c.orphan?'Orphaned adult':c.tutorial?'Practice cat':'Client cat';}
function moodGauge(o){const m=Math.max(MOOD.min,Math.min(MOOD.max,o.mood||0)),pct=Math.round((m-MOOD.min)/(MOOD.max-MOOD.min)*100),lab=m>=1?'Positive':m<=-1?'Negative':'Neutral';
  return `<span class="gauge ${lab.toLowerCase()}" title="Conversation: ${lab}"><span class="gbar"><b style="width:${pct}%"></b></span><small>${lab}</small></span>`;}
function listPopRender(){let el=$('listpop');
  if(!listPop){if(el)el.remove();return;}
  if(!el){el=document.createElement('div');el.id='listpop';el.className='listpop';document.body.appendChild(el);}
  let rows='',title='';
  if(listPop==='cats'){title='All cats';const cats=S.slots.map(s=>s.cat).filter(c=>c&&!c.graduating);
    rows=cats.map(c=>`<button class="lrow ${c.id===selCat?'sel':''}" data-act="catface" data-id="${c.id}"><span class="catface lface">${faceHTML(c)}<i>${esc(c.name)}</i>${napping(c)?'<u aria-hidden="true">💤</u>':''}</span><span class="lt"><b>${esc(c.name)}</b><small>${catKind(c)}</small></span><span class="lr"><b>Stage ${(c.stage|0)+1}</b><small>${esc(String(STAGES[c.stage|0]))}</small>${whisperOn()?`<small class="lw">🔮 ${Math.round(odds(c)*100)}%</small>`:''}</span></button>`).join('')||'<p class="lempty">No cats in the academy yet.</p>';}
  else if(listPop==='att'){title='Attendants';
    rows=(S.attendants||[]).map(m=>`<button class="lrow" data-act="attgo" data-id="${m.id}"><span class="catface lface">${faceHTML(attLook(m))}<i>${esc(m.name)}</i></span><span class="lt"><b>${esc(m.name)}</b><small>${attTitle(m)}</small></span></button>`).join('')||'<p class="lempty">No attendants yet.</p>';}
  else{title='Contacts';const inA=S.slots.map(s=>s.cat).filter(c=>c&&!c.tutorial&&!c.graduating),line=S.queue.filter(o=>!o.dog);
    const row=(o,where)=>`<button class="lrow" data-act="ownerchat" data-id="${o.id}"><span class="catface lface owner">${ownerFace(o)}<i>${esc(o.name)}</i></span><span class="lt"><b>${esc(o.name)}</b><small>${where}${unread.has(o.id)?' · new message':''}</small></span><span class="lr"><b>🪙 ${o.fee}</b>${moodGauge(o)}</span></button>`;
    rows=inA.map(c=>row(c,'In the academy')).join('')+line.map(o=>row(o,'Waiting in line')).join('')||'<p class="lempty">No clients yet.</p>';}
  const h=listPop+'|'+rows;if(el.dataset.h===h)return;el.dataset.h=h;
  el.innerHTML=`<div class="lpback" data-act="listclose"></div><div class="lpbox" role="dialog" aria-label="${title}"><div class="lphead"><b>${title}</b><button class="lpclose" data-act="listclose" aria-label="Close">✕</button></div><div class="lplist">${rows}</div></div>`;}
/* the face boxes float over the academy: fixed to the screen just above the 🐱 button */
function placeStack(){document.querySelectorAll('body>.catstack').forEach(e=>e.remove());const st=document.querySelector('.catrow .catstack'),b=document.querySelector('.catrow .catsbtn');if(!st||!b)return;
  const r=b.getBoundingClientRect();st.style.position='fixed';st.style.left=(r.left+(r.width-54)/2)+'px';st.style.bottom=(innerHeight-r.top+10)+'px';st.style.maxHeight=Math.max(120,r.top-70)+'px';st.style.overflowY='auto';st.style.overscrollBehavior='contain';document.body.appendChild(st);} // many cats: the column scrolls instead of running off the top
/* ===== PHONES: THE CAT STACK — every academy cat as a card down the side of the profile; tap one to switch, the camera locks on ===== */
function stackCard(c){const w=walkers.get(c.id),run=w&&w.mode==='escape',st=c.graduating?'grad':run?'run':w&&w.mode==='demand'?'want':c.blocked?'lid':'';
  const badges=(canRush(c)?'⚡':'')+(c.veteran?'🏅':'')+((c.visits||1)>1?'🔁':'')+(c.reunited?'💞':'')+(canReunite(c)?'💗':'')+(camLock===c.id?'🎯':'');
  const what={grad:'graduating',run:'escaping!',want:'wants a treat!',lid:'lid down'}[st];
  return `<button class="stackcard${selCat===c.id?' sel':''}${st?' '+st:''}" data-act="rosterpick" data-id="${c.id}" aria-label="${esc(c.name)}, stage ${c.stage+1} of 7${what?', '+what:''}${unread.has(c.id)?', new message':''}" aria-pressed="${selCat===c.id}">
    <span class="rart">${walkerArt(c,false)}</span><b>${esc(c.name)}</b>
    <span class="rpips" aria-hidden="true">${STAGES.map((_,k)=>`<i class="${k<c.stage?'done':k===c.stage?'now':''}"></i>`).join('')}</span>
    <span class="smeta"><span data-days="${c.id}">${c.tutorial?'⏳ ∞':''}</span>${badges?`<i>${badges}</i>`:''}</span>
    ${st?`<span class="sflag" aria-hidden="true">${{grad:'🎓',run:'🏃',want:'🐟',lid:'🚽'}[st]}</span>`:''}${unread.has(c.id)?'<span class="udot" aria-hidden="true"></span>':''}</button>`;}
function stackCards(){const cats=S.slots.map(s=>s.cat).filter(Boolean),free=S.slots.filter(s=>!s.cat).length;
  return cats.map(stackCard).join('')+(free&&hasClients()?`<button class="stackcard free" data-act="tab" data-t="door" aria-label="${free} free stall${free>1?'s':''}: take a cat at the door"><b>＋</b><small>${free>1?free+' free':'Free'}</small></button>`:'');}
/* a number that just changed swells up with its +/− so the player sees what happened */
function numSpan(o,field,title,txt){const b=bump&&bump.id===o.id&&bump.field===field;
  return `<span title="${title}" class="num ${b?'bump '+(bump.delta>0?'gain':'loss'):''}">${txt}${b?`<em class="delta">${bump.delta>0?'+':''}${bump.delta}${field==='days'?'d':''}</em>`:''}</span>`;}
const UP_ICON={treats:['🐟','Treat'],bath:['🚪','Stall'],whisper:['🔮','Whisper'],sweep:['🧹','Sweep']};
function doorCard(o=S.queue.find(q=>q.id===selClient)){if(!o)return'';const p=PERS[o.pers],free=freeSlot()>=0;
  return `<div class="door${o.id===selClient?' sel':''}" title="${esc(o.name)}">
    <div class="doorcat">${walkerArt(o)}</div>
    <div class="doorinfo"><span class="dhead"><b class="dname">${esc(o.name)}</b><span class="tag" title="${p.hint}">${p.name}${o.french?' · 🇫🇷':''}${(o.visits||1)>1?' · 🔁':''}</span></span>
      <div class="nums">${numSpan(o,'fee','Pays',`🪙 ${o.fee}`)}${numSpan(o,'days','Deadline',`⏳ ${o.days}d`)}${headStart(o).p>0?numSpan(o,'prep',esc(prepTitle(o)),prepText(o)):''}${o.mood?`<span class="dmood" title="${esc(moodTitle(o))}">${moodFace(o.mood)}</span>`:''}</div>${bump&&bump.id===o.id?`<span class="why ${bump.delta>0?'gain':'loss'}">${bump.why}</span>`:''}</div>
    ${o.leaveSec!=null?`<div class="doorbtns">${o.final?'<span class="leavingtag">👋 Leaving</span>':`<button class="take callbk2" data-act="callback" data-id="${o.id}" aria-label="${esc(o.name)}'s owner is walking away. Call them back">📞 Call back</button>`}</div>`:`<div class="doorbtns"><button class="take" data-act="accept" data-id="${o.id}" ${free?'':'disabled'} aria-label="Take ${esc(o.name)}">${free?'Take':'Full'}</button>
      <button class="talkbtn ${lineChat===o.id?'on':''}" data-act="chat" data-id="${o.id}" aria-label="Text ${esc(o.name)}'s owner" aria-pressed="${lineChat===o.id}">💬</button>
      <button class="pass" data-act="pass" data-id="${o.id}" aria-label="Send away">✕</button></div>`}
  </div>`;}
/* a line client who stopped texting walks slowly away down the street: tap to call them back (once) */
function leaverBtn(o){const t=LINE_TALK.walkSec-o.leaveSec,st=`--walk:${LINE_TALK.walkSec}s;animation-delay:-${t}s`;
  return o.final?`<span class="client leaving final" style="${st}" aria-label="${esc(o.name)}'s owner is leaving">${personArt(o)}</span>`
    :`<button class="client leaving" style="${st}" data-act="callback" data-id="${o.id}" aria-label="${esc(o.name)}'s owner is walking away. Call them back">${personArt(o)}<span class="callbk">📞 Call back</span></button>`;}
/* the door page: everyone waiting in line, stacked, each with Take / chat / send away */
const doorStack=()=>`<div class="doorstack" aria-label="Clients waiting at the door">${S.queue.map(o=>doorCard(o)).join('')}</div>`;
/* unfolded foldables: a button that opens the door page in the right-hand column */
const doorBar=()=>`<button class="doorbar${doorPage?' on':''}" data-act="doorpage" aria-pressed="${doorPage}"><b>🚪 Door</b><span class="minis" aria-hidden="true">${S.queue.map(o=>`<i>${walkerArt(o,false)}</i>`).join('')}</span><small>${S.queue.length} waiting ›</small></button>`;
/* iPhone-style text thread with a client's owner (shown in the cat profile area) */
const REPLY_CHIPS=[['haggle','💰','Haggle','Haggle'],['dazzle','🐟','Treats?','Ask for treats'],['warm','😻','Excited!','So excited'],['about','🐾','About','About {name}'],['brag','⭐','Brag','Brag'],['joke','😹','Joke','Joke'],['thank','🙏','Thanks','Thanks']];
/* the safe reply chip: always there, named after what it answers */
function midChip(o){const[ic,t]=o.french?MID.frChip:(MID.chip[midContext(o)]||MID.chip.any);return['mid',ic,t,`${t}: a safe reply (changes nothing)`];}
const midBtn=o=>{const[,ic,t]=midChip(o);return `<button class="tiphaggle mid" data-act="tipmid" data-id="${o.id}" title="A safe reply (changes nothing)">${ic} ${t}</button>`;};
function giftCard(o){if(o.giftOffer)return `<div class="giftcard"><b>🎁 Cadeau</b><span>🪙 +${o.giftOffer.fee}</span><span>🐟 +${o.giftOffer.treats}</span><span>⏳ +${o.giftOffer.days}d</span>
    <button class="acceptgift" data-act="acceptgift" data-id="${o.id}">Accept</button></div>`;return o.gifted&&!(o.chat||[]).some(m=>m.gotTitle)?'<div class="giftcard done">🎁 Gift accepted ✓</div>':'';}
/* accepting the French grand gift: the gifts are revealed one by one (with the gift song, once its file exists) */
function giftReveal(o,g){playGiftSong();camHold++;camOut();setTimeout(()=>{camHold=Math.max(0,camHold-1);},reduce?1800:4100);const box=document.createElement('div');box.className='giftreveal';box.setAttribute('role','status');
  box.innerHTML=`<div class="giftbox"><div class="gtitle">🇫🇷 Merci, ${esc(o.name)}'s owner!</div><div class="gitems"><span>🪙 +${g.fee}</span><span>🐟 +${g.treats}</span><span>⏳ +${g.days}d</span></div></div>`;
  /* pinned over the academy's visible box (the floor pans wider than the screen on phones) */
  const yr=document.querySelector('.yardwrap').getBoundingClientRect();Object.assign(box.style,{position:'fixed',left:yr.left+'px',top:yr.top+'px',width:yr.width+'px',height:yr.height+'px'});
  document.body.appendChild(box);const items=box.querySelectorAll('.gitems span');
  items.forEach((it,i)=>setTimeout(()=>{it.classList.add('on');if(!reduce)confetti(it,14);},reduce?0:350+i*330));
  const ts=$('treatstat');setTimeout(()=>{ts.classList.remove('gift');void ts.offsetWidth;ts.classList.add('gift');},1100);
  setTimeout(()=>{box.classList.add('out');setTimeout(()=>box.remove(),500);},reduce?1800:3600);box.addEventListener('click',()=>box.remove());}
/* home practice meter for a client still in line: the head start their cat will arrive with */
function prepText(o){const h=headStart(o);return '🏋️ '+(h.stages?`+${h.stages} stage${h.stages>1?'s':''}`:Math.round(h.p*100)+'%');}
function prepTitle(o){const h=headStart(o);return `Home practice: friendly chats make ${o.name}'s owner practice at home. ${h.stages||h.comfort?`${o.name} will arrive${h.stages?` ${h.stages} stage${h.stages>1?'s':''} ahead`:''} with +${h.comfort} confidence.`:'No head start yet.'}`;}
/* friendly-chat streak toward golden advice (enrolled owners only) */
function streakChip(o){if(!enrolled(o)||o.golden)return '';const p=o.pos||0;
  if(o.goldenOffer)return ' · <span class="streak gold" title="They have a secret for you">✨ secret!</span>';
  return ` · <span class="streak" title="Replies in a row that fit what they said (golden advice unlocks at ${GOLD.minMsgs}). A reply that doesn't fit starts over.">💛 ${Math.min(p,GOLD.minMsgs)}/${GOLD.minMsgs}</span>`;}
function goldenCard(o){return o.goldenOffer?`<div class="giftcard golden"><b>✨ Secret advice</b><button class="acceptgift" data-act="golden" data-id="${o.id}">Take advice</button></div>`:'';}
/* what an owner gave you, shown in the thread right under the message it came with */
function gotCard(m){return m.got&&m.got.length?`<div class="giftcard got"><b>🎁 ${esc(m.gotTitle||'You got')}</b>${m.got.map(([i,t])=>`<span>${i} ${esc(t)}</span>`).join('')}</div>`:'';}
/* 3D: the cat's dings (3 small dots, a lost one goes grey) */
const dingDots=c=>`<span class="dings" title="${plural(dingsLeft(c),'ding')} left: a cat that finds its room full loses one; losing all ${DING.max} drops it a stage" aria-label="${plural(dingsLeft(c),'ding')} left">${Array.from({length:DING.max},(_,k)=>`<i class="${k<dingsLeft(c)?'on':''}"></i>`).join('')}</span>`;
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
function reuniteCard(o){return canReunite(o)?`<div class="giftcard twin"><b>💞 Long-lost twin?</b><button class="acceptgift reunite" data-act="reunite" data-id="${o.id}">Reunite</button></div>`:'';}
/* ===== CHAT MOOD: a face plus a little bar from grumpy (left) to smitten (right); the notch marks "they'll come back" ===== */
const moodFace=m=>m<=-3?'😾':m<0?'😼':m<1?'🐱':m<MOOD.returnAt?'😺':'😻';
const fmtX=x=>'×'+(+x.toFixed(2));
function moodTitle(o){const m=o.mood||0,x=fmtX(1-MOOD.learn*m),n=o.name;
  if(m>0)return `Owner mood +${m}. Spoiled: ${n} learns ${x}, but you get a bonus at graduation${m>=MOOD.returnAt?' and they will come back':` (at +${MOOD.returnAt} they come back)`}.`;
  if(m<0)return `Owner mood ${m}. Tough love: ${n} learns ${x}. No bonus, and they won't come back.`;
  return 'Owner mood: neutral. Friendly chats spoil the cat (slower to train, but a bigger payoff and a repeat customer). Grumpy ones mean tough love (faster).';}
function moodMeter(o){const m=o.mood||0,span=MOOD.max-MOOD.min,pos=(m-MOOD.min)/span*100,tick=(MOOD.returnAt-MOOD.min)/span*100,pop=moodPop&&moodPop.id===o.id?moodPop:null,t=esc(moodTitle(o));
  return `<span class="moodm${pop?(pop.d>0?' up':' down'):''}" title="${t}" role="img" aria-label="${t}"><i class="mf">${moodFace(m)}</i><span class="mbar"><span class="mtick" style="left:${tick}%"></span><span class="mdot" style="left:${pos}%"></span></span>${pop?`<em class="mdelta">${pop.d>0?'💗':'💢'}</em>`:''}</span>`;}
/* the mood meter swells for a moment when an exchange moves it */
function popMood(o,d){if(!d)return;const until=Date.now()+2200;moodPop={id:o.id,d,until};setTimeout(()=>{if(moodPop&&moodPop.until===until){moodPop=null;render();}},2300);}
/* profile chip: how the owner's mood (and a repeat visit) changes learning speed */
function moodChip(c){if(c.tutorial)return '';const m=c.mood||0,rep=(c.visits||1)>1;if(Math.abs(m)<1&&!rep)return '';
  const t=`Learns ${fmtX(learnMult(c))}${m?`. ${moodTitle(c)}`:''}${rep?` Repeat academy cat: learns ${fmtX(MOOD.repeatGrow)} faster.`:''}`;
  const lab=m>=1?'Spoiled':m<=-1?'Tough love':'Easy';return `<span class="mchip ${m>=1?'soft':m<=-1?'tough':'easy'}" title="${esc(t)}">${m>=1||m<=-1?moodFace(m):'🔁'} ${lab}</span>`;}
/* the chat is shown on a little phone; tapping the cat in the header jumps to its profile */
function chatView(o,sheet){const msgs=(o.chat||[]),now=new Date(),hh=`${(now.getHours()+11)%12+1}:${String(now.getMinutes()).padStart(2,'0')}`;
  const lastTwin=msgs.map(x=>!!x.twin).lastIndexOf(true),lastGold=msgs.map(x=>!!x.golden).lastIndexOf(true);
  /* only an academy cat has a profile to jump to */
  const av=enrolled(o)?`<button class="chatav" data-act="tocat" data-id="${o.id}" aria-label="See ${esc(o.name)}'s profile">${walkerArt(o,false)}</button>`:`<span class="chatav">${walkerArt(o,false)}</span>`;
  return `<div class="phoneframe${sheet?' insheet':''}"><div class="phonescreen">
    <div class="statusbar"><span>${hh}</span><span class="island" aria-hidden="true"></span><span>▂▄▆ 🔋</span></div>
    <button class="contactslink" data-act="contacts">Contacts</button>
    <div class="chathead">${av}
      <div class="chatwho"><b>${esc(o.name)}'s owner${o.french?' 🇫🇷':''}${(o.visits||1)>1?' <span title="Back again">🔁</span>':''}</b><small class="nums mini">${numSpan(o,'fee','Pays',`🪙 ${o.fee}`)} · ${numSpan(o,'days','Deadline',`⏳ ${daysOf(o)}d`)}${streakChip(o)}${enrolled(o)?'':' · '+numSpan(o,'prep',esc(prepTitle(o)),prepText(o))}</small></div>${moodMeter(o)}${sheet?'<button class="chatclose" data-act="closechat" aria-label="Close chat" title="Close">✕</button>':''}</div>
    ${!enrolled(o)&&S.queue.includes(o)?`<div class="chatdeal">${freeSlot()>=0?`<button class="take" data-act="accept" data-id="${o.id}" data-from="chat" aria-label="Take ${esc(o.name)} into the academy">✓ Take ${esc(o.name)}</button>`:''}<button class="pass" data-act="pass" data-id="${o.id}" aria-label="Cancel the contract with ${esc(o.name)}'s owner (they leave the line)">✕ Cancel contract</button></div>`:''}
    <div class="msgs" role="log" aria-live="polite">${msgs.length?'':`<p class="chatempty">Say hi to ${esc(o.name)}'s owner 👋</p>`}
      ${msgs.map((m,mi)=>`<div class="msg ${m.from}${m.mix?' mix '+m.mix:''}${m.golden?' goldmsg':''}${m.twin?' twinmsg':''}">${esc(m.text)}</div>`+gotCard(m)+(m.gift?giftCard(o):'')+(mi===lastGold?goldenCard(o):'')+(mi===lastTwin?reuniteCard(o):'')+(mi===msgs.length-1&&o.stayAsk?`<div class="giftcard stayask"><button class="acceptgift" data-act="stayyes" data-id="${o.id}">${STAY_ASK.yes}</button><button class="acceptgift no" data-act="stayno" data-id="${o.id}">${STAY_ASK.no}</button></div>`:'')).join('')}${typing?'<div class="msg owner typing"><i></i><i></i><i></i></div>':''}</div>
    <div class="quick">${[midChip(o)].concat(REPLY_CHIPS.map(c=>!msgs.length&&c[0]==='warm'?['hi','👋','Say hi','Say hi']:c)).map(([k,ic,t,full])=>{const f=esc(full.replace('{name}',o.name));
      return `<button class="qr${k==='mid'?' mid':''}" data-act="send" data-k="${k}" data-id="${o.id}" title="${f}" aria-label="${f}" ${typing?'disabled':''}><i aria-hidden="true">${ic}</i><span>${t}</span></button>`;}).join('')}</div>
    ${sheet?'<button class="homebtn" data-act="closechat" aria-label="Close chat"><span class="homebar"></span></button>':'<div class="homebar" aria-hidden="true"></div>'}
  </div></div>`;}
/* keep the swipe panels on the current view; track the view when the player swipes */
function syncViewUI(){document.querySelectorAll('.swipenav button').forEach(b=>{const on=b.dataset.v===view;b.classList.toggle('on',on);b.setAttribute('aria-selected',on);});}
/* opening the selected cat's owner chat reads its texts: clear the badge and the chip dot without a rebuild */
function readOpenChat(){if(hearTwin()){lastKey='';render();}const id=openChatId();if(!id||!unread.delete(id))return;document.querySelectorAll('.seg.chat .badge').forEach(b=>b.remove());
  document.querySelectorAll(`.pick[data-id="${id}"] .udot`).forEach(d=>d.remove());lastKey='';}
function showView(v,smooth){view=v;if(sheetL()){lastKey='';render();return;}const sw=$('swipe');if(sw)sw.scrollTo({left:v==='chat'?sw.scrollWidth-sw.clientWidth:0,behavior:smooth&&!reduce?'smooth':'auto'});syncViewUI();readOpenChat();}
function hookSwipe(){for(const ms of document.querySelectorAll('#catdetail .panel:last-child .msgs, #catdetail .solochat .msgs, #chatsheet .msgs, #dualchat .msgs'))ms.scrollTop=ms.scrollHeight;
  const sw=$('swipe');if(!sw)return;sw.scrollLeft=view==='chat'?sw.scrollWidth-sw.clientWidth:0;syncViewUI();let t;
  sw.addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(()=>{const v=sw.scrollLeft>(sw.scrollWidth-sw.clientWidth)/2?'chat':'cat';if(v!==view){view=v;syncViewUI();readOpenChat();}},90);},{passive:true});}
/* the profile's days-left badge: a big number so the deadline reads at a glance */
function ddHTML(c){if(c.tutorial)return '<b class="ddn">∞</b><small class="ddl">no deadline</small>';const l=daysLeft(c);if(l==null)return '';
  return l<=0?'<b class="ddn now">Today!</b><small class="ddl">last day</small>':`<b class="ddn">${l}</b><small class="ddl">${l===1?'day':'days'} left</small>`;}
function catDetail(c,i,fl){const p=PERS[c.pers];
  /* V2: the cast-demo card: picture + facts on top, training progress, then the buttons (every V1 piece is still here) */
  return `<div class="detail v2card ${fl&&fl.i===i?fl.type:''}">
    <div class="cchead">
      <div class="portrait${napping(c)?' napping':''}">${c.graduating&&!reduce?'<span class="rays" style="left:50%;top:60%;width:220%"></span>':''}<div class="walker ${c.graduating?'celebrate'+(celebrating.has(c.id)&&c.glowing?' glow':''):''}" id="portrait">${walkerArt(c)}</div></div>
      <div class="ccinfo"><b class="pname">${esc(c.name)}<i class="heart" aria-hidden="true"> ♡</i>${dingDots(c)}${c.veteran?' <span class="vet" title="Veteran: learns faster">🏅</span>':''}${(c.visits||1)>1?' <span class="vet" title="Repeat academy cat: learns much faster">🔁</span>':''}${c.reunited?' <span class="vet" title="Reunited with their twin">💞</span>':''}</b>
        <span class="ccpers"><span class="tag" title="${p.hint}">${p.name}</span><span class="ccsub"> · ${c.orphanAsk?'Graduated! Keep as attendant?':c.orphan?'Orphan':c.human?'Little human':c.tutorial?'Practice cat':'Client cat'}</span></span>
        <span class="ccline"><span class="ccst" title="Pays">🪙 Fee: <b>${c.orphan?'none':c.tutorial?CFG.tutorialPay:c.fee+'+'}</b></span><span class="ccst${!c.tutorial&&daysLeft(c)!=null&&daysLeft(c)<=5?' late':''}" title="${c.tutorial?'No deadline':'Deadline'}">📅 Deadline: ${c.tutorial?'<b>none ∞</b>':`<b>Day ${c.due}</b><small class="ccleft"> (${daysLeft(c)<=0?'today':daysLeft(c)+' left'})</small>`}</span></span>
        <div class="ptags">${camAvail()?`<button class="camlock ${camLock===c.id?'on':''}" data-act="camlock" data-id="${c.id}" aria-pressed="${camLock===c.id}" title="${camLock===c.id?'Stop following':`Camera follows ${esc(c.name)}`}" aria-label="${camLock===c.id?'Stop following':'Follow'}">🎯<span class="blab"> ${camLock===c.id?'Following':'Follow'}</span></button>`:''}${canReunite(c)&&!c.graduating?`<button class="reunitebtn" data-act="reunite" data-id="${c.id}" title="${esc(c.name)} has a look-alike here. Reunite the twins!" aria-label="Reunite the twins">💞<span class="rlab"> Reunite</span></button>`:moodChip(c)}${c.tutorial||c.graduating?'':`<button class="expel ${expelArm===c.id?'armed':''}" data-act="expel" data-id="${c.id}" title="Cancel the contract: ${esc(c.name)} and their owner leave">${expelArm===c.id?'Tap again to expel':'🚪<span class="blab"> Expel</span>'}</button>`}</div></div>
      <span id="dd" title="Days left before the owner's deadline">${ddHTML(c)}</span>
    </div>
    ${catSay&&catSay.id===c.id&&catSay.until>Date.now()?`<div class="sayrow"><div class="catsay" role="status">${esc(catSay.text)}</div></div>`:`<div class="tprog"><b>Training Progress</b><span>${STAGES[c.stage]}</span></div>`}
    <ol class="pips" aria-label="Stage ${c.stage+1} of 7" title="${STAGES[c.stage]}">${STAGES.map((s,k)=>`<li class="${k<c.stage?'done':k===c.stage?'now':''}">${k<c.stage?'✓':k+1}</li>`).join('')}</ol>
    <p class="cue" id="dc"></p>
    ${c.graduating?`<div class="gradbanner">🎓</div>`:c.orphanAsk?`<div class="actions"><button class="treat attrelease" data-act="attrelease" data-id="${c.id}" ${c.keepOnly&&t3on()?'disabled title="You can release an orphan later"':`title="Release ${esc(c.name)}: they come back as a client with a little human"`}><b>Release</b></button><button class="advance attkeep" data-act="attkeep" data-id="${c.id}" title="Keep ${esc(c.name)} as an attendant">Keep</button></div>`:c.stayAsk?`<div class="actions"><button class="advance stayyes" data-act="stayyes" data-id="${c.id}">${STAY_ASK.yes}</button><button class="treat stayno" data-act="stayno" data-id="${c.id}"><b>${STAY_ASK.no}</b></button></div>`
      :napping(c)?`<div class="actions"><button class="advance nap" disabled>${SPAM.napBtn.replace('{day}',c.napUntil)}</button><button class="treat" data-act="treat" data-i="${i}" id="dt"><b>🐟 Give treat</b><small id="dtl"></small></button></div>`:c.blocked?`<button class="advance lid" data-act="lid" data-i="${i}">Lift lid</button>`
      :(canRush(c)?`<button class="rush" data-act="rush" data-i="${i}" ${rushing?'disabled':''} title="Rush day: try to jump ${LATE.rushSteps} stages at once (${Math.round(LATE.rushChance*100)}% chance). Once, today only">⚡ Rush +${LATE.rushSteps}<small>${Math.round(LATE.rushChance*100)}% · once, today only</small></button>`:'')
      +`<div class="actions"><button class="advance" data-act="adv" data-i="${i}" ${rushing?'disabled':''}>${c.stage===6?'Graduate':'Advance'}</button><button class="treat" data-act="treat" data-i="${i}" id="dt"><b>🐟 Give treat</b><small id="dtl"></small></button></div>`}
  </div>`;}

/* an attendant's profile (Phill 2026-12-05): no Advance, treat or training progress, just who they are and what they've done.
   Tapping the picture brings the camera back to them */
function attDetail(m){
  return `<div class="detail v2card attcard">
    <div class="cchead">
      <div class="portrait attpic" data-act="attgo" data-id="${m.id}" title="Show ${esc(m.name)} up close"><div class="walker" id="attportrait">${walkerArt(attLook(m))}</div></div>
      <div class="ccinfo"><b class="pname">${esc(m.name)}</b>
        <span class="ccpers"><span class="tag">${attTitle(m)}</span><span class="ccsub"> · Kept orphan</span></span>
      </div>
    </div>
    <div class="attstats"><span class="astat"><b>${m.helped||0}</b><small>${(m.helped||0)===1?'cat helped':'cats helped'}</small></span><span class="astat"><b>${m.cleaned||0}</b><small>${(m.cleaned||0)===1?'room cleaned':'rooms cleaned'}</small></span></div>
  </div>`;}

/* ===== POP-UP SHEETS: help, graduation wall, history ===== */
function modalHTML(m){
  if(m==='wall')return `<h2>Graduation wall</h2>`+(S.grads.length?`<div class="wall">${S.grads.slice(0,30).map(g=>`<div class="chip"><b><span class="dot" style="background:${esc(g.color)}"></span>${esc(g.name)}</b><span>${g.days} days · +${g.pay} coins</span></div>`).join('')}</div>`
    :'<p class="empty">No graduates yet. Every cat who makes it to the toilet goes here.</p>');
  if(m==='log')return `<h2>What happened</h2><ul class="log">${S.log.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
  return `<h2>How to play</h2>
  <p><b>Level 1 goal:</b> four stalls and a 5-star cat toilet-training academy.${lvl()>1?` <b>You're on Level ${lvl()}.</b>`:''}</p>
  <ul><li><b>Take clients.</b> Click someone waiting outside to see their cat, the pay and the deadline. Each open stall holds one cat.</li>
  <li><b>Watch the cat.</b> Ready cats wag their tail fast and linger by the door of the next stage's house (on the last stage, by the arch out), standing tall and hopping. They also go to their own room more. Nervous cats roam, crouch with flat ears and drag a slow tail. Personalities can fool you: Divas look readier than they are, Scaredy cats look worse, Gremlins are hard to read.</li>
  <li><b>Advance or wait.</b> Too early and the cat loses confidence (and a client's cat may slip back a stage${SWEEP_ON?`, ${Math.round((CFG.messyRegress-1)*100)}% more likely while there's litter to sweep`:''}). Too late and the deadline passes.</li>
  <li><b>Don't spam Advance.</b> ${SPAM.presses} presses in ${SPAM.windowSec} seconds and the cat gets fed up: it naps 💤 until ${SPAM.napBeforeDays} days before its deadline (it only wakes for a treat rush, and it can't have treats), then it's harder to graduate. Do it again and it runs away, and you lose a whole star.</li>
  <li><b>Keep someone in the academy.</b> With no cats inside, a client in line gives up and walks away every half day. Two walk away: you lose half a star; every two after that: a whole star. ${GAMEOVER_ON?'Nobody left in line and nobody inside: game over. ':''}Once cats are in again, clients come back one a day.</li>
  <li><b>Staying longer:</b> after a golden graduation the owner asks if their cat can stay. Say yes and it stays as a fast-learning veteran; say no and the owner picks it up.</li>
  <li><b>Treat rush:</b> give one cat a treat and the cats close by come running. Tap 👋 Shoo! before they reach the circle; a cat that gets in wants a treat too, and sulks (slips a stage) if it doesn't get one in ${TREAT_RUSH.demandSec} seconds.</li>
  <li><b>Treats</b> boost confidence right away. Donated treats go first; after that each one costs ${CFG.treatCost} coins. Stock up in the shop 🐟. Treats in a row to the same cat (within ${TREAT_SPAM.windowSec} seconds) each give half as much as the last one.</li>
  <li><b>Day ${LATE.day}</b>: your cats are old pros and learn ${LATE.grow}× faster. Every ${LATE.rushEvery} days is <b>⚡ Rush day</b>: ${LATE.rushCats} cats get one Rush each, for that day only. A Rush tries to push the cat ${LATE.rushSteps} stages at once (${Math.round(LATE.rushChance*100)}% chance).</li>
  <li><b>🎯 Follow</b> on a cat's profile (or tapping the cat in a chat) locks the camera onto it. Tap the 🎯 tag on the academy to let go.</li>
  <li><b>Read the owner.</b> Every message from an owner decides which replies fit. A reply that fits works (a haggle gets you coins, asking for treats gets a donation) and they warm up; one that doesn't backfires and they cool off. The happier the owner, the fewer replies fit; the grumpier, the more. Right before a reward (secret advice, a repeat customer, home practice) they get trickier to read. ${GOLD.minMsgs} fitting replies in a row with an academy cat's owner can unlock secret advice ✨.</li>
  <li><b>Who texts you:</b> owners of cats in the academy text whenever they like. Clients in line only start texting from day ${LINE_TALK.fromDay}, one new one every ${LINE_TALK.gapDays} days, and no more than ${LINE_TALK.max} at a time. You can text anyone in line yourself whenever you want. A client in line who stops texting (${LINE_TALK.quietHours} hours with no texts) slowly walks away: tap them or 📞 Call back and they wait ${LINE_TALK.backSec} seconds. Text them and they stay; if not, they leave for good.</li>
  <li><b>The safe reply</b> (first chat button) always answers whatever the owner just said and changes nothing. On phones, close the chat with ✕ or by swiping it down.</li>
  <li><b>Home practice 🏋️:</b> friendly chats with someone still in line don't earn money or time. Their owner practices at home instead, so the cat checks in a stage or two ahead.</li>
  <li><b>Litter:</b> a cat lingering at its own stall is using the litter (a bar fills over its head). When it's done it gains a little confidence and a 💪 number pops up. Read it like the other signs: Divas look like they gained more than they did, Scaredy cats less, Gremlins are hard to read. A good moment to try Advance, but don't rush it.</li>
  <li><b>Dirty rooms:</b> a room gets dirty when several cats use its stalls at the same time, so a room with one stall stays clean. New clients may smell a dirty room and ask a lower price: the more dirty rooms, the likelier. 🧽 One tap on the sponge cleans the room (free).</li>
  <li><b>Shop:</b> 🐟 Treats (always in stock), 🔮 Cat whisperer (see each cat's chance to move up for ${UPS.find(u=>u.id==='whisper').days} days; ⏳ next to the percent counts down the days left, then you can buy it again).</li>
  <li><b>Rooms.</b> Each training stage has its own house on the map (Room 1 to 7). When a cat goes to its stall it walks into its stage's room, and every cat at that stage shares that room's stalls. Tap a house to look inside; add a stall there for ${ROOMS.stallPrice} coins. Each stall in a room is room for one more cat in the academy.</li>
  <li><b>Dings.</b> A cat that finds every stall in its room taken lines up behind the door and waits its turn: first there, first in. A countdown shows over it: if no stall frees up for it in ${DING.countSec} seconds it gets a ding 🔔 (the dots by its name), and the countdown starts again. Gremlins sometimes try to cut to the front, and only get away with it some of the time. After ${DING.max} dings it drops back a stage. Dings come back whenever it changes stage.</li>
  <li><b>Giants.</b> A client's cat that misses its deadline comes back as a giant ${GIANT.backDays} day${GIANT.backDays===1?'':'s'} later. If more are waiting, every ${GIANT.everyDays} days one may stomp in (${Math.round(GIANT.chance*100)}% with one waiting, more with more). A giant comes through the front gate and walks slowly to a house: when it touches it, every stall in that house is gone. Tap it ${GIANT.shooTaps} times to shoo it away.</li>
  ${S.t3?`<li><b>Your first orphan.</b> When Corner or Panela reaches stage ${TUT3.kitsAt+1}, someone leaves ${TUT3.firstKits} kittens at the gate. They grow up into orphans; train one through all seven stages and keep it, and your first client comes. Once that client's cat graduates, clients line up and kittens keep coming.</li>`:`<li><b>Your first orphan.</b> The academy opens with Corner and Panela and one kitten someone drops off at the gate. The kitten grows up into an orphan; train it through all seven stages and decide to keep or release it. Only then do clients start lining up and people start leaving more kittens. Until then nobody texts you.</li>`}
  <li><b>Kittens.</b> Every ${KITTEN.everyDays} days someone walks up to the front gate to leave a kitten (they pay nothing). Tap them before they reach the gate to turn them away: ${KITTEN.turnAways} times in any ${KITTEN.perDays} days. Kittens play on the grass and grow up in ${KITTEN.growDays} days into orphans: no owner, no deadline, they train in the rooms like any cat. A cat on stage 1 that loses all its dings turns back into a kitten (a client's owner leaves).</li>
  <li><b>Attendants.</b> A graduated orphan can stay as an attendant or be released. The first one you keep is your Attendant Leader; tap the square at the bottom left of the academy to see one up close, with their profile (cats helped, rooms cleaned) in the cat card's place; tap it again for the next attendant. Attendants clean dirty rooms on their own: they walk over to each room to clean it. When one walks past a cat on the path, it may move that cat up ${ATTEND.stages} stages (each attendant at most once every ${ATTEND.coolDays} days). Tap an attendant in that list and the camera follows them. A released orphan comes back as a client with a little human to train. ${SWEEP_ON?'Attendants also sweep up litter on the path.':''}</li>
  <li><b>Chat mood.</b> Friendly chats make an owner smitten 😻: their cat gets spoiled and learns slower, but they pay a bonus at graduation and come back later with the same cat, who learns much faster the second time. Grumpy owners 😾 mean tough love: their cat learns faster.</li>
  <li><b>Dogs!</b> Once Corner and Panela are done, now and then someone in line has a dog dressed up as a cat. Look closely: floppy ears, a dog nose, a tongue. Take it and it chases your client cats (never Corner and Panela); each cat it catches loses ${DOG.stages} stages. It runs out after catching a few, or tap 👋 Shoo! ${DOG.shooTaps} times.</li>
  <li><b>Escapes:</b> from day ${ESCAPE.fromDay}, a client's cat may sneak out when nobody's watching. Tap 👆 Catch! before it reaches the door.</li>
  <li><b>Twins.</b> Two cats that look exactly alike? Their owners are generous and keep talking about a lost twin. Once you've seen <b>both</b> owners bring it up in chat, you can reunite them 💞.</li>
  <li><b>Graduate</b> a client's cat for the fee, a tip for every day early, and a star point; every ${CFG.starAt[0]} star points earn a star. Your own cats and orphans earn no star points. A missed deadline loses a point.</li>
  <li>${SWEEP_ON?'Click litter piles to sweep them. ':''}Lift the lid if someone leaves it down.</li>
  <li><b>Tutorial:</b> a new game teaches you as you play: Corner and Panela first, then orphans, your first client, the shop, dings, kittens and treat rushes, then giants. Each tip pops up when its moment comes (the days when a cat is running out of them, an escape as a cat slips out), and the HUD shows a little more as you go; treats come with your first client's cat. The game holds still while a tip is up. Skip tutorial opens everything at once; Reset game starts it again.</li></ul>
  <h3>Sound</h3>
  <label class="vol">Sound effects <input type="range" min="0" max="1" step="0.05" data-vol="sfx" value="${Audio_.settings.sfx}"></label>
  <label class="vol">Music <input type="range" min="0" max="1" step="0.05" data-vol="music" value="${Audio_.settings.music}"></label>
  <p class="fine">Progress saves in this browser. The game pauses when the tab is closed.</p>
  <button class="ghost" data-act="reset" id="resetBtn">${resetArm>Date.now()?'Click again to reset everything':'Reset game'}</button>`;}
let openModal=null;
/* every Reset button asks "are you sure?" first: the first tap arms it for 3 seconds */
function syncReset(){const armed=resetArm>Date.now();for(const b of document.querySelectorAll('.resetbtn,.resetlink')){b.classList.toggle('armed',armed);
  b.textContent=armed?(b.classList.contains('resetbtn')?'Sure?':'Tap again to reset everything'):(b.classList.contains('resetbtn')?'↺':'↺ Reset game');
  b.setAttribute('aria-label',armed?'Tap again to reset the whole game':'Reset game');}}
function syncMute(){const m=Audio_.settings.muted,b=$('mutebtn');b.textContent=m?'🔇':'🔊';b.setAttribute('aria-label',m?'Unmute sound':'Mute sound');}
document.addEventListener('input',e=>{const k=e.target.dataset&&e.target.dataset.vol;if(k){setVolume(k,+e.target.value);if(k==='sfx')playSound('purr');}});
function showModal(m){openModal=m;$('modalbody').innerHTML=modalHTML(m);$('modal').hidden=false;$('modal').querySelector('.close').focus();}
function closeModal(){openModal=null;$('modal').hidden=true;}

/* ===== NUMBERS THAT CHANGE EVERY TICK ===== */
/* the academy rating in the HUD: five drawn gold stars (the next one fills up as graduates come in)
   and how many more graduates the next star needs */
let starKey='';
function starBar(st){const el=$('stars');if(!el)return;
  const need=st<5?CFG.starAt[st]-S.rep:0,prev=st?CFG.starAt[st-1]:0,part=st<5?Math.max(0,Math.min(1,(S.rep-prev)/(CFG.starAt[st]-prev))):0,key=st+'|'+need+'|'+part;
  if(key===starKey)return;starKey=key;
  const icons=[1,2,3,4,5].map(k=>`<i class="hstar${k<=st?' on':''}">${STAR_SVG}${k===st+1&&part>0?`<span class="hfill" style="clip-path:inset(0 ${Math.round((1-part)*100)}% 0 0)">${STAR_SVG}</span>`:''}</i>`).join('');
  const msg=st>=5?'<span class="snext max">Top rating!</span>':`<span class="snext"><b>${need}</b><span class="mw"> more</span> <span class="lw">graduate${need>1?'s':''}</span><span class="sw">grad${need>1?'s':''}</span><span class="ts"> to star ${st+1}</span><span class="tsw"> for ★${st+1}</span></span>`;
  el.innerHTML=`<span class="hstars">${icons}</span>${msg}`;
  const t=`Academy rating: ${st} of 5 stars. `+(st>=5?'Top rating.':`${need} more graduate${need>1?'s':''} to star ${st+1}.`);el.title=t;el.setAttribute('aria-label',t);}
/* V2: the readiness pill from the demos. It comes with the Cat whisperer only (Phill, 2026-11-29) and follows the personality-bent readiness the player sees, not the real odds */
function readyPill(c){const r=readiness(c);const[cls,t]=r>SIGNS.eagerAbove?['hi','✨ Ready for Next Step!']:r>=SIGNS.tenseBelow?['mid','🤔 Getting there…']:['low','😿 Nervous'];return `<span class="rpill ${cls}">${t}</span>`;}
function live(){{const sc=selCatObj(),nc=!!(sc&&sc.orphan)||!t3show('chat'),nd=!hasClients()||!t3show('door'),nk=!t3show('cats'),cols=4-nc-nd-nk; // 3D tutorial: tabs appear as it goes
    document.querySelectorAll('.side>.tabs').forEach(t=>{if(t.classList.contains('nochat')!==nc)t.classList.toggle('nochat',nc);if(t.classList.contains('nodoor')!==nd)t.classList.toggle('nodoor',nd);if(t.classList.contains('nocats')!==nk)t.classList.toggle('nocats',nk);
      const g=cols<4?`repeat(${cols},minmax(0,1fr))`:'';if(t.dataset.cols!==g){t.dataset.cols=g;if(g)t.style.setProperty('grid-template-columns',g,'important');else t.style.removeProperty('grid-template-columns');}});
  if(nd&&$('side').dataset.tab==='door'||nk&&$('side').dataset.tab==='catlist')$('side').dataset.tab='cats';} // an orphan adult has no owner: no Chat button while one is selected (Phill 2026-12-02)
  for(const t of document.querySelectorAll('.backtimer')){const q=S.queue.find(x=>x.id===t.dataset.id);if(q&&q.backSec!=null)t.textContent=`⏳ ${q.backSec}s`;}const st=stars();
  /* coins landing in the bank ring the coin sound; during a ceremony the count waits until the reward lands */
  if(lastCoins===null)lastCoins=S.coins;
  if(!coinHold){if(S.coins>lastCoins)bankIn(S.coins-lastCoins);lastCoins=S.coins;}else if(S.coins<lastCoins)lastCoins=S.coins;
  $('day').textContent=S.day;$('treatcount').textContent=S.treats||0;$('clock').textContent=clockLabel(S.hour);$('coins').textContent=coinHold?Math.min(S.coins,lastCoins):S.coins;
  starBar(st);if(shownGrads===null)shownGrads=S.grads.length;$('gradcount').textContent=shownGrads;
  const sel=S.slots.find(s=>s.cat&&s.cat.id===selCat),c=sel&&sel.cat;
  if(c){const ce=$('dc');if(ce){const h=c.blocked?'🚽 Lid down':whisperOn()?`${readyPill(c)} <span class="odds"><span class="wp">🔮 ${Math.round(odds(c)*100)}%</span> · <span class="wd">⏳ ${plural(whisperLeft(),'day')}</span></span>`:'';if(ce.dataset.h!==h){ce.dataset.h=h;ce.innerHTML=h;}}
    const d=$('dd');if(d&&!c.tutorial){const h=ddHTML(c);if(d.dataset.h!==h){d.dataset.h=h;d.innerHTML=h;}d.classList.toggle('late',daysLeft(c)<=5);}
    const t=$('dt');if(t){const st=S.treats||0,empty=!st&&S.coins<CFG.treatCost;const lb=$('dtl');lb.className='tcost '+(st?'free':empty?'out':'paid');lb.textContent=st?`FREE · ${st} left`:empty?'Out of treats':`Costs ${CFG.treatCost} 🪙`;
      t.classList.toggle('empty',empty);t.setAttribute('aria-label',empty?'Give treat: no treats left and not enough coins':'Give treat');}
    const pe=$('portrait');if(pe){const r=c.graduating?1:c.blocked?0:readiness(c);pe.style.setProperty('--tail',(SIGNS.tailSlow-(SIGNS.tailSlow-SIGNS.tailFast)*r).toFixed(2)+'s');
      pe.classList.toggle('tense',r<SIGNS.tenseBelow);pe.classList.toggle('eager',r>SIGNS.eagerAbove);pe.classList.add('atstall');}}
  for(const el of document.querySelectorAll('[data-days],[data-odds]')){const id=el.dataset.days||el.dataset.odds,c=S.slots.map(s=>s.cat).find(x=>x&&x.id===id);if(!c)continue;
    if(el.dataset.odds)el.textContent=`🔮 ${Math.round(odds(c)*100)}%`;else if(!c.tutorial){const l=daysLeft(c);el.textContent=l<=0?'⏳ today!':`⏳ ${l}d`;el.classList.toggle('late',l<=5);}}
  UPS.forEach(u=>{const b=$('b-'+u.id),p=upPrice(u);if(b&&!u.soon&&!b.classList.contains('owned')&&p!=null)b.disabled=S.coins<p||u.id==='sweep'&&!messy();});
  $('ticker').textContent=S.log[0]||'';
  {const df=$('dayfill');if(df)df.style.width=Math.round(S.hour/24*100)+'%';const cb=$('chatbadge');if(cb){let n=0;for(const v of unread.values())n+=v;cb.hidden=!n;cb.textContent=n;}const lb=$('linebadge');if(lb){const q=S.queue.length;lb.hidden=!q;lb.textContent=q;}}
  if(openModal==='log')$('modalbody').innerHTML=modalHTML('log');
  placeRays();for(const w of walkers.values())mood(w);}

function bankIn(d){playSound('bank');const st=$('coins').closest('.stat');st.classList.remove('bank');void st.offsetWidth;st.classList.add('bank');
  if(visible(st))floatAt(st,`+${d} 🪙${bankWhy?' '+bankWhy:''}`,true);bankWhy='';}
function popStat(el,text){el.classList.remove('gift');void el.offsetWidth;el.classList.add('gift');if(text&&visible(el))floatAt(el,text,true);}

/* ===== FLOATING TEXT OVER STALLS ===== */
function playFX(){while(FX.length){const f=FX.shift(),el=document.createElement('span');
  el.className='float'+(f.bad?' bad':'');el.textContent=f.text;el.style.left=(geo().left[f.slot]+geo().w/2)+'%';
  $('fx').appendChild(el);setTimeout(()=>el.remove(),1400);}}

/* ===== ACADEMY FLOOR: furniture + walkable grid ===== */
const GRID={c:56,r:40};let blockedCells=null,walkMaxY=70,gridCap=null;
function floorAspect(){const f=$('floor');return f&&f.clientHeight?f.clientWidth/f.clientHeight:1.75;}
/* the scene's measurements in px from the academy's size: backdrop height, wall top, wall base, where the floor starts */
function sceneM(){const y=document.querySelector('.yard'),W=y.clientWidth||1,H=y.clientHeight||1,img=W*SCENE.img[1]/SCENE.img[0];
  const cap=img*SCENE.cap/SCENE.img[1],base=img*SCENE.base/SCENE.img[1],top=base-H*.012;return{W,H,img,cap,base,top,fh:H-top};}
/* lay the scene out: the floor starts at the wall base; clients stand behind the wall with their heads (and half their cat) showing */
function sceneLayout(){const m=sceneM(),y=document.querySelector('.yard'),cli=Math.min(m.H*SCENE.clientH,(m.cap-6)/.64);
  y.style.setProperty('--cap',m.cap+'px');y.style.setProperty('--imgh',m.img+'px');y.style.setProperty('--floortop',m.top+'px');
  y.style.setProperty('--clih',Math.max(40,cli)+'px');y.style.setProperty('--catw',(m.H*SCENE.catW).toFixed(1)+'px');}
/* furniture position in % of the floor from its scene units */
function propBox(f,m){m=m||sceneM();const fy=v=>(m.base+v*m.H-m.top)/m.fh*100;return{x:f.x,y:fy(f.top),h:f.h*m.H/m.fh*100};}
function renderDecor(){const m=sceneM(),f=$('floor'),sh=(f?f.clientWidth:m.W)*geo().w/100;
  $('decor').innerHTML=`<div class="fence" style="bottom:calc(1.5% + ${(sh*.08).toFixed(1)}px);height:${(sh*.70).toFixed(1)}px"></div>`+ACADEMY.map(f=>{const b=propBox(f,m);
  return `<img class="furn" src="img/scene/${f.img}.webp" alt="" style="left:${b.x}%;top:${b.y}%;height:${b.h}%;z-index:${2+Math.min(3,Math.round((b.y+b.h)/40))}">`;}).join('');}
/* rebuild which grid cells cats can stand in (furniture, walls and the stall row are off limits). Cats walk right up to the fence
   (it hides their lower half there) and hop over it onto their litter box */
function stallH(){return geo().w*floorAspect();} // stall square height, % of the floor
function buildGrid(){const sh=stallH(),stallTop=100-1.5-sh;walkMaxY=Math.max(30,stallTop+sh*.66);
  const m=sceneM(),pad={x:1.2,y:1.6},obs=ACADEMY.filter(f=>f.foot).map(f=>{const fy=v=>(m.base+v*m.H-m.top)/m.fh*100;return{x:f.foot.x,w:f.foot.w,y:fy(f.foot.top),h:f.foot.h*m.H/m.fh*100};});
  blockedCells=new Uint8Array(GRID.c*GRID.r);
  for(let j=0;j<GRID.r;j++)for(let i=0;i<GRID.c;i++){const x=(i+.5)*100/GRID.c,y=(j+.5)*100/GRID.r;
    let b=x<3||x>97||y<3||y>walkMaxY;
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
let lastNarrow=null;
new ResizeObserver(()=>sceneLayout()).observe(document.querySelector('.yard'));
new ResizeObserver(()=>{const nf=narrowFloor();if(nf!==lastNarrow){lastNarrow=nf;lastKey='';if(S)render();}
  renderDecor();buildGrid();for(const w of walkers.values()){if(w.mode==='escape'||w.mode==='leave')w.path=exitPath(w);else if(w.mode==='feast'&&feast)w.path=findPath(w.x,w.y,feast.cx,feast.cy);
    else if(!w.mode&&!w.wait)newTarget(w,w.slot,w.blocked);}}).observe($('floor'));
/* ===== PHONES: the academy is a bigger map you swipe around ===== */
const yardWrap=()=>document.querySelector('.yardwrap');
const pannable=()=>{const y=yardWrap();return y&&(y.scrollWidth>y.clientWidth+1||y.scrollHeight>y.clientHeight+1);};
/* center the view on a floor point (x,y in % of the floor) */
function panTo(x,y,smooth){if(!pannable()||camLock)return;const yw=yardWrap(),fr=$('floor').getBoundingClientRect(),wr=yw.getBoundingClientRect();
  yw.scrollTo({left:yw.scrollLeft+fr.left+fr.width*x/100-(wr.left+wr.width/2),top:yw.scrollTop+fr.top+fr.height*y/100-(wr.top+wr.height/2),behavior:smooth&&!reduce?'smooth':'auto'});}
/* on phones the alerts and owner texts sit over the visible part of the academy, not somewhere on the big floor */
function placeOverlays(){const host=document.querySelector(panView.matches?'.stage':'.yard');for(const id of['alerts','camtag']){const el=$(id);if(el.parentElement!==host)host.appendChild(el);}}
book.addEventListener('change',()=>{lastKey='';render();});
stacked.addEventListener('change',()=>{placeOverlays();lastKey='';render();setTimeout(()=>panTo(40,-20,false),50);});
panView.addEventListener('change',()=>{placeOverlays();lastKey='';render();setTimeout(()=>panTo(40,-20,false),50);});placeOverlays();

/* floor litter spots (saved as 22–58) land on the open courtyard floor, between the wall base and the fence */
const messY=y=>{const sh=stallH(),fence=100-1.5-sh+sh*.22;return 8+Math.min(1,Math.max(0,(y-22)/36))*Math.max(10,fence-18);};
/* ===== WANDERING CATS ===== */
/* ready cats choose their own stall more often and linger there; everyone walks around the furniture */
function stallSpot(i){const g=geo();return{x:g.left[i]+g.w/2+rand(-2,2),y:walkMaxY-rand(.5,2.5)};}
/* after a turn on its litter box a cat always takes a walk around the academy (somewhere well away) before it may go back */
function wanderPoint(w){let best=null,bd=-1;for(let k=0;k<8;k++){const p=randomFreePoint(),d=Math.abs(p.x-w.x)+Math.abs(p.y-w.y)*.6;if(d>bd){bd=d;best=p;}if(d>30)break;}return best;}
/* 3D (Phill 2026-12-03): ready cats also linger around their NEXT stage (NEXT_LINGER): the floor spot that lies on the path at the
   next house's door (stage 7: the end of the path by the arch out). Never twice in a row, so the cat still roams in between */
function nextSpot(w){const c=catOfW(w),g3=window.__g3d;if(!c||!g3||!g3.HOUSE_S)return randomFreePoint();
  const st=c.stage|0,s=st>=6?1:g3.HOUSE_S[st+2];const[i,j]=nearestFree(...cellOf(3+94*s,walkMaxY*.06));return cellPt(i,j);}
const nextTime=w=>rand(NEXT_LINGER.sec[0],NEXT_LINGER.sec[1])+(w.r||0)*NEXT_LINGER.linger;
function newTarget(w,i,force){const g=geo(),r=w.r||0,wasBox=w.toStall&&!force,wasNext=w.toNext;
  w.toStall=!!force||(!wasBox&&Math.random()<SIGNS.stallMin+(SIGNS.stallMax-SIGNS.stallMin)*r&&g.left[i]!=null);
  w.toNext=!w.toStall&&!force&&!wasNext&&Math.random()<NEXT_LINGER.min+(NEXT_LINGER.max-NEXT_LINGER.min)*r;
  {const c=catOfW(w);w.cutTry=w.toStall&&!force&&!!c&&c.pers==='gremlin'&&Math.random()<QUEUE.cutChance;} // only Gremlins try to skip the line (Phill 2026-12-03)
  const t=w.toStall?stallSpot(i):w.toNext?nextSpot(w):wasBox?wanderPoint(w):randomFreePoint();w.path=findPath(w.x,w.y,t.x,t.y);}
function mood(w){const c=S.slots[w.slot]&&S.slots[w.slot].cat;if(!c||c.id!==w.id)return;const r=c.graduating?1:c.blocked?0:readiness(c);w.r=r;
  w.el.style.setProperty('--tail',(SIGNS.tailSlow-(SIGNS.tailSlow-SIGNS.tailFast)*r).toFixed(2)+'s');
  w.el.classList.toggle('tense',r<SIGNS.tenseBelow);w.el.classList.toggle('eager',r>SIGNS.eagerAbove);
  if(reduce){const near=r>.5;if(near!==w.near){w.near=near;const p=near?stallSpot(w.slot):randomFreePoint();w.x=p.x;w.y=p.y;place(w);}}}
const WALK_OUT=new Set(); // cats that walk out the door with no pickup message (ran away, owner picked up a graduate)
function syncWalkers(){if(!blockedCells)buildGrid();const ids=new Set();
  S.slots.forEach((sl,i)=>{const c=sl.cat;if(!c)return;ids.add(c.id);let w=walkers.get(c.id);
    if(!w){const el=document.createElement('button');el.className='walker';el.dataset.act='select';el.dataset.id=c.id;
      el.setAttribute('aria-label',c.name);el.innerHTML=walkerArt(c);
      const fromDoor=arriving.has(c.id);arriving.delete(c.id);const p=fromDoor?ENTRY:randomFreePoint();
      w={id:c.id,el,x:p.x,y:p.y,wait:fromDoor?0:rand(0,2),face:1,blocked:c.blocked,path:[]};
      w.slot=i;mood(w);newTarget(w,i,c.blocked);$('cats').appendChild(el);walkers.set(c.id,w);}
    if(w.blocked!==c.blocked){w.blocked=c.blocked;w.el.innerHTML=walkerArt(c);if(c.blocked){stopEscape(w);endUse(w);newTarget(w,i,true);}}
    w.slot=i;mood(w);w.el.classList.toggle('sel',selCat===c.id);w.el.classList.toggle('twin',canReunite(c));w.el.classList.toggle('twinglow',twinGlow(c));place(w);});
  for(const[id,w]of walkers)if(!ids.has(id)){if(w.mode==='leave')continue;if(w.cta){w.cta.remove();w.cta=null;}if(w.dem){w.dem.remove();w.dem=null;}dingStop(w);endUse(w);const el=w.el;
    /* the owner came for their cat: it walks out the door with them instead of vanishing */
    if((GONE.some(g=>g.id===id)||WALK_OUT.delete(id))&&!reduce&&el.style.visibility!=='hidden'){w.mode='leave';w.wait=0;w.path=exitPath(w);el.classList.remove('sel','twin');el.classList.add('going');continue;}
    walkers.delete(id);if(el.style.visibility==='hidden'){el.remove();continue;}el.classList.add('leave');setTimeout(()=>el.remove(),reduce?0:600);}}
/* depth: a cat at the back wall is SCENE.backSize big, full size from the middle of the floor forward; on a litter box smaller */
const depthOf=y=>SCENE.backSize+(1-SCENE.backSize)*Math.min(1,Math.max(0,y/(walkMaxY*.45)));
function place(w){w.el.style.left=w.x+'%';w.el.style.top=w.y+'%';w.el.style.setProperty('--face',w.face);
  w.el.style.setProperty('--d',(w.onBox?SCENE.boxSize:depthOf(w.y)).toFixed(3));w.el.classList.toggle('onbox',!!w.onBox);w.el.style.zIndex=w.onBox?120:Math.round(w.y)+10;}
/* hop over the fence onto its own litter box / toilet, and back down to the floor */
function boxSpot(w){const g=geo(),i=w.slot,c=catOfW(w),at=c&&litterSpot(c);if(!at||g.left[i]==null)return null;const sh=stallH();
  return{x:g.left[i]+g.w*at[0]/120,y:100-1.5-sh*(1-at[1]/120)};}
/* 3D rooms: every stall in the cat's stage room is taken by another cat on its box (S.rooms; Phill, 2026-12-01) */
function roomFull(w){const c=catOfW(w);if(!c||!S.rooms)return false;const n=S.rooms[c.stage]||0;let used=0;
  for(const o of walkers.values()){if(o===w||!o.onBox)continue;const oc=catOfW(o);if(oc&&oc.stage===c.stage)used++;}return used>=n;}
/* the room is full: the cat waits in line with a countdown over it (DING.countSec); if no stall frees up for it before the count runs out
   it gets a ding (3 dings and it drops a stage), and the count starts again. Before tutorial phase 4 there are no dings: it just waits its turn */
function dingStart(w){if(!t3cl()||w.dingLeft!=null)return;w.dingLeft=DING.countSec;
  const b=document.createElement('span');b.className='dingcount';b.setAttribute('aria-hidden','true');$('cats').appendChild(b);w.dct=b;
  b.style.left=w.x+'%';b.style.top=w.y+'%';b.style.setProperty('--lift',(w.el.offsetHeight+6)+'px');dingShow(w);dingWarn(w);}
/* the tutorial explains a ding while the first countdown runs, and warns before a stage-1 client cat's last ding turns it into a kitten */
function dingWarn(w){const c=catOfW(w);if(!c||typeof t3Event!=='function')return;t3Event('ding',c,{id:w.id});
  if(c.stage===0&&!c.tutorial&&dingsLeft(c)===1)t3Event('kitten',c,{id:w.id});}
function dingShow(w){const b=w.dct;if(!b)return;const n=Math.max(1,Math.ceil(w.dingLeft));if(b.dataset.n!==String(n)){b.dataset.n=n;b.textContent='⏳ '+n;}
  b.style.zIndex=Math.max(135,Math.round(w.y)+60);}
function dingStop(w){w.dingLeft=null;if(w.dct){w.dct.remove();w.dct=null;}}
function dingTick(w,dt){if(w.dingLeft==null){if(roomFull(w))dingStart(w);return;} // a stall it was waiting behind got taken: the count starts now
  w.dingLeft-=dt;if(w.dingLeft>0){dingShow(w);return;}
  w.dingLeft=DING.countSec;dingShow(w);denyRoom(w);if(w.dingLeft!=null)dingWarn(w);}
function denyRoom(w){const c=catOfW(w);if(!c)return;
  w.denied=true;w.el.classList.add('denied');
  const r=dingCat(c);playSound('roomfull');
  if(r==='kitten'){leaveLine(w);floatAt(w.el,`🐣 Room full! ${c.name} is a kitten again`,false);
    if(!c.tutorial&&!c.orphan)setTimeout(()=>notify(c,pick(TUT3.angry).replaceAll('{name}',c.name),true,'complaint'),900); // the owner is appalled (Phill)
    lastKey='';render();return;}
  if(r==='back')leaveLine(w);
  floatAt(w.el,r==='back'?`🔔 Room full! Back to ${STAGES[c.stage].toLowerCase()}`:`🔔 Room full! ${plural(dingsLeft(c),'ding')} left`,false);
  lastKey='';render();}
const useTime=w=>rand(STALL_USE.useSec[0],STALL_USE.useSec[1])+(w.r||0)*SIGNS.stallLinger; // 3D: longer on the stall (Phill 2026-12-02)
function leaveLine(w){w.queued=null;w.qT=0;dingStop(w);if(w.denied){w.denied=false;w.el.classList.remove('denied');}}
function lineSpot(w){let k=0;for(const o of walkers.values())if(o!==w&&o.queued===w.queued&&o.qT<w.qT)k++;return k;} // 0 = first in line
/* 3D (Phill 2026-12-03): cats wait their turn. A cat on its way to its stall first walks to its room's door (or the back of the line)
   in the 3D yard; only then does the stall check run (arriveStall), so the line is in the order the cats really got there.
   at3d: true = the 3D cat is at its spot, false = still walking, undefined = no 3D (the check runs at once) */
const at3d=w=>{const g=window.__g3d;return g&&g.atLine?g.atLine(w.id):undefined;};
const lineReady=w=>reduce||at3d(w)!==false||performance.now()-w.approach>QUEUE.approachSec*1000;
function lineLen(st,me){let n=0;for(const o of walkers.values())if(o!==me&&o.queued===st)n++;return n;}
function frontQT(st){let m=Infinity;for(const o of walkers.values())if(o.queued===st&&o.qT<m)m=o.qT;return m;}
function arriveStall(w){const c=catOfW(w);w.approach=0;w.el.classList.add('atstall');w.wait=useTime(w);
  const st=c.stage|0,ahead=lineLen(st,w),cut=!!w.cutTry&&ahead>0;w.cutTry=false;
  if(roomFull(w)||ahead>0){ // nobody jumps the queue: a free stall goes to the first in line, newcomers join at the back
    const fq=frontQT(st),full=roomFull(w);
    w.queued=st;w.qT=performance.now();w.wait=0;if(full)dingStart(w); // a full room: it lines up and the ding countdown starts
    if(cut&&w.queued!=null){const won=Math.random()<QUEUE.cutWin;if(won)w.qT=fq-1; // a Gremlin's try: squeezes in at the front, or is sent to the back
      floatAt(w.el,won?'😼 Cut in line!':'😾 No cutting! Back of the line',won);playSound(won?'linecut':'linecaught');
      if(!won){w.el.classList.remove('scared');void w.el.offsetWidth;w.el.classList.add('scared');setTimeout(()=>w.el.classList.remove('scared'),900);}}}
  else{hopUp(w);startUse(w);}
  newTarget(w,w.slot);}
/* a cat waiting in line: first in line takes the next free stall; anything that pulls it away (stage change, treat rush, lid, nap) takes it out of line */
function lineTick(w,dt){const c=catOfW(w);
  if(!c||(c.stage|0)!==w.queued||w.mode||w.blocked||c.graduating||napping(c)||celebrating.has(w.id)){leaveLine(w);return false;}
  if(lineSpot(w)>0||roomFull(w)){dingTick(w,dt||0);return true;}
  leaveLine(w);w.el.classList.add('atstall');w.wait=useTime(w);hopUp(w);startUse(w);newTarget(w,w.slot);return true;}
function hopUp(w){const p=boxSpot(w);if(!p)return;w.stallNo=freeStallNo(w);w.spot={x:w.x,y:w.y};w.x=p.x;w.y=p.y;w.onBox=true;hopFx(w);place(w);}
function freeStallNo(w){const c=catOfW(w),used=new Set();if(c)for(const o of walkers.values()){if(o!==w&&o.onBox){const oc=catOfW(o);if(oc&&oc.stage===c.stage)used.add(o.stallNo);}}
  let k=0;while(used.has(k))k++;return k;}
function hopDown(w){if(!w.onBox)return;w.onBox=false;if(w.spot){w.x=w.spot.x;w.y=w.spot.y;}w.spot=null;hopFx(w);place(w);}
function hopFx(w){if(reduce)return;w.el.classList.remove('hop');void w.el.offsetWidth;w.el.classList.add('hop');}
let last=performance.now();
let frozenAt=0; // a tutorial card is up: everything on the floor holds still (the music keeps going)
function frame(now){const dt=Math.min(.1,(now-last)/1000);last=now;const A=floorAspect();
  if(typeof tutPause==='function'&&tutPause()){if(!frozenAt)frozenAt=Date.now();updateCamera(dt);requestAnimationFrame(frame);return;}
  if(frozenAt){const p=Date.now()-frozenAt;frozenAt=0;unfreeze(p);}
  /* treat rush: cats waiting in the circle for a treat run out of patience */
  if(!document.hidden)for(const w of walkers.values())if(w.mode==='demand'&&Date.now()>w.demandUntil)tantrum(w);
  if(!reduce&&!document.hidden)for(const w of walkers.values()){
    if(w.use&&(w.mode||w.blocked||celebrating.has(w.id)))endUse(w); // pulled away (treat rush, escape, lid, ceremony): no result
    if(celebrating.has(w.id)||w.mode==='demand')continue;
    {const c=catOfW(w),nap=!!c&&!w.mode&&(napping(c)||!!c.stayAsk||!!c.orphanAsk);if(w.nap!==nap){w.nap=nap;w.el.classList.toggle('napping',nap&&napping(c));}if(nap){if(w.use)endUse(w);w.approach=0;continue;}}
    if(!w.approach&&w.toStall&&!w.blocked&&!w.mode&&w.path&&w.path.length&&at3d(w)===true){w.path=[];w.approach=performance.now();} // the 3D cat got to the line first
    if(w.approach){if(w.mode||w.blocked||!w.toStall||!catOfW(w))w.approach=0;else{if(lineReady(w))arriveStall(w);continue;}}
    if(w.queued!=null&&lineTick(w,dt))continue;
    if(w.wait>0){w.wait-=dt;if(w.use)useBar(w);continue;}
    if(w.use)useDone(w);
    if(w.onBox)hopDown(w);
    if(w.denied){w.denied=false;w.el.classList.remove('denied');}
    const t=w.path&&w.path[0];
    if(!t){if(w.mode==='escape')escaped(w);else if(w.mode==='leave'){w.el.remove();walkers.delete(w.id);}else if(w.mode==='feast')arriveFeast(w);else if(!w.blocked)newTarget(w,w.slot);continue;}
    const dx=t.x-w.x,dy=(t.y-w.y)/A*1.75*0.57,dist=Math.hypot(dx,dy),stepLen=CFG.walkSpeed*dt*(w.mode==='escape'?(w.escSpeed||1):w.mode==='feast'||w.fast?TREAT_RUSH.speed:1);
    if(dist<=stepLen){w.x=t.x;w.y=t.y;w.path.shift();
      if(!w.path.length&&!w.mode){w.fast=false;
        if(w.toStall&&!w.blocked){w.approach=performance.now();w.wait=0;w.atNext=false;w.el.classList.remove('atnext');} // 3D: the stall check waits for the cat to reach the line (arriveStall)
        else{const atStall=w.toStall||w.blocked,atNext=!atStall&&!!w.toNext;w.el.classList.toggle('atstall',atStall);
        w.atNext=atNext;w.el.classList.toggle('atnext',atNext); // 3D: waiting by the next stage's door
        w.wait=atStall?useTime(w):atNext?nextTime(w):rand(1,3.5)*(1-.5*w.r);
        if(!w.blocked)newTarget(w,w.slot);}}}
    else{if(w.el.classList.contains('atstall'))w.el.classList.remove('atstall');if(w.atNext){w.atNext=false;w.el.classList.remove('atnext');}const f=stepLen/dist;w.x+=dx*f;w.y+=(t.y-w.y)*f;if(Math.abs(dx)>.3)w.face=dx<0?-1:1;}
    place(w);if(w.cta)placeCta(w);if(w.mode==='feast'&&inZone(w))arriveFeast(w);}
  if(!document.hidden&&dogs.length)dogsStep(dt);
  if(feast&&(!walkers.has(feast.id)||![...walkers.values()].some(w=>w.mode==='feast')||Date.now()-feast.t0>TREAT_RUSH.holdSec*1000))endFeast();
  updateCamera(dt);
  requestAnimationFrame(frame);}
/* ===== DOG IN A CAT COSTUME: it runs in the door and chases the nearest cat; every cat it reaches loses stages and bolts.
   After catching DOG.scareMin–scareMax cats (or giving up) it runs out the door. Tapping Shoo! (or the dog) DOG.shooTaps times
   chases it out early; each tap stops it for a moment ===== */
const dogs=[];
function letDogIn(o){const el=document.createElement('button');el.className='walker dog';el.dataset.act='dogshoo';el.dataset.id=o.id;
  el.setAttribute('aria-label',`${o.name} is a dog! Tap to shoo it`);el.innerHTML=walkerArt(o);$('cats').appendChild(el);
  const b=document.createElement('button');b.className='catchme dogshoo';b.dataset.act='dogshoo';b.dataset.id=o.id;$('cats').appendChild(b);
  const lo=Math.min(DOG.scareMin,DOG.scareMax),hi=Math.max(DOG.scareMin,DOG.scareMax);
  const d={o,el,btn:b,x:ENTRY.x,y:ENTRY.y,face:1,path:[],target:null,hit:new Set(),scared:0,need:lo+Math.floor(Math.random()*(hi-lo+1)),
    shoos:DOG.shooTaps,mode:'chase',repath:0,wait:.6,t0:Date.now()};
  dogs.push(d);dogBtn(d);placeDog(d);playSound('woof');setTimeout(()=>floatAt(el,'🐶 Woof!',false),150);panTo(ENTRY.x+20,ENTRY.y+22,true);render();if(typeof tutWatch==='function')tutWatch();}
function dogBtn(d){if(!d.btn)return;d.btn.innerHTML=`👋 Shoo!<b>${d.shoos}</b>`;d.btn.setAttribute('aria-label',`Shoo ${d.o.name} the dog: ${d.shoos} more tap${d.shoos>1?'s':''}`);}
function placeDog(d){d.el.style.left=d.x+'%';d.el.style.top=d.y+'%';d.el.style.setProperty('--face',d.face);d.el.style.setProperty('--d',depthOf(d.y).toFixed(3));d.el.style.zIndex=Math.round(d.y)+12;
  if(d.btn){d.btn.style.left=d.x+'%';d.btn.style.top=d.y+'%';d.btn.style.setProperty('--lift',d.el.offsetHeight+'px');d.btn.style.zIndex=Math.max(132,Math.round(d.y)+62);}}
/* cats it can still chase: client cats on the floor (never Corner and Panela), not graduating or slipping out, not caught by this dog yet */
function dogPrey(d,w){const c=catOfW(w);return !!c&&!c.tutorial&&!c.graduating&&!d.hit.has(w.id)&&!celebrating.has(w.id)&&w.mode!=='escape'&&w.mode!=='leave'&&w.el.isConnected&&w.el.style.visibility!=='hidden';}
function nearestPrey(d){let best=null,bd=1e9;const A=floorAspect();for(const w of walkers.values())if(dogPrey(d,w)){const k=Math.hypot(w.x-d.x,(w.y-d.y)/A);if(k<bd){bd=k;best=w;}}return best;}
function dogCatch(d,w){const lost=dogScare(w.id);d.hit.add(w.id);d.scared++;d.target=null;d.path=[];d.wait=DOG.pauseSec;if(lost)playThen('dogcatch','back');else playSound('dogcatch'); // the dog's catch sound; if the cat lost stages, its slip-back sound plays when the dog's ends (Phill, 2026-11-29)
  floatAt(w.el,lost?`😱 −${lost} stage${lost>1?'s':''}`:'😱 Eek!',false);
  /* the cat bolts to the far side of the room */
  if(w.mode==='feast'||w.mode==='demand')clearDemand(w);endUse(w);w.wait=0;w.fast=true;w.toStall=false;
  let far=null,fd=-1;for(let k=0;k<12;k++){const p=randomFreePoint(),q=Math.hypot(p.x-d.x,p.y-d.y);if(q>fd){fd=q;far=p;}}if(far&&!reduce)w.path=findPath(w.x,w.y,far.x,far.y);
  w.el.classList.remove('scared');void w.el.offsetWidth;w.el.classList.add('scared');setTimeout(()=>w.el.classList.remove('scared'),900);
  if(d.scared>=d.need)dogLeave(d,false);lastKey='';render();}
function dogLeave(d,shooed){if(d.mode==='leave')return;d.mode='leave';d.wait=shooed?.15:DOG.pauseSec;d.path=reduce?[]:exitPath(d);if(d.btn){d.btn.remove();d.btn=null;}
  d.el.classList.add('fleeing');d.el.setAttribute('aria-label',`${d.o.name} the dog is leaving`);
  log(shooed?`👋 You shooed ${d.o.name} the dog out the door${d.scared?` (it caught ${d.scared} cat${d.scared>1?'s':''} first)`:''}.`:d.scared?`🐶 ${d.o.name} the dog ran out the door after catching ${d.scared} cat${d.scared===1?'':'s'}.`:`🐶 ${d.o.name} the dog couldn't catch anyone and ran out the door.`);save();
  if(shooed)floatAt(d.el,'👋 Shoo!',true);}
function dogGone(d){d.el.remove();if(d.btn)d.btn.remove();const k=dogs.indexOf(d);if(k>=0)dogs.splice(k,1);}
function shooDog(id){const d=dogs.find(x=>x.o.id===id);if(!d||d.mode!=='chase')return;d.shoos--;d.wait=Math.max(d.wait,DOG.flinchSec);
  d.el.classList.remove('flinch');void d.el.offsetWidth;d.el.classList.add('flinch');
  if(d.shoos<=0)dogLeave(d,true);else{dogBtn(d);floatAt(d.el,`👋 ${d.shoos} more`,true);}}
function dogsStep(dt){const A=floorAspect();for(const d of [...dogs]){
  if(d.wait>0){d.wait-=dt;continue;}
  if(d.mode==='chase'&&Date.now()-d.t0>DOG.giveUpSec*1000){dogLeave(d,false);continue;}
  /* reduced motion: no running around; it pops up next to a cat, catches it, then leaves */
  if(reduce){if(d.mode==='leave'){dogGone(d);continue;}const w=nearestPrey(d);if(!w){dogLeave(d,false);continue;}
    d.x=w.x+3;d.y=w.y;placeDog(d);dogCatch(d,w);if(d.mode==='chase')d.wait=DOG.reduceGapSec;continue;}
  if(d.mode==='chase'){let w=d.target&&walkers.get(d.target);if(!w||!dogPrey(d,w)){w=nearestPrey(d);d.target=w&&w.id;d.repath=0;}
    if(!w){dogLeave(d,false);continue;}
    if(Math.hypot(w.x-d.x,(w.y-d.y)/A)<DOG.reach){dogCatch(d,w);continue;}
    d.repath-=dt;if(d.repath<=0||!d.path.length){d.path=findPath(d.x,d.y,w.x,w.y);d.repath=.35;}}
  const t=d.path[0];if(!t){if(d.mode==='leave')dogGone(d);continue;}
  const dx=t.x-d.x,dy=(t.y-d.y)/A*1.75*0.57,dist=Math.hypot(dx,dy),step=CFG.walkSpeed*dt*(d.mode==='leave'?DOG.runSpeed:DOG.speed);
  if(dist<=step){d.x=t.x;d.y=t.y;d.path.shift();}else{const f=step/dist;d.x+=dx*f;d.y+=(t.y-d.y)*f;if(Math.abs(dx)>.3)d.face=dx<0?-1:1;}
  placeDog(d);}}

/* ===== LITTER: a cat lingering at its own stall is using the litter. A bar over its head fills for as long as it stays;
   when it fills, the cat gains a little confidence and a pop-up shows how much (bent by personality; the real odds too with the
   Cat whisperer). Nobody uses the litter while it's tracked all over the floor */
function startUse(w){const c=catOfW(w);if(!c||c.graduating||w.wait<=0||S.event&&S.event.type==='litter')return;endUse(w);
  const b=document.createElement('div');b.className='usebar';b.setAttribute('aria-hidden','true');b.innerHTML='<i></i>';$('cats').appendChild(b);
  w.use={dur:w.wait,bar:b};b.style.left=w.x+'%';b.style.top=w.y+'%';b.style.setProperty('--lift',(w.el.offsetHeight+4)+'px');b.style.zIndex=Math.max(125,Math.round(w.y)+55);}
function useBar(w){const u=w.use;u.bar.firstChild.style.transform=`scaleX(${Math.min(1,1-w.wait/u.dur).toFixed(3)})`;}
function endUse(w){if(!w.use)return;w.use.bar.remove();w.use=null;}
function useDone(w){endUse(w);const c=catOfW(w);if(!c||c.graduating)return;let together=0;walkers.forEach(o=>{if(o!==w&&o.use){const oc=catOfW(o);if(oc&&!oc.human&&(oc.stage|0)===(c.stage|0))together++;}}); // other cats on this room's stalls right now
  const r=litterDone(c.id,together);if(!r)return;mood(w);
  floatAt(w.el,`💪 +${r.shown} confidence${whisperOn()?` · 🔮 ${Math.round(odds(c)*100)}%`:''}`,true);playSound('litterdone');lastKey='';render();
  /* the profile's Advance button glows for a moment: a good time to try (the odds are the same as ever) */
  if(selCat===c.id){const i=S.slots.findIndex(s=>s.cat===c),b=document.querySelector(`.advance[data-act="adv"][data-i="${i}"]`);
    if(b){b.classList.remove('ripe');void b.offsetWidth;b.classList.add('ripe');clearTimeout(b._ripe);b._ripe=setTimeout(()=>b.classList.remove('ripe'),LITTER.hintSec*1000);}}}

/* ===== CAMERA LOCK: follow one cat around the academy =====
   the swipeable view glides after it. Where the whole academy fits on screen there's nothing to follow, so the lock is off */
function camTarget(){if(!camLock||reuniting||camHold)return null;const w=walkers.get(camLock);return w&&w.el.isConnected&&w.el.style.visibility!=='hidden'?w:null;}
function camOut(){cam.z=1;$('cam').style.transform='';document.querySelector('.yard').classList.remove('zoomed');} // snap back to the full view
function updateCamera(dt){if(cam.z!==1||$('cam').style.transform)camOut();const w=camTarget();if(!w||!pannable())return;
  const k=reduce?1:Math.min(1,dt*CFG.camEase),yw=yardWrap(),r=w.el.getBoundingClientRect(),wr=yw.getBoundingClientRect();
  const dx=r.left+r.width/2-(wr.left+wr.width/2),dy=r.top+r.height/2-(wr.top+wr.height/2);if(Math.abs(dx)>.5||Math.abs(dy)>.5){yw.scrollLeft+=dx*k;yw.scrollTop+=dy*k;}}
const camAvail=()=>panView.matches; // the whole academy fits on bigger screens: no camera lock needed
function setCamLock(id){camLock=id||null;if(camLock&&stacked.matches)$('side').dataset.tab='cats';lastKey='';render();}
/* looking around yourself (dragging the phone view, scrolling the wheel) lets go of the camera */
(()=>{const yw=yardWrap();let t0=null;const off=()=>{if(camLock)setCamLock(null);};
  yw.addEventListener('wheel',off,{passive:true});
  yw.addEventListener('touchstart',e=>{const t=e.touches[0];t0=t&&[t.clientX,t.clientY];},{passive:true});
  yw.addEventListener('touchmove',e=>{const t=e.touches[0];if(t0&&t&&Math.hypot(t.clientX-t0[0],t.clientY-t0[1])>12){t0=null;off();}},{passive:true});})();
requestAnimationFrame(frame);
narrow.addEventListener('change',()=>{lastKey='';buildGrid();render();});

/* ===== ESCAPES: nobody tapping for a while and client cats sneak out the IN door. Tap one (or its Catch! sign) to keep it ===== */
let lastActive=Date.now(),nextEscape=0;
['pointerdown','keydown','wheel','touchstart'].forEach(ev=>addEventListener(ev,()=>{lastActive=Date.now();},{capture:true,passive:true}));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)lastActive=Date.now();}); // coming back to the tab isn't "away"
/* the card closed: push every running timer back by how long it was up, so nothing jumps ahead */
function unfreeze(p){if(feast)feast.t0+=p;for(const w of walkers.values())if(w.demandUntil)w.demandUntil+=p;for(const d of dogs)d.t0+=p;
  if(nextEscape)nextEscape+=p;lastActive=Date.now();}
/* to the door, then straight up through it into the street */
function exitPath(w){return findPath(w.x,w.y,ENTRY.x,ENTRY.y).concat([{x:ENTRY.x,y:1.5},{x:ENTRY.x,y:-9}]);}
function maybeEscape(){const now=Date.now();
  if(document.hidden||frozenAt||openModal||reuniting||!tutAt(4)||!t3cl()||S.day<ESCAPE.fromDay||now-lastActive<ESCAPE.idleSec*1000||now<nextEscape)return;
  const pool=[...walkers.values()].filter(w=>{const c=S.slots[w.slot]&&S.slots[w.slot].cat;
    return c&&c.id===w.id&&!c.tutorial&&!c.graduating&&!c.blocked&&!napping(c)&&!c.stayAsk&&!w.mode&&!celebrating.has(w.id)&&w.el.style.visibility!=='hidden';});
  if(!pool.length)return;nextEscape=now+rand(...ESCAPE.gap)*1000;startEscape(pick(pool));}
/* walk length of a path in the same units frame() steps in, so an escape can be paced to ESCAPE.runSec */
function pathLen(w,path){const A=floorAspect();let x=w.x,y=w.y,L=0;for(const t of path){L+=Math.hypot(t.x-x,(t.y-y)/A*1.75*0.57);x=t.x;y=t.y;}return L;}
function startEscape(w){const c=S.slots[w.slot].cat;w.mode='escape';w.wait=0;w.path=exitPath(w);w.escSpeed=pathLen(w,w.path)/(CFG.walkSpeed*ESCAPE.runSec);w.el.classList.add('escaping');w.el.classList.remove('atstall');
  const b=document.createElement('button');b.className='catchme';b.dataset.act='catch';b.dataset.id=w.id;b.textContent='👆 Catch!';
  b.setAttribute('aria-label',`Catch ${c.name} before they escape`);$('cats').appendChild(b);w.cta=b;playSound('sneak');
  if(reduce){w.x=ENTRY.x;w.y=ENTRY.y;place(w);w.escT=setTimeout(()=>escaped(w),ESCAPE.runSec*1000);}placeCta(w);panTo(ENTRY.x+20,ENTRY.y+22,true);
  if(stacked.matches)render();}
function placeCta(w){const b=w.cta;if(!b)return;b.style.left=w.x+'%';b.style.top=w.y+'%';b.style.setProperty('--lift',w.el.offsetHeight+'px');b.style.zIndex=Math.max(130,Math.round(w.y)+60);}
function stopEscape(w){if(!w||w.mode!=='escape')return false;clearTimeout(w.escT);w.mode=null;w.el.classList.remove('escaping');if(w.cta){w.cta.remove();w.cta=null;}
  if(stacked.matches)setTimeout(render,0);return true;}
function catchCat(w){if(!stopEscape(w))return;w.path=[];w.wait=rand(1,1.8);playSound('caught');floatAt(w.el,'🐾 Caught!',true);w.el.classList.add('caught');setTimeout(()=>w.el.classList.remove('caught'),700);}
/* it made it out: the owner hears about it right away */
function escaped(w){if(w.mode!=='escape')return;if(frozenAt){clearTimeout(w.escT);w.escT=setTimeout(()=>escaped(w),400);return;} /* reduced motion's timer: wait for the card */ clearTimeout(w.escT);if(w.cta){w.cta.remove();w.cta=null;}
  const c=escapeCat(w.id);if(!c){stopEscape(w);return;}w.mode=null;playSound('escaped');
  if(lineChat===c.id)lineChat=null;unread.delete(c.id);lastKey='';render();
  const[en]=c.french?pick(ESCAPE.ownerFr):[pick(ESCAPE.owner)];if(!calm())phoneNote(c,fill(en,{...c,days:daysOf(c)}),true,'complaint');} // no texts during the tutorial
const near3d=(a,b)=>{const g=window.__g3d,A=g&&g.agents.get(a),B=g&&g.agents.get(b);if(!A||!B||!A.seen||!B.seen||B.inside)return false;return Math.hypot(A.pos.x-B.pos.x,A.pos.z-B.pos.z)*(g.K||1)<=TREAT_RUSH.reach3d;}; // 3D: only cats near the treated one (yard units)
/* ===== TREAT RUSH: one cat gets a treat, the others come running. Shoo them before they reach the circle;
   a cat that makes it in demands a treat of its own, and sulks if it doesn't get one in time ===== */
let feast=null; // {id: the treated cat, cx, cy: circle centre (floor %), zone, shoo button, t0}
const catOfW=w=>{const c=S.slots[w.slot]&&S.slots[w.slot].cat;return c&&c.id===w.id?c:null;};
const feastR=()=>TREAT_RUSH.radius; // circle radius, % of the floor's width
function startFeast(id){if(feast||reuniting||!tutAt(4)||!t3cl())return; /* 3D tutorial: treat rushes start once a client cat is in */ /* treat rushes start with T4 */ const host=walkers.get(id);if(!host||host.mode||celebrating.has(id))return;
  const runners=[...walkers.values()].filter(w=>{const c=catOfW(w);return w.id!==id&&c&&!c.human&&!w.onBox&&!w.use&&!c.blocked&&!c.graduating&&!w.mode&&!celebrating.has(w.id)&&w.el.style.visibility!=='hidden'&&near3d(id,w.id);}); // 3D (Phill): cats near the treated one rush (not on a stall), practice cats and orphans too
  if(!runners.length)return;
  host.wait=TREAT_RUSH.holdSec;host.path=[];
  const z=document.createElement('div');z.className='treatzone';z.style.cssText=`left:${host.x}%;top:${host.y}%;width:${feastR()*2}%`;$('fx').appendChild(z);
  const b=document.createElement('button');b.className='catchme shoo';b.dataset.act='shoo';b.textContent='👋 Shoo!';b.setAttribute('aria-label','Shoo the other cats away');$('cats').appendChild(b);
  feast={id,cx:host.x,cy:host.y,zone:z,shoo:b,t0:Date.now()};playSound('rush');
  b.style.left=feast.cx+'%';b.style.top=feast.cy+'%';b.style.setProperty('--lift',(host.el.offsetHeight+10)+'px');b.style.zIndex=140;
  for(const w of runners){w.mode='feast';w.wait=0;w.el.classList.add('rushing');w.el.classList.remove('atstall');w.path=findPath(w.x,w.y,feast.cx,feast.cy);}
  /* swipeable academies: bring the circle into view (or move the camera lock to the treated cat) */
  if(camLock)camLock=id;else panTo(feast.cx,feast.cy-6,true);
  if(reduce)setTimeout(()=>{if(!feast)return;const A=floorAspect();for(const w of walkers.values())if(w.mode==='feast'){const a=Math.atan2((w.y-feast.cy)/A,w.x-feast.cx);
    w.x=feast.cx+Math.cos(a)*feastR()*.8;w.y=feast.cy+Math.sin(a)*feastR()*.8*A;place(w);arriveFeast(w);}},3000);
  if(stacked.matches)render();if(typeof tutWatch==='function')tutWatch();} // a first-time card freezes the rush right away
/* inside the circle? (distances measured in floor-width units so the circle stays round) */
function inZone(w){if(!feast)return false;return Math.hypot(w.x-feast.cx,(w.y-feast.cy)/floorAspect())<feastR();}
function arriveFeast(w){w.mode='demand';w.path=[];w.wait=0;w.el.classList.remove('rushing');w.el.classList.add('demanding');w.demandUntil=Date.now()+TREAT_RUSH.demandSec*1000;
  const c=catOfW(w),b=document.createElement('button');b.className='demand';b.dataset.act='feed';b.dataset.id=w.id;
  b.innerHTML=`<b>🐟 Treat?</b><i style="animation-duration:${TREAT_RUSH.demandSec}s"></i>`;b.setAttribute('aria-label',`${c?c.name:'This cat'} wants a treat too: give one`);
  $('cats').appendChild(b);w.dem=b;b.style.left=w.x+'%';b.style.top=w.y+'%';b.style.setProperty('--lift',(w.el.offsetHeight+6)+'px');b.style.zIndex=Math.max(135,Math.round(w.y)+60);
  playSound('purr');lastKey='';setTimeout(render,0);}
function clearDemand(w){if(w.dem){w.dem.remove();w.dem=null;}w.el.classList.remove('demanding','rushing');if(w.mode==='demand'||w.mode==='feast'){w.mode=null;w.wait=rand(.8,1.6);w.path=[];}}
/* 👋 Shoo: everyone still running turns tail */
function shoo(){if(!feast)return;for(const w of walkers.values())if(w.mode==='feast'){w.mode=null;w.el.classList.remove('rushing');w.wait=0;w.fast=true;
  const p=randomFreePoint();w.path=findPath(w.x,w.y,p.x,p.y);floatAt(w.el,'💨',true);}stopSound('rush');playSound('shoo');endFeast();lastKey='';render();}
function endFeast(){if(!feast)return;feast.zone.remove();if(feast.shoo)feast.shoo.remove();
  for(const w of walkers.values())if(w.mode==='feast'){w.mode=null;w.el.classList.remove('rushing');w.wait=0;w.path=[];}
  const h=walkers.get(feast.id);if(h&&!h.mode)h.wait=rand(.5,1.5);feast=null;}
/* feeding a cat that's waiting in the circle (the button over it, or Give treat on its profile) */
function feed(id){const w=walkers.get(id),i=S.slots.findIndex(s=>s.cat&&s.cat.id===id);if(!w||w.mode!=='demand'||i<0)return false;
  const before=(S.treats||0)+S.coins;treat(i);
  if((S.treats||0)+S.coins===before){playSound('notreats');if(w.dem){w.dem.classList.remove('nope');void w.dem.offsetWidth;w.dem.classList.add('nope');}return false;}
  stopSound('rush');playSound('treat');floatAt(w.el,'😋',true);clearDemand(w);lastKey='';render();return true;}
/* out of patience: the cat sulks (slips a stage, learns slower for a few days) */
function tantrum(w){const r=treatTantrum(w.id);clearDemand(w);if(!r)return;playSound('back');floatAt(w.el,r.back?'😾 −1 stage':'😾 Sulking',false);
  const i=S.slots.findIndex(s=>s.cat&&s.cat.id===w.id);if(i>=0){flash={i,type:'oops',until:Date.now()+700};FX.push({slot:i,text:r.back?'😾 −1 stage':'😾',bad:true});}lastKey='';setTimeout(render,0);}
/* deadline pickups: the owner texts as they leave with the cat */
function playGone(){while(GONE.length){const c=GONE.shift();if(lineChat===c.id)lineChat=null;unread.delete(c.id);
  const[en]=c.french?pick(PICKUP.ownerFr):[pick(PICKUP.owner)];if(!calm())phoneNote(c,fill(en,{...c,days:c.due-c.start}),true,'complaint');else playSound('talk');}} // the phone vibrate plays every time (Phill, 2026-11-30); the text itself waits out the tutorial // no texts during the tutorial
sceneLayout();renderDecor();

/* ===== CLIENT TIPS (speech bubbles on the street) ===== */
let tipTimer=null;
function scheduleTip(){clearTimeout(tipTimer);tipTimer=setTimeout(showTip,rand(TIP_EVERY[0],TIP_EVERY[1])*1000);}
/* ===== CLIENT MESSAGES: a heads-up notification at the top of the screen, like a phone's. It shows who it's from and most of
   the message; tap it to open the whole chat, or swipe it up to dismiss. The action buttons (Haggle, Take advice, Reunite…) ride along.
   If that client's chat is already open, the message just lands in the chat ===== */
let sayBtn=null,sayId=null;
/* who's talking in line: the speaker bobs with a big speech badge and a ring, the rest of the line fades back */
function markTalker(id){sayId=id;for(const b of $('clients').children){b.classList.toggle('talking',!!id&&b.dataset.id===id);b.classList.toggle('hush',!!id&&b.dataset.id!==id);}}
let noteTimer=null;
function hushOff(){clearTimeout(noteTimer);$('phone').classList.remove('show');markTalker(null);sayBtn=null;}
/* the buttons a message comes with */
function noteActs(o,kind){
  const b=kind==='golden'?`<button class="tiphaggle golden" data-act="golden" data-id="${o.id}">✨ Take advice</button>`
    :kind==='twin'&&canReunite(o)?`<button class="tiphaggle reunite" data-act="reunite" data-id="${o.id}">💞 Reunite</button>`
    :kind==='gift'&&o.giftOffer?`<button class="tiphaggle gift" data-act="acceptgift" data-id="${o.id}">🎁 Accept gift</button>`
    :o.french&&['advice','praise','complaint'].includes(kind)?`<button class="tiphaggle" data-act="tiptake" data-id="${o.id}">👍 Take advice</button><button class="tiphaggle" data-act="tiphaggle" data-id="${o.id}">💰 Haggle</button>`
    :kind==='advice'?`<button class="tiphaggle" data-act="tiptake" data-id="${o.id}">👍 Take advice</button>`
    :kind==='praise'?`<button class="tiphaggle" data-act="tiphaggle" data-id="${o.id}" aria-label="Haggle with ${esc(o.name)}'s owner">💰 Haggle</button>`:'';
  return b+(['advice','praise','complaint','twin','back'].includes(kind)&&who(o.id)?midBtn(o):'');}
/* is this client's chat on screen right now? */
function chatShowing(o){if(sheetL())return sheetChat()===o;if(lineChat===o.id)return true;
  return selCat===o.id&&(view==='chat'||book.matches);}
/* the phone buzz is only for an upset owner (a complaint); every other text gets the happy-text sound */
const textSound=kind=>kind==='complaint'?'talk':'happytext';
function notify(o,line,buzz,kind){if(o&&o.orphan)return false; // orphan adults never have an owner to text (Phill 2026-12-02)
  const el=$('phone'),inLine=S.queue.includes(o);
  if(inLine){sayBtn=o.id;markTalker(o.id);if(panView.matches&&Date.now()-lastActive>4000)panTo(45,-6,true);} // swipeable academy: show who's talking
  else markTalker(null);
  if(chatShowing(o)){clearTimeout(noteTimer);el.classList.remove('show');noteTimer=setTimeout(hushOff,TIP_SHOW*1000);if(buzz)playSound(textSound(kind));return true;}
  clearTimeout(noteTimer);const acts=noteActs(o,kind);
  el.innerHTML=`<button class="noteopen" data-act="openchat" data-id="${o.id}" aria-label="Open the chat with ${esc(o.name)}'s owner"><span class="noteav">${walkerArt(o,false)}</span>
    <span class="notebody"><b><span>${esc(o.name)}'s owner</span><small>${inLine?'in line · ':''}now</small></b><span class="notetext"></span></span></button>${acts?`<div class="noteacts">${acts}</div>`:''}`;
  el.querySelector('.notetext').textContent=line;
  el.classList.toggle('complaint',kind==='complaint'&&!o.french);el.classList.toggle('goldnote',kind==='golden');el.classList.toggle('twinnote',kind==='twin');
  el.style.transform='';el.classList.remove('show');void el.offsetWidth;el.classList.add('show');if(buzz)playSound(textSound(kind));
  noteTimer=setTimeout(hushOff,(kind==='golden'?TIP_SHOW*2:TIP_SHOW)*1000);return true;}
/* a client in line says something (k = their place in line) */
function say(k,line,buzz,kind='praise'){const o=S.queue[k];return o?notify(o,line,buzz,kind):false;}
function sayOwner(o,line,buzz,kind){markUnread(o);if(S.queue.includes(o))o.talkH=nowH();return notify(o,line,buzz,kind);}
const phoneNote=(o,line,buzz,kind)=>notify(o,line,buzz,kind);
/* swipe the notification up to dismiss it */
(()=>{const el=$('phone');let y0=null,dy=0;
  el.addEventListener('pointerdown',e=>{if(e.target.closest('.noteacts'))return;y0=e.clientY;dy=0;});
  addEventListener('pointermove',e=>{if(y0==null)return;dy=Math.min(0,e.clientY-y0);if(dy<-4){el.style.transition='none';el.style.transform=`translate(-50%,${dy}px)`;}});
  addEventListener('pointerup',()=>{if(y0==null)return;el.style.transition='';const swiped=dy<-30;y0=null;if(swiped){el.dataset.swiped='1';hushOff();setTimeout(()=>{el.style.transform='';delete el.dataset.swiped;},350);}else el.style.transform='';});
  el.addEventListener('click',e=>{if(el.dataset.swiped){e.stopPropagation();e.preventDefault();}},true);})();
/* a big moment is on screen (graduation, reunion, a star, treat rush, dog, escape, walk-off, a card or window): clients hold their texts so none get missed (Phill) */
function busyMoment(){return celebrating.size>0||(typeof stallShow==='number'&&stallShow>0)||reuniting||!!openModal||!!document.querySelector('.starup,#gameover,.walkoff')||!!feast||dogs.length>0||WALK_OUT.size>0||
  [...walkers.values()].some(w=>w.mode==='escape'||w.mode==='leave')||(typeof tutPause==='function'&&tutPause());}
const sinceCard=()=>Date.now()-(typeof tutLast==='number'?tutLast:0);
function showTip(){scheduleTip();if(!S.opened)return; // 3D opening: no client texts while the first orphan is being raised (Phill 2026-12-03)
  if(!tutDone())return; // clients don't text during the tutorial (Phill)
  if(sinceCard()<CALM.quietSec*1000||busyMoment())return; // let the player take in a tutorial card first
  const easy=calm();if(easy&&Math.random()>1/CALM.slow)return; // still learning: fewer messages, and only nice ones
  if(document.hidden||$('phone').classList.contains('show')||reuniting||tutPause())return;
  /* twins around: their owners keep bringing up the long-lost twin */
  {const tw=clientCats().filter(x=>twinOf(x)&&lineMayTalk(x));if(tw.length&&Math.random()<TWIN.talkChance){const o=pick(tw),{line,tr,fit}=twinMsg(o);
    if(sayOwner(o,line,true,'twin')){lineStart(o);(o.chat=o.chat||[]).push({from:'owner',text:line,tr,twin:true,fit});save();lastKey='';render();}return;}}
  const owners=S.slots.map(s=>s.cat).filter(c=>c&&!c.tutorial&&!c.graduating&&!c.stayAsk),inLine=tutAt(3)?S.queue.filter(lineMayTalk):[]; // line clients: not before LINE_TALK.fromDay, and only a couple at a time
  const o=owners.length&&(Math.random()<.4||!inLine.length)?pick(owners):inLine.length?pick(inLine):null;if(!o)return;
  lineStart(o);
  {const g=maybeGolden(o);if(g){if(sayOwner(o,g.line,true,'golden')){o.chat.push({from:'owner',text:g.line,tr:g.tr,golden:true});save();lastKey='';render();}return;}}
  {const g=maybeGift(o);if(g){if(sayOwner(o,g.line,true,'gift')){(o.chat=o.chat||[]).push({from:'owner',text:g.line,tr:g.tr,gift:true});save();lastKey='';render();}return;}}
  /* happy owners praise more, grumpy ones complain more */
  const m=o.mood||0,mix={advice:MSG_MIX.advice,praise:Math.max(.05,MSG_MIX.praise+m*MOOD.msgTilt),complaint:easy?0:Math.max(.05,MSG_MIX.complaint-m*MOOD.msgTilt)};
  let r=Math.random()*(mix.advice+mix.praise+mix.complaint),kind='advice';for(const[t,w]of Object.entries(mix)){if(r<w){kind=t;break;}r-=w;}
  /* the line is picked for the owner's mood before their message moves it (how many replies fit follows the mood rule) */
  const msg=kind==='advice'?tipMsg(o):ownerMsg(o,kind);if(!msg)return;const{line,tr,fit}=msg;let md=0;
  if(kind==='praise')md=moodShift(o,MOOD.praise);else if(kind==='complaint'){o.upset=true;md=moodShift(o,MOOD.complaint);}
  if(sayOwner(o,line,true,kind)){(o.chat=o.chat||[]).push({from:'owner',text:line,tr,kind,fit});popMood(o,md);save();lastKey='';render();}}
/* an owner who loved the academy is back in line: they say hello */
function greetReturners(){if(!S.opened||greetT||busyMoment()||sinceCard()<CALM.quietSec*1000)return;const o=S.queue.find(q=>q.greet&&lineMayTalk(q));if(!o)return; // a returning owner's hello waits its turn like any line client
  greetT=setTimeout(()=>{greetT=null;if(!o.greet||!S.queue.includes(o))return;delete o.greet;lineStart(o);
    const[en,tr]=o.french?pick(MOOD.backFr):[pick(MOOD.back),null],f=t=>t&&fill(t,o);
    (o.chat=o.chat||[]).push({from:'owner',text:f(en),tr:f(tr),back:true});save();if(sayOwner(o,f(en),true,'back')){lastKey='';render();}},900);}
/* the player texts an owner: their message, typing dots, then the owner's answer (also shown in the street bubble) */
/* why a number changed, in a few words */
function whyFor(kind,r,field,delta){if(r.mix)return r.mix==='good'?'Lost in translation 🍀':'Lost in translation 😬';
  if(field==='treats')return '🐟 Donation!';if(field==='prep')return '🏋️ Practicing at home';if(kind==='take')return '👍 Took their advice';
  if(kind==='haggle')return delta>0?'💰 Haggle worked':'😤 Pushed too hard';if(kind==='warm')return '😻 They loved that';if(kind==='brag')return '⭐ Reputation bonus';return delta>0?'Nice!':'Ouch';}
function sendReply(id,kind){const o=who(id);if(!o||typing)return;playSound('chatsend');(o.chat=o.chat||[]);lineTexted(o);
  o.chat.push({from:'me',text:kind==='mid'?midSay(o):playerLine(o,kind)});save();typing=true;render();
  setTimeout(()=>{typing=false;const before={fee:o.fee,days:daysOf(o),treats:S.treats||0,prep:Math.round(headStart(o).p*100)};const r=reply(id,kind);if(!r||!who(id)){render();return;}
    const now={fee:o.fee,days:daysOf(o),treats:S.treats||0,prep:enrolled(o)?before.prep:Math.round(headStart(o).p*100)},field=['fee','days','treats'].find(f=>now[f]!==before[f])||(now.prep>before.prep?'prep':null);
    if(field==='fee'&&o.fee>before.fee)playSound('coins');else if(field==='treats')playSound('gifttreat');
    if(field&&field!=='treats'){const delta=now[field]-before[field];bump={id,field,delta,why:whyFor(kind,r,field,delta)};clearTimeout(bump.t);
      setTimeout(()=>{if(bump&&bump.id===id&&bump.field===field){bump=null;render();}},2400);}
    if(r.md)popMood(o,r.md);
    const got=[],dd=now.days-before.days,dt=now.treats-before.treats;
    if(now.fee>before.fee)got.push(['🪙',`+${now.fee-before.fee} coins at graduation`]);
    if(dd>0)got.push(['⏳',`+${plural(dd,'day')} to finish`]);
    if(dt>0)got.push(['🐟',`+${plural(dt,'treat')}`]);
    if(now.prep>before.prep)got.push(['🏋️',`Practicing at home: ${prepText(o).replace('🏋️ ','')} head start`]);
    if(r.lvl)got.push(['💡',`${o.name} moved up to stage ${o.stage+1}`]);
    o.chat.push({from:'owner',text:r.line,tr:r.tr,mix:r.mix,gift:r.gift,twin:r.twin,kind:r.kind,fit:r.msgFit,got:got.length?got:undefined});save();sayOwner(o,r.line,false,r.gift?'gift':r.twin?'twin':'reply');
    if(r.lvl){const i=S.slots.findIndex(s=>s.cat===o);playSound('up');flash={i,type:'yay',until:Date.now()+700};FX.push({slot:i,text:'💡 Stage '+(o.stage+1)+'!'});lastKey='';}
    /* a long run of fitting replies can unlock golden advice; otherwise the owner says something new to reply to */
    const g=r.golden,nx=r.next;if(g||nx){typing=true;setTimeout(()=>{typing=false;if(!who(id)){render();return;}
      if(g){o.chat.push({from:'owner',text:g.line,tr:g.tr,golden:true});save();sayOwner(o,g.line,true,'golden');}
      else{o.chat.push({from:'owner',text:nx.line,tr:nx.tr,fit:nx.fit,mid:nx.mid});save();sayOwner(o,nx.line,false,'reply');}
      lastKey='';render();},reduce?150:(g?1300:900));}
    if(r.ch==='mood'){lastKey='';}
    else if(field==='treats'){const ts=$('treatstat'),d=(S.treats||0)-before.treats;ts.classList.remove('gift');void ts.offsetWidth;ts.classList.add('gift');if(!reduce)confetti(ts);floatAt(ts,`+${d} 🐟 ${whyFor(kind,r,'treats',d)}`,true);}log(`${o.name}'s owner: "${r.tr||r.line}"${r.mix?(r.mix==='good'?' (lost in translation, in your favor!)':' (lost in translation…)'):''}`);render();},reduce?150:800);}
scheduleTip();

/* ===== GRADUATION CEREMONY =====
   1) the cat celebrates and holds its pose  2) it glows  3) a sprite flies from its heart to the 🎓 stat
   4) the stat glows and the count goes up  5) a second later everything settles and the cat leaves */
const CEREMONY={celebrate:1300,glow:700,fly:1150,settle:1000};
const visible=el=>el&&el.offsetParent!==null;
/* ===== GRADUATION PHASES (Phill, 2026-11-29) =====
   1 = one cat graduates (profile + academy floor)  2 = a second graduate within GRAD_COMBO.withinHours of the one before: its own sound
   3 = a third within that time of the second: a full-screen "Friends Forever" card with all three cats and its own sound (Corner & Panela only reach phase 2) */
let gradChain=[]; // recent graduates {c, t (game hours), practice}; not saved
const gameHours=()=>S.day*24+S.hour;
function gradPhase(c){const now=gameHours(),last=gradChain[gradChain.length-1];
  if(!last||now-last.t>GRAD_COMBO.withinHours)gradChain=[];
  gradChain.push({c,t:now,practice:!!c.tutorial});
  let ph=Math.min(3,gradChain.length);if(ph===3&&gradChain.slice(-3).some(x=>x.practice))ph=2;
  const trio=ph===3?gradChain.slice(-3).map(x=>x.c):null;if(ph===3)gradChain=[]; // the trio is complete: the next graduate starts fresh
  return {ph,trio};}
const gradSound=ph=>ph===3&&SOUNDS.graduate3?'graduate3':ph===2&&SOUNDS.graduate2?'graduate2':'graduate'; // until Phill's files arrive, phases 2 and 3 use the regular graduation sound
/* phase 3: the three friends side by side in the middle of the screen (the newest in the middle, celebrating); closes itself after 'ms'
   (or on a tap after the runway / the ✕); it hands off to the 🎓 stat as the sprite flies */
function trioUp(cats,ms){const box=document.createElement('div');box.className='gradup';box.setAttribute('role','status');
  const [a,b,c]=cats,cat=(x,cls)=>`<div class="walker celebrate gradcat ${cls}">${walkerArt(x)}</div>`;
  box.innerHTML=`<div class="gradcard">${reduce?'':'<span class="rays gradrays"></span>'}<div class="gradtrio">${cat(a,'side l')}${cat(c,'gradmain')}${cat(b,'side r')}</div>
    <div class="gradtitle">${GRAD_COMBO.trioTitle}</div><div class="gradnames">${[a,b,c].map(x=>esc(x.name)).join(' · ')}</div></div>`;
  document.body.appendChild(box);let gone=false;const close=()=>{if(gone)return;gone=true;box.classList.add('out');setTimeout(()=>box.remove(),450);};
  if(!reduce){const m=box.querySelector('.gradmain');setTimeout(()=>{confetti(m,50);ripple(m);hearts(innerWidth/2,innerHeight*.4,22);},500);setTimeout(()=>{popper(0,innerHeight,1);popper(innerWidth,innerHeight,-1);},800);setTimeout(()=>twinkles(box.querySelector('.gradtrio'),ms-600),600);}
  setTimeout(close,ms);celebTaps(box,close);return box;}
function ceremonyTarget(c){const g=document.querySelector('.gradup:not(.out) .gradmain');if(g)return g;const p=$('portrait');if(selCat===c.id&&visible(p))return p;const w=walkers.get(c.id);return w&&w.el;}
/* soft-but-bright rainbow used only for ceremonies, so they pop against the pastel blues */
const CER_COLORS=['#ff6fae','#ff9f68','#ffd64f','#5fdba6','#5ab8ff','#a98bff'];
function celebrate(c,held){if(!held)coinHold++;stopEscape(walkers.get(c.id));{const cw=walkers.get(c.id);if(cw&&(cw.mode==='feast'||cw.mode==='demand'))clearDemand(cw);if(feast&&feast.id===c.id)endFeast();}celebrating.add(c.id);const {ph,trio}=gradPhase(c);c.gradPhase=ph;playSound(gradSound(ph));render();
  const w=walkers.get(c.id);if(w){w.el.classList.add('celebrate');mood(w);rays(w.el);}
  let T=reduce?{celebrate:0,glow:200,fly:0,settle:600}:CEREMONY;
  if(trio){T={...T,celebrate:GRAD_COMBO.trioSec*1000};trioUp(trio,T.celebrate+T.glow);} // phase 3: Friends Forever fills the screen
  const t0=ceremonyTarget(c);if(t0){t0.classList.add('celebrate');if(t0!==(w&&w.el)&&!trio)rays(t0);if(!reduce)confetti(t0,40);}
  if(c.willReturn&&t0)setTimeout(()=>{const t=ceremonyTarget(c);if(t)floatAt(t,"💌 They'll be back!",true);},T.celebrate*.5);
  setTimeout(()=>{c.glowing=true;const t=ceremonyTarget(c);t&&t.classList.add('glow');w&&w.el.classList.add('glow');if(t&&!reduce)twinkles(t,T.glow+T.fly);
    setTimeout(()=>{flySprite(ceremonyTarget(c),$('gradbtn'),T.fly,()=>{
      shownGrads=S.grads.length;coinHold=Math.max(0,coinHold-1);bankWhy='🎓';live();if(STARUP.length)setTimeout(starUp,reduce?200:900);const g=$('gradbtn');g.classList.add('glow','pop');if(!reduce){ripple(g);confetti(g,22);}
      setTimeout(()=>{g.classList.remove('glow','pop');celebrating.delete(c.id);document.querySelectorAll('.rays').forEach(r=>r.remove());
        const res=releaseGraduate(c.id); // 3D (Phill 2026-12-03): no free stall when the practice cats graduate
        if(res&&res.stay){const w2=walkers.get(c.id);if(w2){w2.el.classList.remove('celebrate','glow');w2.wait=0;}lastKey='';render();sayOwner(c,res.line,true,'reply');return;}
        render();},T.settle);});},T.glow);},T.celebrate);}
function levelUp(){levelUntil=Date.now()+3500;newStall(true);setTimeout(render,3600);}
/* a new stall opens: the toilet flush, the stall pops with confetti on the floor, then the big center-screen celebration (stallUp) */
let stallShow=0; // a new-stall celebration is waiting or on screen (tutorial cards and the star wait for it)
function newStall(lvl,i=S.slots.length-1){playSound('flush'); // just the toilet flush (Phill: don't layer the level-up sound). lvl: true = tutorial reward, 'bonus' = a new level's bonus toilet
  FX.push({slot:i,text:'⬆ New stall!'});setTimeout(()=>{const st=$('stalls').children[i];if(st){st.classList.add('yay');if(!reduce){confetti(st,36);ripple(st);}}},50);
  } // 3D: no center-screen new-stall celebration (Phill 2026-12-05: removed; stallUp / roomStallUp are kept but never called)

/* ===== A NEW STALL: the new toilet bursts into the middle of the screen with rays, party poppers and confetti (Phill, 2026-11-29) =====
   waits while a tutorial card or a star is up; its music (newstall, Phill's file to come) silences the main theme while it plays */
/* 3D: a stall bought inside a room view (the row shows that room's stalls) */
function roomStallUp(stage){stallShow++;setTimeout(()=>stallUp({room:stage}),reduce?200:STALLUP.delay);}
function stallUp(lvl){if(tutPause()||document.querySelector('.starup')){setTimeout(()=>stallUp(lvl),400);return;}
  const rm=lvl&&lvl.room!=null,n=rm?(S.rooms[lvl.room]||1):S.slots.length,max=rm?n:stallCap(),box=document.createElement('div');if(rm)lvl=false;
  playSound('newstall');box.className='stallup';box.setAttribute('role','status');
  box.innerHTML=`<div class="stallcard">${reduce?'':'<span class="rays stallrays"></span>'}<div class="stallbig">${stallArt(null,false)}<span class="stallbow" aria-hidden="true">${BOW_SVG}</span></div>
    <div class="stalltitle">${lvl==='bonus'?STALLUP.bonusTitle:lvl?STALLUP.lvlTitle:STALLUP.title}</div>
    <div class="stallrow">${Array.from({length:Math.max(n,max)},(_,k)=>`<i class="${k<n-1?'on':k===n-1?'new':''}">${stallArt(null,k>=n)}</i>`).join('')}</div>
    <div class="stallsub">${lvl==='bonus'?STALLUP.bonusSub:lvl?STALLUP.lvlSub:STALLUP.sub}</div></div>`;
  document.body.appendChild(box);const big=box.querySelector('.stallbig');
  if(!reduce){setTimeout(()=>{confetti(big,50);ripple(big);},450);setTimeout(()=>twinkles(big,1800),600);
    setTimeout(()=>{popper(0,innerHeight,1);popper(innerWidth,innerHeight,-1);},700);setTimeout(()=>{popper(0,innerHeight*.55,1);popper(innerWidth,innerHeight*.55,-1);},1500);}
  let gone=false;const close=()=>{if(gone)return;gone=true;box.classList.add('out');setTimeout(()=>{box.remove();stallShow=Math.max(0,stallShow-1);},450);};
  setTimeout(close,reduce?STALLUP.showReduce:STALLUP.show);celebTaps(box,close);}
/* star / Level 1 / new-stall cards: the first CELEB_RUNWAY.taps taps, and any tap in the first CELEB_RUNWAY.sec, do nothing
   (someone mashing sweep, scrub or treats keeps the card); after that a tap closes it, and the ✕ closes it any time.
   Nothing under the card is ever pressed, and closing never stops the celebration's sound (Phill, 2026-11-29) */
function celebTaps(box,close){const t0=Date.now();let n=0;
  box.insertAdjacentHTML('beforeend','<button class="celebx" aria-label="Close">✕</button>');
  box.addEventListener('click',e=>{e.stopPropagation();e.preventDefault();
    if(e.target.closest('.celebx')){close();return;}
    if(++n>CELEB_RUNWAY.taps&&Date.now()-t0>=CELEB_RUNWAY.sec*1000)close();});}
const BOW_SVG='<svg viewBox="0 0 80 50"><path d="M40 25 C26 6 6 4 8 22 C10 38 28 36 40 25Z M40 25 C54 6 74 4 72 22 C70 38 52 36 40 25Z" class="bowloop"/><path d="M36 27 L26 48 L33 45 L37 50 L40 30Z M44 27 L54 48 L47 45 L43 50 L40 30Z" class="bowtail"/><circle cx="40" cy="25" r="7" class="bowknot"/></svg>';
/* a party popper from a screen edge: a fan of confetti shooting up and inward (dir 1 = to the right) */
function popper(x,y,dir){for(let k=0;k<26;k++){const d=document.createElement('span');d.className='confetti '+['dot','ribbon','star'][k%3];d.style.background=CER_COLORS[k%CER_COLORS.length];document.body.appendChild(d);
  const a=rand(-80,-30)*Math.PI/180,sp=rand(.35,.75)*Math.min(innerWidth,innerHeight),x1=x+dir*Math.cos(a)*sp,y1=y+Math.sin(a)*sp;
  d.animate([{transform:`translate(${x}px,${y}px) rotate(0) scale(.5)`,opacity:1},{transform:`translate(${x1}px,${y1}px) rotate(${rand(-360,360)}deg) scale(1.2)`,opacity:1,offset:.5},
    {transform:`translate(${x1+dir*rand(10,50)}px,${y1+rand(80,160)}px) rotate(${rand(-720,720)}deg) scale(.9)`,opacity:0}],{duration:rand(1500,2300),easing:'cubic-bezier(.15,.8,.35,1)'}).onfinish=()=>d.remove();}}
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
/* the profile's rays turn around the cat itself (it sits left of the card's middle), not the middle of the card */
function placeRays(){for(const r of document.querySelectorAll('.portrait>.rays')){const w=r.parentElement.querySelector('.walker');if(!w)continue;
  const b=r.parentElement.getBoundingClientRect(),c=w.getBoundingClientRect();if(!c.width)continue;r.style.left=(c.left+c.width/2-b.left)+'px';r.style.top=(c.top+c.height/2-b.top)+'px';}}
/* slowly turning rainbow rays behind the graduating cat */
function rays(el){if(reduce||!el)return;const box=el.closest('.portrait');if(box&&box.querySelector('.rays'))return;const r=document.createElement('span');r.className='rays';
  if(box){box.insertBefore(r,box.firstChild);r.style.cssText='left:41%;top:55%;width:150%;';placeRays();}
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

/* ===== A NEW STAR FOR THE ACADEMY: a big gold star bursts into the middle of the screen ===== */
const STAR_SVG='<svg viewBox="0 0 100 96" aria-hidden="true"><path d="M50 4l13.6 28.2 30.9 4.2-22.6 21.6 5.6 30.8L50 74.1 22.5 88.8l5.6-30.8L5.5 36.4l30.9-4.2z"/></svg>';
function starUp(){const n=STARUP.shift();if(n==null)return;if(document.querySelector('.starup')||stallShow){STARUP.unshift(n);setTimeout(starUp,1500);return;}
  const lvl=typeof n==='object',legend=!lvl&&n>=5,box=document.createElement('div');playSound(lvl?'level':'star');box.className='starup'+(lvl?' levelup':'');box.setAttribute('role','status');
  box.innerHTML=`<div class="starcard">${reduce?'':'<span class="rays starrays"></span>'}<div class="starbig">${STAR_SVG}<b>${lvl?n.level-1:n}</b></div>
    <div class="startitle">${lvl?`🏁 Level ${n.level-1} complete!`:legend?'🏆 Litter Legend!':`${n}-star academy!`}</div>
    ${lvl?'':`<div class="starrow">${[1,2,3,4,5].map(k=>`<i class="${k<n?'on':k===n?'new':''}">${STAR_SVG}</i>`).join('')}</div>`}
    <div class="starsub">${lvl?levelLine(n):legend?'Five stars. Every cat in town wants in.':`Clients now pay +${CFG.feePerStar} coins more`}</div></div>`;
  document.body.appendChild(box);const big=box.querySelector('.starbig');
  if(!reduce){setTimeout(()=>{confetti(big,46);ripple(big);},450);setTimeout(()=>twinkles(big,1400),600);}
  const st=$('stars');st.classList.remove('gift');void st.offsetWidth;st.classList.add('gift');
  let gone=false;const close=()=>{if(gone)return;gone=true;box.classList.add('out');setTimeout(()=>{box.remove();if(lvl)levelStalls(n);if(STARUP.length)setTimeout(starUp,300);},450);}; // then the next one in line (e.g. Level 1 after the fifth star)
  setTimeout(close,lvl?(reduce?4000:6500):reduce?2200:4200);celebTaps(box,close);}

/* what a new level brings, on its card */
function levelLine(n){if(n.level>LAST_LEVEL)return `Level ${n.level} coming soon!`; // (Phill, 2026-11-29)
  const L=levelInfo(n.level),lk=n.locked?` ${n.locked} locked toilet${n.locked>1?'s':''} to unlock in the shop.`:'';
  if(n.got)return `Level ${n.level}: a bonus toilet, so ${n.open} open!${lk}`;
  return `Welcome to Level ${n.level}!${lk}${L.prices?` New in the shop: a cheaper Cat whisperer (${L.prices.whisper}), cheaper stalls (${L.prices.bath})${SWEEP_ON?' and Sweep all':''}.`:''}`;}
/* after the level card: the level's free toilets pop in one by one */
function levelStalls(n){lastKey='';render();for(let k=0;k<n.got;k++)setTimeout(()=>newStall('bonus',n.from+k),k*(reduce?150:600));}
/* Sweep all (Level 5 shop): every pile and dirty toilet goes at once */
function sweptAll(){playSound('sweepall');lastKey='';render();live();
  if(!reduce)for(const st of $('stalls').children)confetti(st,8);floatAt($('floor'),'✨ All clean!',true);}

/* ===== TWIN REUNION =====
   1) both cats leave their spots (floor or their owner's arms) and arc to the middle  2) they bump, a big heart pops,
   hearts burst  3) they nuzzle while "Reunited!" and the gifts appear one by one  4) everything fades and the cats go home */
const HEART='<svg viewBox="0 0 32 29" aria-hidden="true"><path d="M16 28C16 28 2 19.5 2 10.2 2 5.6 5.6 2 10 2c2.7 0 4.8 1.4 6 3.6C17.2 3.4 19.3 2 22 2c4.4 0 8 3.6 8 8.2C30 19.5 16 28 16 28z"/></svg>';
const HEART_COLORS=['#ff6fae','#ff9fc8','#ffb3d1','#ffd64f','#f0849a','#ffc2dc'];
/* where a cat is drawn right now: its walker on the floor, or in its owner's arms in line (feet point + width) */
function catSpot(o){const w=walkers.get(o.id);if(w&&w.el.isConnected){const r=w.el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height*.97,w:r.width};}
  const k=S.queue.indexOf(o),el=k>=0&&$('clients').children[k];if(el){const r=el.getBoundingClientRect();return{x:r.left+r.width*.5,y:r.top+r.height*.93,w:r.width*.6};}return null;}
function startReunion(id){if(reuniting)return;const a=who(id),b=a&&twinOf(a);if(!a||!b||!canReunite(a))return;
  if(sheetL()){lineChat=null;view='cat';} // phones: put the chat away so the reunion is visible
  camOut();endFeast();[a,b].forEach(o=>{const w=walkers.get(o.id);stopEscape(w);if(w)clearDemand(w);});const from=[catSpot(a),catSpot(b)];
  (a.chat=a.chat||[]).push({from:'me',text:fill(pick(TWIN.ask),a)});
  coinHold++;const res=reunite(id);if(!res){coinHold--;return;}
  reuniting=true;hushOff();
  const hid=[a,b].map(o=>{const w=walkers.get(o.id);if(w){w.el.style.visibility='hidden';return w.el;}lent.add(o.id);return null;}).filter(Boolean);
  lastKey='';render();
  reunionShow(a,b,res,from,()=>{hid.forEach(el=>el.style.visibility='');lent.clear();reuniting=false;
    for(const[o,t]of[[a,b],[b,a]]){const[en,tr]=o.french?pick(TWIN.frThanks):[pick(TWIN.thanks),null],f=x=>x&&fill(x,o).replaceAll('{twin}',t.name);
      (o.chat=o.chat||[]).push({from:'owner',text:f(en),tr:f(tr)});}
    save();lastKey='';render();markUnread(b);sayOwner(a,a.chat[a.chat.length-1].text,true,'reply');lastKey='';render();});}
function reunionShow(a,b,res,from,done){playSound('reunite');
  const fl=$('floor'),fr=fl.getBoundingClientRect(),yw=yardWrap(),wr=yw.getBoundingClientRect();
  const v={left:Math.max(fr.left,wr.left),top:Math.max(fr.top,wr.top),right:Math.min(fr.right,wr.right),bottom:Math.min(fr.bottom,wr.bottom)};v.w=v.right-v.left;v.h=v.bottom-v.top;
  const W=Math.max(56,Math.min(v.w*.15,v.h*.26,170)),H=W*64/56;
  const mx=v.left+v.w/2,my=v.top+v.h*.64,hw=Math.min(W*2.7,v.h*.62);yw.style.overflow='hidden';
  const ov=document.createElement('div');ov.className='reunion';ov.setAttribute('role','status');
  ov.innerHTML=`<div class="rheart" style="left:${mx-fr.left}px;top:${my-H*.5-fr.top}px;width:${hw}px">${HEART}</div>
    <div class="rcard" style="left:${mx-fr.left}px;top:${v.top-fr.top+v.h*.05}px;max-width:${v.w*.92}px"><div class="rtitle">Reunited!</div><div class="rnames">${esc(a.name)} <i>💞</i> ${esc(b.name)}</div></div>
    <div class="ritems" style="top:${Math.min(my-H/2+hw*29/64+6,v.bottom-46)-fr.top}px;left:${v.left-fr.left}px;width:${v.w}px"><span>🪙 +${res.coins}</span><span>🐟 +${res.treats}</span><span>⏳ +${res.days}d</span></div>`;
  fl.appendChild(ov);
  const T=reduce?{fly:0,end:2600}:{fly:1300,end:5800},timers=[],later=(f,t)=>timers.push(setTimeout(f,t));let over=false,paid=false,iv=null;
  const pay=()=>{if(paid)return;paid=true;coinHold=Math.max(0,coinHold-1);bankWhy='💞';live();};
  const cats=[a,b].map((o,k)=>{const side=k?1:-1,flip=k?1:-1,el=document.createElement('div');el.className='rcat';el.innerHTML=walkerArt(o,false);
    el.style.width=W+'px';el.style.height=H+'px';document.body.appendChild(el);
    const tx=mx+side*W*.42,s=from[k]||{x:tx+side*fr.width*.3,y:my,w:W*.5},s0=Math.max(.25,Math.min(1,s.w/W));
    /* feet stay at (x,y); the left twin is mirrored so both tails point outward */
    const at=(x,y,sc,rot=0)=>`translate(${x-W/2}px,${y-H}px) rotate(${rot}deg) scale(${sc*flip},${sc})`;
    Object.assign(el,{home:at(tx,my,1),lean:at(tx-side*W*.06,my,1.04,-side*9),away:at(tx,my+6,.7)});
    if(reduce)el.style.transform=el.home;
    else el.animate([{transform:at(s.x,s.y,s0),opacity:0},{transform:at(s.x,s.y-14,s0*1.1),opacity:1,offset:.12},
      {transform:at((s.x+tx)/2,Math.min(s.y,my)-fr.height*.22,.85,side*-12),offset:.55},
      {transform:at(tx-side*W*.18,my,1.08,side*8),offset:.86},{transform:el.home}],{duration:T.fly,easing:'cubic-bezier(.45,.05,.4,1)',fill:'forwards'});
    return el;});
  later(()=>{const hr=ov.querySelector('.rheart');hr.classList.add('on');ov.querySelector('.rcard').classList.add('on');
    if(!reduce){ripple(hr);hearts(mx,my-H*.55,26);confetti(hr,22);
      cats.forEach(el=>el.animate([{transform:el.home},{transform:el.lean}],{duration:620,delay:T.fly*.14,iterations:Infinity,direction:'alternate',easing:'ease-in-out'}));
      iv=setInterval(()=>floatHeart(mx+rand(-W,W),my-H*rand(.3,.9)),170);}
    ov.querySelectorAll('.ritems span').forEach((it,i)=>later(()=>{it.classList.add('on');if(!reduce)confetti(it,10);
      if(i===0)pay();if(i===1){playSound('gifttreat');popStat($('treatstat'),`+${res.treats} 🐟 💞`);}},reduce?0:650+i*380));},reduce?0:T.fly*.86);
  const finish=()=>{if(over)return;over=true;timers.forEach(clearTimeout);clearInterval(iv);pay();
    cats.forEach(el=>{el.getAnimations().forEach(an=>an.cancel());el.style.transform=el.home;
      el.animate([{opacity:1,transform:el.home},{opacity:0,transform:el.away}],{duration:reduce?150:450,fill:'forwards'}).onfinish=()=>el.remove();});
    ov.classList.add('out');setTimeout(()=>ov.remove(),500);yw.style.overflow='';done();};
  later(finish,T.end);ov.addEventListener('click',finish);}
/* little hearts bursting outward / drifting up */
function heartEl(){const d=document.createElement('span');d.className='heartbit';d.innerHTML=HEART;d.style.color=pick(HEART_COLORS);document.body.appendChild(d);return d;}
function hearts(x,y,n){for(let k=0;k<n;k++){const d=heartEl(),a=rand(0,Math.PI*2),dist=rand(60,180),x1=x+Math.cos(a)*dist,y1=y+Math.sin(a)*dist*.7-40,s=rand(.6,1.3);
  d.animate([{transform:`translate(${x}px,${y}px) scale(.2)`,opacity:1},{transform:`translate(${x1}px,${y1}px) scale(${s}) rotate(${rand(-30,30)}deg)`,opacity:1,offset:.5},
    {transform:`translate(${x1+rand(-20,20)}px,${y1+60}px) scale(${s*.8}) rotate(${rand(-60,60)}deg)`,opacity:0}],{duration:rand(1300,2000),easing:'cubic-bezier(.2,.7,.4,1)'}).onfinish=()=>d.remove();}}
function floatHeart(x,y){const d=heartEl(),s=rand(.5,1.1),dx=rand(-24,24);
  d.animate([{transform:`translate(${x}px,${y}px) scale(.3)`,opacity:0},{transform:`translate(${x+dx/2}px,${y-40}px) scale(${s})`,opacity:1,offset:.3},
    {transform:`translate(${x+dx}px,${y-120}px) scale(${s*.9})`,opacity:0}],{duration:1600,easing:'ease-out'}).onfinish=()=>d.remove();}

/* ===== WALK-OFFS AND GAME OVER (nobody in the academy) ===== */
function walkOff(wk){if(wk.o){const el=document.querySelector(`#clients .client[data-id="${wk.o.id}"]`);playSound('walkout');
    if(el&&!reduce){const r=el.getBoundingClientRect(),g=el.cloneNode(true);g.removeAttribute('data-act');g.classList.add('walkoff');
      Object.assign(g.style,{position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',zIndex:60,pointerEvents:'none',margin:0});document.body.appendChild(g);
      g.animate([{transform:'translateX(0)',opacity:1},{transform:`translateX(${Math.max(140,innerWidth-r.left)}px)`,opacity:0}],{duration:2200,easing:'ease-in'}).onfinish=()=>g.remove();}
    if(wk.lost)FX.push({slot:0,text:`⭐ −${wk.st===.5?'½':wk.st} star`,bad:true});}
  lastKey='';render();if(wk.over)gameOver();}
function gameOver(){if(!GAMEOVER_ON||!S.over||$('gameover'))return;playSound('gameover');const d=document.createElement('div');d.id='gameover';
  d.innerHTML=`<div class="gocard" role="dialog" aria-live="assertive"><b>${WALKOUT.over}</b><p>${WALKOUT.overText}</p><button data-act="restart">${WALKOUT.again}</button></div>`;document.body.appendChild(d);}
/* ===== CLICKS ===== */
$('modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal();});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(openModal)closeModal();else if(!$('chatsheet').hidden)closeChat();});
/* phones: drag the chat down by its top to put the phone away */
(()=>{const cs=$('chatsheet');let y0=null;const frame=()=>cs.querySelector('.phoneframe');
  cs.addEventListener('pointerdown',e=>{if(e.target.closest('.statusbar,.chathead')&&!e.target.closest('button'))y0=e.clientY;});
  cs.addEventListener('pointermove',e=>{if(y0==null)return;const dy=Math.max(0,e.clientY-y0),f=frame();if(f)f.style.transform=dy?`translateY(${dy}px)`:'';});
  const end=e=>{if(y0==null)return;const dy=e.clientY-y0,f=frame();y0=null;if(dy>80)closeChat();else if(f)f.style.transform='';};
  cs.addEventListener('pointerup',end);cs.addEventListener('pointercancel',()=>{y0=null;const f=frame();if(f)f.style.transform='';});})();
document.addEventListener('click',e=>{
  if(catsOpen&&!e.target.closest('.catrow,.catstack')){catsOpen=false;lastKey='';setTimeout(render,0);} // a tap anywhere else closes the cat faces
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,i=+b.dataset.i;
  if(selAtt&&/^(select|catface|rosterpick|tocat|pick|ownerchat)$/.test(a)){selAtt=null;lastKey='';} // picking a cat puts its card back in place of the attendant's
  if(a==='seeall'){if(deskQ.matches){seeFloat=!seeFloat;listPop=null;}else listPop='cats';catsOpen=false;lastKey='';render();return;}
  if(a==='seefloatclose'){seeFloat=false;lastKey='';render();return;}
  if(a==='attfloat'){const L=S.attendants||[];if(!L.length)return;const k=L.findIndex(m=>m.id===selAtt),locked=window.__g3d&&window.__g3d.attLock===selAtt;
    const m=L[selAtt&&k>=0&&locked?(k+1)%L.length:k>=0?k:0];selAtt=m.id;listPop=null;catsOpen=false;if(!$('chatsheet').hidden)closeChat();
    if(demoL()&&$('side').dataset.tab!=='cats')$('side').dataset.tab='cats';
    if(camLock)setCamLock(null);if(window.__g3d&&window.__g3d.goAtt)window.__g3d.goAtt(m.id);lastKey='';render();return;} // the camera glides over to that attendant; their profile takes the card
  if(a==='attfollow'){const g=window.__g3d;if(g&&g.attLock===b.dataset.id)g.dropAtt();else{if(camLock)setCamLock(null);if(g&&g.goAtt)g.goAtt(b.dataset.id);}lastKey='';render();return;} // Follow / stop following the attendant whose profile is up
  if(a==='attgo'){listPop=null;selAtt=b.dataset.id;if(camLock)setCamLock(null);if(window.__g3d&&window.__g3d.goAtt)window.__g3d.goAtt(b.dataset.id);lastKey='';render();return;} // the camera glides over to that attendant
  if(a==='contacts'){listPop='contacts';render();return;}
  if(a==='listclose'){listPop=null;render();return;}
  if(a==='nofollow'){noFollow=!noFollow;try{localStorage.setItem('chat-le-tub-3d-nofollow',noFollow?'1':'0');}catch(err){}if(noFollow&&camLock)camLock=null;lastKey='';render();return;}
  if(listPop&&b.closest('#listpop'))listPop=null; // a row in the pop-up: close it, then the row does its job below
  if(a==='restart'){const g=$('gameover');if(g)g.remove();resetArm=Date.now()+5000;const t=document.createElement('button');t.dataset.act='reset';t.hidden=true;document.body.appendChild(t);t.click();t.remove();return;}
  if(a==='attkeep'){if(keepAttendant(b.dataset.id)){playSound('coins');if(selCat===b.dataset.id){selCat=null;selAtt=b.dataset.id;}}lastKey='';render();return;}
  if(a==='attrelease'){const r=releaseOrphan(b.dataset.id);if(r){WALK_OUT.add(r.id);if(selCat===r.id)selCat=null;playSound('pass');}lastKey='';render();return;}
  if(a==='stayyes'){if(stayYes(b.dataset.id))playSound('coins');lastKey='';render();return;}
  if(a==='stayno'){const r=stayNo(b.dataset.id);if(r){WALK_OUT.add(r.c.id);if(selCat===r.c.id)selCat=null;}lastKey='';render();return;}
  if(a==='adv'){const c=S.slots[i]&&S.slots[i].cat,out=advance(i);
    if(out==='stay'||out==='back'){catSay={id:c.id,text:out==='stay'?pick(CAT_NOT_READY[c.pers]||CAT_NOT_READY.steady):pick(CAT_SLIPPED),until:Date.now()+1900};
      selCat=c.id;view='cat';setTimeout(()=>{lastKey='';render();},1950);}
    if(out==='stay')playSound('purr');
    else if(out==='back')playSound('back');
    else if(out==='up'&&SOUNDS.up)playSound('up');
    if(out==='nap'||out==='grumpy'){catSay={id:c.id,text:out==='nap'?SPAM.sayNap:SPAM.sayGrumpy,until:Date.now()+2200};playSound(out==='nap'?'nap':'purr');setTimeout(()=>{lastKey='';render();},2250);}
    if(out&&out.runaway){WALK_OUT.add(out.c.id);if(selCat===out.c.id)selCat=null;if(lineChat===out.c.id)lineChat=null;playSound('runaway');lastKey='';render();return;}
    tutAdvanced(out);if(c&&c.graduating&&!celebrating.has(c.id)){celebrate(c);return;}}else if(a==='treat'){const tc=S.slots[i]&&S.slots[i].cat,tw=tc&&walkers.get(tc.id);if(tw&&tw.mode==='demand'){feed(tc.id);return;} // it was waiting for this
    if(tc&&napping(tc)){playSound('notreats');playSound('caught');b.classList.remove('nope');void b.offsetWidth;b.classList.add('nope');return;} // no treats while it naps: both sounds (Phill)
    const before=(S.treats||0)+S.coins,share=treat(i);if((S.treats||0)+S.coins!==before){playSound('treat');if(share<1&&tw)floatAt(tw.el,TREAT_SPAM.say);if(tc)startFeast(tc.id);} // the others come running
    else{playSound('notreats');b.classList.remove('nope');void b.offsetWidth;b.classList.add('nope');return;}}else if(a==='lid'){playSound('lid');liftLid(i);}
  /* a client in line: just their chat (their cat has no profile until it checks in) */
  else if(a==='client'){const id=b.dataset.id;selClient=id;lineChat=id;doorPage=false;unread.delete(id);$('side').dataset.tab='cats';render();return;}
  else if(a==='callback'){const q=callBack(b.dataset.id);if(q){playSound('callback');lineChat=q.id;selClient=q.id;doorPage=false;unread.delete(q.id);$('side').dataset.tab='cats';}lastKey='';render();return;}
  else if(a==='chat'){const id=b.dataset.id;lineChat=lineChat===id?null:id;doorPage=false;if(lineChat)unread.delete(id);$('side').dataset.tab='cats';render();return;}
  else if(a==='ownerchat'||a==='openchat'){const id=b.dataset.id;hushOff();doorPage=false;$('side').dataset.tab='cats';
    if(S.queue.some(q=>q.id===id)){lineChat=id;selClient=id;}else{lineChat=null;selCat=id;view='chat';}unread.delete(id);render();return;}
  else if(a==='golden'){const id=b.dataset.id,o=who(id);if(!o||!o.goldenOffer)return;$('phone').classList.remove('show');
    o.chat.push({from:'me',text:"Omg, trying it right now! Thank you!! 🥹"});save();lineChat=null;selCat=id;
    coinHold++;if(goldenGraduate(id)){const g=S.grads[0],m=o.chat[o.chat.length-1];m.gotTitle='Secret advice';m.got=[['🎓',`${o.name} graduated on the spot`],['🪙',`+${g.pay} coins`]];save();
      view='cat';render();showView('cat',false);celebrate(o,true);}else coinHold--;return;}
  else if(a==='view'){const c=selCatObj();if(b.dataset.v==='chat'&&!(c&&!c.tutorial))return;showView(b.dataset.v,true);return;}
  else if(a==='tocat'){const c=S.slots.map(s=>s.cat).find(x=>x&&x.id===b.dataset.id);if(c){lineChat=null;selCat=c.id;view='cat';if(camAvail()&&!noFollow)camLock=c.id;lastKey='';render();showView('cat',true);}return;}
  else if(a==='catsopen'){catsOpen=!catsOpen;lastKey='';render();return;}
  else if(a==='catface'){const id=b.dataset.id,w=walkers.get(id);selCat=id;catsOpen=false;lineChat=null;view='cat';if(!$('chatsheet').hidden)closeChat();if(noFollow)camLock=null;else if(camAvail())setCamLock(id);else if(w)panTo(w.x,w.y-5,true);lastKey='';render();return;}
  else if(a==='camlock'){setCamLock(camLock===b.dataset.id?null:b.dataset.id);return;}
  else if(a==='camoff'){if(window.__g3d&&window.__g3d.attLock)window.__g3d.dropAtt();setCamLock(null);return;}
  /* roster: open that cat's profile and lock the camera on it (an escaping cat is caught on the way) */
  else if(a==='rosterpick'){const id=b.dataset.id,w=walkers.get(id);if(demoL())$('side').dataset.tab='cats';if(w&&w.mode==='escape')catchCat(w);selCat=id;lineChat=null;view='cat';doorPage=false;camLock=noFollow?null:id;lastKey='';render();return;}
  else if(a==='reunite'){startReunion(b.dataset.id);return;}
  /* ⚡ Rush: on a hit, the stage-ups land one after another */
  else if(a==='rush'){if(rushing)return;const c=S.slots[i]&&S.slots[i].cat,ok=rushTry(i);if(ok==null)return;
    if(!ok){catSay={id:c.id,text:pick(LATE.fail),until:Date.now()+1900};playSound('purr');flash={i,type:'oops',until:Date.now()+700};FX.push({slot:i,text:'⚡ Too fast!',bad:true});
      lastKey='';render();setTimeout(()=>{lastKey='';render();},1950);return;}
    rushing=c.id;let k=0;const step=()=>{const out=rushStep(i);
      if(out==='up'){playSound('up');flash={i,type:'yay',until:Date.now()+500};FX.push({slot:i,text:'⚡ Stage '+(c.stage+1)+'!'});}
      if(out==='grad'){rushing=null;celebrate(c);return;}
      if(out!=='up'||++k>=LATE.rushSteps){rushing=null;lastKey='';render();return;}
      lastKey='';render();setTimeout(step,reduce?0:LATE.rushGap);};
    step();return;}
  else if(a==='closechat'){closeChat();return;}
  else if(a==='catch'){catchCat(walkers.get(b.dataset.id));return;}
  else if(a==='dogshoo'){shooDog(b.dataset.id);return;}
  else if(a==='shoo'){shoo();return;}
  else if(a==='doorpage'){doorPage=!doorPage;lineChat=null;lastKey='';render();return;}
  else if(a==='closedoor'){doorPage=false;lastKey='';render();return;}
  else if(a==='feed'){feed(b.dataset.id);return;}
  else if(a==='expel'){const id=b.dataset.id;if(expelArm!==id){expelArm=id;render();setTimeout(()=>{if(expelArm===id){expelArm=null;render();}},2500);return;}
    expelArm=null;const w=walkers.get(id),pe=$('portrait'),c=who(id);if(pe)poof(pe);if(w){poof(w.el);w.el.style.visibility='hidden';}
    if(c)expel(id);if(lineChat===id)lineChat=null;unread.delete(id);playSound('poof');}
  else if(a==='send'){sendReply(b.dataset.id,b.dataset.k);return;}
  else if(a==='tiphaggle'){if(S.queue.some(q=>q.id===b.dataset.id))selClient=b.dataset.id;sendReply(b.dataset.id,'haggle');return;}
  else if(a==='acceptgift'){const id=b.dataset.id,o=who(id),g=acceptGift(id);if(g&&sheetL()){lineChat=null;view='cat';}
    if(g){if(S.queue.includes(o))selClient=id;popMood(o,MOOD.react.gift);const[fr,en]=pick(FR_LINES.giftThanks);o.chat.push({from:'me',text:'Merci beaucoup!! 😭'},{from:'owner',text:fr,tr:en,gotTitle:'Grand gift',got:[['🪙',`+${g.fee} coins at graduation`],['🐟',`+${plural(g.treats,'treat')}`],['⏳',`+${plural(g.days,'day')}`]]});
      sayOwner(o,fr,false,'reply');bump={id,field:'fee',delta:g.fee,why:'🎁 Grand gift!'};setTimeout(()=>{if(bump&&bump.id===id){bump=null;render();}},2400);save();lastKey='';render();giftReveal(o,g);}return;}
  else if(a==='tipmid'){if(S.queue.some(q=>q.id===b.dataset.id))selClient=b.dataset.id;sendReply(b.dataset.id,'mid');return;}
  else if(a==='tiptake'){if(S.queue.some(q=>q.id===b.dataset.id))selClient=b.dataset.id;sendReply(b.dataset.id,'take');return;}
  else if(a==='accept'&&S.queue.some(q=>q.id===b.dataset.id&&q.dog)){const id=b.dataset.id;if(freeSlot()<0)return;const o=acceptDog(id);if(!o)return;playSound('door');
    if(lineChat===id)lineChat=null;unread.delete(id);if(selClient===id)selClient=S.queue[0]&&S.queue[0].id;letDogIn(o);}
  else if(a==='accept'){const id=b.dataset.id,slot=accept(id);
    if(slot>=0){playSound('door');const c=S.slots[slot].cat;arriving.add(c.id);selCat=c.id;view='cat';if(selClient===id||!S.queue.some(q=>q.id===selClient))selClient=S.queue[0]&&S.queue[0].id;if(c.practiced)FX.push({slot,text:c.practiced.stages?`🏋️ Practiced! Stage ${c.stage+1}`:'🏋️ Practiced!'});panTo(ENTRY.x+20,ENTRY.y+22,true);if(lineChat===id)lineChat=null;
      if(unread.has(id)){unread.set(c.id,unread.get(id));unread.delete(id);}
      if(b.dataset.from==='chat'){selCat=c.id;doorPage=false;closeChat();lastKey='';render();return;}}}
  else if(a==='pass'){const id=b.dataset.id;sendAway(id);playSound('pass');if(lineChat===id){lineChat=null;if(sheetL())view='cat';}unread.delete(id);}
  else if(a==='sweep'){playSound('sweep');sweep(+b.dataset.k);}
  /* a dirty litter: every tap scrubs, the last one cleans that stall */
  else if(a==='scrub'){const i=+b.dataset.i,left=scrubLitter(i);if(left<0)return;
    if(left){playSound('litterscrub');b.querySelector('b').textContent=left;b.setAttribute('aria-label',`Clean the dirty litter: ${plural(left,'tap')} left`);b.classList.remove('rub');void b.offsetWidth;b.classList.add('rub');return;}
    playSound('litterscrub');playSound('litterchange');lastKey='';render();const st=document.querySelectorAll('.stall')[i];if(st){st.classList.remove('fresh');void st.offsetWidth;st.classList.add('fresh');}return;}
  else if(a==='buy'){const id=b.dataset.id,n=S.slots.length,ok=buy(id);
    /* the shop's treats: one per tap, straight into the stash */
    if(id==='treats'){if(ok){playSound('treat');popStat($('treatstat'),'+1 🐟');}else{playSound('notreats');b.classList.remove('nope');void b.offsetWidth;b.classList.add('nope');}live();return;}
    if(id==='sweep'){if(ok)sweptAll();return;}
    if(S.slots.length>n){render();newStall(false,n);if(STARUP.length)setTimeout(starUp,reduce?400:1800);return;}}
  else if(a==='select'){if(e.target.closest('button')&&e.target.closest('button')!==b)return;{const w=walkers.get(b.dataset.id);if(w&&w.mode==='escape')catchCat(w);if(w&&w.mode==='demand'){feed(w.id);return;}if(w&&b.classList.contains('pick')&&!noFollow)panTo(w.x,w.y-5,true);}selCat=b.dataset.id;if(b.classList.contains('walker')&&b.closest('#cats'))camLock=null;else if(camLock)camLock=noFollow?null:selCat;lineChat=null;doorPage=false;$('side').dataset.tab='cats';view='cat';
    render();return;}
  else if(a==='tab'){const t=b.dataset.t,sd=$('side');sd.dataset.tab=demoL()&&t!=='cats'&&sd.dataset.tab===t?'cats':t;
    if(demoL()&&t==='ups'&&!stacked.matches){sd.dataset.tab='cats';const u=$('ups');u.classList.remove('flash');void u.offsetWidth;u.classList.add('flash');}return;}
  /* V2: the Chat tab opens the chat of whoever texted last and hasn't been read, else the selected cat's owner, else the first client in line */
  else if(a==='chattab'){if((selCatObj()||{}).orphan)return; // orphans have no owner to text (Phill)
    const ids=[...unread.keys()],sc=selCatObj(),lineO=id=>S.queue.find(o=>o.id===id),catO=id=>S.slots.map(s=>s.cat).find(c=>c&&c.id===id&&!c.tutorial);
    const id=ids.find(x=>lineO(x)||catO(x))||(sc&&!sc.tutorial?sc.id:null)||(S.slots.map(s=>s.cat).find(c=>c&&!c.tutorial&&!c.graduating)||{}).id||(S.queue[0]||{}).id;
    if(!id){$('side').dataset.tab='cats';floatAt(b,'Nobody to chat with yet');return;}
    $('side').dataset.tab='cats';doorPage=false;
    if(lineO(id)){selClient=id;lineChat=id;unread.delete(id);render();}else{selCat=id;lineChat=null;showView('chat',true);}return;}
  else if(a==='modal'){showModal(b.dataset.m);return;}
  else if(a==='mute'){setMuted(!Audio_.settings.muted);syncMute();return;}
  else if(a==='close'){closeModal();return;}
  else if(a==='reset'){if(resetArm>Date.now()){playSound('reset');fresh();shownGrads=null;celebrating.clear();resetArm=0;syncReset();selCat=null;lineChat=null;unread.clear();coinHold=0;lastCoins=null;view='cat';doorPage=false;rushing=null;lateUntil=0;
      camLock=null;camOut();endFeast();for(const w of walkers.values()){w.el.remove();if(w.cta)w.cta.remove();if(w.dem)w.dem.remove();dingStop(w);endUse(w);clearTimeout(w.escT);}walkers.clear();GONE.length=0;
      /* and everything else that floats over the academy: loose dogs, the speech bubble, an owner's text, queued celebrations */
      for(const d of [...dogs])dogGone(d);hushOff();tutHide();tutDoor=false;tutPending=null;tutLast=Date.now();STARUP.length=0;document.querySelectorAll('.starup,.floatlabel').forEach(e=>e.remove());save();closeModal();}
    else{resetArm=Date.now()+3000;syncReset();if(openModal==='help')showModal('help');setTimeout(()=>{syncReset();if(openModal==='help')showModal('help');},3100);return;}}
  render();});

/* ===== GAME CLOCK ===== */
if(S.over)setTimeout(gameOver,300); // a save that ended in game over
setInterval(()=>{if(document.hidden||tutPause()||S.over)return;maybeEscape(); // the clock waits while a tutorial card is up
  {const gone=lineLeaveTick();const was=S.queue.some(q=>q.final&&q.leaveSec===LINE_TALK.walkSec-1);if(gone.length){for(const q of gone){if(lineChat===q.id)lineChat=null;if(selClient===q.id)selClient=null;}lastKey='';render();}
    else if(was){playSound('lineleave');lastKey='';render();}else if(S.queue.some(q=>q.backSec!=null))live();}
  tick++;if(tick<CFG.secPerHour)return;tick=0;
  S.hour++;{const wk=hourTick();if(wk)walkOff(wk);}{const n=S.queue.filter(q=>q.leaveSec!=null).length;lineQuietTick();if(S.queue.filter(q=>q.leaveSec!=null).length>n){playSound('lineleave');lastKey='';render();}}if(S.hour>=24){S.hour=0;const was=dayMarks();nextDay();daySounds(was);lateNews();render();}else{save();live();}},1000);
/* what the new day's sounds compare against: which academy cats still had more than 5 days left, and whether the floor was clean */
const dayMarks=()=>({calm:S.slots.map(s=>s.cat).filter(c=>c&&!c.graduating&&daysLeft(c)!=null&&daysLeft(c)>5).map(c=>c.id),litter:!!(S.event&&S.event.type==='litter')});
/* deadline almost up: a cat's days left just turned red (5 or fewer); litter just got tracked across the floor (Phill, 2026-11-30) */
function daySounds(was){playSound(NEWDAY[((S.day-2)%3+3)%3]); // every morning, right as the new day begins; the three new-day sounds take turns, one per day (Phill, 2026-11-30)
  if(S.slots.some(s=>s.cat&&was.calm.includes(s.cat.id)&&daysLeft(s.cat)<=5))playSound('deadline');
  if(!was.litter&&S.event&&S.event.type==='litter')playSound('littertrack');}
/* day 100: the cats are old pros. Every 100 days: ⚡ Rush day for a couple of cats */
function lateNews(){let news='';
  if(lateGame()&&!S.lateShown){S.lateShown=true;log(`🌟 Day ${LATE.day}! Your cats are old pros now: they learn ${LATE.grow}× faster.`);news=`🌟 Day ${S.day}: pros!`;}
  const o=rushOffer();if(o&&!o.told){o.told=true;const names=o.ids.map(id=>(S.slots.map(s=>s.cat).find(c=>c&&c.id===id)||{}).name).filter(Boolean);
    if(names.length){log(`⚡ Rush day! ${names.join(' and ')} can rush today: one try each to jump ${LATE.rushSteps} stages (${Math.round(LATE.rushChance*100)}% chance).`);news=(news?news+' ':'')+`⚡ Rush day: ${names.join(' & ')}`;}}
  if(!news)return;save();lateText=news;lateUntil=Date.now()+6000;playSound('levelup');lastKey='';render();setTimeout(()=>{lastKey='';render();},6100);}
render();save();syncMute();panTo(40,-20,false); // phones start at the top: the street and the door
lateNews(); // a save loaded on a Rush day still tells you who can rush
if(STARUP.length)setTimeout(starUp,1200); // e.g. a save that just finished Level 1
/* button clicks: a button press plays the click, unless the press already made its own sound (Advance, treats, Catch!, ...).
   Cats and dogs on the floor are buttons too, but tapping them isn't a button click. */
let clickN0=0;
addEventListener('click',()=>{clickN0=SOUND_CALLS;},true); // before the press is handled
document.addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(b&&!b.classList.contains('walker')&&SOUND_CALLS===clickN0)playSound('click');}); // after it
