// =====================================================================
// Chat le Tub 3D: kittens and the people who drop them off.
// Ported 2026-12-01 from Phill's approved mock 3d/mocks/kitten-3d.html (branch claude/project-thread-jroknb).
// The builders, presets and poses below are copied unchanged from the mock; only three.js comes from ./vendor,
// the mock's renderer/scene/editor are left out, and dropPose() at the end is the mock's posePerson()
// with its globals (person, kitten, state.drop, the button) passed in.
// =====================================================================
import * as THREE from './vendor/three.module.min.js';
/* ================= palette ================= */
const PAL = { // the 2D game's palette, as game3d.js uses it
  ink: '#3c2448', cream: '#fffaf3', gold: '#f2b400', gold2: '#ffd23f', coral: '#f0849a', lav: '#c9a6dd', lav2: '#a77cc0',
  pink: '#f6cdd8', floorA: '#f8d3dc', floorB: '#f4c7d2', floorLine: '#e7adbe', bg: '#e7dcef',
};
const LINE = PAL.ink;

// ---------- the kitten's colors: one object per coat ----------
// fur ....... the coat
// belly ..... chest, muzzle-side tummy patch and paws
// marks ..... ear tufts, tail tip and the little chest flicks (the dark accent on Leek, Teal and Lavender)
// earInner .. inside of the ears
// eyes ...... eye color (the 2D cats use the outline color)
// nose ...... nose
// blush ..... cheek blush
// line ...... outline (the 2D cats outline in a dark shade of their own color, not black)
const KITTEN_COLORS = { fur: '#c8cde6', belly: '#eef0fa', marks: '#3d4396', earInner: '#eef0fa', eyes: '#262a63', nose: '#262a63', blush: '#f0849a', line: '#262a63' };
const KITTEN_PRESETS = {
  Leek: KITTEN_COLORS,
  Lavender: { fur: '#c3b0ea', belly: '#f3edfc', marks: '#6b55b0', earInner: '#f3edfc', eyes: '#3a2a6e', nose: '#3a2a6e', blush: '#f0849a', line: '#3a2a6e' },
  Teal: { fur: '#cfe7ec', belly: '#f3fbfc', marks: '#2f7f86', earInner: '#f3fbfc', eyes: '#1f4b5a', nose: '#1f4b5a', blush: '#f0849a', line: '#1f4b5a' },
  Peach: { fur: '#f6cba4', belly: '#fff3e6', marks: '#d9804a', earInner: '#f8c3cf', eyes: '#5a2e22', nose: '#e0708a', blush: '#f0849a', line: '#6e3626' },
  Cloud: { fur: '#b6b9bf', belly: '#e3e5e9', marks: '#6f737b', earInner: '#f4c3d4', eyes: '#2b2b33', nose: '#2b2b33', blush: '#f0849a', line: '#2b2b33' },
  Snow: { fur: '#fbf8f4', belly: '#ffffff', marks: '#b48ae0', earInner: '#f6cdd8', eyes: '#3c2448', nose: '#f0849a', blush: '#f6a5b5', line: '#3c2448' },
  Cocoa: { fur: '#d8b89a', belly: '#f5e8da', marks: '#6b4a3a', earInner: '#f2cbbf', eyes: '#3e2a22', nose: '#3e2a22', blush: '#ee8a8a', line: '#3e2a22' },
};
const KITTEN_SLOTS = [['fur', 'Coat'], ['belly', 'Belly and paws'], ['marks', 'Markings'], ['earInner', 'Inside ears'], ['eyes', 'Eyes'], ['nose', 'Nose'], ['blush', 'Cheeks'], ['line', 'Outline']];

// ---------- the person's look: colors plus a few options ----------
// The three 2D clients (Dave, the blue shirt, the cardigan) are one man recolored, so the presets start there.
// hairStyle: 'curly' | 'short' | 'bun'. glasses, mustache, hat (a beret) and cardigan are colors, or null to leave them off.
const PERSON_LOOK = { skin: '#f0cfb4', hair: '#5a3a2a', hairStyle: 'curly', top: '#3f7cc4', cardigan: null, pants: '#4a4a58', shoes: '#2f2f38', mustache: '#4a2e22', glasses: '#2a2030', hat: null, line: '#2a2030' };
const PERSON_PRESETS = {
  'Blue shirt': PERSON_LOOK,
  Dave: { skin: '#f2d6c2', hair: '#9a9aa2', hairStyle: 'curly', top: '#dcdce2', cardigan: null, pants: '#55555f', shoes: '#3a3a44', mustache: '#6b6b74', glasses: '#2a2030', hat: null, line: '#2a2030' },
  Cardigan: { skin: '#c98f63', hair: '#3e2a20', hairStyle: 'curly', top: '#f3e6cf', cardigan: '#b5613a', pants: '#5c4a3a', shoes: '#3a2a22', mustache: '#2f2018', glasses: '#2a2030', hat: null, line: '#2a2030' },
  Bun: { skin: '#e8b48f', hair: '#2a1d18', hairStyle: 'bun', top: '#8fcf8a', cardigan: null, pants: '#3f4a7a', shoes: '#2a2830', mustache: null, glasses: null, hat: null, line: '#2a2030' },
  Beret: { skin: '#f6dcc8', hair: '#c27a3f', hairStyle: 'short', top: '#e9eef8', cardigan: null, pants: '#2c2a3a', shoes: '#2a2830', mustache: '#9a5a2e', glasses: null, hat: '#2b3a55', line: '#2a2030' },
  Lilac: { skin: '#a8714f', hair: '#1f1714', hairStyle: 'curly', top: '#c9a6dd', cardigan: null, pants: '#4a3a5c', shoes: '#2a2030', mustache: null, glasses: '#2a2030', hat: null, line: '#2a2030' },
};
const PERSON_SLOTS = [['skin', 'Skin'], ['hair', 'Hair'], ['top', 'Shirt'], ['cardigan', 'Cardigan'], ['pants', 'Pants'], ['shoes', 'Shoes'], ['mustache', 'Mustache'], ['glasses', 'Glasses'], ['hat', 'Beret'], ['line', 'Outline']];

/* ================= materials and shape helpers (as in game3d.js) ================= */
const ramp = new THREE.DataTexture(new Uint8Array([125, 125, 125, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const toon = (c) => memo('t' + c, () => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp }));
const flat = (c) => memo('f' + c, () => new THREE.MeshBasicMaterial({ color: c }));
// ink outline: the back faces pushed out along the normals (k: the game thins it as the camera pulls back; 1 = the mock's width)
const KIT_OUTK = { value: 1 };
function outline(color, w = 0.0022) {
  return memo('o' + color + w, () => new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, w: { value: w }, k: KIT_OUTK },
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
const grp = (parent, pos = [0, 0, 0], rot = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); if (parent) parent.add(g); return g; };
const damp = (cur, tgt, rate, dt) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/* ================= the kitten ================= */
// Proportions against a grown cat (buildCat): the head is nearly as big, the body about 3/4 the size,
// legs short and stubby, ears smaller with baby tufts, eyes bigger and set lower, tail short and held up.
const KITTEN_SCALE = 0.78; // same as CAT_SCALE, so both share world units
function buildKitten(C) {
  const lc = C.line, lw = 0.0022;
  const root = new THREE.Group(), body = grp(root);
  body.scale.setScalar(KITTEN_SCALE);
  const k = { root, body, colors: C };
  // body: a small round bean with a pale chest
  k.torso = part(body, G.sph(0.27), C.fur, { pos: [0, 0.34, 0], scale: [1, 1.02, 0.95], line: lc, lw });
  part(k.torso, G.sph(0.2, 14, 10), C.belly, { pos: [0, 0.02, 0.16], scale: [0.95, 1.1, 0.55] });
  for (const [x, y] of [[-0.065, 0.06], [0.065, 0.06], [0, -0.02]]) part(k.torso, G.cone(0.026, 0.065, 6), C.marks, { pos: [x, y, 0.255], rot: [Math.PI, 0, 0], basic: true });
  // stubby legs and arms with pale paws
  k.legs = [-1, 1].map((sx) => {
    const hip = grp(body, [0.12 * sx, 0.19, 0.02]);
    part(hip, G.cap(0.08, 0.04), C.fur, { pos: [0, -0.07, 0], line: lc, lw });
    part(hip, G.sph(0.095, 12, 8), C.belly, { pos: [0, -0.13, 0.04], scale: [1, 0.65, 1.25], line: lc, lw });
    return hip;
  });
  k.arms = [-1, 1].map((sx) => {
    const sh = grp(body, [0.19 * sx, 0.46, 0.07], [0, 0, 0.2 * sx]);
    part(sh, G.cap(0.06, 0.08), C.fur, { pos: [0, -0.08, 0], line: lc, lw });
    part(sh, G.sph(0.072, 10, 8), C.belly, { pos: [0, -0.16, 0.01], line: lc, lw });
    return sh;
  });
  // short tail, held up, with a dark flame tip like the grown cats' tails
  k.tail = [];
  let parent = k.tailBase = grp(body, [0, 0.22, -0.23]);
  const radii = [0.05, 0.06, 0.07, 0.078, 0.074, 0.056];
  radii.forEach((rad, i) => {
    const seg = grp(parent, [0, i === 0 ? 0 : 0.1, 0]);
    part(seg, G.sph(rad, 10, 8), i < 4 ? C.fur : C.marks, { pos: [0, 0.055, 0], scale: [1, 1.5, 0.8], line: lc, lw });
    k.tail.push(seg); parent = seg;
  });
  part(k.tail[k.tail.length - 1], G.cone(0.04, 0.11, 8), C.marks, { pos: [0, 0.15, 0], line: lc, lw });
  // head: big and round, sitting low on the body
  const neck = k.neck = grp(body, [0, 0.55, 0.02]);
  k.head = part(neck, G.sph(0.42, 20, 14), C.fur, { pos: [0, 0.28, 0], scale: [1.15, 0.95, 0.98], line: lc, lw });
  // cheek fluff, like the grown cats but smaller
  for (const sx of [-1, 1]) for (const [y, a, s] of [[0.2, 0.35, 0.78], [0.1, 0.8, 0.62]]) part(neck, G.cone(0.12 * s, 0.24 * s, 8), C.fur, { pos: [0.46 * sx, y, 0.03], rot: [0, 0, -sx * (Math.PI / 2 + a)], line: lc, lw });
  // a kitten cowlick: three soft tufts on top of the head
  for (const [x, a, s] of [[-0.07, 0.35, 0.8], [0.02, -0.05, 1], [0.1, -0.4, 0.75]]) part(neck, G.cone(0.05 * s, 0.13 * s, 7), C.fur, { pos: [x, 0.66 + 0.02 * s, 0.07], rot: [0.25, 0, a], line: lc, lw: 0.0016 });
  // ears: shorter than a grown cat's, with small baby tufts
  k.ears = [-1, 1].map((sx) => {
    const base = grp(neck, [0.25 * sx, 0.55, -0.02], [0, 0, -0.32 * sx]);
    part(base, G.cone(0.145, 0.34, 12), C.fur, { pos: [0, 0.15, 0], line: lc, lw });
    part(base, G.cone(0.1, 0.25, 10), C.earInner, { pos: [0, 0.115, 0.075], scale: [1, 1, 0.45] });
    const tip = grp(base, [0, 0.31, 0]);
    part(tip, G.cap(0.018, 0.1), C.marks, { pos: [0, 0.055, 0], line: lc, lw: 0.0012 });
    for (const t of [-1, 1]) part(tip, G.cap(0.015, 0.06), C.marks, { pos: [0.035 * t, 0.09, 0], rot: [0, 0, -0.8 * t], line: lc, lw: 0.0012 });
    return base;
  });
  // eyes: big, low on the face, with two sparkles
  k.eyes = [-1, 1].map((sx) => {
    const eg = grp(neck, [0.17 * sx, 0.22, 0.37], [0, 0.38 * sx, 0]);
    part(eg, G.sph(0.115, 14, 10), C.eyes, { scale: [0.86, 1.14, 0.5], basic: true });
    part(eg, G.sph(0.036, 8, 6), '#ffffff', { pos: [0.028 * sx, 0.045, 0.05], basic: true });
    part(eg, G.sph(0.016, 6, 5), '#ffffff', { pos: [-0.03 * sx, -0.045, 0.05], basic: true });
    return eg;
  });
  // nose, :3 mouth and blush
  part(neck, G.sph(0.034, 10, 8), C.nose, { pos: [0, 0.155, 0.4], scale: [1.35, 0.85, 0.8], basic: true });
  for (const sx of [-1, 1]) part(neck, G.tor(0.04, 0.01, Math.PI, 10), C.line, { pos: [0.04 * sx, 0.115, 0.383], rot: [0, 0, Math.PI], basic: true });
  for (const sx of [-1, 1]) part(neck, G.sph(0.058, 10, 8), C.blush, { pos: [0.27 * sx, 0.14, 0.315], rot: [0, 0.62 * sx, 0], scale: [1, 0.55, 0.3], basic: true });
  return k;
}
// k: { rig, wSit, hopT, tailClock, blinkAt, blinkT, earAt, earT, flickAt, flickT }
function kittenState(rig) { return { rig, wSit: 0, wSitGoal: 0, hopT: -1, tailClock: 0, blinkAt: 1.2, blinkT: -1, earAt: 2.5, earT: -1, earSide: 0, flickAt: 2, flickT: -1 }; }
function poseKitten(k, dt, t) {
  const r = k.rig, S = KITTEN_SCALE;
  k.wSit = damp(k.wSit, k.wSitGoal, 8, dt);
  const s = k.wSit;
  // a little hop when tapped
  let hop = 0, sq = 1;
  if (k.hopT >= 0) {
    k.hopT += dt / 0.55;
    const p = k.hopT;
    if (p < 0.15) sq = 1 - 0.12 * Math.sin((p / 0.15) * Math.PI);
    else if (p < 0.85) hop = Math.sin(((p - 0.15) / 0.7) * Math.PI) * 0.32;
    else if (p < 1) sq = 1 - 0.1 * Math.sin(((p - 0.85) / 0.15) * Math.PI);
    else k.hopT = -1;
  }
  const breathe = Math.sin(t * 2.6) * 0.015;
  r.body.position.y = S * (hop + 0.006 - 0.07 * s); // sits down onto its paws, never through the ground (Phill 2026-12-03: nothing sinks into the ground)
  r.body.scale.set(S * (1 + (1 - sq) * 0.6), S * (sq + breathe), S);
  r.body.rotation.x = -0.05 * s;
  r.legs.forEach((l, i) => { l.rotation.x = -1.3 * s - (hop > 0.05 ? 0.35 : 0); l.rotation.z = (i ? 0.1 : -0.1) * s; });
  r.arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 1.7 + i) * 0.06 - 0.3 * s - (hop > 0.05 ? 1.6 : 0); });
  r.neck.rotation.z = Math.sin(t * 0.9) * 0.09;
  r.neck.rotation.y = Math.sin(t * 0.5 + 1) * 0.22;
  r.neck.rotation.x = Math.sin(t * 1.3) * 0.04 - 0.06 * s;
  // tail: a lazy sway, and every few seconds a quick flick
  if (t > k.flickAt) { k.flickT = 0; k.flickAt = t + rnd(3, 6); }
  let flick = 0; if (k.flickT >= 0) { k.flickT += dt / 0.5; flick = k.flickT < 1 ? Math.sin(k.flickT * Math.PI) : 0; if (k.flickT >= 1) k.flickT = -1; }
  k.tailClock += dt * (Math.PI * 2 / 2.2) * (1 + 2.5 * flick);
  r.tailBase.rotation.x = -1.15 - 0.3 * s; // out the back, then curling up like a little flame
  r.tailBase.rotation.y = 0.8 * s;
  r.tail.forEach((seg, i) => { if (!i) return; seg.rotation.x = 0.3 - 0.25 * s; seg.rotation.z = Math.sin(k.tailClock - i * 0.7) * (0.18 + 0.3 * flick) * (0.6 + i * 0.2); });
  // ears twitch now and then
  if (t > k.earAt) { k.earT = 0; k.earAt = t + rnd(2.5, 6); k.earSide = Math.random() < 0.5 ? 0 : 1; }
  let tw = 0; if (k.earT >= 0) { k.earT += dt / 0.22; tw = k.earT < 1 ? Math.sin(k.earT * Math.PI) : 0; if (k.earT >= 1) k.earT = -1; }
  r.ears.forEach((e, i) => { const sx = i ? 1 : -1; e.rotation.z = -0.32 * sx - (k.earSide === i ? tw * 0.4 * sx : 0); });
  // blink
  if (t > k.blinkAt) { k.blinkT = 0; k.blinkAt = t + rnd(2.2, 5); }
  let lid = 1; if (k.blinkT >= 0) { k.blinkT += dt / 0.15; lid = Math.abs(Math.cos(Math.min(k.blinkT, 1) * Math.PI)); if (k.blinkT >= 1) k.blinkT = -1; }
  if (k.hopT > 0.15 && k.hopT < 0.85) lid = Math.min(lid, 0.35); // happy squint mid-hop
  r.eyes.forEach((e) => { e.scale.y = Math.max(0.08, lid); });
}

/* ================= the person who drops the kitten off ================= */
// Chibi like the 2D clients: big head, round glasses, mustache, messy hair, arms that cradle a kitten.
function buildPerson(P) {
  const lc = P.line, lw = 0.0018;
  const root = new THREE.Group(), body = grp(root);
  const p = { root, body, look: P };
  // legs (hip pivots so they can walk) and shoes
  p.legs = [-1, 1].map((sx) => {
    const hip = grp(body, [0.14 * sx, 0.72, 0]);
    part(hip, G.cap(0.12, 0.4), P.pants, { pos: [0, -0.34, 0], line: lc, lw });
    part(hip, G.box(0.21, 0.11, 0.31, 0.05), P.shoes, { pos: [0, -0.66, 0.05], line: lc, lw });
    return hip;
  });
  // upper body pivots at the hips so it can bend down to set the kitten on the floor
  const up = p.upper = grp(body, [0, 0.7, 0]);
  const shirt = P.cardigan || P.top;
  p.torso = part(up, G.cap(0.28, 0.34), shirt, { pos: [0, 0.42, 0], scale: [1.1, 1, 0.78], line: lc, lw });
  part(up, G.cyl(0.3, 0.31, 0.15, 18), P.pants, { pos: [0, 0.06, 0], scale: [1.05, 1, 0.8], line: lc, lw }); // waistband
  if (P.cardigan) {
    part(p.torso, G.box(0.15, 0.56, 0.05, 0.02), P.top, { pos: [0, 0.03, 0.205] });
    for (const sx of [-1, 1]) part(p.torso, G.cone(0.06, 0.12, 3), P.top, { pos: [0.05 * sx, 0.3, 0.19], rot: [Math.PI, 0, 0], scale: [1, 1, 0.4], line: lc, lw: 0.0012 });
    for (const y of [0.13, -0.02, -0.17]) part(p.torso, G.sph(0.022, 6, 5), '#f2c35a', { pos: [0.1, y, 0.22], basic: true });
  }
  part(up, G.cap(0.1, 0.04), P.skin, { pos: [0, 0.76, 0], line: lc, lw }); // neck
  // arms: shoulder > elbow > hand, so they can cradle, lower and wave
  p.arms = [-1, 1].map((sx) => {
    const sh = grp(up, [0.34 * sx, 0.6, 0]);
    part(sh, G.cap(0.088, 0.26), shirt, { pos: [0, -0.17, 0], line: lc, lw });
    const el = grp(sh, [0, -0.36, 0]);
    part(el, G.cap(0.08, 0.22), shirt, { pos: [0, -0.13, 0], line: lc, lw });
    const hand = grp(el, [0, -0.31, 0]);
    part(hand, G.sph(0.085, 10, 8), P.skin, { line: lc, lw });
    return { sh, el, hand, sx };
  });
  // head: big, like the 2D clients
  const head = p.head = grp(up, [0, 1.12, 0]);
  part(head, G.sph(0.34, 20, 14), P.skin, { scale: [1, 1.04, 0.95], line: lc, lw });
  for (const sx of [-1, 1]) part(head, G.sph(0.075, 8, 6), P.skin, { pos: [0.335 * sx, -0.02, 0], scale: [0.6, 1, 0.8], line: lc, lw });
  // hair
  if (P.hairStyle !== 'bald') part(head, G.sph(0.35, 18, 12), P.hair, { pos: [0, 0.08, -0.035], scale: [1.03, 0.88, 0.98], line: lc, lw });
  if (P.hairStyle === 'curly') {
    for (let i = 0; i < 7; i++) part(head, G.sph(0.115, 9, 7), P.hair, { pos: [-0.24 + i * 0.08, 0.3 + (i % 2) * 0.045, 0.14 - Math.abs(i - 3) * 0.035], line: lc, lw: 0.0014 });
    for (const sx of [-1, 1]) part(head, G.sph(0.1, 9, 7), P.hair, { pos: [0.3 * sx, 0.14, -0.06], line: lc, lw: 0.0014 });
  } else if (P.hairStyle === 'short') {
    for (const [x, y, z] of [[-0.14, 0.27, 0.18], [0, 0.29, 0.2], [0.13, 0.27, 0.18]]) part(head, G.sph(0.1, 9, 7), P.hair, { pos: [x, y, z], scale: [1.2, 0.7, 0.8], line: lc, lw: 0.0014 });
  } else if (P.hairStyle === 'bun') {
    part(head, G.sph(0.15, 12, 10), P.hair, { pos: [0, 0.38, -0.14], line: lc, lw });
    for (const sx of [-1, 1]) part(head, G.sph(0.12, 9, 7), P.hair, { pos: [0.12 * sx, 0.24, 0.2], scale: [1.4, 0.6, 0.7], rot: [0, 0, 0.3 * sx], line: lc, lw: 0.0014 });
  }
  // face: dot eyes, round glasses, mustache, small smile, rosy cheeks
  for (const sx of [-1, 1]) {
    part(head, G.sph(0.034, 8, 6), '#2a2030', { pos: [0.115 * sx, 0.0, 0.315], scale: [1, 1.2, 0.6], basic: true });
    if (P.glasses) part(head, G.tor(0.088, 0.015, Math.PI * 2, 18), P.glasses, { pos: [0.12 * sx, 0.0, 0.325], rot: [0, 0.18 * sx, 0], basic: true });
    part(head, G.sph(0.05, 8, 6), PAL.coral, { pos: [0.2 * sx, -0.1, 0.27], rot: [0, 0.6 * sx, 0], scale: [1, 0.55, 0.3], basic: true });
  }
  if (P.glasses) part(head, G.box(0.07, 0.016, 0.016, 0.007), P.glasses, { pos: [0, 0.01, 0.34], basic: true });
  part(head, G.sph(0.04, 8, 6), P.skin, { pos: [0, -0.06, 0.32], scale: [1, 0.9, 0.8], line: lc, lw: 0.0012 }); // nose
  if (P.mustache) for (const sx of [-1, 1]) part(head, G.sph(0.068, 10, 8), P.mustache, { pos: [0.055 * sx, -0.135, 0.3], rot: [0, 0, -0.3 * sx], scale: [1.3, 0.62, 0.6], line: lc, lw: 0.0012 });
  part(head, G.tor(0.045, 0.011, Math.PI, 10), '#7a3a3a', { pos: [0, P.mustache ? -0.2 : -0.17, 0.305], rot: [0, 0, Math.PI], basic: true });
  if (P.hat) { const b = grp(head, [-0.03, 0.3, -0.02], [0.06, 0, 0.2]); part(b, G.sph(0.36, 18, 10), P.hat, { scale: [1.05, 0.3, 1.0], line: lc, lw }); part(b, G.cyl(0.022, 0.022, 0.09, 6), P.hat, { pos: [0, 0.13, 0], line: lc, lw: 0.0012 }); }
  return p;
}
// three arm poses: cradle (holding the kitten at the chest), down (hands by the sides), wave (right arm up)
const ARM = {
  cradle: (sx) => ({ sh: [-0.5, 0, 0.12 * sx], el: [-1.25, 0, -0.6 * sx] }),
  reach: (sx) => ({ sh: [-0.55, 0, 0.1 * sx], el: [-0.35, 0, -0.35 * sx] }),
  down: (sx) => ({ sh: [0.05, 0, 0.12 * sx], el: [-0.15, 0, 0] }),
  wave: () => ({ sh: [0, 0, 2.5], el: [0, 0, 0.4] }),
};
function personState(rig) { return { rig, t: 0, phase: 'hold', blinkAt: 2, walk: 0 }; }
function setArm(arm, a, b, w) {
  const A = a(arm.sx), B = b(arm.sx);
  arm.sh.rotation.set(mix(A.sh[0], B.sh[0], w), mix(A.sh[1], B.sh[1], w), mix(A.sh[2], B.sh[2], w));
  arm.el.rotation.set(mix(A.el[0], B.el[0], w), mix(A.el[1], B.el[1], w), mix(A.el[2], B.el[2], w));
}


/* ================= drop-off: bend down, set the kitten on the floor, straighten up, wave ================= */
// The mock's posePerson(), unchanged except that person, kitten and the drop state come in as arguments
// (and the mock's button text is gone). d: { phase: 'hold' | 'drop' | 'done', t, from, to }
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function handsMid(person, out) { person.rig.arms[0].hand.getWorldPosition(_a); person.rig.arms[1].hand.getWorldPosition(_b); return out.copy(_a).add(_b).multiplyScalar(0.5); }
// Next to a person the kitten is drawn at 70%, the way game3d.js shrinks a client's cat to 62% when it's held.
const HELD_SCALE = 0.7;
const HOLD_OFFSET = new THREE.Vector3(0, -0.15, 0.06); // kitten root relative to the person's hands
function dropPose(person, kitten, d, dt, t, toLocal, fwd) { // fwd: the way the person faces (the mock's +z)
  const p = person.rig;
  if (d.phase !== 'hold' && d.phase !== 'done') d.t += dt;
  const T = d.t;
  let bend = 0, armA = ARM.cradle, armB = ARM.cradle, w = 0, wave = 0;
  if (d.phase === 'hold') { /* cradling */ }
  else if (d.phase === 'drop') {
    if (T < 1.0) { bend = smooth(T / 1.0) * 0.62; armB = ARM.reach; w = smooth(T / 1.0); }
    else if (T < 1.8) { bend = 0.62 * (1 - smooth((T - 1.0) / 0.8)); armA = ARM.reach; armB = ARM.down; w = smooth((T - 1.0) / 0.8); }
    else if (T < 3.8) { armA = ARM.down; armB = ARM.down; w = 1; wave = Math.min(1, (T - 1.8) / 0.3) * Math.min(1, (3.8 - T) / 0.3); }
    else { d.phase = 'done'; }
  }
  if (d.phase === 'done') { armA = ARM.down; armB = ARM.down; w = 1; }
  p.upper.rotation.x = bend + Math.sin(t * 1.4) * 0.015;
  p.body.position.y = -bend * 0.12;
  p.legs.forEach((l, i) => { l.rotation.x = bend * 0.25; });
  p.arms.forEach((arm) => setArm(arm, armA, armB, w));
  if (wave > 0) { const r = p.arms[1]; const W = ARM.wave(); const k = smooth(wave);
    r.sh.rotation.set(mix(r.sh.rotation.x, W.sh[0], k), 0, mix(r.sh.rotation.z, W.sh[2], k));
    r.el.rotation.set(mix(r.el.rotation.x, 0, k), 0, mix(r.el.rotation.z, W.el[2] + Math.sin(t * 12) * 0.35, k)); }
  p.head.rotation.x = -bend * 0.35 + 0.05;
  p.head.rotation.z = Math.sin(t * 0.8) * 0.04 + (wave > 0 ? Math.sin(t * 6) * 0.05 : 0);
  if (t > person.blinkAt) { person.blinkT = 0; person.blinkAt = t + rnd(2.5, 5); }
  let lid = 1; if (person.blinkT >= 0) { person.blinkT += dt / 0.15; lid = Math.abs(Math.cos(Math.min(person.blinkT, 1) * Math.PI)); if (person.blinkT >= 1) person.blinkT = -1; }
  if (!p.eyeDots) p.eyeDots = p.head.children.filter((m) => m.geometry === G.sph(0.034, 8, 6));
  p.eyeDots.forEach((m) => { m.scale.y = 1.2 * Math.max(0.1, lid); });
  person.rig.root.updateMatrixWorld(true);
  // where the kitten is (in the person's parent's space: toLocal turns a world point into it)
  if (!kitten) return;
  const kr = kitten.rig.root;
  if (d.phase === 'hold' || (d.phase === 'drop' && T < 1.0)) {
    toLocal(handsMid(person, kr.position)); kr.position.add(HOLD_OFFSET); kitten.wSitGoal = 1;
    if (d.phase === 'drop' && T + dt >= 1.0) { d.from.copy(kr.position); d.to.set(kr.position.x, 0, kr.position.z).addScaledVector(fwd, 0.38); }
  } else if (d.phase === 'drop' && T < 1.35) {
    const u = smooth((T - 1.0) / 0.35);
    kr.position.lerpVectors(d.from, d.to, u); kr.position.y += Math.sin(u * Math.PI) * 0.08; kitten.wSitGoal = 1 - u;
    if (T + dt >= 1.35) kitten.hopT = 0; // a happy hop on landing
  } else { kr.position.copy(d.to); kitten.wSitGoal = 0; }
}
export { KIT_OUTK, KITTEN_PRESETS, PERSON_PRESETS, KITTEN_COLORS, PERSON_LOOK, KITTEN_SLOTS, PERSON_SLOTS, KITTEN_SCALE, HELD_SCALE,
  buildKitten, kittenState, poseKitten, buildPerson, personState, ARM, setArm, dropPose };
