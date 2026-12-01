/* ===== ICONS (Phill 2026-11-30): no emojis anywhere in the game. ChatGPT drew 90 icons (img/ui/icons/icon_<name>@1x/2x/3x.png).
   Every emoji the game shows is swapped for its icon as it reaches the screen, so config text, tutorial cards, logs and buttons keep their
   emoji in the source and need no other change. Chat bubbles and the message notification drop their emojis instead (Phill: owners' texts
   lose them, no stickers). Next to each icon the emoji stays as hidden text (screen readers, tests); it is never visible. ===== */
const ICON_DIR='img/ui/icons/';
const EMOJI_ICONS={
'⏰':'alarm','🌟':'bigstar','💼':'briefcase','📞':'callback','🫶':'care','👆':'catch','✓':'check','✕':'close','🪙':'coin','💪':'confidence','👥':'crowd',
'📅':'day','💩':'dirty','🐶':'dog','😱':'eek','🚪':'expel','🏁':'finish','🎯':'follow','🇫🇷':'french','🎁':'gift','💛':'golden','🎓':'grad','💰':'haggle',
'♡':'heart','🙂':'hello','🏠':'home','🏋️':'homework','🏋':'homework','⏳':'hourglass','🤗':'hug','😹':'joke','💌':'letter','⬆':'levelup','🚽':'lid',
'🔒':'locked','📜':'log','👀':'look','🍀':'lucky','🎭':'masks','😾':'mood_1','😼':'mood_2','😺':'mood_4','😻':'mood_5','💢':'mood_down','💤':'nap','😿':'nervous',
'👃':'nose','💦':'notready','👌':'ok','😬':'oops','🐾':'paw','📱':'phone','🔁':'repeat','↺':'reset','💞':'reunite','🏃':'run','⚡':'rushday','🧽':'scrub',
'💨':'shoo','🧹':'shop_sweep','🔮':'shop_whisper','🛍️':'shopping','🛍':'shopping','😴':'sleepy','😊':'smile','🔇':'sound_off','🔊':'sound_on','✨':'sparkle',
'💡':'stageup','⭐':'star_full','★':'star_full','🐱':'tab_cats','💬':'tab_chat','🛒':'tab_shop','🙏':'thanks','🤔':'thinking','🐟':'treat','🏆':'trophy',
'💗':'twin_hint','👯':'twins','🔓':'unlocked','😤':'upset','🏅':'veteran','🚶':'walk','👋':'wave','😉':'wink','🤢':'yuck','😋':'yum'};
/* the same emoji means a different icon in a few places */
function iconFor(e,el){
  if(e==='📜'&&el&&el.closest('.tabs,.sh-head'))return 'tab_contracts';
  if(e==='🐱'&&el&&el.closest('.moodm'))return 'mood_3';
  if(e==='💗'&&el&&el.closest('.mdelta'))return 'mood_up';
  return EMOJI_ICONS[e];}
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const ICON_RE=new RegExp('('+Object.keys(EMOJI_ICONS).sort((a,b)=>b.length-a.length).map(reEsc).join('|')+')️?','gu');
const OTHER_EMO=/(?:\p{Extended_Pictographic}|\p{Regional_Indicator})️?(?:‍\p{Extended_Pictographic}️?)*/gu;
function hasEmo(t){ICON_RE.lastIndex=0;OTHER_EMO.lastIndex=0;return ICON_RE.test(t)||OTHER_EMO.test(t);}
function noEmo(t){return t.replace(ICON_RE,'').replace(OTHER_EMO,'').replace(/️/g,'').replace(/ {2,}/g,' ');}
const SVGNS='http://www.w3.org/2000/svg';
function iconNode(n,e){const w=document.createElement('i');w.className='eico';
  w.innerHTML=`<img src="${ICON_DIR}icon_${n}@3x.png" alt="" aria-hidden="true" draggable="false"><span class="emo">${e}</span>`;return w;}
function iconText(node){
  const t=node.nodeValue,p=node.parentNode;if(!t||!p||!p.closest||!hasEmo(t))return;
  if(p.closest('script,style,.eico'))return;
  if(p.closest('.msg,.notetext')){node.nodeValue=noEmo(t);return;}            // chat texts: emojis removed
  if(p.namespaceURI===SVGNS){                                                 // tutorial pictures: an <image> where the <text> was
    ICON_RE.lastIndex=0;const m=ICON_RE.exec(t),n=m&&iconFor(m[1],p);
    if(!n){node.nodeValue=noEmo(t);return;}
    const fs=parseFloat(p.getAttribute('font-size'))||parseFloat(getComputedStyle(p).fontSize)||16;
    const im=document.createElementNS(SVGNS,'image');im.setAttribute('href',ICON_DIR+'icon_'+n+'@3x.png');
    im.setAttribute('x',(+p.getAttribute('x')||0));im.setAttribute('y',(+p.getAttribute('y')||0)-fs);
    im.setAttribute('width',fs*1.2);im.setAttribute('height',fs*1.2);
    const cls=p.getAttribute('class');if(cls)im.setAttribute('class',cls);p.replaceWith(im);return;}
  const frag=document.createDocumentFragment();
  t.split(ICON_RE).forEach((s,i)=>{if(i%2){const n=iconFor(s,p);if(n)frag.appendChild(iconNode(n,s));}else if(s)frag.appendChild(document.createTextNode(noEmo(s)));});
  p.replaceChild(frag,node);}
function iconAttr(el){for(const a of ['title','placeholder'])if(el.hasAttribute&&el.hasAttribute(a)){const v=el.getAttribute(a);if(hasEmo(v))el.setAttribute(a,noEmo(v).trim());}}
function iconWalk(root){
  if(root.nodeType===3){iconText(root);return;}if(root.nodeType!==1)return;
  iconAttr(root);root.querySelectorAll('[title],[placeholder]').forEach(iconAttr);
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),a=[];while(w.nextNode())a.push(w.currentNode);a.forEach(iconText);}
iconWalk(document.body);
new MutationObserver(ms=>{for(const m of ms){
  if(m.type==='characterData')iconText(m.target);else if(m.type==='attributes')iconAttr(m.target);else m.addedNodes.forEach(iconWalk);}})
  .observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title','placeholder']});
document.title=noEmo(document.title).trim();
