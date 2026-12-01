/* Litter Legends — drawing. Everything visual about cats, clients and stalls lives here.
   Replace these functions (or swap in sprite images from /art) to restyle the game. */

/* ===== CAT ARCHETYPES =====
   One drawing per personality, all the same height (feet at y=0, ear tips near y=-55).
   Every archetype keeps class="tail" and class="ear l"/"ear r" (a group holding the whole ear, inside included) so the readiness animations work.
   c.color = main coat, c.stripe = markings. */
const lum=h=>{const n=parseInt(h.slice(1),16);return((n>>16&255)*.3+(n>>8&255)*.59+(n&255)*.11)/255;};
/* closed eyes for a napping cat (shown instead of the open ones by CSS: .napping) */
const shut=(c,y,dx=4,w=2.2)=>`<path class="shut" d="M${-dx-w} ${y} q${w} ${w*.8} ${w*2} 0 M${dx-w} ${y} q${w} ${w*.8} ${w*2} 0" stroke="${lum(c.color)<.35?'#efe6da':'#1b1b1b'}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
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
    <g class="ear l"><polygon points="-10,-40 -8,-53 -1,-45" fill="${c.color}"/><polygon points="-8,-43 -7.5,-49 -4,-45" fill="#e8a0ae"/></g>
    <g class="ear r"><polygon points="10,-40 8,-53 1,-45" fill="${c.color}"/><polygon points="8,-43 7.5,-49 4,-45" fill="#e8a0ae"/></g>
    <circle cx="0" cy="-36" r="11" fill="${c.color}"/>
    <path d="M-5 -45 l1 3 M0 -46 v3 M5 -45 l-1 3" stroke="${c.stripe}" stroke-width="1.6" stroke-linecap="round"/>
    <ellipse cx="0" cy="-31.5" rx="5.5" ry="3.6" fill="#fff" opacity=".3"/>
    <g class="eyes"><circle cx="-4" cy="-37" r="2" fill="${e}"/><circle cx="4" cy="-37" r="2" fill="${e}"/>
    <circle cx="-3.4" cy="-37.7" r=".6" fill="#fff"/><circle cx="4.6" cy="-37.7" r=".6" fill="#fff"/></g>${shut(c,-37)}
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
    <g class="ear l"><polygon points="-9,-43 -8.5,-57 -2,-47" fill="${c.color}"/><path d="M-8.5 -57 l-1 -3" stroke="${c.color}" stroke-width="1.4" stroke-linecap="round"/><polygon points="-7.5,-46 -7.5,-53 -4,-47" fill="#e8a0ae"/></g>
    <g class="ear r"><polygon points="9,-43 8.5,-57 2,-47" fill="${c.color}"/><path d="M8.5 -57 l1 -3" stroke="${c.color}" stroke-width="1.4" stroke-linecap="round"/><polygon points="7.5,-46 7.5,-53 4,-47" fill="#e8a0ae"/></g>
    <circle cx="0" cy="-38" r="10.5" fill="${c.color}"/>
    <polygon points="-10,-38 -15.5,-34 -10,-32" fill="${c.color}"/><polygon points="10,-38 15.5,-34 10,-32" fill="${c.color}"/>
    <g class="eyes"><path d="M-7 -38.4 q2.5 -2 5 0 M2 -38.4 q2.5 -2 5 0" stroke="#1b1b1b" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <path d="M-7 -38.4 l-1.6 -1.4 M-6.2 -39.3 l-1 -1.8 M7 -38.4 l1.6 -1.4 M6.2 -39.3 l1 -1.8" stroke="#1b1b1b" stroke-width=".8" stroke-linecap="round"/></g>${shut(c,-38.6,4.5,2.5)}
    <ellipse cx="-6" cy="-34.5" rx="2" ry="1.1" fill="#f2a3b5" opacity=".7"/><ellipse cx="6" cy="-34.5" rx="2" ry="1.1" fill="#f2a3b5" opacity=".7"/>
    <path d="M-1.3 -35 h2.6 l-1.3 1.6z" fill="#e58a9a"/>
    <path d="M-1.4 -32 q1.8 1 3.6 -.6" stroke="#1b1b1b" stroke-width=".8" fill="none" stroke-linecap="round"/>`,

  /* SCAREDY — skinny, short fine fur, big ears, huge eyes, worried brows, tail tucked */
  scaredy:(c)=>{const light=lum(c.color)<.35?'#ffffff':'#1b1b1b';return `
    <path class="tail" d="M8 -3 q13 3 4 6 q-9 2 -17 0" stroke="${c.color}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M-9 -1 q-2 -14 2 -26 h14 q4 12 2 26 q-9 3 -18 0z" fill="${c.color}"/>
    <path d="M-3 -18 l1 2 M2 -14 l1 2 M-4 -9 l1 2 M3 -6 l1 2" stroke="${c.stripe}" stroke-width="1" stroke-linecap="round"/>
    <rect x="-6" y="-6" width="3" height="6" rx="1.5" fill="${c.color}"/><rect x="3" y="-6" width="3" height="6" rx="1.5" fill="${c.color}"/>
    <g class="ear l"><polygon points="-11,-40 -13,-58 -2,-45" fill="${c.color}"/><polygon points="-9.5,-43 -11,-54 -4,-45.5" fill="#e8a0ae"/></g>
    <g class="ear r"><polygon points="11,-40 13,-58 2,-45" fill="${c.color}"/><polygon points="9.5,-43 11,-54 4,-45.5" fill="#e8a0ae"/></g>
    <circle cx="0" cy="-36" r="11" fill="${c.color}"/>
    <g class="eyes"><circle cx="-4.5" cy="-37" r="3.8" fill="#fff"/><circle cx="4.5" cy="-37" r="3.8" fill="#fff"/>
    <circle cx="-4.2" cy="-36.6" r="2.6" fill="#1b1b1b"/><circle cx="4.2" cy="-36.6" r="2.6" fill="#1b1b1b"/>
    <circle cx="-3.4" cy="-37.6" r=".9" fill="#fff"/><circle cx="5" cy="-37.6" r=".9" fill="#fff"/></g>${shut(c,-36.8,4.5,2.8)}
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
    <g class="eyes"><circle cx="-4.5" cy="-36.6" r="2.7" fill="#fff"/><circle cx="-4.3" cy="-36.4" r="1.7" fill="${e==='#1b1b1b'?'#3a7d44':e}"/><circle cx="-4.3" cy="-36.4" r=".8" fill="#1b1b1b"/>
    <path d="M2.5 -37 l4.5 -.4" stroke="#1b1b1b" stroke-width="1.5" stroke-linecap="round"/></g>${shut(c,-36.6,4.6,2.6)}
    <path d="M5 -34 l3 3.2" stroke="#e58a9a" stroke-width="1" stroke-linecap="round"/>
    <path d="M-1.8 -33.4 h3.6 l-1.8 2z" fill="#c9707f"/>
    <path d="M-3 -29.8 q3 2 6 0" stroke="#1b1b1b" stroke-width=".9" fill="none"/>
    <polygon points=".6,-29 2,-29 1.3,-27" fill="#fff"/>`;}
};
/* A DOG IN A CAT COSTUME — same pose and size as the cats. The tells: costume ears on a headband, floppy dog ears
   peeking out under it, a wide black dog nose with a lighter muzzle, a tongue out and a curly dog tail */
const DOG_ART=(c)=>{const e=pupil(c);return `
    <path class="tail" d="M11 -8 q13 -5 9 -19 q-2 -4 -5 -1" stroke="${c.color}" stroke-width="6" fill="none" stroke-linecap="round"/>
    <ellipse cx="0" cy="-14" rx="14" ry="14.5" fill="${c.color}"/>
    <ellipse cx="0" cy="-11" rx="7" ry="9" fill="#fff" opacity=".2"/>
    <ellipse cx="-5.5" cy="-1" rx="4.6" ry="2.6" fill="${c.color}"/><ellipse cx="5.5" cy="-1" rx="4.6" ry="2.6" fill="${c.color}"/>
    <g class="ear l"><polygon points="-9.5,-41 -8,-54 -1.5,-46" fill="${c.color}"/><polygon points="-7.8,-44 -7.4,-50 -4,-46" fill="#e8a0ae"/></g>
    <g class="ear r"><polygon points="9.5,-41 8,-54 1.5,-46" fill="${c.color}"/><polygon points="7.8,-44 7.4,-50 4,-46" fill="#e8a0ae"/></g>
    <circle cx="0" cy="-36" r="11.5" fill="${c.color}"/>
    <path d="M-10.4 -41 q10.4 -8.4 20.8 0" stroke="#3b3a48" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    <path d="M-9.6 -41.5 q-6.2 2 -5.4 11.5 q1.2 2.8 3.9 .8 q-.4 -6.4 2.3 -9.6z" fill="${c.stripe}"/>
    <path d="M9.6 -41.5 q6.2 2 5.4 11.5 q-1.2 2.8 -3.9 .8 q.4 -6.4 -2.3 -9.6z" fill="${c.stripe}"/>
    <circle cx="-4" cy="-38.4" r="2" fill="${e}"/><circle cx="4" cy="-38.4" r="2" fill="${e}"/>
    <circle cx="-3.4" cy="-39.1" r=".6" fill="#fff"/><circle cx="4.6" cy="-39.1" r=".6" fill="#fff"/>
    <ellipse cx="0" cy="-31.4" rx="6.4" ry="4.6" fill="#fff" opacity=".5"/>
    <ellipse cx="0" cy="-33.6" rx="2.7" ry="1.8" fill="#1b1b1b"/><ellipse cx="-.8" cy="-34.1" rx=".8" ry=".45" fill="#fff" opacity=".6"/>
    <path d="M0 -31.8 v1.5 M-2.6 -30.1 q2.6 1.6 5.2 0" stroke="#1b1b1b" stroke-width=".8" fill="none" stroke-linecap="round"/>
    <path d="M-1.3 -29.7 q1.3 4.4 2.6 0z" fill="#ef7f95" stroke="#c9576f" stroke-width=".5"/>`;};
/* a sitting cat with its feet at (x,y); the drawing comes from its personality (or a dog in costume) */
/* V2: Phill's characters are drawn from their cut-out parts (tail, ears, head turn around their own pivots, RIG in js/rig.js) */
const RIG_IMG=(ch,n)=>`img/${ch}_${n}.webp`;
function rigLayers(ch,X,Y,W,H,held){const m=RIG[ch];
  return m.layers.map(L=>{const cls=L.n==='earL'?'ear l':L.n==='earR'?'ear r':L.n==='patch'?'earpatch':L.n,org=L.o&&L.n!=='hands'?` style="transform-origin:${L.o[0]}% ${L.o[1]}%"`:'';
    return (L.n==='hands'&&held?held:'')+`<image class="${cls}" href="${RIG_IMG(ch,L.n==='body'?'body':L.n)}" x="${X.toFixed(2)}" y="${Y.toFixed(2)}" width="${W.toFixed(2)}" height="${H.toFixed(2)}"${org} preserveAspectRatio="xMidYMax meet"/>`;}).join('');}
const CAT_H=60,DOG_H=62; // a character cat's height in the cat drawing's units (V1 cats reach about y=-55)
/* which rig a cat uses: its character, or Phill's dog for a dog in a cat costume; null = the V1 drawing */
/* Phill 2026-11-30: only his characters; anything without one (pictures, old data) draws the first character with its personality */
const rigOf=c=>c.dog?'dog':c.char&&RIG[c.char]?c.char:(Object.keys(CAST).find(k=>CAST[k].pers===c.pers&&RIG[k])||Object.keys(CAST).find(k=>RIG[k])||null);
function rigCat(x,y,ch,h){const m=RIG[ch],W=h*m.w/m.h;return `<g class="rigc ${ch}" transform="translate(${x} ${y})">${rigLayers(ch,-W/2,-h,W,h)}</g>`;}
function catArt(x,y,c,confused){
  const ch=rigOf(c);if(ch)return rigCat(x,y,ch,ch==='dog'?DOG_H:CAT_H)+(confused?`<text x="${x+12}" y="${y-52}" class="q">?</text>`:'');
  const draw=c.dog?DOG_ART:ARCH[c.pers]||ARCH.steady;
  return `<g transform="translate(${x} ${y})" stroke="${outline(c)}" stroke-width=".9" stroke-linejoin="round">${draw(c)}${confused?'<text x="12" y="-52" class="q">?</text>':''}</g>`;
}

/* a cat walking around the floor (the renderer moves it; feet are at the bottom centre) */
/* crisp vector cats (the old 8-bit pixel filter is off; pass pixel=true to bring it back) */
function walkerArt(c,pixel=false){
  if(c.human&&c.who&&RIG[c.who]){const m=RIG[c.who],H=60,W=H*m.w/m.h; // 3D: a released orphan's little human trains like a cat
    return `<svg viewBox="-26 -60 56 64" aria-hidden="true"><ellipse cx="0" cy="1" rx="13" ry="3" class="shadow"/><g class="person ${c.who}">${rigLayers(c.who,-W/2,-H+2,W,H,'')}</g></svg>`;}
  return `<svg viewBox="-26 -60 56 64" shape-rendering="geometricPrecision" aria-hidden="true"><ellipse cx="0" cy="1" rx="13" ry="3" class="shadow"/><g ${pixel?'filter="url(#px)"':''}>${catArt(0,0,c,c.blocked)}</g></svg>`;
}

/* a client waiting outside, holding their cat */
function personArt(o){
  if(o.released&&o.ownerChar)return `<svg viewBox="0 0 64 104" aria-hidden="true">${walkerArt({char:o.ownerChar,pers:'steady'}).replace(/^<svg[^>]*>|<\/svg>$/g,'').replace('<ellipse','<g transform="translate(32 98) scale(1.6)"><ellipse')}</g></svg>`; // 3D: a released orphan in line (stand-in until the art)
  /* V2: one of Phill's clients holding their own cat (the hands are drawn over it) */
  const who=o.who&&RIG[o.who]?o.who:CLIENT_ART.find(k=>RIG[k]); // only Phill's clients (Phill 2026-11-30)
  if(who){o={...o,who};const m=RIG[o.who],H=100,W=H*m.w/m.h,X=32-W/2,Y=1,hb=m.hold;
    const hh=hb.h/100*H,hbot=Y+hb.b/100*H,hx=X+hb.x/100*W,ch=rigOf(o);
    let held;if(ch){const cm=RIG[ch],cw=hh*cm.w/cm.h;held=`<g class="held"><g class="rigc ${ch}">${rigLayers(ch,hx-cw/2,hbot-hh,cw,hh)}</g></g>`;}
    else held=`<g class="held" transform="translate(${hx.toFixed(2)} ${(hbot+1).toFixed(2)}) scale(${(hh/58).toFixed(3)})">${catArt(0,0,o,false)}</g>`;
    return `<svg viewBox="0 0 64 104" aria-hidden="true"><ellipse cx="32" cy="101" rx="16" ry="3" class="shadow"/><g class="person ${o.who}">${rigLayers(o.who,X,Y,W,H,held)}</g></svg>`;}
  return `<svg viewBox="0 0 64 104" aria-hidden="true">
  <ellipse cx="32" cy="101" rx="16" ry="3" class="shadow"/><g>
  <rect x="22" y="70" width="8" height="30" rx="3" fill="#2c2a3a"/><rect x="34" y="70" width="8" height="30" rx="3" fill="#2c2a3a"/>
  <rect x="16" y="32" width="32" height="42" rx="10" fill="${o.shirt}"/>
  <circle cx="32" cy="20" r="12" fill="${o.skin}"/>
  <path d="M20 16 q12 -14 24 0 q-2 -8 -12 -9 q-10 1 -12 9z" fill="#2a1d18"/>${o.french?'<ellipse cx="29" cy="8" rx="14" ry="5" fill="#2b3a55" transform="rotate(-10 29 8)"/><circle cx="27" cy="3" r="2" fill="#2b3a55"/>':''}
  <g class="held" transform="translate(32 80) scale(.82)">${catArt(0,0,o,false)}</g>
  <rect x="14" y="76" width="36" height="7" rx="3.5" fill="${o.skin}"/></g></svg>`;
}

/* one bathroom stall, seen from above: a paper tile with a toilet and the litter box.
   Height (stool, toilet top) is shown by a bigger box with a longer shadow. c = cat assigned, or null */
function litterBox(x,y,w,h,lift){const k=1+lift*.035,W=w*k,H=h*k,X=x-(W-w)/2-lift*.4,Y=y-(H-h)/2-lift;
  return `<rect x="${x+lift*.5}" y="${y+lift*.6}" width="${w}" height="${h}" rx="5" class="drop"/>
  <rect x="${X}" y="${Y}" width="${W}" height="${H}" rx="5" class="box"/><rect x="${X+4}" y="${Y+4}" width="${W-8}" height="${H-8}" rx="3" class="litter"/>
  <circle cx="${X+W*.3}" cy="${Y+H*.4}" r="1.4" class="grain"/><circle cx="${X+W*.62}" cy="${Y+H*.62}" r="1.4" class="grain"/><circle cx="${X+W*.5}" cy="${Y+H*.3}" r="1.1" class="grain"/>`;}
/* stink lines over a litter box at (x,y) */
const stink=(x,y)=>`<g class="stink">${[-9,0,9].map((d,k)=>`<path d="M${x+d} ${y} q-3 -5 0 -10 q3 -5 0 -10" style="animation-delay:${k*.4}s"/>`).join('')}</g>`;
/* sl = the stall's slot: sl.uses = cats that used its litter since it was changed */
/* where the litter sits in a stall (120×120 drawing) for this cat's stage; the tap-to-clean button sits here too */
/* ===== STALLS (V2 scene, Phill 2026-11-29): Phill's litter box and toilet in front of the paw fence. viewBox 120×120 = the stall
   square (bottom = the floor's bottom edge). The stage sets the fixture: 0 box on the floor, 1 box on a low stool, 2 box on a tall
   stool next to the toilet, 3 box on top of the toilet, 4–6 training seat on the toilet (full of litter, small hole, big hole).
   Stools, training seat, lid and padlock are drawn here in the same outlined style (Claude). litterSpot = where the litter is
   (dirt, the 🧽 button and a cat standing on it) ===== */
const SCN='img/scene/';
const OUTL='#2c1f3b';
const litterSpot=c=>{if(c&&c.blocked)return null;const st=c?c.stage:0;return st===0?[61,84]:st===1?[61,70]:st===2?[32,60]:st===3?[52,63]:[52,76];};
function stool(x1,x2,top,base){const t=4;return `<g class="stool"><rect x="${x1+4}" y="${top+t}" width="4" height="${base-top-t}" rx="1.5" fill="#d79e5e" stroke="${OUTL}" stroke-width="1.4"/><rect x="${x2-8}" y="${top+t}" width="4" height="${base-top-t}" rx="1.5" fill="#d79e5e" stroke="${OUTL}" stroke-width="1.4"/>`+
  (base-top>24?`<rect x="${x1+6}" y="${(top+base)/2}" width="${x2-x1-12}" height="3" rx="1.5" fill="#d79e5e" stroke="${OUTL}" stroke-width="1.2"/>`:'')+
  `<rect x="${x1}" y="${top}" width="${x2-x1}" height="${t+2}" rx="3" fill="#f0c182" stroke="${OUTL}" stroke-width="1.6"/></g>`;}
const boxImg=(x,y,w,f)=>`<image href="${SCN}${f||'box'}.webp" x="${x}" y="${y}" width="${w}" height="${(w*272/505).toFixed(1)}"/>`;
const toiletImg=(x,y,w)=>`<image href="${SCN}toilet.webp" x="${x}" y="${y}" width="${w}" height="${(w*393/381).toFixed(1)}"/>`;
function stallArt(c,locked,sl,i=0){
  let s=`<svg viewBox="0 0 120 120" aria-hidden="true" overflow="visible"><ellipse cx="60" cy="112" rx="46" ry="5" class="drop"/>`;
  if(locked)return s+`<g opacity=".55">${boxImg(22,71,76,'box2')}</g><g class="lock"><path d="M52 74 v-7 a8 8 0 0 1 16 0 v7" fill="none" stroke="${OUTL}" stroke-width="5"/><path d="M52 74 v-7 a8 8 0 0 1 16 0 v7" fill="none" stroke="#f3c85a" stroke-width="2.6"/><rect x="47" y="73" width="26" height="21" rx="5" fill="#f3c85a" stroke="${OUTL}" stroke-width="1.8"/><circle cx="60" cy="82" r="2.6" fill="${OUTL}"/><rect x="59" y="83" width="2" height="6" fill="${OUTL}"/></g></svg>`;
  const st=c?c.stage:0,f=['box_paw','box','box2'][i%3];let top=71;
  if(c&&c.blocked){s+=toiletImg(27,44,66)+`<ellipse cx="52" cy="75" rx="21" ry="7.5" fill="#fbf1ef" stroke="${OUTL}" stroke-width="1.6"/><path d="M38 73 q14 -6 28 0" fill="none" stroke="#d9c7d6" stroke-width="1.4"/>`;top=44;}
  else if(st===0)s+=boxImg(22,71,76,f);
  else if(st===1){s+=stool(20,100,98,112)+boxImg(22,58,76,f);top=58;}
  else if(st===2){s+=toiletImg(60,54,58)+stool(6,58,80,112)+boxImg(3,49,58,f);top=49;}
  else if(st===3){s+=toiletImg(27,44,66)+boxImg(26,52,52,f);top=44;}
  else{const hole=[0,5,10][st-4];top=44;
    s+=toiletImg(27,44,66)+`<ellipse cx="52" cy="75.6" rx="19" ry="5.4" fill="#c9a4e8" stroke="${OUTL}" stroke-width="1.5"/><ellipse cx="52" cy="75.4" rx="15.5" ry="3.9" fill="#f6d48d"/>
    <circle cx="46" cy="75" r=".9" fill="#d9b468"/><circle cx="58" cy="76" r=".9" fill="#d9b468"/>`+(hole?`<ellipse cx="52" cy="75.6" rx="${hole}" ry="${(hole*.3).toFixed(1)}" fill="#8b5cc0" stroke="${OUTL}" stroke-width="1"/>`:'');}
  if(c)s+=`<circle cx="${st===2?10:24}" cy="${top-3}" r="6" fill="${c.color}" class="tagdot"/>`;
  /* litter: a pip per visit since it was changed; dirty litter gets brown clumps and stink lines */
  const uses=sl&&sl.uses||0,dirty=uses>=LITTER.dirtyAfter,at=litterSpot(c);
  if(dirty&&at)s+=`<circle cx="${at[0]-6}" cy="${at[1]+1}" r="2.6" class="clump"/><circle cx="${at[0]+5}" cy="${at[1]+2}" r="2.2" class="clump"/>`+stink(at[0],at[1]-8);
  const px=st===2?28:58;for(let k=0;k<LITTER.dirtyAfter;k++)s+=`<circle cx="${px-(LITTER.dirtyAfter-1)*4.5+k*9}" cy="${top-5}" r="3.2" class="pip${k<uses?' on':''}${dirty?' dirty':''}"/>`;
  return s+'</svg>';
}

/* ===== ACADEMY FURNITURE (top-down paper cut-outs) ===== */
const FURN={
  rug:()=>`<svg viewBox="0 0 100 100" preserveAspectRatio="none"><rect x="1" y="1" width="98" height="98" rx="14" fill="#cfe5f8"/><rect x="6" y="6" width="88" height="88" rx="10" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="6 5"/></svg>`,
  board:()=>`<svg viewBox="0 0 150 30"><rect x="1" y="1" width="148" height="28" rx="5" fill="#d8b98f"/><rect x="5" y="4" width="140" height="20" rx="3" fill="#4f7fa8"/>
    <path d="M14 18 q6 -8 12 0 t12 0 M48 12 h22 M48 18 h14 M90 10 l8 8 m0 -8 l-8 8 M110 16 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0" stroke="#f4fbff" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`,
  desk:()=>`<svg viewBox="0 0 100 90"><circle cx="50" cy="80" r="9" fill="#9cc8ee"/><rect x="4" y="4" width="92" height="62" rx="8" fill="#e8c99b"/><rect x="4" y="58" width="92" height="8" rx="4" fill="#d6b07d"/>
    <rect x="14" y="14" width="26" height="20" rx="2" fill="#fff" transform="rotate(-8 27 24)"/><rect x="50" y="16" width="22" height="16" rx="2" fill="#7fb4e3"/><circle cx="82" cy="22" r="7" fill="#f0849a"/><rect x="81" y="13" width="2" height="4" fill="#7a5b3a"/></svg>`,
  cushion:f=>`<svg viewBox="0 0 50 50"><rect x="4" y="4" width="42" height="42" rx="14" fill="${f.c}"/><rect x="9" y="9" width="32" height="32" rx="10" fill="#fff" opacity=".35"/><circle cx="25" cy="25" r="3" fill="#fff"/></svg>`,
  tree:()=>`<svg viewBox="0 0 60 120"><rect x="6" y="80" width="48" height="36" rx="8" fill="#e8c99b"/><rect x="24" y="20" width="12" height="80" rx="6" fill="#d9b98a"/>
    <path d="M24 30 h12 M24 40 h12 M24 50 h12 M24 60 h12 M24 70 h12" stroke="#c7a272"/><circle cx="18" cy="56" r="14" fill="#b9dcf7"/><circle cx="42" cy="26" r="15" fill="#cfe5f8"/><circle cx="42" cy="26" r="7" fill="#fff" opacity=".6"/></svg>`,
  shelf:()=>`<svg viewBox="0 0 30 100"><rect x="1" y="1" width="28" height="98" rx="4" fill="#e8c99b"/>${[6,26,46,66,86].map((y,k)=>`<rect x="5" y="${y}" width="20" height="10" rx="1.5" fill="${['#7fb4e3','#f0849a','#ffd23f','#b9dcf7','#ffc9d6'][k]}"/>`).join('')}</svg>`,
  plant:()=>`<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="17" fill="#f1c7a8"/>${[0,60,120,180,240,300].map(a=>`<ellipse cx="30" cy="16" rx="7" ry="13" fill="#a8dcc4" transform="rotate(${a} 30 30)"/>`).join('')}<circle cx="30" cy="30" r="7" fill="#8fd0b2"/></svg>`,
  bed:()=>`<svg viewBox="0 0 70 70"><circle cx="35" cy="35" r="32" fill="#e8c99b"/><circle cx="35" cy="35" r="24" fill="#ffc9d6"/><circle cx="35" cy="35" r="15" fill="#fff" opacity=".45"/></svg>`,
  bowls:()=>`<svg viewBox="0 0 70 34"><circle cx="17" cy="17" r="14" fill="#7fb4e3"/><circle cx="17" cy="17" r="9" fill="#e6c79a"/><circle cx="51" cy="17" r="14" fill="#7fb4e3"/><circle cx="51" cy="17" r="9" fill="#bfe3fa"/></svg>`,
  post:()=>`<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#e8c99b"/><circle cx="20" cy="20" r="11" fill="#d9b98a" stroke="#c7a272" stroke-width="2" stroke-dasharray="3 2"/></svg>`,
  yarn:()=>`<svg viewBox="0 0 30 30"><circle cx="15" cy="15" r="12" fill="#f0849a"/><path d="M6 10 q9 6 18 0 M5 16 q10 6 20 0 M9 22 q6 3 12 0" stroke="#fff" stroke-width="1.5" fill="none"/></svg>`
};
function furnitureArt(f){return (FURN[f.t]||(()=>''))(f);}

/* a pile of tracked litter on the floor */
function messArt(){ /* V2: scattered litter with a dark outline so it reads on the pink courtyard floor */
  return `<svg viewBox="0 0 40 20" aria-hidden="true"><ellipse cx="20" cy="17" rx="16" ry="2.6" fill="rgba(80,40,90,.22)"/>
  <path d="M5 15 Q7 9 13 10 Q16 6 21 8 Q26 5 30 9 Q36 9 35 15 Q20 18 5 15Z" fill="#f2dfae" stroke="${OUTL}" stroke-width="1.3" stroke-linejoin="round"/>
  <circle cx="12" cy="12.5" r="1.6" fill="#c9a96a"/><circle cx="21" cy="11" r="1.9" fill="#c9a96a"/><circle cx="28" cy="13" r="1.5" fill="#c9a96a"/><circle cx="17" cy="14.2" r="1.2" fill="#c9a96a"/>
  <circle cx="3" cy="16" r="1.3" fill="#f2dfae" stroke="${OUTL}" stroke-width=".8"/><circle cx="37.5" cy="16.5" r="1.1" fill="#f2dfae" stroke="${OUTL}" stroke-width=".8"/></svg>`;
}
