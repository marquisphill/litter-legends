/* Litter Legends — drawing. Everything visual about cats, clients and stalls lives here.
   Replace these functions (or swap in sprite images from /art) to restyle the game. */

/* ===== CAT ARCHETYPES =====
   One drawing per personality, all the same height (feet at y=0, ear tips near y=-55).
   Every archetype keeps class="tail" and class="ear l"/"ear r" so the readiness animations work.
   c.color = main coat, c.stripe = markings. */
const lum=h=>{const n=parseInt(h.slice(1),16);return((n>>16&255)*.3+(n>>8&255)*.59+(n&255)*.11)/255;};
const pupil=c=>lum(c.color)<.35?'#f6d365':'#1b1b1b';
/* outline = the coat colour, darkened (lighter outline on very dark coats so it still shows) */
const outline=c=>{const n=parseInt(c.color.slice(1),16),f=lum(c.color)<.25?1.6:.55,ch=v=>Math.max(0,Math.min(255,Math.round(v*f)));
  return '#'+[n>>16&255,n>>8&255,n&255].map(v=>ch(v).toString(16).padStart(2,'0')).join('');};
const ARCH={
  /* STEADY — medium build, short tabby coat, calm round eyes */
  steady:(c)=>{const e=pupil(c);return `
    <path class="tail" d="M10 -6 q18 -4 14 -24" stroke="${c.color}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <ellipse cx="0" cy="-14" rx="13" ry="15" fill="${c.color}"/>
    <ellipse cx="0" cy="-12" rx="7" ry="10" fill="#fff" opacity=".18"/>
    <path d="M-8 -22 q8 3 16 0 M-10 -15 q10 3 20 0 M-9 -8 q9 3 18 0" stroke="${c.stripe}" stroke-width="2" fill="none"/>
    <ellipse cx="-5" cy="-1" rx="4" ry="2.4" fill="${c.color}"/><ellipse cx="5" cy="-1" rx="4" ry="2.4" fill="${c.color}"/>
    <polygon class="ear l" points="-10,-40 -8,-53 -1,-45" fill="${c.color}"/><polygon class="ear r" points="10,-40 8,-53 1,-45" fill="${c.color}"/>
    <polygon points="-8,-43 -7.5,-49 -4,-45" fill="#e8a0ae"/><polygon points="8,-43 7.5,-49 4,-45" fill="#e8a0ae"/>
    <circle cx="0" cy="-36" r="11" fill="${c.color}"/>
    <path d="M-5 -45 l1 3 M0 -46 v3 M5 -45 l-1 3" stroke="${c.stripe}" stroke-width="1.6" stroke-linecap="round"/>
    <ellipse cx="0" cy="-31.5" rx="5.5" ry="3.6" fill="#fff" opacity=".3"/>
    <circle cx="-4" cy="-37" r="2" fill="${e}"/><circle cx="4" cy="-37" r="2" fill="${e}"/>
    <circle cx="-3.4" cy="-37.7" r=".6" fill="#fff"/><circle cx="4.6" cy="-37.7" r=".6" fill="#fff"/>
    <path d="M-1.6 -33 h3.2 l-1.6 2z" fill="#e58a9a"/>
    <path d="M-2.2 -30.4 q1.1 1.2 2.2 0 q1.1 1.2 2.2 0" stroke="#1b1b1b" stroke-width=".7" fill="none"/>`;},

  /* DIVA — slim under long fluffy fur, neck ruff, plume tail, lashes, smug */
  diva:(c)=>`
    <path class="tail" d="M9 -6 q22 -2 17 -27 q-1 -5 -5 -4" stroke="${c.color}" stroke-width="9" fill="none" stroke-linecap="round"/>
    <path d="M9 -6 q22 -2 17 -27" stroke="#fff" stroke-width="3" opacity=".25" fill="none" stroke-linecap="round"/>
    <path d="M-11 -2 q-3 -14 3 -24 h16 q6 10 3 24 q-11 4 -22 0z" fill="${c.color}"/>
    <path d="M-11 -2 l-2 -3 l2 -2 l-2 -4 l2 -2 M11 -2 l2 -3 l-2 -2 l2 -4 l-2 -2" stroke="${c.color}" stroke-width="2.5" fill="none" stroke-linejoin="round"/>
    <g fill="${c.color}">${[-10,-6,-2,2,6,10].map(x=>`<circle cx="${x}" cy="${-25+Math.abs(x)*.25}" r="4.2"/>`).join('')}</g>
    <g fill="#fff" opacity=".28">${[-7,-2.5,2.5,7].map(x=>`<circle cx="${x}" cy="-23.5" r="3.2"/>`).join('')}</g>
    <ellipse cx="-3.5" cy="-1" rx="3.2" ry="2.2" fill="${c.color}"/><ellipse cx="3.5" cy="-1" rx="3.2" ry="2.2" fill="${c.color}"/>
    <polygon class="ear l" points="-9,-43 -8.5,-57 -2,-47" fill="${c.color}"/><polygon class="ear r" points="9,-43 8.5,-57 2,-47" fill="${c.color}"/>
    <path d="M-8.5 -57 l-1 -3 M8.5 -57 l1 -3" stroke="${c.color}" stroke-width="1.4" stroke-linecap="round"/>
    <polygon points="-7.5,-46 -7.5,-53 -4,-47" fill="#e8a0ae"/><polygon points="7.5,-46 7.5,-53 4,-47" fill="#e8a0ae"/>
    <circle cx="0" cy="-38" r="10.5" fill="${c.color}"/>
    <polygon points="-10,-38 -15.5,-34 -10,-32" fill="${c.color}"/><polygon points="10,-38 15.5,-34 10,-32" fill="${c.color}"/>
    <path d="M-7 -38.4 q2.5 -2 5 0 M2 -38.4 q2.5 -2 5 0" stroke="#1b1b1b" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <path d="M-7 -38.4 l-1.6 -1.4 M-6.2 -39.3 l-1 -1.8 M7 -38.4 l1.6 -1.4 M6.2 -39.3 l1 -1.8" stroke="#1b1b1b" stroke-width=".8" stroke-linecap="round"/>
    <ellipse cx="-6" cy="-34.5" rx="2" ry="1.1" fill="#f2a3b5" opacity=".7"/><ellipse cx="6" cy="-34.5" rx="2" ry="1.1" fill="#f2a3b5" opacity=".7"/>
    <path d="M-1.3 -35 h2.6 l-1.3 1.6z" fill="#e58a9a"/>
    <path d="M-1.4 -32 q1.8 1 3.6 -.6" stroke="#1b1b1b" stroke-width=".8" fill="none" stroke-linecap="round"/>`,

  /* SCAREDY — skinny, short fine fur, big ears, huge eyes, worried brows, tail tucked */
  scaredy:(c)=>{const light=lum(c.color)<.35?'#ffffff':'#1b1b1b';return `
    <path class="tail" d="M8 -3 q13 3 4 6 q-9 2 -17 0" stroke="${c.color}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M-9 -1 q-2 -14 2 -26 h14 q4 12 2 26 q-9 3 -18 0z" fill="${c.color}"/>
    <path d="M-3 -18 l1 2 M2 -14 l1 2 M-4 -9 l1 2 M3 -6 l1 2" stroke="${c.stripe}" stroke-width="1" stroke-linecap="round"/>
    <rect x="-6" y="-6" width="3" height="6" rx="1.5" fill="${c.color}"/><rect x="3" y="-6" width="3" height="6" rx="1.5" fill="${c.color}"/>
    <polygon class="ear l" points="-11,-40 -13,-58 -2,-45" fill="${c.color}"/><polygon class="ear r" points="11,-40 13,-58 2,-45" fill="${c.color}"/>
    <polygon points="-9.5,-43 -11,-54 -4,-45.5" fill="#e8a0ae"/><polygon points="9.5,-43 11,-54 4,-45.5" fill="#e8a0ae"/>
    <circle cx="0" cy="-36" r="11" fill="${c.color}"/>
    <circle cx="-4.5" cy="-37" r="3.8" fill="#fff"/><circle cx="4.5" cy="-37" r="3.8" fill="#fff"/>
    <circle cx="-4.2" cy="-36.6" r="2.6" fill="#1b1b1b"/><circle cx="4.2" cy="-36.6" r="2.6" fill="#1b1b1b"/>
    <circle cx="-3.4" cy="-37.6" r=".9" fill="#fff"/><circle cx="5" cy="-37.6" r=".9" fill="#fff"/>
    <path d="M-8 -42 L-3 -43.6 M8 -42 L3 -43.6" stroke="${light}" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M-1.2 -32.4 h2.4 l-1.2 1.4z" fill="#e58a9a"/>
    <path d="M-2.4 -29.6 q.8 -.9 1.6 0 q.8 .9 1.6 0 q.8 -.9 1.6 0" stroke="${light}" stroke-width=".7" fill="none"/>`;},

  /* GREMLIN — chunky, scruffy tufts, notched + bent ears, mismatched eyes, snaggletooth, kinked tail */
  gremlin:(c)=>{const e=pupil(c);return `
    <path class="tail" d="M13 -5 l8 -4 l-3 -8 l7 -6 l-1 -4" stroke="${c.color}" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <ellipse cx="0" cy="-14" rx="16" ry="15" fill="${c.color}"/>
    <polygon points="-15,-18 -21,-14 -16,-11 -20,-7 -14,-6" fill="${c.color}"/><polygon points="15,-18 21,-14 16,-11 20,-7 14,-6" fill="${c.color}"/>
    <path d="M-10 -21 l3 2 l3 -2 l3 2 M-12 -13 l3 2 l3 -2 l3 2 l3 -2 M2 -16 l3 2 l3 -2 M3 -8 l3 2 l3 -2" stroke="${c.stripe}" stroke-width="1.8" fill="none" stroke-linejoin="round"/>
    <ellipse cx="-7" cy="-1" rx="5" ry="2.8" fill="${c.color}"/><ellipse cx="7" cy="-1" rx="5" ry="2.8" fill="${c.color}"/>
    <polygon class="ear l" points="-11,-41 -9,-54 -6.5,-50 -5,-52.5 -2,-45" fill="${c.color}"/>
    <polygon class="ear r" points="10,-41 15,-50 3,-46" fill="${c.color}"/>
    <circle cx="0" cy="-36" r="12" fill="${c.color}"/>
    <polygon points="-12,-37 -17.5,-34.5 -12,-32 -16,-30 -10,-29" fill="${c.color}"/><polygon points="12,-37 17.5,-34.5 12,-32 16,-30 10,-29" fill="${c.color}"/>
    <polygon points="-3,-47 -1,-52 0,-47.5 2,-51 3,-47" fill="${c.color}"/>
    <path d="M-7.5 -41.5 L-2 -39.6 M7.5 -41.5 L2 -39.6" stroke="#1b1b1b" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="-4.5" cy="-36.6" r="2.7" fill="#fff"/><circle cx="-4.3" cy="-36.4" r="1.7" fill="${e==='#1b1b1b'?'#3a7d44':e}"/><circle cx="-4.3" cy="-36.4" r=".8" fill="#1b1b1b"/>
    <path d="M2.5 -37 l4.5 -.4" stroke="#1b1b1b" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M5 -34 l3 3.2" stroke="#e58a9a" stroke-width="1" stroke-linecap="round"/>
    <path d="M-1.8 -33.4 h3.6 l-1.8 2z" fill="#c9707f"/>
    <path d="M-3 -29.8 q3 2 6 0" stroke="#1b1b1b" stroke-width=".9" fill="none"/>
    <polygon points=".6,-29 2,-29 1.3,-27" fill="#fff"/>`;}
};
/* a sitting cat with its feet at (x,y); the drawing comes from its personality */
function catArt(x,y,c,confused){
  const draw=ARCH[c.pers]||ARCH.steady;
  return `<g transform="translate(${x} ${y})" stroke="${outline(c)}" stroke-width=".9" stroke-linejoin="round">${draw(c)}${confused?'<text x="12" y="-52" class="q">?</text>':''}</g>`;
}

/* a cat walking around the floor (the renderer moves it; feet are at the bottom centre) */
/* pixel=false for tiny thumbnails: the pixel filter needs at least ~40px of height to render */
function walkerArt(c,pixel=true){
  return `<svg viewBox="-26 -60 56 64" aria-hidden="true"><ellipse cx="0" cy="1" rx="13" ry="3" class="shadow"/><g ${pixel?'filter="url(#px)"':''}>${catArt(0,0,c,c.blocked)}</g></svg>`;
}

/* a client waiting outside, holding their cat */
function personArt(o){
  return `<svg viewBox="0 0 64 104" aria-hidden="true">
  <ellipse cx="32" cy="101" rx="16" ry="3" class="shadow"/><g filter="url(#pxp)">
  <rect x="22" y="70" width="8" height="30" rx="3" fill="#2c2a3a"/><rect x="34" y="70" width="8" height="30" rx="3" fill="#2c2a3a"/>
  <rect x="16" y="32" width="32" height="42" rx="10" fill="${o.shirt}"/>
  <circle cx="32" cy="20" r="12" fill="${o.skin}"/>
  <path d="M20 16 q12 -14 24 0 q-2 -8 -12 -9 q-10 1 -12 9z" fill="#2a1d18"/>
  <g transform="translate(32 80) scale(.82)">${catArt(0,0,o,false)}</g>
  <rect x="14" y="76" width="36" height="7" rx="3.5" fill="${o.skin}"/></g></svg>`;
}

/* one bathroom stall (an arch). c = cat assigned to it, or null when open */
function stallArt(c,locked){
  let s=`<svg viewBox="0 0 120 120" aria-hidden="true">
  <path d="M4 120 V54 A56 56 0 0 1 116 54 V120 Z" class="arch"/>
  <path d="M14 120 V58 A46 46 0 0 1 106 58 V120 Z" class="archin"/>
  <rect x="14" y="110" width="92" height="10" class="stallfloor"/>`;
  if(locked)return s+`<g class="lock"><rect x="50" y="66" width="20" height="16" rx="3"/><path d="M54 66 v-5 a6 6 0 0 1 12 0 v5" fill="none" stroke-width="3"/></g></svg>`;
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
  if(c)s+=`<circle cx="60" cy="22" r="6" fill="${c.color}" class="tagdot"/>`;
  return s+'</svg>';
}

/* a pile of tracked litter on the floor */
function messArt(){
  return `<svg viewBox="0 0 40 20" aria-hidden="true"><ellipse cx="20" cy="13" rx="17" ry="6" fill="#e9dab4"/>
  <circle cx="10" cy="11" r="2" fill="#cdb98a"/><circle cx="24" cy="9" r="2.4" fill="#cdb98a"/><circle cx="30" cy="14" r="1.8" fill="#cdb98a"/></svg>`;
}
