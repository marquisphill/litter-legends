/* Chat le Tub — the tutorial. On a new game, while Corner and Panela are in, cards walk the player through the game one at a time:
   each one dims the screen around the thing it explains (S.tut.step), one waits for the player to press Advance, then the player
   practices and a few cards pop up when things happen (first graduate, dirty litter). It ends when both practice cats have graduated,
   or when the player skips it. Words live in TUTORIAL (config.js). The game clock waits while a card is up. */
let tutCur=null,tutDoor=false,tutGap=0; // tutCur: the card on screen ({key, d}); tutDoor: the tutorial opened the door page (unfolded foldables); tutGap: no card before this time
const tutOn=()=>TUTORIAL.on&&S.tut&&!S.tut.done;
function tutPause(){return !!tutCur&&tutOn();}
/* the first piece of the screen matching sel that can actually be seen */
function tutFind(sel){for(const el of document.querySelectorAll(sel)){const r=tutRect(el);
  if(r.right-r.left>8&&r.bottom-r.top>8&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth&&getComputedStyle(el).visibility!=='hidden')return el;}return null;}
/* an element's box; inside the academy (which pans on phones) only the part in view */
function tutRect(el){const b=el.getBoundingClientRect(),yw=el.closest('.yardwrap');if(!yw)return b;const w=yw.getBoundingClientRect();
  return{left:Math.max(b.left,w.left),top:Math.max(b.top,w.top),right:Math.min(b.right,w.right),bottom:Math.min(b.bottom,w.bottom)};}
const TUT_AT={pips:'#catdetail .pips',portrait:'#portrait',pers:'#catdetail .ptags .tag',advance:'#catdetail .actions .advance',treat:'#dt',
  stall:'#stalls .stall:not(.locked)',door:'#catdetail .doorstack .door, #door .door',chat:'#catdetail .doorstack .talkbtn, #door .talkbtn',
  shop:'#ups',stars:'#stars',grads:'#gradbtn',scrub:'.scrub'};
function tutFill(t){const c=selCatObj()||{};return t.replaceAll('{cat}',esc(tutCur&&tutCur.name||c.name||'Corner')).replaceAll('{cleanup}',CFG.cleanup).replaceAll('{treat}',CFG.treatCost)
  .replaceAll('{dirty}',LITTER.dirtyAfter).replaceAll('{taps}',LITTER.cleanTaps).replaceAll('{shoo}',DOG.shooTaps);}
/* what card the saved step means */
function tutDef(key){if(key!=='step')return TUTORIAL[key];const d=TUTORIAL.steps[S.tut.step];return d&&d.result?TUTORIAL.result[S.tut.res==='up'?'up':'no']:d;}
function tutEl(){let el=$('tut');if(!el){el=document.createElement('div');el.id='tut';el.innerHTML='<div class="tutspot"></div><div class="tutcard" role="dialog" aria-live="polite"></div>';document.body.appendChild(el);}return el;}
/* the screen the card explains: phones open the right tab, unfolded foldables open the door page, the academy pans to a stall */
function tutPrep(d){
  if(stacked.matches&&d.tab)$('side').dataset.tab=d.tab;
  const wantDoor=d.tab==='door'&&squareQ.matches&&!book.matches;
  if(wantDoor&&!doorPage){doorPage=true;tutDoor=true;lineChat=null;lastKey='';render();}
  else if(!wantDoor&&tutDoor){tutDoor=false;doorPage=false;lastKey='';render();}
  if(d.at==='stall'||d.at==='scrub'){const t=tutFind(TUT_AT[d.at])||document.querySelector(TUT_AT[d.at]);if(t){const fr=$('floor').getBoundingClientRect(),r=t.getBoundingClientRect();
    if(fr.width)panTo((r.left+r.width/2-fr.left)/fr.width*100,(r.top+r.height/2-fr.top)/fr.height*100,true);}}}
function tutShow(key,sound,name){const d=tutDef(key);if(!d){tutEnd();return;}tutCur={key,d,name};tutPrep(d);hushOff();
  const el=tutEl(),n=TUTORIAL.steps.length,last=key==='done';
  const body=d.lines?`<ul>${d.lines.map(l=>`<li>${tutFill(l)}</li>`).join('')}</ul>`:`<p>${tutFill(d.text)}</p>`;
  el.querySelector('.tutcard').innerHTML=`<b class="tuttitle">${tutFill(d.title)}</b>${body}<div class="tutfoot">${key==='step'?`<span class="tutn">${S.tut.step+1} / ${n}</span>`:'<span></span>'}
    ${last?'':`<button class="tutskip" data-act="tutskip">${TUTORIAL.skip}</button>`}${d.wait?'':`<button class="tutnext" data-act="tutnext">${last?TUTORIAL.finish:TUTORIAL.next}</button>`}</div>`;
  el.classList.toggle('waiting',!!d.wait);el.hidden=false;document.body.classList.add('tutup');tutPlace();
  if(sound)playSound('tutorial'); // a card that pops up on its own (silent slot until Phill sends a file)
  const nb=el.querySelector('.tutnext');if(nb&&!stacked.matches)nb.focus({preventScroll:true});}
function tutHide(){tutCur=null;const el=$('tut');if(el)el.hidden=true;document.body.classList.remove('tutup');}
function tutEnd(){S.tut={done:true};save();tutHide();if(tutDoor){tutDoor=false;doorPage=false;lastKey='';render();}}
/* where the card goes: next to what it points at, inside the screen half it's on (foldables open like a book or a laptop) */
function tutArea(x,y){const W=innerWidth,H=innerHeight,v=window.viewport&&window.viewport.segments;
  if(v&&v.length>1){const sg=v.find(r=>x>=r.x&&x<r.x+r.width&&y>=r.y&&y<r.y+r.height)||v[v.length-1];return{l:sg.x,t:sg.y,r:sg.x+sg.width,b:sg.y+sg.height};}
  if(book.matches)return x<W/2?{l:0,t:0,r:W/2,b:H}:{l:W/2,t:0,r:W,b:H};
  if(matchMedia('(vertical-viewport-segments: 2)').matches)return y<H/2?{l:0,t:0,r:W,b:H/2}:{l:0,t:H/2,r:W,b:H};
  return{l:0,t:0,r:W,b:H};}
function tutPlace(){if(!tutCur)return;const el=$('tut'),spot=el.querySelector('.tutspot'),card=el.querySelector('.tutcard'),d=tutCur.d;
  const t=d.at&&tutFind(TUT_AT[d.at]);el.classList.toggle('nospot',!t);
  let r=null;if(t){const b=tutRect(t),p=6;r={left:Math.max(2,b.left-p),top:Math.max(2,b.top-p),right:Math.min(innerWidth-2,b.right+p),bottom:Math.min(innerHeight-2,b.bottom+p)};
    Object.assign(spot.style,{left:r.left+'px',top:r.top+'px',width:(r.right-r.left)+'px',height:(r.bottom-r.top)+'px'});}
  const a=r?tutArea((r.left+r.right)/2,(r.top+r.bottom)/2):tutArea(innerWidth*.75,innerHeight/4),m=10;
  card.style.width=Math.min(360,a.r-a.l-2*m)+'px';const cw=card.offsetWidth,ch=card.offsetHeight;let x,y;
  if(!r){x=(a.l+a.r-cw)/2;y=(a.t+a.b-ch)/2;}
  else{x=(r.left+r.right-cw)/2;const below=a.b-r.bottom,above=r.top-a.t;
    if(below>=ch+m*2)y=r.bottom+m;else if(above>=ch+m*2)y=r.top-m-ch;
    else{const right=a.r-r.right,left=r.left-a.l; // no room above or below: beside it, or else over the far end of it
      if(right>=cw+m*2){x=r.right+m;y=(r.top+r.bottom-ch)/2;}else if(left>=cw+m*2){x=r.left-m-cw;y=(r.top+r.bottom-ch)/2;}
      else y=below>=above?a.b-ch-m:a.t+m;}}
  card.style.left=Math.round(Math.max(a.l+m,Math.min(a.r-cw-m,x)))+'px';card.style.top=Math.round(Math.max(a.t+m,Math.min(a.b-ch-m,y)))+'px';}
/* the player pressed Advance (out: 'up' | 'stay' | 'back' | 'grad'): the waiting card moves on to say how it went */
function tutAdvanced(out){if(!tutOn()||!tutCur||tutCur.key!=='step'||tutCur.d.wait!=='adv'||!out)return;S.tut.res=out==='up'||out==='grad'?'up':'no';S.tut.step++;save();
  tutHide();tutGap=Date.now()+(out==='up'?900:2000);} // let the stage-up (or the cat's "not yet") show first
function tutNext(){if(!tutCur)return;const k=tutCur.key;
  if(k==='done'){tutEnd();return;}
  if(k==='step'){S.tut.step++;save();if(S.tut.step<TUTORIAL.steps.length){tutShow('step');return;}}
  else S.tut[k]=true;
  save();tutHide();if(tutDoor){tutDoor=false;doorPage=false;lastKey='';render();}}
/* practice: cards for things as they happen. They wait for ceremonies, star pop-ups, open chats and help sheets to finish */
function tutWatch(){if(!tutOn()){if(tutCur)tutHide();return;}
  if(tutCur){tutPlace();return;}
  if(Date.now()<tutGap)return;
  if(S.tut.step<TUTORIAL.steps.length){tutShow('step',true);return;} // a new game, or a reload in the middle
  const busy=celebrating.size||STARUP.length||document.querySelector('.starup')||levelUntil>Date.now()||openModal||!$('chatsheet').hidden||reuniting;if(busy)return;
  const left=S.slots.some(s=>s.cat&&s.cat.tutorial);
  if(!left&&(S.tutGrads||0)>=STARTERS.length){tutShow('done',true);return;}
  if(!S.tut.grad&&(S.tutGrads||0)>=1){if(left){const g=S.grads.find(x=>STARTERS.some(t=>t.name===x.name));tutShow('grad',true,g&&g.name);return;}
    S.tut.grad=true;} // both graduated together: straight to the last card
  if(!S.tut.dirty&&tutFind('.scrub')){tutShow('dirty',true);return;}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;
  if(b.dataset.act==='tutnext')tutNext();else if(b.dataset.act==='tutskip')tutEnd();});
addEventListener('resize',()=>tutPlace());
setInterval(tutWatch,250);
