// =====================================================================
// Chat le Tub 3D: one stage room (ported 2026-12-01 from proto3d/academy-room.js, Phill's Stage Room mock).
// Chat le Tub: the stage room, for the academy test page (proto3d/academy.html).
// Lines down to roomFor() are copied unchanged from Claude's "Chat le Tub Stage Room"
// mock (2026-12-01), except the three.js import and the renderer, which the page owns.
// The code after roomFor() is new: it draws several cats sharing the room's stalls.
// Reference for Claude Code, not game code: see proto3d/HANDOFF.md.
// =====================================================================
import * as THREE from './vendor/three.module.min.js';
/* ================= palette and settings ================= */
const PAL = { // the 2D game's palette, as game3d.js uses it
  ink: '#3c2448', cream: '#fffaf3', gold: '#f2b400', gold2: '#ffd23f', coral: '#f0849a', lav: '#c9a6dd', lav2: '#a77cc0',
  pink: '#f6cdd8', pinkWall: '#f3bfd0', wallTop: '#fbe2ea', porcelain: '#ffffff', water: '#9fd3f2', litter: '#f3dca5',
  box: '#a77cc9', boxRim: '#cdb0ea', wood: '#f0c182', woodDk: '#d79e5e', leaf: '#8fcf8a', leafDk: '#5ea86a', wisteria: '#b48ae0',
  floorA: '#f8d3dc', floorB: '#f4c7d2', floorLine: '#e7adbe', pad: '#efc3d0', band: '#d1b6da', bg: '#e7dcef',
};
const LINE = PAL.ink;
const STAGES = ['Box on the floor', 'Box raised halfway', 'Box at toilet height', 'Box on top of the toilet',
  'Training seat with litter', 'Seat with a small hole', 'Seat with a big hole']; // from v2 config.js
const CFG = {
  cellX: 2.4, cellZ: 2.3,      // stall spacing (center to center)
  stallH: 1.4,                 // tallest stall (toilet tank top), used by the camera fit
  fov: 30,
  close: { width: 2.3, height: 2.5, pitch: 0.36 }, // one stall: the view shows at least this much around the cat (like the screenshot)
  far: { pitch: 0.85, depth: 5 },                   // rooms with more rows tilt down, reaching this pitch once the rows span this deep
  yawMax: 0.45,                // how far you can swing left or right (radians, about 26°)
  margin: 0.92,                // fit stalls inside 92% of the screen
  maxStalls: 200,
};

/* ================= scene and lights (the renderer is the page's) ================= */
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(CFG.fov, 1, 0.1, 500);
scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c2e2, 1.55));
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(-3, 8, 6);
scene.add(sun);

/* ================= materials and shape helpers (as in game3d.js) ================= */
const ramp = new THREE.DataTexture(new Uint8Array([125, 125, 125, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const toon = (c) => memo('t' + c, () => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp }));
const flat = (c) => memo('f' + c, () => new THREE.MeshBasicMaterial({ color: c }));
// ink outline: the back faces pushed out along the normals. Works on instanced meshes too.
// OUTLINE_K thins every outline a little when the camera is far back, so a big room doesn't turn to scribble.
const OUTLINE_K = { value: 1 };
function outline(color, w = 0.0022) {
  return memo('o' + color + w, () => new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, w: { value: w }, k: OUTLINE_K },
    side: THREE.BackSide,
    vertexShader: `uniform float w; uniform float k; void main(){ vec4 p = vec4(position,1.0); vec3 nn = normal;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; nn = mat3(instanceMatrix) * nn;
      #endif
      vec4 mv = modelViewMatrix * p; vec3 n = normalize(normalMatrix*nn);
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
const grp = (parent, pos = [0, 0, 0], rot = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); if (parent) parent.add(g); return g; };
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const texMat = (t, o = {}) => new THREE.MeshToonMaterial({ map: t, gradientMap: ramp, transparent: !!o.transparent, side: o.side || THREE.FrontSide });
const damp = (cur, tgt, rate, dt) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
let rseed = 7; // seeded, so the room's decor looks the same every time it's rebuilt
const rnd = (a, b) => { rseed = (Math.imul(rseed, 1664525) + 1013904223) >>> 0; return a + (rseed / 4294967296) * (b - a); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/* ================= stall fixtures (copied unchanged from proto3d/game3d.js) ================= */
function litterBox(parent, pos, s = 1, kind = 'box', dirty = false, faded = false) {
  const B = grp(parent, pos);
  B.scale.setScalar(s);
  const col = faded ? '#d9c8ea' : kind === 'box2' ? '#b996dc' : PAL.box, rim = faded ? '#eee4f6' : PAL.boxRim, lw = 0.0016;
  part(B, G.box(0.95, 0.06, 0.66, 0.03), col, { pos: [0, 0.03, 0], line: LINE, lw });
  part(B, G.box(0.95, 0.3, 0.07, 0.03), col, { pos: [0, 0.15, 0.3], line: LINE, lw });
  part(B, G.box(0.95, 0.34, 0.07, 0.03), col, { pos: [0, 0.17, -0.3], line: LINE, lw });
  for (const sx of [-1, 1]) part(B, G.box(0.07, 0.32, 0.66, 0.03), col, { pos: [0.44 * sx, 0.16, 0], line: LINE, lw });
  for (const sz of [-1, 1]) part(B, G.box(1.0, 0.05, 0.09, 0.025), rim, { pos: [0, 0.33, 0.32 * sz], line: LINE, lw });
  for (const sx of [-1, 1]) part(B, G.box(0.09, 0.05, 0.72, 0.025), rim, { pos: [0.46 * sx, 0.33, 0], line: LINE, lw });
  part(B, G.box(0.84, 0.03, 0.54, 0.01), faded ? '#f4ecd8' : PAL.litter, { pos: [0, 0.2, 0] });
  for (const [x, z] of [[-0.2, 0.1], [0.15, -0.12], [0.28, 0.14], [-0.3, -0.16], [0.02, 0.05]]) part(B, G.sph(0.03, 8, 6), '#e2c98e', { pos: [x, 0.22, z], scale: [1, 0.5, 1] });
  if (kind === 'box_paw' && !faded) {
    const paw = grp(B, [0, 0.15, 0.345]);
    part(paw, G.sph(0.05, 10, 8), '#ffffff', { scale: [1.2, 0.9, 0.3], basic: true });
    for (const [dx, dy] of [[-0.06, 0.06], [-0.02, 0.09], [0.02, 0.09], [0.06, 0.06]]) part(paw, G.sph(0.018, 8, 6), '#ffffff', { pos: [dx, dy, 0], scale: [1, 1.2, 0.4], basic: true });
  }
  if (dirty) {
    for (const [x, z, r] of [[-0.18, 0.05, 0.06], [0.14, -0.06, 0.05], [0.05, 0.14, 0.045]]) part(B, G.sph(r, 10, 8), '#8a6040', { pos: [x, 0.24, z], scale: [1, 0.7, 1], line: LINE, lw });
  }
  return B;
}
function stool(parent, pos, top, w = 0.95, d = 0.6) {
  const S2 = grp(parent, pos), lw = 0.0016;
  part(S2, G.box(w, 0.06, d, 0.025), PAL.wood, { pos: [0, top - 0.03, 0], line: LINE, lw });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(S2, G.cyl(0.03, 0.035, top - 0.06, 8), PAL.woodDk, { pos: [sx * (w / 2 - 0.08), (top - 0.06) / 2, sz * (d / 2 - 0.08)], line: LINE, lw });
  if (top > 0.4) for (const sz of [-1, 1]) part(S2, G.box(w - 0.16, 0.03, 0.03, 0.012), PAL.woodDk, { pos: [0, top / 2, sz * (d / 2 - 0.08)], line: LINE, lw });
  return S2;
}
// toilet facing the camera, tank against the fence. Seat top at y 0.61. lid: 'up' | 'down'
function toilet(parent, pos, lid = 'up') {
  const T = grp(parent, pos), lw = 0.0016;
  T.scale.setScalar(1.25);
  const prof = [[0, 0], [0.24, 0], [0.25, 0.03], [0.17, 0.1], [0.15, 0.24], [0.22, 0.36], [0.31, 0.44], [0.3, 0.47], [0.21, 0.45], [0.08, 0.38], [0, 0.37]].map(([x, y]) => new THREE.Vector2(x, y));
  part(T, gm('bowl', () => new THREE.LatheGeometry(prof, 22)), PAL.porcelain, { scale: [1, 1, 1.2], line: LINE, lw });
  part(T, G.cyl(0.17, 0.17, 0.01, 20), PAL.water, { pos: [0, 0.42, 0], scale: [1, 1, 1.2], basic: true });
  part(T, G.tor(0.255, 0.045, Math.PI * 2, 24), PAL.lav, { pos: [0, 0.49, 0.02], rot: [Math.PI / 2, 0, 0], scale: [1, 1.22, 1], line: LINE, lw });
  if (lid === 'down') part(T, G.cyl(0.3, 0.3, 0.05, 22), PAL.lav, { pos: [0, 0.53, 0.02], scale: [1, 1, 1.22], line: LINE, lw });
  else part(T, G.box(0.56, 0.6, 0.06, 0.03), PAL.lav, { pos: [0, 0.8, -0.3], rot: [-0.12, 0, 0], line: LINE, lw });
  part(T, G.box(0.66, 0.52, 0.28, 0.08), PAL.porcelain, { pos: [0, 0.78, -0.46], line: LINE, lw });
  part(T, G.box(0.7, 0.06, 0.32, 0.03), PAL.porcelain, { pos: [0, 1.05, -0.46], line: LINE, lw });
  part(T, G.sph(0.05, 10, 8), PAL.gold, { pos: [0.2, 1.1, -0.42], scale: [1, 0.6, 1], line: LINE, lw });
  return T;
}
function trainingSeat(parent, pos, hole) {
  const R = grp(parent, pos), lw = 0.0016;
  part(R, G.cyl(0.36, 0.34, 0.07, 24), '#c9a4e8', { pos: [0, 0.035, 0], scale: [1, 1, 1.15], line: LINE, lw });
  part(R, G.cyl(0.3, 0.3, 0.02, 24), '#f6d48d', { pos: [0, 0.075, 0], scale: [1, 1, 1.15] });
  for (const [x, z] of [[-0.12, 0.05], [0.14, -0.08], [0.05, 0.16]]) part(R, G.sph(0.022, 8, 6), '#d9b468', { pos: [x, 0.085, z], scale: [1, 0.5, 1] });
  if (hole) part(R, G.cyl(hole, hole, 0.02, 20), '#8b5cc0', { pos: [0, 0.09, 0], scale: [1, 1, 1.1], line: LINE, lw: 0.0012 });
  return R;
}

/* ================= one stall per stage ================= */
// where the cat sits on each stage's fixture (stall-local), from game3d.js
const STAGE_SEAT = (st) => st === 0 ? [0, 0.22, 0.02] : st === 1 ? [0, 0.52, 0.02] : st === 2 ? [-0.48, 0.8, 0.02] : st === 3 ? [0, 0.79, 0.04] : [0, 0.7, 0.05];
// footprint of a stall (for the floor pad and the camera fit): [x0, x1, z0, z1]
const STALL_BOX = (st) => st >= 2 ? [-0.95, 0.95, -0.95, 0.6] : [-0.95, 0.95, -0.58, 0.58];
// A stall is only the fixture (litter box, stool, toilet, training seat) on a soft floor pad, same as game3d.js's buildStalls().
// a dirty room (Phill 2026-12-01: rooms get dirty, not stalls): dirty litter and stink lines on every stall
function stink(parent, at) {
  const S2 = grp(parent, at);
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(new THREE.Vector3(Math.sin(k / 12 * Math.PI * 2) * 0.05, k / 12 * 0.42, 0));
  const g = gm('stink', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.016, 5));
  for (const x of [-0.15, 0, 0.15]) part(S2, g, '#9db35a', { pos: [x, 0, 0], basic: true });
}
function buildStall(st, dirty = false) {
  const P = grp(null), b = STALL_BOX(st);
  part(P, G.box(b[1] - b[0], 0.02, b[3] - b[2], 0.01), PAL.pad, { pos: [0, 0.012, (b[2] + b[3]) / 2] });
  const kind = 'box_paw';
  if (st === 0) litterBox(P, [0, 0, 0], 1, kind, dirty);
  else if (st === 1) { stool(P, [0, 0, 0], 0.3); litterBox(P, [0, 0.3, 0], 1, kind, dirty); }
  else if (st === 2) { toilet(P, [0.42, 0, -0.08]); stool(P, [-0.48, 0, 0], 0.58, 0.75, 0.55); litterBox(P, [-0.48, 0.58, 0], 0.72, kind, dirty); }
  else if (st === 3) { toilet(P, [0, 0, -0.05]); litterBox(P, [0, 0.6, 0.04], 0.68, kind, dirty); }
  else { toilet(P, [0, 0, -0.05]); trainingSeat(P, [0, 0.6, 0.0], [0, 0.07, 0.14][st - 4]); if (dirty) for (const [x, z] of [[-0.12, 0.05], [0.12, -0.04]]) part(P, G.sph(0.05, 10, 8), '#8a6040', { pos: [x, 0.7, z], scale: [1, 0.7, 1], line: LINE, lw: 0.0016 }); }
  if (dirty) { const t = STAGE_SEAT(st); stink(P, [t[0], t[1] + 0.12, t[2]]); }
  return P;
}

/* ================= the stall layout rule ================= */
// The biggest near-square block that fits (rows x rows, or rows x rows+1), and any stalls left over
// go in one centered row in front. So 1 = 1, 2 = a row of 2, 4 = 2x2, 5 = 2x2 + 1 in front,
// 6 = 2 rows of 3, 9 = 3x3, 12 = 3 rows of 4, 30 = 5 rows of 6, and so on. The front row is always shorter than the block.
// The cat you tapped sits in the middle column (the camera centers on it). With an even number of columns
// there is no middle column, so the cat sits just left of center and the camera centers on the room instead.
function layoutStalls(n) {
  let rows = 1, cols = 1;
  for (let r = 1; r * r <= n; r++) { rows = r; cols = r; if (r * (r + 1) <= n) cols = r + 1; }
  const front = n - rows * cols, nRows = rows + (front ? 1 : 0);
  const cells = [];
  for (let i = 0; i < nRows; i++) {
    const inRow = i < rows ? cols : front, z = (i - (nRows - 1) / 2) * CFG.cellZ;
    for (let j = 0; j < inRow; j++) cells.push({ x: (j - (inRow - 1) / 2) * CFG.cellX, z });
  }
  // the cat's stall: in the middle column when there is one, then nearest the middle row; ties go to the front, then to the left
  let cat = 0, best = Infinity;
  cells.forEach((c, i) => { const d = Math.abs(c.x) * 100 + Math.abs(c.z) - c.z * 1e-3 + c.x * 1e-6; if (d < best - 1e-9) { best = d; cat = i; } });
  const xs = cells.map((c) => c.x), zs = cells.map((c) => c.z);
  const bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  let text;
  if (n === 1) text = '1 stall';
  else {
    const blk = rows === 1 ? `a row of ${cols}` : `${rows} rows of ${cols}`;
    text = `${n} stalls: ${blk}${front ? `, plus ${front} in front` : ''}`;
  }
  return { n, rows, cols, front, cells, cat, bounds, text };
}

/* ================= stalls drawn once, repeated with instancing ================= */
// bakeStall(): build one stall, then merge every part that shares a material into one geometry.
// placeStalls() then draws all the stalls with one InstancedMesh per material (about 20 draw calls for any number of stalls).
const baked = new Map();
function bakeStall(st, dirty = false) {
  const bk = st + (dirty ? 'd' : '');
  if (baked.has(bk)) return baked.get(bk);
  const T = buildStall(st, dirty);
  T.updateMatrixWorld(true);
  const byMat = new Map();
  T.traverse((m) => {
    if (!m.isMesh) return;
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
    if (!byMat.has(m.material)) byMat.set(m.material, []);
    byMat.get(m.material).push(g);
  });
  const list = [];
  for (const [mat, geos] of byMat) {
    let count = 0; for (const g of geos) count += g.attributes.position.count;
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3);
    let o = 0;
    for (const g of geos) { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; g.dispose(); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.computeBoundingSphere();
    list.push({ geo, mat });
  }
  baked.set(bk, list);
  return list;
}

const stallsGroup = grp(scene);
const S = { stage: 3, meshes: [], cur: [], from: [], to: [], born: [], t: 1 }; // t: 0..1 progress of the shuffle when the layout changes
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function placeStalls(layout, stage, now) {
  const n = layout.cells.length, sameStage = stage === S.stage && S.meshes.length;
  for (const m of S.meshes) { stallsGroup.remove(m); m.dispose(); }
  S.meshes = bakeStall(stage, RS.dirty).map(({ geo, mat }) => {
    const im = new THREE.InstancedMesh(geo, mat, n);
    im.frustumCulled = false;
    stallsGroup.add(im);
    return im;
  });
  const prev = S.cur.slice();
  S.from = []; S.to = []; S.born = [];
  for (let i = 0; i < n; i++) {
    const c = layout.cells[i], old = sameStage && prev[i];
    S.to.push({ x: c.x, z: c.z });
    S.from.push(old ? { x: old.x, z: old.z } : { x: c.x, z: c.z });
    S.born.push(old ? -1 : now + (sameStage ? 0 : i * 0.012)); // new stalls pop in
  }
  S.cur = S.from.map((p) => ({ ...p }));
  S.stage = stage; S.t = 0;
  writeStallMatrices(now, true);
}
function writeStallMatrices(now, force) {
  if (!force && S.t >= 1 && !S.born.some((b) => b >= 0 && now - b < 0.6)) return;
  const e = smooth(S.t);
  for (let i = 0; i < S.to.length; i++) {
    const a = S.from[i], b = S.to[i];
    S.cur[i].x = a.x + (b.x - a.x) * e; S.cur[i].z = a.z + (b.z - a.z) * e;
    let k = 1;
    if (S.born[i] >= 0) { const u = (now - S.born[i]) / 0.45; k = u <= 0 ? 0.001 : u >= 1 ? 1 : 1 + Math.sin(u * Math.PI) * 0.18 * (1 - u) + (Math.min(1, u * 1.6) - 1); k = Math.max(0.001, k); }
    _m.compose(_p.set(S.cur[i].x, 0, S.cur[i].z), _q, _s.set(k, k, k));
    for (const im of S.meshes) im.setMatrixAt(i, _m);
  }
  for (const im of S.meshes) im.instanceMatrix.needsUpdate = true;
}

/* ================= the room: floor, walls and decor, sized to the stalls ================= */
let roomGroup = null;
const arch = gm('arch', () => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(-0.5, 0.95); s.absarc(0, 0.95, 0.5, Math.PI, 0, true); s.lineTo(0.5, 0); s.closePath(); return new THREE.ShapeGeometry(s, 16); });
function brickTexture(repeatX) {
  return canvasTex(256, 128, (x, w, h) => {
    x.fillStyle = PAL.pinkWall; x.fillRect(0, 0, w, h); x.strokeStyle = '#eaaabd'; x.lineWidth = 2;
    for (let r = 0; r < 4; r++) { x.beginPath(); x.moveTo(0, r * 32); x.lineTo(w, r * 32); x.stroke(); for (let c = 0; c < 4; c++) { const bx = c * 64 + (r % 2) * 32; x.beginPath(); x.moveTo(bx, r * 32); x.lineTo(bx, r * 32 + 32); x.stroke(); } }
  }, [repeatX, 1.5]);
}
function floorTexture(rx, rz) {
  return canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = PAL.floorA; x.fillRect(0, 0, w, h);
    x.fillStyle = PAL.floorB; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128);
    x.strokeStyle = PAL.floorLine; x.lineWidth = 4; x.strokeRect(0, 0, 128, 128); x.strokeRect(128, 128, 128, 128); x.strokeRect(128, 0, 128, 128); x.strokeRect(0, 128, 128, 128);
    x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(30, 30, 8, 0, 7); x.fill(); x.beginPath(); x.arc(158, 158, 8, 0, 7); x.fill();
  }, [rx, rz]);
}
let signTex = null;
function drawSign(stage) {
  const t = canvasTex(512, 200, (x, w, h) => {
    x.fillStyle = PAL.cream; x.strokeStyle = PAL.ink; x.lineWidth = 10;
    const r = 46; x.beginPath(); x.roundRect(8, 8, w - 16, h - 16, r); x.fill(); x.stroke();
    x.fillStyle = PAL.gold2; x.beginPath(); x.arc(100, h / 2, 62, 0, 7); x.fill(); x.lineWidth = 8; x.stroke();
    x.fillStyle = PAL.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '700 84px Fredoka, Nunito, sans-serif'; x.fillText(String(stage + 1), 100, h / 2 + 4);
    x.textAlign = 'left'; x.font = '700 58px Fredoka, Nunito, sans-serif'; x.fillText('Room ' + (stage + 1), 186, 74);
    x.font = '600 30px Fredoka, Nunito, sans-serif'; x.fillStyle = '#7d6889';
    let s = STAGES[stage]; while (x.measureText(s).width > w - 206 && s.length > 4) s = s.slice(0, -2) + '…';
    x.fillText(s, 188, 134);
  });
  if (signTex) signTex.dispose();
  signTex = t;
  return t;
}
function wisteria(F, x, y, z) {
  const W = grp(F, [x, y, z]);
  for (let k = 0; k < 5; k++) part(W, G.sph(0.12, 10, 8), PAL.leaf, { pos: [rnd(-0.4, 0.4), rnd(-0.05, 0.12), rnd(0, 0.08)], scale: [1.2, 0.8, 0.7], line: LINE, lw: 0.0012 });
  for (let k = 0; k < 4; k++) { const len = rnd(0.35, 0.6); part(W, G.cone(0.08, len, 8), k % 2 ? PAL.wisteria : '#cfaef0', { pos: [rnd(-0.35, 0.35), -len / 2, 0.06], rot: [Math.PI, 0, 0], line: LINE, lw: 0.0012 }); }
}
function windowArch(F, x, y, z) {
  const W = grp(F, [x, y, z]);
  part(W, arch, '#f6ead8', { scale: [0.82, 0.62, 1], basic: true });
  part(W, arch, '#ffcf6a', { pos: [0, 0.03, 0.008], scale: [0.68, 0.55, 1], basic: true });
  for (const mx of [-0.11, 0.11]) part(W, G.box(0.03, 0.82, 0.01, 0.005), '#c58a3a', { pos: [mx, 0.42, 0.016], basic: true });
  part(W, G.box(0.68, 0.03, 0.01, 0.005), '#c58a3a', { pos: [0, 0.5, 0.016], basic: true });
  part(W, G.box(0.9, 0.06, 0.12, 0.02), '#f6ead8', { pos: [0, -0.02, 0.05], line: LINE, lw: 0.0014 });
}
function pottedPlant(F, x, z) {
  const P = grp(F, [x, 0, z]);
  part(P, G.cyl(0.26, 0.2, 0.42, 16), '#e8916a', { pos: [0, 0.21, 0], line: LINE, lw: 0.0014 });
  part(P, G.cyl(0.29, 0.29, 0.07, 16), '#f0a47e', { pos: [0, 0.44, 0], line: LINE, lw: 0.0014 });
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; part(P, G.sph(0.17, 10, 8), k % 2 ? PAL.leaf : PAL.leafDk, { pos: [Math.cos(a) * 0.16, 0.6 + (k % 3) * 0.06, Math.sin(a) * 0.14], line: LINE, lw: 0.0012 }); }
  for (let k = 0; k < 5; k++) part(P, G.sph(0.08, 8, 6), k % 2 ? PAL.wisteria : '#cfaef0', { pos: [rnd(-0.18, 0.18), rnd(0.72, 0.86), rnd(-0.12, 0.16)], line: LINE, lw: 0.0012 });
}
function bunting(F, x0, x1, yTop, z) {
  const B = grp(F, [0, 0, z]);
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0, yTop, 0), new THREE.Vector3((x0 + x1) / 2, yTop - 0.45, 0.1), new THREE.Vector3(x1, yTop, 0));
  part(B, new THREE.TubeGeometry(curve, 24, 0.012, 5), '#c49a6a', { basic: true });
  const flagG = gm('flag', () => { const s = new THREE.Shape(); s.moveTo(-0.22, 0); s.lineTo(0.22, 0); s.lineTo(0.22, -0.5); s.lineTo(0, -0.38); s.lineTo(-0.22, -0.5); s.closePath(); return new THREE.ShapeGeometry(s); });
  const cols = ['#2f5bb7', '#ffffff', '#e2475b'];
  const n = Math.max(3, Math.round((x1 - x0) / 0.95));
  for (let i = 0; i < n; i++) {
    const p = curve.getPoint((i + 0.5) / n), F2 = grp(B, [p.x, p.y, p.z]);
    cols.forEach((c, k) => { const m = new THREE.Mesh(flagG, memo('flag' + c, () => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp, side: THREE.DoubleSide }))); m.scale.set(0.33, 1, 1); m.position.set((k - 1) * 0.147, 0, 0.002); F2.add(m); });
    F2.scale.setScalar(0.7);
  }
}
// room = { x0, x1, zBack, zFront } in world units. Built fresh whenever the stall count or the stage changes.
function buildRoom(room, stage, catX) {
  if (roomGroup) { scene.remove(roomGroup); roomGroup.traverse((m) => { if (m.isMesh && m.material.map && m.material !== signMat) { m.material.map.dispose(); m.material.dispose(); } }); }
  const R = roomGroup = grp(scene);
  const W = room.x1 - room.x0, D = room.zFront - room.zBack, cx = (room.x0 + room.x1) / 2, cz = (room.zBack + room.zFront) / 2;
  const H = 2.8, T = 0.3;
  // floor: an outlined slab with the academy's pink tiles on top
  part(R, G.box(W + 0.4, 0.3, D + 0.2, 0.12), '#f6e6ee', { pos: [cx, -0.15, cz], line: LINE, lw: 0.0014 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.2, D), texMat(floorTexture((W + 0.2) / 2.6, D / 2.6)));
  floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0.003, cz); R.add(floor);
  // back wall (brick), lavender skirting, cream cap
  const zf = room.zBack; // the wall's front face
  part(R, G.box(W + 0.4, H, T, 0.05), PAL.pinkWall, { pos: [cx, H / 2, zf - T / 2], line: LINE, lw: 0.0014 });
  const brick = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.3, H - 0.05), texMat(brickTexture((W + 0.3) / 2.1)));
  brick.position.set(cx, H / 2, zf + 0.004); R.add(brick);
  part(R, G.box(W + 0.4, 0.2, 0.06, 0.02), PAL.band, { pos: [cx, 0.1, zf + 0.02], line: LINE, lw: 0.0012 });
  part(R, G.box(W + 0.55, 0.12, T + 0.12, 0.05), PAL.wallTop, { pos: [cx, H + 0.04, zf - T / 2], line: LINE, lw: 0.0014 });
  // short side walls at the back corners, so it reads as a room without blocking the camera
  const sideD = Math.min(2.6, D * 0.5);
  for (const s of [-1, 1]) {
    const x = s < 0 ? room.x0 - 0.05 : room.x1 + 0.05;
    part(R, G.box(T, H, sideD, 0.05), PAL.pinkWall, { pos: [x, H / 2, zf + sideD / 2 - 0.15], line: LINE, lw: 0.0014 });
    const sb = new THREE.Mesh(new THREE.PlaneGeometry(sideD - 0.2, H - 0.05), texMat(brickTexture((sideD - 0.2) / 2.1)));
    sb.rotation.y = -s * Math.PI / 2; sb.position.set(x - s * (T / 2 + 0.004), H / 2, zf + sideD / 2 - 0.1); R.add(sb);
    part(R, G.box(T + 0.12, 0.12, sideD + 0.1, 0.05), PAL.wallTop, { pos: [x, H + 0.04, zf + sideD / 2 - 0.15], line: LINE, lw: 0.0014 });
  }
  // the room's sign, centered over the cat's stall
  signMat.map = drawSign(stage); signMat.needsUpdate = true;
  const sign = new THREE.Mesh(gm('signG', () => new THREE.PlaneGeometry(1.75, 0.68)), signMat);
  sign.position.set(catX, 2.15, zf + 0.04); R.add(sign);
  // gold arched windows along the wall (every 3.4 units, leaving the middle for the sign) with wisteria between
  const step = 3.4;
  for (let k = 0.5; cx + k * step < room.x1 - 0.7; k += 1) for (const s of [-1, 1]) {
    const x = catX + s * k * step; if (x < room.x0 + 0.7 || x > room.x1 - 0.7) continue;
    windowArch(R, x, 0.42, zf + 0.012);
    const wx = x + s * step / 2; if (wx > room.x0 + 0.6 && wx < room.x1 - 0.6) wisteria(R, wx, H, zf + 0.06);
  }
  wisteria(R, catX - 1.5, H, zf + 0.06); wisteria(R, catX + 1.5, H, zf + 0.06);
  bunting(R, catX - 2.6, catX + 2.6, H - 0.1, zf + 0.2);
  // potted plants in the back corners
  pottedPlant(R, room.x0 + 0.65, zf + 0.55); pottedPlant(R, room.x1 - 0.65, zf + 0.55);
}
const signMat = new THREE.MeshBasicMaterial({ transparent: true });

/* ================= the cat (copied from proto3d/game3d.js) ================= */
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

function lighten(hex, k) { const c = new THREE.Color(hex); c.lerp(new THREE.Color('#ffffff'), k); return '#' + c.getHexString(); }
const CAT_SCALE = 0.78;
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
  radii.forEach((rad, i) => {
    const seg = grp(parent, [0, i === 0 ? 0 : 0.13, 0]);
    const col = style === 'tuft' ? (i < 3 ? L.fur : L.dark) : style === 'fluffy' ? (i < 5 ? L.fur : L.dark) : style === 'striped' ? (i % 2 ? L.dark : L.fur) : style === 'plain' ? (L.spots && i > 4 ? L.dark : L.dark === L.line ? L.fur : L.dark) : L.fur;
    part(seg, G.sph(rad, 10, 8), col, { pos: [0, 0.07, 0], scale: [1, 1.5, 0.8], line: lc, lw });
    r.tail.push(seg); parent = seg;
  });
  if (style === 'tuft') part(r.tail[r.tail.length - 1], G.cone(0.06, 0.16, 8), L.dark, { pos: [0, 0.2, 0], line: lc, lw });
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

// pose a cat rig from weights (walk, sit, use the box, tense, sleep)
function poseCat(a, dt, t, o) {
  const r = a.rig, w = a.wWalk, s = a.wSit, u = a.wUse, te = a.wTense, sl = a.wSleep;
  if (w > 0.05) a.walkPhase += dt * (o.speed || 1) * 9.5;
  const ph = a.walkPhase, sinP = Math.sin(ph);
  const breathe = Math.sin(t * 2.2) * 0.012;
  r.body.position.y = CAT_SCALE * (Math.abs(sinP) * 0.065 * w - 0.21 * s - 0.08 * te - 0.12 * sl - (o.sneak ? 0.1 : 0));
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
  a.tailClock += dt * (Math.PI * 2 / period) * (1 + 0.6 * w);
  const amp = 0.22 + 0.15 * w + 0.15 * u - 0.12 * s - 0.15 * sl;
  r.tailBase.rotation.x = -0.75 - 0.75 * s + 0.4 * u + 0.9 * te - 0.35 * (o.eager || 0) + 0.6 * sl;
  r.tailBase.rotation.y = 0.9 * Math.max(s, sl);
  r.tail.forEach((seg, i) => { if (!i) return; seg.rotation.x = 0.12 - 0.16 * s - 0.05 * u + 0.1 * te; seg.rotation.z = Math.sin(a.tailClock - i * 0.6) * amp * (0.5 + i * 0.15); });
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


/* ================= the camera: fixed on the cat, swings a little left and right, pulls back to fit the stalls ================= */
const STALL_TOP = [0.42, 0.7, 1.4, 1.4, 1.4, 1.4, 1.4];
// frameCamera(): where the camera wants to be for this layout.
//  - one stall: close enough that the view shows about CFG.close.width x CFG.close.height around the cat (the screenshot's framing)
//  - more stalls: the same view direction, pulled back exactly enough that every stall fits inside CFG.margin of the screen
//    when the camera is straight on (swinging left or right can push the far edges off screen, like panning),
//    and tilted down a little more for each extra row so the back rows aren't hidden behind the front ones.
function frameCamera(layout, stage) {
  const tanV = Math.tan(THREE.MathUtils.degToRad(CFG.fov / 2)), tanH = tanV * camera.aspect;
  const c = layout.cells[layout.cat], seat = STAGE_SEAT(stage);
  const centered = Math.abs(c.x) < 1e-6; // cat in the middle column?
  const target = new THREE.Vector3(centered ? c.x + seat[0] : 0, seat[1] + 0.55, c.z + seat[2]);
  const B = layout.bounds, sb = STALL_BOX(stage);
  const pitch = CFG.close.pitch + (CFG.far.pitch - CFG.close.pitch) * smooth((B.maxZ - B.minZ) / CFG.far.depth);
  const dClose = Math.max(CFG.close.height / 2 / tanV, CFG.close.width / 2 / tanH);
  let d = dClose;
  if (layout.n > 1) {
    const xs = [B.minX + sb[0], B.maxX + sb[1]], zs = [B.minZ + sb[2], B.maxZ + sb[3]], ys = [0, STALL_TOP[stage]];
    for (const yaw of [0]) {
      const f = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(r, f);
      for (const x of xs) for (const y of ys) for (const z of zs) {
        const q = new THREE.Vector3(x, y, z).sub(target), zf = q.dot(f);
        d = Math.max(d, Math.abs(q.dot(r)) / (tanH * CFG.margin) - zf, Math.abs(q.dot(u)) / (tanV * CFG.margin) - zf);
      }
    }
  }
  return { target, d, pitch, dClose };
}
function camOffset(yaw, pitch, d) { return new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(d); }
// the floor the camera can see (bottom corners of the screen at each swing angle), so the room never shows a gap
function visibleFloor(fr) {
  const probe = camera.clone(), out = { x0: Infinity, x1: -Infinity, z1: -Infinity };
  for (const yaw of [-CFG.yawMax, 0, CFG.yawMax]) {
    probe.position.copy(fr.target).add(camOffset(yaw, fr.pitch, fr.d)); probe.lookAt(fr.target); probe.updateMatrixWorld(); probe.updateProjectionMatrix();
    for (const sx of [-1, 1]) {
      const p = new THREE.Vector3(sx, -1, 0.5).unproject(probe), dir = p.sub(probe.position).normalize();
      if (dir.y >= -1e-3) continue;
      const k = -probe.position.y / dir.y, hit = probe.position.clone().addScaledVector(dir, k);
      out.x0 = Math.min(out.x0, hit.x); out.x1 = Math.max(out.x1, hit.x); out.z1 = Math.max(out.z1, hit.z);
    }
  }
  return out;
}
function roomFor(layout, stage, fr) {
  const B = layout.bounds, sb = STALL_BOX(stage), v = visibleFloor(fr), cx = fr.target.x;
  return {
    x0: Math.min(B.minX + sb[0] - 2.6, cx - 5.2, v.x0 - 0.4),
    x1: Math.max(B.maxX + sb[1] + 2.6, cx + 5.2, v.x1 + 0.4),
    zBack: B.minZ + sb[2] - 1.3,
    zFront: Math.max(B.maxZ + sb[3] + 1.6, v.z1 + 0.4),
  };
}

/* =====================================================================
   Academy test additions (new, not in the Stage Room artifact):
   several cats share one room's stalls. The page (academy.js) runs the
   rules; this module only draws the room it is told to show.
   ===================================================================== */
export { THREE, PAL, STAGES, LOOKS, buildCat, poseCat, OUTLINE_K, STAGE_SEAT, STALL_BOX, CFG as ROOM_CFG };
export { scene as roomScene, camera as roomCamera };

const RS = { stage: -1, n: 0, layout: null, room: null, roomWant: null, roomShrinkAt: 0, focus: 0, signX: 0 };
const view = { target: new THREE.Vector3(), goal: new THREE.Vector3(), yaw: 0, yawGoal: 0, d: 6, dGoal: 6, pitch: CFG.close.pitch, pitchGoal: CFG.close.pitch, dClose: 6 };

// Stall numbers: stall 0 is the middle cell (where the tapped cat sits in the Stage Room mock),
// then outward by distance, front first on a tie, then left. So removing a stall removes an outer one.
function orderCells(L) {
  const m = L.cells[L.cat];
  const order = L.cells.map((c, i) => i).sort((a, b) => {
    const A = L.cells[a], B = L.cells[b];
    const da = Math.hypot(A.x - m.x, A.z - m.z), db = Math.hypot(B.x - m.x, B.z - m.z);
    return (da - db) || (B.z - A.z) || (A.x - B.x);
  });
  return { ...L, cells: order.map((i) => L.cells[i]), cat: 0 };
}

// frameCamera() from the mock, but centered on any stall (the followed cat's), not only the middle one.
function frameOn(L, stage, i) {
  const tan0 = Math.tan(THREE.MathUtils.degToRad(CFG.fov / 2)), tanV = tan0 * fitK, tanH = tan0 * camera.aspect;
  const c = L.cells[i], seat = STAGE_SEAT(stage);
  const target = new THREE.Vector3(c.x + seat[0], seat[1] + 0.55, c.z + seat[2]);
  const B = L.bounds, sb = STALL_BOX(stage);
  const pitch = CFG.close.pitch + (CFG.far.pitch - CFG.close.pitch) * smooth((B.maxZ - B.minZ) / CFG.far.depth);
  const dClose = Math.max(CFG.close.height / 2 / tanV, CFG.close.width / 2 / tanH);
  let d = dClose;
  if (L.n > 1) {
    const xs = [B.minX + sb[0], B.maxX + sb[1]], zs = [B.minZ + sb[2], B.maxZ + sb[3]], ys = [0, STALL_TOP[stage]];
    const f = new THREE.Vector3(0, -Math.sin(pitch), -Math.cos(pitch));
    const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(r, f);
    for (const x of xs) for (const y of ys) for (const z of zs) {
      const q = new THREE.Vector3(x, y, z).sub(target), zf = q.dot(f);
      d = Math.max(d, Math.abs(q.dot(r)) / (tanH * CFG.margin) - zf, Math.abs(q.dot(u)) / (tanV * CFG.margin) - zf);
    }
  }
  return { target, d, pitch, dClose };
}

function reframe(now, jump) {
  if (!RS.layout) return;
  const i = clamp(RS.focus, 0, RS.n - 1);
  const fr = frameOn(RS.layout, RS.stage, i);
  view.goal.copy(fr.target); view.dGoal = fr.d; view.pitchGoal = fr.pitch; view.dClose = fr.dClose;
  if (jump) { view.target.copy(fr.target); view.d = fr.d; view.pitch = fr.pitch; view.yaw = view.yawGoal = 0; }
  // the room: grow it now; when it shrinks, keep the bigger room until the camera has moved in (as in the mock)
  const want = roomFor(RS.layout, RS.stage, fr), old = RS.room;
  // keep the floor wide enough for any stall the camera may center on
  const B = RS.layout.bounds;
  want.x0 = Math.min(want.x0, B.minX - 5.2); want.x1 = Math.max(want.x1, B.maxX + 5.2);
  const bigger = old && !jump && (want.x0 > old.x0 + 0.01 || want.x1 < old.x1 - 0.01 || want.zBack > old.zBack + 0.01 || want.zFront < old.zFront - 0.01);
  const grows = !old || jump || want.x0 < old.x0 - 0.01 || want.x1 > old.x1 + 0.01 || want.zBack < old.zBack - 0.01 || want.zFront > old.zFront + 0.01;
  RS.roomWant = want;
  if (bigger) {
    RS.room = { x0: Math.min(old.x0, want.x0), x1: Math.max(old.x1, want.x1), zBack: Math.min(old.zBack, want.zBack), zFront: Math.max(old.zFront, want.zFront) };
    RS.roomShrinkAt = now + 1.4;
  } else RS.roomShrinkAt = 0;
  if (grows || bigger || RS.rebuild) {
    if (!bigger) RS.room = want;
    RS.rebuild = false;
    rseed = 7; buildRoom(RS.room, RS.stage, RS.signX);
  }
}

// Show room `stage` (0..6) with n stalls. Cheap to call every frame: it only does work when something changed.
export function setRoom(stage, n, now, dirty = false) {
  stallsGroup.visible = n >= 1; // 0 stalls (a giant wrecked them): the empty room, framed as if it had one
  n = clamp(Math.round(n), 1, CFG.maxStalls);
  if (stage === RS.stage && n === RS.n) {
    if (!!dirty !== !!RS.dirty) { RS.dirty = !!dirty; placeStalls(RS.layout, stage, now); S.born = S.born.map(() => -1); S.t = 1; writeStallMatrices(now, true); }
    return;
  }
  RS.dirty = !!dirty;
  const newRoom = stage !== RS.stage;
  const L = orderCells(layoutStalls(n));
  RS.layout = L; RS.n = n;
  if (newRoom) { S.cur = []; S.meshes.forEach((m) => { stallsGroup.remove(m); m.dispose(); }); S.meshes = []; S.stage = -1; }
  placeStalls(L, stage, now);
  RS.stage = stage; RS.signX = L.cells[0].x + STAGE_SEAT(stage)[0];
  if (newRoom) { RS.focus = 0; RS.rebuild = true; }
  reframe(now, newRoom);
}
// Center the camera on stall i (the followed cat's stall, or 0 when it isn't on one)
export function setFocusStall(i, now) {
  i = clamp(i | 0, 0, Math.max(0, RS.n - 1));
  if (i === RS.focus) return;
  RS.focus = i; reframe(now, false);
}
export function roomInfo() { return { stage: RS.stage, n: RS.n, focus: RS.focus, text: RS.layout ? RS.layout.text : '' }; }

/* ---------- cats inside the room ---------- */
// Each cat gets its own rig in this scene. Where it is comes from the page's rules:
// phase 'in' (walking to its stall), 'hopup', 'use', 'hopdown', 'out' (walking off), with p = 0..1 through the phase.
export const ROOM_TIMES = { in: 2.4, hopup: 0.5, hopdown: 0.5, out: 2.4 }; // seconds (Claude's picks)
const roomCats = new Map();
function roomCat(c) {
  let a = roomCats.get(c.id);
  if (!a) {
    const rig = c.build ? c.build() : buildCat(LOOKS[c.look] || LOOKS.leek); // c.build: an orphan, drawn as Phill's kitten grown up (game3d.js)
    rig.root.userData.catId = c.id;
    scene.add(rig.root);
    a = { id: c.id, rig, wWalk: 0, wSit: 0, wUse: 0, wTense: 0, wSleep: 0, walkPhase: 0, tailClock: 0, blinkAt: 1 + Math.random() * 2, blinkT: -1,
      earAt: 2 + Math.random() * 3, earT: -1, spin: 0, shake: 0, yaw: Math.PI, seen: false };
    roomCats.set(c.id, a);
  }
  return a;
}
export function dropRoomCat(id) {
  const a = roomCats.get(id); if (!a) return;
  scene.remove(a.rig.root); roomCats.delete(id);
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
function angleTo(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
// the walk to a stall: in from the side of the room (off screen), along the front of the stall's row, to the stall
function walkPoints(i) {
  const st = RS.stage, cell = S.cur[i] || S.to[i], seat = STAGE_SEAT(st), sb = STALL_BOX(st), B = RS.layout.bounds;
  const ax = cell.x + seat[0], az = cell.z + sb[3] + 0.38;
  const side = cell.x > 0.01 ? 1 : cell.x < -0.01 ? -1 : 1;
  const edge = side > 0 ? B.maxX + sb[1] + 3.2 : B.minX + sb[0] - 3.2;
  return [new THREE.Vector3(edge, 0, az), new THREE.Vector3(ax, 0, az)];
}
function along(pts, p, out) {
  const L = []; let tot = 0;
  for (let k = 1; k < pts.length; k++) { const l = pts[k].distanceTo(pts[k - 1]); L.push(l); tot += l; }
  let s = clamp(p, 0, 1) * tot;
  for (let k = 1; k < pts.length; k++) {
    if (s <= L[k - 1] || k === pts.length - 1) { const u = L[k - 1] ? clamp(s / L[k - 1], 0, 1) : 1; out.lerpVectors(pts[k - 1], pts[k], u); return Math.atan2(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z); }
    s -= L[k - 1];
  }
  return 0;
}
// list: [{ id, look, phase, p, stall, tense, tail }] (tail: seconds per swing from the cat's readiness) for the cats inside the room being shown
export function syncRoomCats(list, dt, t) {
  const seen = new Set();
  for (const c of list) {
    if (!RS.layout || c.stall < 0 || c.stall >= RS.n) continue;
    const a = roomCat(c); seen.add(c.id);
    const st = RS.stage, cell = S.cur[c.stall] || S.to[c.stall], seat = STAGE_SEAT(st);
    const seatP = _b.set(cell.x + seat[0], seat[1], cell.z + seat[2]);
    const pts = walkPoints(c.stall), appr = pts[1];
    let yawGoal = 0, walk = 0, sit = 0, use = 0;
    const pos = a.rig.root.position;
    if (c.phase === 'in') { yawGoal = along(pts, c.p, pos); walk = 1; }
    else if (c.phase === 'out') { yawGoal = along([pts[1], pts[0]], c.p, pos); walk = 1; }
    else if (c.phase === 'hopup' || c.phase === 'hopdown') {
      const u = smooth(c.phase === 'hopup' ? c.p : 1 - c.p);
      pos.lerpVectors(appr, seatP, u); pos.y += Math.sin(Math.PI * clamp(c.p, 0, 1)) * 0.45;
      yawGoal = c.phase === 'hopup' ? (c.p < 0.5 ? Math.PI : 0) : 0;
      sit = u;
    } else { pos.copy(seatP); yawGoal = 0; sit = 1; use = 0.35; }
    a.walking = c.phase === 'in' || c.phase === 'out'; a.going = c.phase === 'in' ? 2 : a.walking ? 1 : 3; a.bz = pos.z;
    if (!a.seen || !a.rig.root.visible) { a.yaw = yawGoal; a.seen = true; }
    a.yaw += angleTo(a.yaw, yawGoal) * (1 - Math.exp(-10 * dt));
    a.rig.root.rotation.y = a.yaw;
    a.rig.root.visible = true;
    a.wWalk = damp(a.wWalk, walk, 10, dt); a.wSit = damp(a.wSit, sit, 8, dt); a.wUse = damp(a.wUse, use, 4, dt);
    a.wTense = damp(a.wTense, c.tense ? 0.6 : 0, 5, dt);
    poseCat(a, dt, t, { tailPeriod: c.tail || 1.8, speed: 1 }); // Phill (2026-12-03): the readiness tail inside the room too (fast = ready)
  }
  for (const [id, a] of roomCats) if (!seen.has(id)) { a.rig.root.visible = false; a.seen = false; }
  roomSolid(dt, seen);
}
// Solid cats (Phill 2026-12-03: "they should be solid not like ghosts"): a cat walking along the front of the stalls never passes
// through another cat. It steps out toward the front of the room (away from the stalls) to go round, starting a little before
// they meet (ROOM_SOLID.ahead), and steps back into line once past. Cats on a stall or hopping onto it don't move; walking in goes
// before walking out, and between two the same, the first one keeps its line. Numbers are Claude's picks.
const ROOM_SOLID = { r: 0.42, ahead: 0.6, ease: 12 };
function roomSolid(dt, seen) {
  const list = [...seen].map((id) => roomCats.get(id)).filter(Boolean).sort((p, q) => q.going - p.going || (p.id < q.id ? -1 : 1));
  const D = 2 * ROOM_SOLID.r, done = [];
  for (const a of list) {
    const pos = a.rig.root.position;
    if (!a.walking) { a.lz = 0; done.push(a); continue; }
    let want = 0, must = 0;
    for (const b of done) { // the ones already placed this frame
      const bp = b.rig.root.position, dx = Math.abs(pos.x - bp.x);
      if (dx >= D + ROOM_SOLID.ahead || Math.abs(a.bz - bp.z) >= D) continue;
      want = Math.max(want, bp.z + D + 0.04 - a.bz);
      if (dx < D) must = Math.max(must, bp.z + Math.sqrt(D * D - dx * dx) - a.bz);
    }
    a.lz = Math.max(must, damp(a.lz || 0, want, ROOM_SOLID.ease, dt));
    pos.z = a.bz + a.lz;
    done.push(a);
  }
}
// a point over a cat's head, for its name tag (null when it isn't drawn)
export function roomCatTop(id, out) {
  const a = roomCats.get(id); if (!a || !a.rig.root.visible) return null;
  return out.copy(a.rig.root.position).setY(a.rig.root.position.y + 1.25);
}

/* ---------- drag to swing (no zoom), tap a cat ---------- */
let rDrag = null;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
export function attachRoomInput(canvasEl, isActive, onCat) {
  canvasEl.addEventListener('pointerdown', (e) => {
    if (!isActive()) return;
    rDrag = { id: e.pointerId, x: e.clientX, sx: e.clientX, sy: e.clientY, moved: false };
    canvasEl.setPointerCapture(e.pointerId);
  });
  canvasEl.addEventListener('pointermove', (e) => {
    if (!isActive() || !rDrag || e.pointerId !== rDrag.id) return;
    const dx = e.clientX - rDrag.x; rDrag.x = e.clientX;
    if (Math.hypot(e.clientX - rDrag.sx, e.clientY - rDrag.sy) > 8) rDrag.moved = true;
    if (rDrag.moved) view.yawGoal = clamp(view.yawGoal - dx * 1.6 / Math.max(320, canvasEl.clientWidth), -CFG.yawMax, CFG.yawMax);
  });
  const end = (e) => {
    if (!rDrag || e.pointerId !== rDrag.id) return;
    const tap = !rDrag.moved; rDrag = null;
    if (!tap || !isActive()) return;
    const rect = canvasEl.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const vis = [...roomCats.values()].filter((a) => a.rig.root.visible).map((a) => a.rig.root);
    const hit = ray.intersectObjects(vis, true)[0];
    if (hit) { let o = hit.object; while (o && o.userData.catId === undefined) o = o.parent; if (o) onCat(o.userData.catId); }
  };
  canvasEl.addEventListener('pointerup', end); canvasEl.addEventListener('pointercancel', end);
  canvasEl.addEventListener('wheel', (e) => {
    if (!isActive()) return;
    e.preventDefault();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) view.yawGoal = clamp(view.yawGoal + e.deltaX * 0.002, -CFG.yawMax, CFG.yawMax);
  }, { passive: false });
}
export function swingRoom(k) { view.yawGoal = clamp(view.yawGoal + k, -CFG.yawMax, CFG.yawMax); }
export function centerRoom() { view.yawGoal = 0; }

/* ---------- size and per-frame update ---------- */
let rW = 1, rH = 1, rTop = 0, rDock = 0, fitK = 1;
export function resizeRoom(w, h, top, dock, now) {
  rW = w; rH = h; rTop = top; rDock = dock;
  // center the room in the open window between the top bar and the dock, and fit the stalls inside that window
  const open = Math.max(120, h - top - dock), s = Math.abs(top - dock);
  camera.aspect = w / (h + s);
  camera.setViewOffset(w, h + s, 0, dock > top ? s : 0, w, h);
  camera.updateProjectionMatrix();
  fitK = open / (h + s);
  if (RS.layout) reframe(now, false);
}
export function roomViewport() { return { top: rTop, dock: rDock }; }
const _off = new THREE.Vector3();
export function updateRoom(dt, t) {
  S.t = Math.min(1, S.t + dt / 0.55);
  writeStallMatrices(t);
  if (RS.roomShrinkAt && t > RS.roomShrinkAt) { RS.roomShrinkAt = 0; RS.room = RS.roomWant; rseed = 7; buildRoom(RS.room, RS.stage, RS.signX); }
  view.yaw = damp(view.yaw, view.yawGoal, 12, dt);
  view.d = damp(view.d, view.dGoal, 4, dt);
  view.pitch = damp(view.pitch, view.pitchGoal, 4, dt);
  view.target.lerp(view.goal, 1 - Math.exp(-5 * dt));
  camera.position.copy(view.target).add(_off.copy(camOffset(view.yaw, view.pitch, view.d)));
  camera.lookAt(view.target);
  OUTLINE_K.value = clamp(Math.sqrt(view.dClose / view.d), 0.45, 1);
  const near = clamp(view.d * 0.08, 0.1, 12), far = view.d * 3 + 60;
  if (Math.abs(near - camera.near) > 0.01 || Math.abs(far - camera.far) > 1) { camera.near = near; camera.far = far; camera.updateProjectionMatrix(); }
}
// the sign on the back wall is drawn with the Fredoka font: redraw it once the font is in
if (document.fonts) document.fonts.load('700 58px Fredoka').then(() => { if (RS.room) { rseed = 7; buildRoom(RS.room, RS.stage, RS.signX); } }).catch(() => {});
