// Chat le Tub 3D: the game's characters (cats, the dog in a cat costume, clients holding their cats), for the new map's sandbox (map.html).
// A verbatim copy of the builders in js/game3d.js (buildCat, poseCat, leanTail, buildPerson and their shape helpers), so the sandbox
// draws exactly the game's characters without starting the game. When the new map replaces the old one, game3d.js should import
// these from here and drop its own copy. SIGNS and NEXT_LINGER come from config.js in the game; the sandbox uses the same numbers.
import * as THREE from './vendor/three.module.min.js';
const SIGNS = globalThis.SIGNS || { tailSlow: 3.2, tailFast: 0.45 };
const NEXT_LINGER = globalThis.NEXT_LINGER || { wagAmp: 0.12 };
const PAL = {
  ink: '#3c2448', cream: '#fffaf3', gold: '#f2b400', gold2: '#ffd23f', coral: '#f0849a', lav: '#c9a6dd', lav2: '#a77cc0',
  pink: '#f6cdd8', pinkWall: '#f3bfd0', wallTop: '#fbe2ea', porcelain: '#ffffff', water: '#9fd3f2', litter: '#f3dca5',
  box: '#a77cc9', boxRim: '#cdb0ea', wood: '#f0c182', woodDk: '#d79e5e', leaf: '#8fcf8a', leafDk: '#5ea86a', wisteria: '#b48ae0',
};
const LINE = PAL.ink;
const ramp = new THREE.DataTexture(new Uint8Array([125, 125, 125, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const toon = (c) => memo('t' + c, () => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp }));
const flat = (c) => memo('f' + c, () => new THREE.MeshBasicMaterial({ color: c }));
const OUTK = { value: 0.55 };
const OUT_MINF = 0.4; // the thinnest the yard's character outlines get, all the way zoomed out (share of the zoomed-in width; Claude's pick) // outlines are thinner on the yard map, where the cats are small
function outline(color, w = 0.0022) {
  return memo('o' + color + w, () => new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, w: { value: w }, k: OUTK },
    side: THREE.BackSide,
    vertexShader: `uniform float w; uniform float k; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vec3 n = normalize(normalMatrix*normal);
      mv.xyz += n * w * k * (-mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 c; void main(){ gl_FragColor = vec4(c,1.0);
      #include <colorspace_fragment>
      }`,
  }));
}
const gm = (k, f) => memo('g' + k, f);
const G = {
  sph: (r, w = 16, h = 12) => gm(`s${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h)),
  cap: (r, len) => gm(`c${r},${len}`, () => new THREE.CapsuleGeometry(r, len, 4, 10)),
  cone: (r, h, seg = 10) => gm(`k${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg, 1, true)),
  cyl: (r1, r2, h, seg = 16) => gm(`y${r1},${r2},${h},${seg}`, () => new THREE.CylinderGeometry(r1, r2, h, seg)),
  tor: (r, t, a = Math.PI * 2, s = 20) => gm(`t${r},${t},${a},${s}`, () => new THREE.TorusGeometry(r, t, 6, s, a)),
  box: (w, h, d, r) => gm(`b${w},${h},${d},${r}`, () => roundedBox(w, h, d, r)),
};
// a rounded box made from a sphere pulled apart (smooth normals, so outlines have no gaps)
function roundedBox(w, h, d, r) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const g = new THREE.SphereGeometry(r, 12, 9), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x + Math.sign(x) * (w / 2 - r), y + Math.sign(y) * (h / 2 - r), z + Math.sign(z) * (d / 2 - r));
  }
  g.computeBoundingSphere();
  return g;
}
function part(parent, g, color, o = {}) {
  const m = new THREE.Mesh(g, o.mat || (o.basic ? flat(color) : toon(color)));
  if (o.pos) m.position.set(...o.pos);
  if (o.rot) m.rotation.set(...o.rot);
  if (o.scale) m.scale.set(...o.scale);
  if (o.line !== false && o.line !== undefined) m.add(new THREE.Mesh(g, outline(o.line, o.lw)));
  parent.add(m);
  return m;
}
const grp = (parent, pos = [0, 0, 0], rot = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); parent.add(g); return g; };
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const _texMat = (t, o = {}) => new THREE.MeshToonMaterial({ map: t, gradientMap: ramp, transparent: !!o.transparent, side: o.side || THREE.FrontSide });
const damp = (cur, tgt, rate, dt) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
const angleTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let solidUid = 0;
const LOOKS = {
  leek: { fur: '#c8cde6', belly: '#eef0fa', dark: '#3d4396', line: '#262a63', ears: 'tuft', eyes: 'big', cheeks: true },
  teal: { fur: '#cfe7ec', belly: '#f3fbfc', dark: '#2f7f86', line: '#1f4b5a', ears: 'tuft', eyes: 'big', cheeks: true, extra: 'scarf' },
  lavender: { fur: '#c3b0ea', belly: '#f3edfc', dark: '#6b55b0', line: '#3a2a6e', ears: 'tuft', eyes: 'big', cheeks: true, extra: 'collar' },
  princess: { fur: '#b6b9bf', belly: '#d3d5da', dark: '#8f939a', line: '#2b2b33', ears: 'point', eyes: 'sleepy', fluff: true, tail: 'fluffy', extra: 'crown' },
  gremlin: { fur: '#9e98ad', belly: '#ece6f1', dark: '#7a7490', line: '#2e2a3a', ears: 'point', eyes: 'angry', fluff: true, tail: 'fluffy' },
  scaredy: { fur: '#c9d4f0', belly: '#c9d4f0', dark: '#a3b3db', line: '#1b2a8c', ears: 'round', eyes: 'round', mouth: 'worry', round: true, tail: 'plain' },
  cow: { fur: '#fbf8f4', belly: '#fbf8f4', dark: '#2c2730', line: '#2c2730', ears: 'point', eyes: 'dot', mouth: 'x', spots: true, round: true, tail: 'plain' },
  dog: { fur: '#f5ede7', belly: '#fbf7f3', dark: '#e3d5cb', line: '#3a2a34', ears: 'dog', eyes: 'dot', dog: true, tail: 'puff', fluff: true },
};
const PERS_EYES = { diva: 'sleepy', scaredy: 'round', gremlin: 'angry', steady: 'big' };
function lighten(hex, k) { const c = new THREE.Color(hex); c.lerp(new THREE.Color('#ffffff'), k); return '#' + c.getHexString(); }
function lookOf(c) {
  if (!c) return LOOKS.leek;
  if (c.dog) return LOOKS.dog;
  const ch = typeof rigOf === 'function' ? rigOf(c) : c.char;
  if (ch && LOOKS[ch]) return LOOKS[ch];
  const fur = c.color || '#e9b872', dark = c.stripe || '#c98a3e';
  return { fur, belly: lighten(fur, 0.55), dark, line: '#3a2a3a', ears: 'point', eyes: PERS_EYES[c.pers] || 'big', stripes: true, tail: 'striped', key: fur + dark + c.pers };
}
const lookKey = (c) => { if (!c) return 'none'; if (c.dog) return 'dog'; if (c.human) return 'human' + c.who; if (c.orphan) return 'orphan' + c.coat; const ch = typeof rigOf === 'function' ? rigOf(c) : c.char; return ch && LOOKS[ch] ? ch : 'v1' + c.color + c.stripe + c.pers; };

const CAT_SCALE = 0.78;
const REST_LIFT = 0.012; // how far (cat body units) the paws float over the ground, so they never dip into the cobbles (Claude's pick)
// Phill (2026-12-02): tails must show while cats walk the yard. From the yard's high camera a room-size tail was a hairline
// hidden behind the cat, so yard cats get a thicker, longer tail held further back (numbers Claude's; the rooms keep theirs).
const YARD_TAIL = { thick: 1.25, minR: 0.14, len: 1.35, back: 0.15, curl: 0.08, sitLift: 0.07, lean: 1.2, flipAt: 0.25 };
// lean: a cat seen from the front or back holds its tail out to one side (radians), so it is never hidden behind the head or
// pointed straight at the camera; side-on it stays straight. flipAt: how far round the cat turns before the tail swaps sides. // sitLift curls the longer tail round the paws so it stays above the ground
function buildCat(L) {
  const lc = L.line, lw = 0.0022;
  const root = new THREE.Group(), body = grp(root);
  body.scale.setScalar(CAT_SCALE);
  const r = { root, body, look: L };
  const round = !!L.round;
  r.torso = part(body, G.sph(0.36), L.fur, { pos: [0, 0.62, 0], scale: round ? [1.28, 1.1, 1.12] : [1, 1.15, 0.95], line: lc, lw });
  if (L.belly !== L.fur) part(r.torso, G.sph(0.27, 14, 10), L.belly, { pos: [0, -0.03, 0.2], scale: [1, 1.05, 0.55] });
  if (L.fluff) for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    part(r.torso, G.cone(0.09, 0.2, 6), k % 3 ? L.fur : L.belly, { pos: [Math.cos(a) * 0.33, -0.15 + (k % 3) * 0.14, Math.sin(a) * 0.3], rot: [Math.sin(a) * 1.5, 0, -Math.cos(a) * 1.5], line: lc, lw: 0.0014 });
  }
  if (L.spots) for (const [x, y, z, s] of [[0.22, 0.1, 0.25, 0.14], [-0.28, -0.12, 0.18, 0.12], [-0.05, 0.2, -0.32, 0.16], [0.3, -0.18, -0.15, 0.12]]) part(r.torso, G.sph(s, 12, 8), L.dark, { pos: [x, y, z], scale: [1.1, 0.9, 0.5] });
  if (L.stripes) for (const y of [0.18, 0.02, -0.14]) part(r.torso, G.tor(0.3, 0.025, Math.PI * 0.8, 12), L.dark, { pos: [0, y, -0.05], rot: [Math.PI / 2, 0, Math.PI * 1.1], basic: true });
  if (!L.fluff && !L.round && !L.stripes) for (const [x, y] of [[-0.09, 0.05], [0.09, 0.05], [0, -0.06]]) part(r.torso, G.cone(0.035, 0.08, 6), L.dark, { pos: [x, y, 0.35], rot: [Math.PI, 0, 0], basic: true });
  // legs and arms
  r.legs = [-1, 1].map((sx) => { const hip = grp(body, [0.15 * sx * (round ? 1.2 : 1), 0.36, 0]); part(hip, G.cap(0.1, 0.16), L.fur, { pos: [0, -0.16, 0], line: lc, lw }); part(hip, G.sph(0.12, 12, 8), L.belly, { pos: [0, -0.29, 0.05], scale: [1, 0.65, 1.25], line: lc, lw }); return hip; });
  r.arms = [-1, 1].map((sx) => { const sh = grp(body, [0.28 * sx * (round ? 1.25 : 1), 0.82, 0.04], [0, 0, 0.18 * sx]); part(sh, G.cap(0.075, 0.15), L.fur, { pos: [0, -0.13, 0], line: lc, lw }); part(sh, G.sph(0.09, 10, 8), L.belly, { pos: [0, -0.25, 0.01], line: lc, lw }); return sh; });
  // tail
  r.tail = [];
  let parent = grp(body, [0, 0.42, -0.3]);
  r.tailBase = parent;
  const style = L.tail || 'tuft';
  const radii = style === 'fluffy' ? [0.08, 0.12, 0.15, 0.17, 0.17, 0.14, 0.09] : style === 'plain' || style === 'striped' ? [0.065, 0.065, 0.065, 0.065, 0.065, 0.06, 0.055] : style === 'puff' ? [0.05, 0.05, 0.05, 0.18] : [0.07, 0.09, 0.115, 0.135, 0.14, 0.12, 0.075];
  const T = YARD_TAIL;
  radii.forEach((rad0, i) => {
    const rad = style === 'puff' ? rad0 * T.thick : Math.max(rad0 * T.thick, T.minR);
    const seg = grp(parent, [0, i === 0 ? 0 : 0.13 * T.len, 0]);
    const col = style === 'tuft' ? (i < 3 ? L.fur : L.dark) : style === 'fluffy' ? (i < 5 ? L.fur : L.dark) : style === 'striped' ? (i % 2 ? L.dark : L.fur) : style === 'plain' ? (L.spots && i > 4 ? L.dark : L.dark === L.line ? L.fur : L.dark) : L.fur;
    part(seg, G.sph(rad, 10, 8), col, { pos: [0, 0.07 * T.len, 0], scale: [1, 1.5, 0.8], line: lc, lw });
    r.tail.push(seg); parent = seg;
  });
  if (style === 'tuft') part(r.tail[r.tail.length - 1], G.cone(0.06 * T.thick, 0.16 * T.thick, 8), L.dark, { pos: [0, 0.2 * T.len, 0], line: lc, lw });
  // head
  const neck = r.neck = grp(body, [0, 0.98, 0.02]);
  r.head = part(neck, G.sph(0.5, 20, 14), L.fur, { pos: [0, 0.32, 0], scale: round ? [1.16, 0.88, 0.98] : [1.12, 0.9, 0.95], line: lc, lw });
  if (L.cheeks) for (const sx of [-1, 1]) for (const [y, a, s] of [[0.2, 0.35, 1], [0.08, 0.8, 0.8]]) part(neck, G.cone(0.12 * s, 0.24 * s, 8), L.fur, { pos: [0.52 * sx, y, 0.04], rot: [0, 0, -sx * (Math.PI / 2 + a)], line: lc, lw });
  if (L.fluff) for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; part(neck, G.cone(0.1, 0.22, 6), L.fur, { pos: [Math.cos(a) * 0.53, 0.3 + Math.sin(a) * 0.4, -0.05], rot: [0, 0, a - Math.PI / 2], line: lc, lw: 0.0014 }); }
  if (L.spots) { part(neck, G.sph(0.2, 12, 8), L.dark, { pos: [0.28, 0.52, 0.18], scale: [1.2, 0.8, 0.6] }); part(neck, G.sph(0.14, 12, 8), L.dark, { pos: [-0.3, 0.6, -0.1], scale: [1, 0.8, 0.8] }); }
  if (L.stripes) for (const x of [-0.08, 0, 0.08]) part(neck, G.box(0.035, 0.16, 0.02, 0.01), L.dark, { pos: [x, 0.66, 0.36], rot: [-0.5, 0, 0], basic: true });
  // ears
  r.ears = [-1, 1].map((sx) => {
    if (L.ears === 'dog') {
      const base = grp(neck, [0.5 * sx, 0.45, 0], [0, 0, -0.25 * sx]);
      part(base, G.sph(0.18, 12, 8), L.fur, { pos: [0, -0.2, 0], scale: [0.7, 1.4, 0.6], line: lc, lw });
      for (let k = 0; k < 3; k++) part(base, G.sph(0.1, 8, 6), L.belly, { pos: [0.02 * sx, -0.1 - k * 0.14, 0.05], line: lc, lw: 0.0012 });
      return base;
    }
    const base = grp(neck, [0.3 * sx, 0.62, -0.03], [0, 0, -0.28 * sx]);
    if (L.ears === 'tuft') {
      part(base, G.cone(0.17, 0.52, 12), L.fur, { pos: [0, 0.24, 0], line: lc, lw });
      part(base, G.cone(0.1, 0.34, 10), L.belly, { pos: [0, 0.18, 0.07], scale: [1, 1, 0.5] });
      const tip = grp(base, [0, 0.47, 0]);
      part(tip, G.cap(0.022, 0.2), L.dark, { pos: [0, 0.1, 0], line: lc, lw: 0.0012 });
      for (const t of [-1, 1]) part(tip, G.cap(0.018, 0.12), L.dark, { pos: [0.05 * t, 0.17, 0], rot: [0, 0, -0.75 * t], line: lc, lw: 0.0012 });
    } else if (L.ears === 'round') {
      part(base, G.sph(0.15, 12, 8), L.fur, { pos: [0, 0.1, 0], scale: [1, 1.05, 0.55], line: lc, lw });
      part(base, G.sph(0.09, 10, 8), '#f4c8d8', { pos: [0, 0.1, 0.05], scale: [1, 1, 0.4] });
    } else {
      part(base, G.cone(0.17, 0.4, 12), L.spots && sx < 0 ? L.dark : L.fur, { pos: [0, 0.2, 0], line: lc, lw });
      part(base, G.cone(0.09, 0.24, 10), '#f4c3d4', { pos: [0, 0.14, 0.08], scale: [1, 1, 0.5] });
    }
    return base;
  });
  // eyes
  const E = L.eyes;
  r.eyes = [-1, 1].map((sx) => {
    const eg = grp(neck, [0.18 * sx, 0.3, 0.43], [0, 0.36 * sx, 0]);
    if (E === 'round') {
      part(eg, G.sph(0.11, 14, 10), '#ffffff', { scale: [1, 1, 0.5], line: L.line, lw: 0.0026 });
      part(eg, G.sph(0.06, 12, 8), L.line, { pos: [0, 0, 0.04], scale: [1, 1, 0.5], basic: true });
      part(eg, G.sph(0.02, 6, 5), '#ffffff', { pos: [0.02, 0.025, 0.07], basic: true });
    } else if (E === 'dot') {
      part(eg, G.sph(0.045, 10, 8), L.line, { scale: [1, 1.15, 0.6], basic: true });
    } else {
      part(eg, G.sph(0.1, 14, 10), L.line, { scale: [0.85, E === 'angry' ? 0.8 : 1.15, 0.5], basic: true });
      part(eg, G.sph(0.03, 8, 6), '#ffffff', { pos: [0.025 * sx, 0.04, 0.05], basic: true });
    }
    return eg;
  });
  if (E === 'sleepy') for (const sx of [-1, 1]) part(neck, G.sph(0.115, 14, 10), L.fur, { pos: [0.18 * sx, 0.38, 0.41], rot: [0, 0.36 * sx, 0], scale: [0.95, 0.6, 0.55] });
  if (E === 'angry') for (const sx of [-1, 1]) part(neck, G.box(0.18, 0.04, 0.03, 0.015), L.line, { pos: [0.17 * sx, 0.44, 0.45], rot: [0, 0.35 * sx, 0.45 * sx], basic: true });
  // nose and mouth
  if (L.dog) {
    part(neck, G.sph(0.17, 14, 10), L.belly, { pos: [0, 0.15, 0.42], scale: [1.2, 0.8, 0.9], line: lc, lw });
    part(neck, G.sph(0.055, 10, 8), '#2a2030', { pos: [0, 0.22, 0.58], scale: [1.3, 0.9, 0.8], basic: true });
    part(neck, G.sph(0.06, 10, 8), '#f06a8a', { pos: [0.02, 0.03, 0.52], scale: [0.8, 1.2, 0.4], line: lc, lw: 0.0014 });
    // glasses and the cat-ear headband (it's a dog in a cat costume)
    for (const sx of [-1, 1]) part(neck, G.tor(0.11, 0.016, Math.PI * 2, 16), '#2a2030', { pos: [0.18 * sx, 0.32, 0.48], rot: [0, 0.3 * sx, 0], basic: true });
    part(neck, G.box(0.1, 0.02, 0.02, 0.01), '#2a2030', { pos: [0, 0.34, 0.52], basic: true });
    part(neck, G.tor(0.5, 0.03, Math.PI, 18), '#9b6fd0', { pos: [0, 0.4, 0], rot: [0, 0, 0], scale: [1.1, 1.1, 1], line: lc, lw: 0.0014 });
    for (const sx of [-1, 1]) { const ce = grp(neck, [0.3 * sx, 0.78, 0], [0, 0, -0.3 * sx]); part(ce, G.cone(0.16, 0.36, 10), '#9b6fd0', { pos: [0, 0.16, 0], line: lc, lw }); part(ce, G.cone(0.09, 0.22, 8), '#f4c3d4', { pos: [0, 0.12, 0.07], scale: [1, 1, 0.4] }); }
  } else {
    part(neck, G.sph(0.045, 10, 8), L.line, { pos: [0, 0.2, 0.47], scale: [1.3, 0.8, 0.8], basic: true });
    if (L.mouth === 'worry') part(neck, G.tor(0.05, 0.011, Math.PI, 10), L.line, { pos: [0, 0.1, 0.455], basic: true });
    else if (L.mouth === 'x') { for (const s of [-1, 1]) part(neck, G.box(0.06, 0.012, 0.01, 0.005), L.line, { pos: [0, 0.13, 0.465], rot: [0, 0, s * 0.8], basic: true }); }
    else for (const sx of [-1, 1]) part(neck, G.tor(0.048, 0.011, Math.PI, 10), L.line, { pos: [0.048 * sx, 0.14, 0.455], rot: [0, 0, Math.PI], basic: true });
    for (const sx of [-1, 1]) part(neck, G.sph(0.06, 10, 8), PAL.coral, { pos: [0.33 * sx, 0.15, 0.37], rot: [0, 0.6 * sx, 0], scale: [1, 0.55, 0.3], basic: true });
  }
  // extras
  if (L.extra === 'collar') { part(neck, G.tor(0.26, 0.035, Math.PI * 2, 20), L.line, { pos: [0, -0.02, 0], rot: [Math.PI / 2 - 0.1, 0, 0] }); part(neck, G.sph(0.055, 10, 8), PAL.gold, { pos: [0, -0.07, 0.27], scale: [1, 1.2, 0.5], line: lc, lw: 0.0016 }); }
  if (L.extra === 'scarf') { part(neck, G.tor(0.25, 0.04, Math.PI * 2, 20), L.dark, { pos: [0, -0.02, 0], rot: [Math.PI / 2 - 0.1, 0, 0], line: lc, lw: 0.0016 }); part(neck, G.cone(0.14, 0.22, 3), L.dark, { pos: [0.06, -0.14, 0.24], rot: [Math.PI, 0, 0.3], scale: [1, 1, 0.4], line: lc, lw: 0.0016 }); }
  if (L.extra === 'crown') {
    const cr = grp(neck, [0, 0.78, 0.0]);
    part(cr, G.cyl(0.17, 0.15, 0.1, 14), '#f5c84a', { line: lc, lw: 0.0016 });
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; part(cr, G.cone(0.04, 0.1, 6), '#f5c84a', { pos: [Math.sin(a) * 0.15, 0.09, Math.cos(a) * 0.15], line: lc, lw: 0.0014 }); }
    part(cr, G.sph(0.03, 8, 6), '#f0849a', { pos: [0, 0.01, 0.16], basic: true });
    // pearl necklace with a bow
    for (let k = 0; k < 11; k++) { const a = -Math.PI * 0.85 + (k / 10) * Math.PI * 1.7; part(neck, G.sph(0.035, 8, 6), '#ffffff', { pos: [Math.sin(a) * 0.27, -0.04 - Math.cos(a) * 0.06, Math.cos(a) * 0.25], line: lc, lw: 0.0014 }); }
    for (const sx of [-1, 1]) part(neck, G.sph(0.06, 10, 8), '#ffffff', { pos: [0.06 * sx, -0.1, 0.3], scale: [1.2, 0.8, 0.5], line: lc, lw: 0.0014 });
  }
  root.userData.cat = true;
  return r;
}

const MOVE_RANDOM = { pace: [0.8, 1.2], gait: [0.85, 1.15], idleRate: [0.8, 1.2], tail: [0.8, 1.2], lane: 0.3 };
function quirks(a) {
  const R = MOVE_RANDOM;
  a.pace = rnd(R.pace[0], R.pace[1]); a.gait = rnd(R.gait[0], R.gait[1]); a.rate = rnd(R.idleRate[0], R.idleRate[1]);
  a.tOff = rnd(0, 100); a.tailK = rnd(R.tail[0], R.tail[1]); a.lane = rnd(-R.lane, R.lane);
  a.walkPhase = rnd(0, Math.PI * 2); a.tailClock = rnd(0, Math.PI * 2);
  a.uid = ++solidUid; // for solid bodies: who steps which way when two meet
  return a;
}
// one cat on the floor (or a dog): its model plus its animation state
// the camera leanTail turns tails toward (the sandbox sets it)
let camera = null, K = 1; export function setCharCamera(c, k = 1) { camera = c; K = k; }
// pose a cat rig from weights (walk, sit, use the box, tense, sleep) plus hop/spin/shake extras
// Phill (2026-12-02): yard tails must always show. Turns a yard cat's tail out to the side the camera can see (YARD_TAIL.lean).
function leanTail(a, dt) {
  if (!camera) { a.tailLean = damp(a.tailLean || 0, 0, 4, dt); return; }
  const p = a.rig.root.position, ph = a.yaw - Math.atan2(camera.position.x / K - p.x, camera.position.z / K - p.z);
  const s2 = Math.sin(2 * ph);
  if (Math.abs(s2) > YARD_TAIL.flipAt || !a.leanSide) a.leanSide = s2 < 0 ? -1 : 1;
  const mag = Math.max(Math.min(1, 3 * Math.abs(s2)), Math.abs(Math.cos(ph)));
  a.tailLean = damp(a.tailLean || 0, YARD_TAIL.lean * a.leanSide * mag, 4, dt);
}
// 0 = slowest readiness swing (SIGNS.tailSlow), 1 = fastest (SIGNS.tailFast)
const wagOf = (period) => clamp((SIGNS.tailSlow - period) / (SIGNS.tailSlow - SIGNS.tailFast), 0, 1);
function poseCat(a, dt, t, o) {
  t = t * (a.rate || 1) + (a.tOff || 0); // its own idle clock, so idle cats never sway together
  if (a.clockSet == null) { a.clockSet = 1; a.blinkAt = t + rnd(0.3, 4); a.earAt = t + rnd(1, 6); } // first blink / ear twitch on its own clock
  const r = a.rig, w = a.wWalk, s = a.wSit, u = a.wUse, te = a.wTense, sl = a.wSleep;
  if (w > 0.05) a.walkPhase += dt * (o.speed || 1) * 9.5 * (a.gait || 1);
  const ph = a.walkPhase, sinP = Math.sin(ph);
  const breathe = Math.sin(t * 2.2) * 0.012;
  // Phill (2026-12-03): cats stopped on the path must stand ON the cobbles, never sink into them. So a crouch (tense, sneaking)
  // only squashes and tilts the body over its planted feet, and sitting and napping drop it to the larger of the two (not both
  // added up); REST_LIFT keeps the paws just clear of the stones. Checked pose by pose: the lowest point stays at or above the ground.
  r.body.position.y = CAT_SCALE * (REST_LIFT + Math.abs(sinP) * 0.065 * w - Math.max(0.21 * s * s, 0.12 * sl * sl) + 0.016 * (o.sneak ? 1 : 0) + 0.012 * Math.min(s, te) + 0.06 * Math.min(s, sl)); // the last terms: a sneak's tilt, a tense or napping sit
  r.body.rotation.z = sinP * 0.06 * w + Math.sin(t * 9) * 0.04 * u + Math.sin(t * 40) * 0.08 * a.shake;
  r.body.rotation.x = -0.06 * s + 0.04 * w + 0.25 * sl + (o.sneak ? 0.25 : 0);
  r.body.rotation.y = a.spin;
  const sq = o.squash || 1;
  r.body.scale.set(CAT_SCALE * (1 - (sq - 1) * 0.5), CAT_SCALE * (sq + breathe) * (1 - 0.08 * te), CAT_SCALE);
  r.legs[0].rotation.x = sinP * 0.75 * w - 1.35 * Math.max(s, sl);
  r.legs[1].rotation.x = -sinP * 0.75 * w - 1.35 * Math.max(s, sl);
  r.legs[0].rotation.z = -0.12 * s; r.legs[1].rotation.z = 0.12 * s;
  const cheer = o.cheer || 0;
  r.arms[0].rotation.x = -sinP * 0.6 * w + Math.sin(t * 1.6) * 0.05 * (1 - w) - 0.35 * s - 2.4 * cheer - 0.9 * sl;
  r.arms[1].rotation.x = sinP * 0.6 * w + Math.sin(t * 1.6 + 1) * 0.05 * (1 - w) - 0.35 * s - 2.4 * cheer - 0.9 * sl;
  r.neck.rotation.x = Math.sin(t * 1.3) * 0.04 * (1 - w) + sinP * 0.03 * w + 0.35 * sl + 0.1 * te;
  r.neck.rotation.y = Math.sin(t * 0.55 + a.blinkAt) * 0.28 * (1 - w) * (1 - u) * (1 - sl);
  r.neck.rotation.z = Math.sin(t * 0.8 + 1) * 0.06 * (1 - w) + Math.sin(t * 9) * 0.05 * u;
  // tail: speed from V2's readiness tail period (fast = ready), droops when tense, high when eager
  const period = o.tailPeriod || 2.4;
  a.tailClock += dt * (Math.PI * 2 / period) * (1 + 0.6 * w) * (a.tailK || 1);
  const amp = 0.22 + 0.15 * w + 0.15 * u - 0.12 * s - 0.15 * sl + NEXT_LINGER.wagAmp * (o.wag || 0) * (1 - sl);
  r.tailBase.rotation.x = -0.75 - YARD_TAIL.back * (1 - s) - 0.75 * s + 0.4 * u + 0.9 * te - 0.35 * (o.eager || 0) + 0.6 * sl;
  r.tailBase.rotation.y = 0.9 * Math.max(s, sl);
  r.tailBase.rotation.z = a.tailLean || 0;
  r.tail.forEach((seg, i) => { if (!i) return; seg.rotation.x = 0.12 - YARD_TAIL.curl * (1 - s) + YARD_TAIL.sitLift * s - 0.16 * s - 0.05 * u + 0.1 * te; seg.rotation.z = Math.sin(a.tailClock - i * 0.6) * amp * (0.5 + i * 0.15); });
  // ears: twitch now and then; flat back when tense
  if (t > a.earAt) { a.earT = 0; a.earAt = t + rnd(3, 7); a.earSide = Math.random() < 0.5 ? 0 : 1; }
  let tw = 0; if (a.earT >= 0) { a.earT += dt / 0.25; tw = a.earT < 1 ? Math.sin(a.earT * Math.PI) : 0; if (a.earT >= 1) a.earT = -1; }
  const dog = r.look.dog;
  r.ears.forEach((e, i) => { const sx = i ? 1 : -1; e.rotation.z = (dog ? -0.25 : -0.28) * sx - (a.earSide === i ? tw * 0.35 * sx : 0) - (0.25 * u + 0.9 * te) * sx; e.rotation.x = -0.15 * u - 0.4 * te; });
  // blink; eyes shut while napping
  if (t > a.blinkAt) { a.blinkT = 0; a.blinkAt = t + rnd(2.5, 5.5); }
  let lid = 1; if (a.blinkT >= 0) { a.blinkT += dt / 0.16; lid = Math.abs(Math.cos(Math.min(a.blinkT, 1) * Math.PI)); if (a.blinkT >= 1) a.blinkT = -1; }
  if (u > 0.5) lid = Math.min(lid, 0.3);
  if (sl > 0.5) lid = 0.08;
  r.eyes.forEach((e) => { e.scale.y = Math.max(0.08, lid); });
}

/* ================= clients: Dave, the blue shirt and the cardigan, holding their cats ================= */
const PEOPLE3 = {
  dave: { skin: '#f2d6c2', hair: '#9a9aa2', shirt: '#dcdce2', pants: '#55555f', shoes: '#3a3a44', must: '#6b6b74' },
  blueshirt: { skin: '#f0cfb4', hair: '#5a3a2a', shirt: '#3f7cc4', pants: '#4a4a58', shoes: '#2f2f38', must: '#4a2e22' },
  cardigan: { skin: '#c98f63', hair: '#3e2a20', shirt: '#f3e6cf', cardi: '#b5613a', pants: '#5c4a3a', shoes: '#3a2a22', must: '#2f2018' },
};
function personLook(o) {
  if (o.who && PEOPLE3[o.who]) return PEOPLE3[o.who];
  return { skin: o.skin || '#e7b994', hair: '#2a1d18', shirt: o.shirt || '#3f7cc4', pants: '#2c2a3a', shoes: '#2a2830', must: null, beret: !!o.french };
}
function buildPerson(P, heldLook) {
  const lw = 0.0018, root = new THREE.Group(), body = grp(root);
  const r = { root, body };
  for (const sx of [-1, 1]) {
    part(body, G.cap(0.11, 0.55), P.pants, { pos: [0.14 * sx, 0.38, 0], line: LINE, lw });
    part(body, G.box(0.2, 0.1, 0.3, 0.05), P.shoes, { pos: [0.14 * sx, 0.05, 0.05], line: LINE, lw });
  }
  r.torso = part(body, G.cap(0.27, 0.42), P.cardi || P.shirt, { pos: [0, 1.08, 0], scale: [1.1, 1, 0.75], line: LINE, lw });
  if (P.cardi) { part(r.torso, G.box(0.16, 0.62, 0.05, 0.02), P.shirt, { pos: [0, 0.03, 0.2] }); for (const y of [0.15, 0, -0.15]) part(r.torso, G.sph(0.022, 6, 5), '#f2c35a', { pos: [0.1, y, 0.215], basic: true }); }
  part(body, G.cap(0.1, 0.06), P.skin, { pos: [0, 1.52, 0], line: LINE, lw });
  // arms bent forward to hold the cat
  r.arms = [-1, 1].map((sx) => {
    const sh = grp(body, [0.33 * sx, 1.32, 0]);
    sh.rotation.set(-0.9, 0, 0.12 * sx);
    part(sh, G.cap(0.085, 0.3), P.cardi || P.shirt, { pos: [0, -0.2, 0], line: LINE, lw });
    const el = grp(sh, [0, -0.4, 0], [-1.0, 0, -0.5 * sx]);
    part(el, G.cap(0.075, 0.25), P.cardi || P.shirt, { pos: [0, -0.15, 0], line: LINE, lw });
    part(el, G.sph(0.08, 10, 8), P.skin, { pos: [0, -0.33, 0], line: LINE, lw });
    return sh;
  });
  // head
  const head = r.head = grp(body, [0, 1.82, 0]);
  part(head, G.sph(0.3, 18, 14), P.skin, { scale: [1, 1.05, 0.95], line: LINE, lw });
  for (const sx of [-1, 1]) part(head, G.sph(0.07, 8, 6), P.skin, { pos: [0.3 * sx, -0.01, 0], scale: [0.6, 1, 0.8], line: LINE, lw });
  part(head, G.sph(0.31, 16, 10, ), P.hair, { pos: [0, 0.07, -0.03], scale: [1.03, 0.86, 0.98], line: LINE, lw });
  for (let k = 0; k < 6; k++) part(head, G.sph(0.11, 8, 6), P.hair, { pos: [-0.2 + k * 0.08, 0.26 + (k % 2) * 0.04, 0.12 - Math.abs(k - 2.5) * 0.03], line: LINE, lw: 0.0014 });
  // face over the hair cap: eyes, glasses, mustache, smile
  for (const sx of [-1, 1]) {
    part(head, G.sph(0.03, 8, 6), '#2a2030', { pos: [0.1 * sx, 0.0, 0.28], basic: true });
    part(head, G.tor(0.08, 0.014, Math.PI * 2, 16), '#2a2030', { pos: [0.11 * sx, 0.0, 0.29], basic: true });
  }
  part(head, G.box(0.07, 0.015, 0.015, 0.007), '#2a2030', { pos: [0, 0.01, 0.3], basic: true });
  if (P.must !== null) for (const sx of [-1, 1]) part(head, G.sph(0.06, 10, 8), P.must || P.hair, { pos: [0.05 * sx, -0.12, 0.28], rot: [0, 0, -0.3 * sx], scale: [1.3, 0.6, 0.6] });
  part(head, G.tor(0.05, 0.01, Math.PI, 10), '#7a3a3a', { pos: [0, -0.18, 0.27], rot: [0, 0, Math.PI], basic: true });
  if (P.beret) { part(head, G.cyl(0.3, 0.3, 0.07, 16), '#2b3a55', { pos: [-0.04, 0.3, 0], rot: [0, 0, 0.2], line: LINE, lw }); part(head, G.cyl(0.02, 0.02, 0.07, 6), '#2b3a55', { pos: [-0.06, 0.36, 0], basic: true }); }
  // the cat in their arms
  if (heldLook) {
    const h = buildCat(heldLook);
    h.root.scale.setScalar(0.62);
    h.root.position.set(0, 0.86, 0.3);
    body.add(h.root);
    r.held = h;
    h.legs.forEach((l, i) => { l.rotation.x = -1.35; l.rotation.z = i ? 0.12 : -0.12; });
    h.body.position.y = CAT_SCALE * -0.21;
    h.tailBase.rotation.set(-1.5, 0.9, 0);
  }
  return r;
}

export { PAL, LINE, toon, flat, outline, OUTK, G, part, grp, canvasTex, damp, angleTo, rnd, clamp, LOOKS, lookOf, lighten, CAT_SCALE, REST_LIFT, YARD_TAIL,
  buildCat, quirks, leanTail, wagOf, poseCat, PEOPLE3, personLook, buildPerson };
