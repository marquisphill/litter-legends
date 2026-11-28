/* Litter Legends — drawing. Everything visual about cats, clients and stalls lives here.
   Replace these functions (or swap in sprite images from /art) to restyle the game. */

/* a sitting cat with its feet at (x,y) */
function catArt(x,y,c,confused){
  return `<g transform="translate(${x} ${y})">
  <path class="tail" d="M10 -6 q18 -4 14 -24" stroke="${c.color}" stroke-width="5" fill="none" stroke-linecap="round"/>
  <ellipse cx="0" cy="-14" rx="13" ry="15" fill="${c.color}"/>
  <path d="M-8 -22 q8 3 16 0 M-10 -15 q10 3 20 0 M-9 -8 q9 3 18 0" stroke="${c.stripe}" stroke-width="2" fill="none"/>
  <polygon class="ear l" points="-10,-40 -8,-53 -1,-45" fill="${c.color}"/><polygon class="ear r" points="10,-40 8,-53 1,-45" fill="${c.color}"/>
  <circle cx="0" cy="-36" r="11" fill="${c.color}"/>
  <circle cx="-4" cy="-37" r="1.9" fill="#1b1b1b"/><circle cx="4" cy="-37" r="1.9" fill="#1b1b1b"/>
  <path d="M-1.6 -33 h3.2 l-1.6 2z" fill="#e58a9a"/>
  ${confused?'<text x="12" y="-50" class="q">?</text>':''}</g>`;
}

/* a cat walking around the floor (the renderer moves it; feet are at the bottom centre) */
function walkerArt(c){
  return `<svg viewBox="-26 -60 56 64" aria-hidden="true"><ellipse cx="0" cy="1" rx="13" ry="3" fill="rgba(0,0,0,.18)"/>${catArt(0,0,c,c.blocked)}</svg>`;
}

/* a client waiting outside, holding their cat */
function personArt(o){
  return `<svg viewBox="0 0 64 104" aria-hidden="true">
  <ellipse cx="32" cy="101" rx="16" ry="3" fill="rgba(0,0,0,.2)"/>
  <rect x="22" y="70" width="8" height="30" rx="3" fill="#2c2a3a"/><rect x="34" y="70" width="8" height="30" rx="3" fill="#2c2a3a"/>
  <rect x="16" y="32" width="32" height="42" rx="10" fill="${o.shirt}"/>
  <circle cx="32" cy="20" r="12" fill="${o.skin}"/>
  <path d="M20 16 q12 -14 24 0 q-2 -8 -12 -9 q-10 1 -12 9z" fill="#2a1d18"/>
  <g transform="translate(32 80) scale(.82)">${catArt(0,0,o,false)}</g>
  <rect x="14" y="76" width="36" height="7" rx="3.5" fill="${o.skin}"/></svg>`;
}

/* one bathroom stall (an arch). c = cat assigned to it, or null when open */
function stallArt(c,locked){
  let s=`<svg viewBox="0 0 120 120" aria-hidden="true">
  <path d="M4 120 V54 A56 56 0 0 1 116 54 V120 Z" class="arch"/>
  <rect x="4" y="110" width="112" height="10" class="stallfloor"/>`;
  if(locked)return s+`<text x="60" y="72" text-anchor="middle" class="sign">Locked</text></svg>`;
  s+=`<rect x="84" y="56" width="22" height="34" rx="4" class="por"/>
  <path d="M60 90 h40 v4 q0 12 -12 15 l1 2 h-16 l1 -2 q-14 -3 -14 -15z" class="por"/>
  <ellipse cx="80" cy="90" rx="21" ry="5" class="por"/>`;
  const st=c?c.stage:0;
  if(st<=2){const stool=[0,7,14][st],top=110-11-stool;
    if(stool)s+=`<rect x="13" y="${110-stool}" width="34" height="${stool}" class="stool"/>`;
    s+=`<rect x="10" y="${top}" width="40" height="11" rx="2" class="box"/><rect x="12" y="${top-1.5}" width="36" height="3.5" rx="1.5" class="litter"/>`;}
  else if(st===3)s+=`<rect x="60" y="79" width="40" height="11" rx="2" class="box"/><rect x="62" y="77.5" width="36" height="3.5" rx="1.5" class="litter"/>`;
  else{const r=[0,6,11][st-4];
    s+=`<ellipse cx="80" cy="89" rx="20" ry="5" class="trainer"/><ellipse cx="80" cy="88.5" rx="16" ry="3.6" class="litter"/>`;
    if(r)s+=`<ellipse cx="80" cy="88.5" rx="${r}" ry="${(r*.3).toFixed(1)}" class="water"/>`;}
  if(c&&c.blocked)s+=`<ellipse cx="80" cy="87" rx="22" ry="6" class="por"/>`;
  if(!c)s+=`<text x="60" y="44" text-anchor="middle" class="sign">Open</text>`;
  return s+'</svg>';
}

/* a pile of tracked litter on the floor */
function messArt(){
  return `<svg viewBox="0 0 40 20" aria-hidden="true"><ellipse cx="20" cy="13" rx="17" ry="6" fill="#e9dab4"/>
  <circle cx="10" cy="11" r="2" fill="#cdb98a"/><circle cx="24" cy="9" r="2.4" fill="#cdb98a"/><circle cx="30" cy="14" r="1.8" fill="#cdb98a"/></svg>`;
}
