/* Litter Legends — drawing. Everything visual about cats and bathrooms lives here.
   Replace these functions (or swap in sprite images from /art) to restyle the game. */
/* ===== ART — swap these functions to change how things look ===== */
function catArt(x,y,c,confused){
  return `<g transform="translate(${x} ${y})">
  <path class="tail" d="M10 -6 q18 -4 14 -24" stroke="${c.color}" stroke-width="5" fill="none" stroke-linecap="round"/>
  <ellipse cx="0" cy="-14" rx="13" ry="15" fill="${c.color}"/>
  <path d="M-8 -22 q8 3 16 0 M-10 -15 q10 3 20 0 M-9 -8 q9 3 18 0" stroke="${c.stripe}" stroke-width="2" fill="none"/>
  <polygon points="-10,-40 -8,-53 -1,-45" fill="${c.color}"/><polygon points="10,-40 8,-53 1,-45" fill="${c.color}"/>
  <circle cx="0" cy="-36" r="11" fill="${c.color}"/>
  <circle cx="-4" cy="-37" r="1.9" fill="#1b1b1b"/><circle cx="4" cy="-37" r="1.9" fill="#1b1b1b"/>
  <path d="M-1.6 -33 h3.2 l-1.6 2z" fill="#e58a9a"/>
  ${confused?'<text x="12" y="-50" class="q">?</text>':''}</g>`;
}
function sceneArt(c){
  const st=c?c.stage:0;let s=`<svg class="scene" viewBox="0 0 240 160" role="img" aria-label="${c?c.name+', '+STAGES[st]:'Empty bathroom'}">
  <rect width="240" height="140" fill="var(--wall)"/><rect y="140" width="240" height="20" fill="var(--floor)"/>
  <ellipse cx="172" cy="141" rx="34" ry="4" fill="rgba(0,0,0,.12)"/>
  <rect x="188" y="44" width="38" height="58" rx="6" class="por"/>
  <path d="M138 100 h66 v6 q0 22 -22 26 l2 8 h-28 l2 -8 q-20 -6 -20 -26z" class="por"/>
  <ellipse cx="171" cy="100" rx="36" ry="8" class="seat"/>`;
  let cx,cy;
  if(st<=2){const stool=[0,11,22][st],top=140-18-stool;
    if(stool)s+=`<rect x="30" y="${140-stool}" width="60" height="${stool}" class="stool"/>`;
    s+=`<rect x="24" y="${top}" width="72" height="18" rx="3" class="box"/><rect x="28" y="${top-2}" width="64" height="5" rx="2" class="litter"/>`;cx=60;cy=top-1;}
  else if(st===3){s+=`<rect x="135" y="82" width="72" height="18" rx="3" class="box"/><rect x="139" y="80" width="64" height="5" rx="2" class="litter"/>`;cx=171;cy=81;}
  else{const r=[0,10,19][st-4];
    s+=`<ellipse cx="171" cy="98" rx="34" ry="8" class="trainer"/><ellipse cx="171" cy="97" rx="28" ry="6" class="litter"/>`;
    if(r)s+=`<ellipse cx="171" cy="97" rx="${r}" ry="${(r*.28).toFixed(1)}" class="water"/>`;cx=171;cy=96;}
  if(!c)return s+'<text x="60" y="70" text-anchor="middle" class="sign">Vacant</text></svg>';
  if(c.blocked){s+=`<ellipse cx="171" cy="95" rx="37" ry="9" class="lid"/>`;cx=110;cy=140;}
  return s+catArt(cx,cy,c,c.blocked)+'</svg>';
}
