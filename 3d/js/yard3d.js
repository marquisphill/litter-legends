// =====================================================================
// Chat le Tub 3D: the Academy yard map (7 stage houses round a cobbled path, a lawn for kittens).
// Ported 2026-12-01 from proto3d/academy-yard.js (branch claude/project-thread-m3h3gm), which came from
// Phill's "Chat le Tub Academy Yard" mock. game3d.js renders this scene and puts the game's cats on its path.
// Changes from the mock: three.js comes from ./vendor, the renderer is the page's,
// the ball and the white lawn cat are gone, and fitDistance() fits the yard in the
// open window between the page's bars. The code after the hearts and sparkles is new.
// Reference for Claude Code, not game code: see proto3d/HANDOFF.md.
// =====================================================================
import * as THREE from './vendor/three.module.min.js';
import { buildCat, poseCat, LOOKS } from './room3d.js?v=202612050300';
// ---------- palette ----------
const PAL = { // from the 2D game (v2 skin): cream faces, plum lines, lavender bands, gold glow, leaf greens
  grass: '#93cf88', grassDark: '#7dbd78', grassLight: '#ace0a2',
  wall: '#fff6ec', trim: '#e6d3ec', base: '#d1b6da',
  roof: '#cc6a40', roofDark: '#a64a2b', roofLight: '#e38b5d', // red clay barrel tiles (Phill's ask, not a v2 color)
  doorIn: '#3a2340', glow: '#ffd27a', lampFrame: '#3c2448',
  fence: '#fff6ec', fenceDark: '#d1b6da',
  curb: '#ead8ee', stone: '#d9cbe6', metal: '#9a8aae',
  rock: '#c3b4cf', rockDark: '#ab9bba',
  bush: '#5ea86a', bushLight: '#8fcf8a', leaf: '#5ea86a', leafLight: '#8fcf8a', trunk: '#a07050',
  tube: '#c9a6dd', tubeRim: '#a77cc0', wood: '#f0c182', woodDk: '#d79e5e',
  doorWood: '#a8694f', doorWood2: '#9a5f4c', doorWood3: '#b4775a', doorBrace: '#7c4636', gold: '#f2b400', // door wood from v2's doors
  pink: '#f2a8d4', ink: '#3c2448',
};

// ---------- layout: every position used by the scene ----------
const LAYOUT = {
  fence: [ // yard outline, front-left going clockwise round the back
    [-9.1, 5.5], [-9.1, -4.4], [-8.6, -6.4], [-7.3, -8.2], [-5.3, -9.3],
    [5.3, -9.3], [7.3, -8.2], [8.6, -6.4], [9.1, -4.4], [9.1, 5.5],
  ],
  frontZ: 5.5,
  mainGate: { x: 0, half: 1.95 },        // opening between the pillars
  pawGate: { x: -7.4, half: 0.62 },     // small door in front of house 1
  arrowGate: { x: 7.4, half: 0.62 },    // open arch in front of house 7
  path: { r: 4.2, cz: -1, half: 0.9, curb: 0.25 }, // horseshoe: arms at x = ±r, arc centered at z = cz
  houses: [ // n, style, x, z, yaw (radians, 0 faces the front)
    { n: 1, style: 'pitch',  x: -7.05, z: 3.2,  yaw: 1.1 },  // 1, 2, 6, 7 turn their doors to the path
    { n: 2, style: 'barrel', x: -7.1,  z: -2.6, yaw: 1.2 },
    { n: 3, style: 'pitch',  x: -4.25, z: -6.4, yaw: 0.45 },
    { n: 4, style: 'ears',   x: 0,     z: -7.6, yaw: 0, w: 3.0 },
    { n: 5, style: 'pitch',  x: 4.25,  z: -6.4, yaw: -0.45 },
    { n: 6, style: 'barrel', x: 7.1,   z: -2.6, yaw: -1.2 },
    { n: 7, style: 'pitch',  x: 7.05,  z: 3.2,  yaw: -1.1 },
  ],
  props: {
    tunnel: { x: -1.75, z: 0.7, yaw: 0.45 },
    cube: { x: 1.65, z: 0.35, yaw: 0.3 },
    bridge: { x: 0.15, z: 2.35, yaw: 0.18 },
    bushes: [[-1.0, -2.5, 0.9], [-2.35, 1.95, 0.85], [2.5, 1.9, 0.95], [-2.9, 6.35, 1.15], [2.9, 6.35, 1.15]],
    rocks: [[1.4, -2.2, 0.32], [1.95, -1.75, 0.24], [-2.3, 4.05, 0.3], [-1.75, 4.35, 0.24],
            [-10.3, -3.6, 0.5], [-10.0, -2.7, 0.35], [10.7, -4.8, 0.55], [9.6, 7.3, 0.55], [9.1, 7.9, 0.35], [-3.6, -10.6, 0.45]],
  },
  trees: [[-10.6, -6.6, 1.15], [-11.6, 1.2, 1.0], [10.9, -7.6, 1.2], [11.6, -0.4, 0.95], [-10.3, 7.9, 1.1], [10.5, 8.4, 1.05],
          [-6.8, -11.6, 1.0], [6.4, -11.9, 1.1], [-13.5, -3.5, 0.9], [13.2, 4.0, 0.95]],
};

// heights of the cobble path and its curbs (buildPath), and the stepping stones outside the main gate; groundY() reads them
export const PATH_TOP = 0.06, CURB_TOP = 0.14; // the heights buildPath() extrudes
const GATE_STONES = [[-0.3, 7.25, 1.25], [0.35, 8.35, 1.15], [-0.25, 9.45, 1.1], [0.3, 10.55, 1.0], [-0.1, 11.6, 0.95]];

// ---------- scene, lights (the renderer is the page's) ----------
let canvas = { clientHeight: 800 }; // set by game3d.js (setYardCanvas)
export function setYardCanvas(c) { canvas = c; }
const BG = new THREE.Color('#e7dcef'); // the game's lavender page
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(BG, 40, 90);
const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);

scene.add(new THREE.HemisphereLight('#fff6ee', '#d6c8dc', 1.3));
const sun = new THREE.DirectionalLight('#fff0d8', 1.9);
sun.position.set(-9, 16, 8);
sun.target.position.set(0, 0, -1.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 50 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

// ---------- materials (everything shares a handful) ----------
const MATS = {
  lit: new THREE.MeshLambertMaterial({ vertexColors: true }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  sign: null, // set once the sign atlas exists
};

// ---------- geometry building blocks ----------
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sph: new THREE.SphereGeometry(1, 14, 10),
  sphLo: new THREE.IcosahedronGeometry(1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  cone: new THREE.ConeGeometry(1, 1, 10),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  rock: new THREE.DodecahedronGeometry(1, 0),
  plane: new THREE.PlaneGeometry(1, 1),
};
const _v = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const IDENT = new THREE.Matrix4();

// A local frame: parent matrix, then move to (x, y, z) and turn by yaw.
function frame(F, x = 0, y = 0, z = 0, yaw = 0) {
  return F.clone().multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z));
}

// add(): put one shape into the object being built.
//   o.p position, o.r rotation (x, y, z), o.s scale, o.b bucket ('lit', 'glow', 'sign')
let BK = null;
function add(F, geo, color, o = {}) {
  const m = new THREE.Matrix4().compose(
    _v.set(...(o.p || [0, 0, 0])),
    _q.setFromEuler(_e.set(...(o.r || [0, 0, 0]))),
    _s.set(...(o.s || [1, 1, 1])));
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(F.clone().multiply(m));
  const bucket = o.b || 'lit';
  if (bucket !== 'sign' && g.attributes.uv) g.deleteAttribute('uv');
  const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  BK[bucket].push(g);
}

function mergeList(list, withUV) {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const uv = withUV ? new Float32Array(n * 2) : null;
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    col.set(g.attributes.color.array, o * 3);
    if (uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

// bake(): run a build function and merge what it drew into one group
// (one mesh per material). The group is placed at (x, z) facing yaw.
function bakeGroup(name, build, opts = {}) {
  BK = { lit: [], glow: [], sign: [] };
  build(IDENT);
  const g = new THREE.Group();
  g.name = name;
  for (const k of ['lit', 'glow', 'sign']) {
    if (!BK[k].length) continue;
    const mesh = new THREE.Mesh(mergeList(BK[k], k === 'sign'), MATS[k]);
    if (k === 'lit') { mesh.castShadow = opts.cast !== false; mesh.receiveShadow = true; }
    g.add(mesh);
  }
  return g;
}
function bake(name, build, at = {}, opts = {}) {
  BK = { lit: [], glow: [], sign: [] };
  build(IDENT);
  const g = new THREE.Group();
  g.name = name;
  for (const k of ['lit', 'glow', 'sign']) {
    if (!BK[k].length) continue;
    const mesh = new THREE.Mesh(mergeList(BK[k], k === 'sign'), MATS[k]);
    if (k === 'lit') { mesh.castShadow = opts.cast !== false; mesh.receiveShadow = true; }
    g.add(mesh);
  }
  g.position.set(at.x || 0, 0, at.z || 0);
  g.rotation.y = at.yaw || 0;
  scene.add(g);
  return g;
}

// ---------- 2D shapes (for arches, extruded) ----------
function arch(w, hs) { // door-shaped: flat bottom, straight sides of height hs, round top
  const r = w / 2, s = new THREE.Shape();
  s.moveTo(-r, 0); s.lineTo(-r, hs); s.absarc(0, hs, r, Math.PI, 0, true); s.lineTo(r, 0); s.closePath();
  return s;
}
function archFrame(w, hs, t) { // an upside-down U of thickness t around an arch opening of width w
  const R = w / 2 + t, r = w / 2, s = new THREE.Shape();
  s.moveTo(-R, 0); s.lineTo(-R, hs); s.absarc(0, hs, R, Math.PI, 0, true); s.lineTo(R, 0);
  s.lineTo(r, 0); s.lineTo(r, hs); s.absarc(0, hs, r, 0, Math.PI, false); s.lineTo(-r, 0); s.closePath();
  return s;
}
const extrude = (shape, depth, segs = 16) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: segs });

// ---------- canvas textures ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
}
function rand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function grassTexture() {
  return canvasTex(256, 256, (x) => {
    x.fillStyle = PAL.grass; x.fillRect(0, 0, 256, 256);
    const r = rand(7);
    for (let i = 0; i < 900; i++) {
      x.fillStyle = r() < 0.55 ? PAL.grassDark : PAL.grassLight;
      x.globalAlpha = 0.35 + r() * 0.35;
      const px = r() * 256, py = r() * 256;
      x.fillRect(px, py, 2, 4 + r() * 4);
    }
    x.globalAlpha = 1;
  });
}

function cobbleTexture() {
  return canvasTex(512, 512, (x) => {
    x.fillStyle = '#b9a4c9'; x.fillRect(0, 0, 512, 512);
    const r = rand(11), cell = 64, tones = ['#e3d6ec', '#ddcfe8', '#d5c5e2', '#e9ddf0'];
    for (let gy = 0; gy < 8; gy++) for (let gx = 0; gx < 8; gx++) {
      const off = gy % 2 ? 0 : 0; // straight rows keep it tileable
      const w = 50 + r() * 8, h = 48 + r() * 8;
      const cx = gx * cell + cell / 2 + off + (r() - 0.5) * 6, cy = gy * cell + cell / 2 + (r() - 0.5) * 6;
      const rr = 14 + r() * 6;
      x.fillStyle = tones[(r() * tones.length) | 0];
      x.beginPath(); x.roundRect(cx - w / 2, cy - h / 2, w, h, rr); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.3)';
      x.beginPath(); x.roundRect(cx - w / 2 + 5, cy - h / 2 + 4, w - 14, h * 0.4, rr * 0.7); x.fill();
    }
  });
}

// Sign atlas: 4 x 3 cells. 0-6 cat heads numbered 1-7, 7 cat head with a paw,
// 8 round paw plaque, 9 arrow board, 10 blank cat head (back of a sign).
const ATLAS = { cols: 4, rows: 3, cell: 256 };
let atlasTex;
function drawAtlas(x) {
  const S = ATLAS.cell;
  x.clearRect(0, 0, S * ATLAS.cols, S * ATLAS.rows);
  const fill = '#fff6ec', line = '#3c1a4f', dark = '#3c2448', pawC = '#a77cc0'; // cream face, plum outline
  const catHead = (ox, oy) => {
    x.lineWidth = 9; x.lineJoin = 'round'; x.fillStyle = fill; x.strokeStyle = line;
    for (const sx of [-1, 1]) {
      x.beginPath();
      x.moveTo(ox + 128 + sx * 88, oy + 120); x.lineTo(ox + 128 + sx * 82, oy + 22); x.lineTo(ox + 128 + sx * 22, oy + 74);
      x.closePath(); x.fill(); x.stroke();
    }
    x.beginPath(); x.ellipse(ox + 128, oy + 148, 106, 88, 0, 0, Math.PI * 2); x.fill(); x.stroke();
  };
  const paw = (cx, cy, k) => {
    x.fillStyle = pawC;
    x.beginPath(); x.ellipse(cx, cy + 20 * k, 34 * k, 27 * k, 0, 0, Math.PI * 2); x.fill();
    for (const [dx, dy] of [[-46, -22], [-18, -50], [18, -50], [46, -22]]) {
      x.beginPath(); x.ellipse(cx + dx * k, cy + dy * k, 14 * k, 17 * k, 0, 0, Math.PI * 2); x.fill();
    }
  };
  for (let i = 0; i < 11; i++) {
    const ox = (i % ATLAS.cols) * S, oy = Math.floor(i / ATLAS.cols) * S;
    if (i <= 7 || i === 10) catHead(ox, oy);
    if (i <= 6) {
      x.fillStyle = dark; x.font = '700 122px Fredoka, Nunito, system-ui, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(i + 1), ox + 128, oy + 158);
    }
    if (i === 7) paw(ox + 128, oy + 150, 1);
    if (i === 8) {
      x.lineWidth = 9; x.fillStyle = fill; x.strokeStyle = line;
      x.beginPath(); x.arc(ox + 128, oy + 128, 108, 0, Math.PI * 2); x.fill(); x.stroke();
      paw(ox + 128, oy + 136, 1.05);
    }
    if (i === 9) {
      x.lineWidth = 9; x.fillStyle = fill; x.strokeStyle = line;
      x.beginPath(); x.roundRect(ox + 14, oy + 58, 228, 140, 22); x.fill(); x.stroke();
      x.strokeStyle = dark; x.lineWidth = 16; x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath(); x.moveTo(ox + 62, oy + 128); x.lineTo(ox + 186, oy + 128);
      x.moveTo(ox + 150, oy + 94); x.lineTo(ox + 190, oy + 128); x.lineTo(ox + 150, oy + 162); x.stroke();
      x.lineCap = 'butt';
    }
  }
}
function makeAtlas() {
  const c = document.createElement('canvas');
  c.width = ATLAS.cell * ATLAS.cols; c.height = ATLAS.cell * ATLAS.rows;
  const x = c.getContext('2d');
  drawAtlas(x);
  atlasTex = new THREE.CanvasTexture(c);
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  atlasTex.anisotropy = 4;
  MATS.sign = new THREE.MeshLambertMaterial({ map: atlasTex, alphaTest: 0.5 });
  // redraw once the rounded font is in, so the numbers match the game's lettering
  if (document.fonts && document.fonts.load) {
    document.fonts.load('700 122px Fredoka').then(() => { drawAtlas(x); atlasTex.needsUpdate = true; }).catch(() => {});
  }
}
// A flat sign that shows one atlas cell, size w x h, facing +z in its frame.
function sign(F, cellIndex, w, h, o = {}) {
  const g = GEO.plane.clone();
  const col = cellIndex % ATLAS.cols, row = Math.floor(cellIndex / ATLAS.cols);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (col + uv.getX(i)) / ATLAS.cols, 1 - (row + 1 - uv.getY(i)) / ATLAS.rows);
  }
  add(F, g, '#ffffff', { ...o, s: [w, h, 1], b: 'sign' });
}

// ---------- ground ----------
function buildGround() {
  const tex = grassTexture();
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(220 / 5, 220 / 5);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshLambertMaterial({ map: tex }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
}

// ---------- horseshoe cobble path ----------
// A band between two offsets from the path's centerline (negative = lawn side).
function bandShape(o0, o1, zEnd) {
  const { r: R, cz } = LAYOUT.path;
  const edge = (o) => {
    const r = R + o, pts = [[-r, zEnd], [-r, cz]];
    for (let i = 1; i < 32; i++) { const th = Math.PI + (Math.PI * i) / 32; pts.push([r * Math.cos(th), cz + r * Math.sin(th)]); }
    pts.push([r, cz], [r, zEnd]);
    return pts;
  };
  const pts = [...edge(o1), ...edge(o0).reverse()];
  const s = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z))); // shape y is world -z
  s.closePath();
  return s;
}
function buildPath() {
  const { half, curb } = LAYOUT.path, zEnd = LAYOUT.frontZ - 0.05;
  const cobble = cobbleTexture();
  cobble.wrapS = cobble.wrapT = THREE.RepeatWrapping;
  cobble.repeat.set(0.55, 0.55); // about 1.8 units per tile
  const g = extrude(bandShape(-half, half, zEnd), PATH_TOP);
  g.rotateX(-Math.PI / 2);
  const path = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: cobble }));
  path.receiveShadow = true;
  path.name = 'path';
  scene.add(path);
  // raised curbs on both edges, and the stepping stones outside the main gate
  bake('pathEdges', (F) => {
    for (const [a, b] of [[-half - curb, -half], [half, half + curb]]) {
      add(F, extrude(bandShape(a, b, zEnd), CURB_TOP), PAL.curb, { r: [-Math.PI / 2, 0, 0] });
    }
    add(F, GEO.box, PAL.stone, { p: [0, 0.04, LAYOUT.frontZ + 0.75], s: [3.4, 0.08, 1.2] });
    for (const [x, z, k] of GATE_STONES) add(F, GEO.cyl8, PAL.stone, { p: [x, 0.04, z], s: [0.62 * k, 0.08, 0.45 * k] });
  });
}

// ---------- fence ----------
function fencePost(F, x, z, h = 1.0) {
  add(F, GEO.box, PAL.fence, { p: [x, h / 2, z], s: [0.3, h, 0.3] });
  add(F, GEO.box, PAL.fenceDark, { p: [x, h + 0.05, z], s: [0.38, 0.1, 0.38] });
}
// One straight run of fence from A to B. Spans of about 1.6 units: posts,
// a top and bottom rail, and three short balusters in each span.
function fenceRun(F, A, B, { post0 = true, post1 = true } = {}) {
  const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz);
  const n = Math.max(1, Math.round(L / 1.6)), yaw = Math.atan2(-dz / L, dx / L);
  for (let i = 0; i <= n; i++) {
    if ((i === 0 && !post0) || (i === n && !post1)) continue;
    fencePost(F, A[0] + (dx * i) / n, A[1] + (dz * i) / n);
  }
  const span = L / n;
  for (let i = 0; i < n; i++) {
    const S = frame(F, A[0] + (dx * (i + 0.5)) / n, 0, A[1] + (dz * (i + 0.5)) / n, yaw);
    add(S, GEO.box, PAL.fence, { p: [0, 0.82, 0], s: [span, 0.12, 0.14] });
    add(S, GEO.box, PAL.fence, { p: [0, 0.22, 0], s: [span, 0.1, 0.14] });
    for (const t of [-0.25, 0, 0.25]) add(S, GEO.box, PAL.fence, { p: [t * span, 0.52, 0], s: [0.09, 0.52, 0.09] });
  }
}
function buildFence() {
  bake('fence', (F) => {
    const P = LAYOUT.fence;
    for (let i = 0; i < P.length - 1; i++) fenceRun(F, P[i], P[i + 1], { post1: i === P.length - 2 });
    // front edge, broken by the three gates (each gate brings its own posts)
    const z = LAYOUT.frontZ, pg = LAYOUT.pawGate, mg = LAYOUT.mainGate, ag = LAYOUT.arrowGate;
    const gp = 0.2; // half a gate post
    fenceRun(F, [-9.1, z], [pg.x - pg.half - gp, z], { post0: false, post1: false });
    fenceRun(F, [pg.x + pg.half + gp, z], [-mg.half - 0.75, z], { post0: false, post1: false });
    fenceRun(F, [mg.half + 0.75, z], [ag.x - ag.half - gp, z], { post0: false, post1: false });
    fenceRun(F, [ag.x + ag.half + gp, z], [9.1, z], { post0: false, post1: false });
  });
}

// ---------- gates ----------
function lantern(F, x, y, z, k = 1) {
  add(F, GEO.box, PAL.lampFrame, { p: [x, y, z], s: [0.28 * k, 0.36 * k, 0.14 * k] });
  add(F, GEO.box, PAL.glow, { p: [x, y, z + 0.04 * k], s: [0.2 * k, 0.27 * k, 0.1 * k], b: 'glow' });
  add(F, GEO.box, PAL.lampFrame, { p: [x, y + 0.21 * k, z], s: [0.34 * k, 0.06 * k, 0.18 * k] });
}
// Gates open and close: each moving leaf is baked on its own into a pivot group
// whose origin is the hinge, so turning the pivot swings the leaf into the yard.
const GATES = []; // { name, label, group, leaves: [{ pivot, open }], t, goal }
function hinged(parent, name, hingeX, build) {
  const pivot = bakeGroup(name, build);
  pivot.position.x = hingeX;
  parent.add(pivot);
  return pivot;
}
function addGate(name, label, group, leaves) {
  group.userData = { kind: 'gate', gate: GATES.length };
  GATES.push({ name, label, group, leaves, t: 0, goal: 0 });
}
function buildMainGate(x = LAYOUT.mainGate.x, z = LAYOUT.frontZ, yaw = 0, half = LAYOUT.mainGate.half) {
  const g = bake('mainGate', (F) => {
    for (const sx of [-1, 1]) { // stone pillars with a lantern on the front
      const px = sx * (half + 0.38);
      add(F, GEO.box, PAL.base, { p: [px, 0.15, 0], s: [0.95, 0.3, 0.95] });
      add(F, GEO.box, PAL.fence, { p: [px, 1.2, 0], s: [0.76, 2.0, 0.76] });
      add(F, GEO.box, PAL.fenceDark, { p: [px, 2.28, 0], s: [0.95, 0.18, 0.95] });
      add(F, GEO.box, PAL.fence, { p: [px, 2.43, 0], s: [0.66, 0.14, 0.66] });
      lantern(F, px, 1.45, 0.42);
    }
    // cat-head paw sign over the middle, on a little iron arch that does not move
    add(F, GEO.box, PAL.metal, { p: [0, 2.08, -0.02], s: [0.08, 0.3, 0.06] });
    add(F, GEO.box, PAL.metal, { p: [0, 1.95, -0.02], s: [half * 2 + 0.1, 0.07, 0.07] });
    sign(F, 7, 1.05, 1.05, { p: [0, 2.55, 0.03] });
    sign(F, 10, 1.05, 1.05, { p: [0, 2.55, -0.01], r: [0, Math.PI, 0] });
  }, { x, z, yaw });
  // two iron leaves, hinged at the pillars, with bars and an arched top rail
  const leafW = half - 0.04, leaves = [];
  for (const sx of [-1, 1]) {
    const pivot = hinged(g, 'mainGateLeaf', sx * half, (F) => {
      const L = frame(F, -sx * (leafW / 2), 0, 0.02); // leaf center, measured from the hinge
      add(L, GEO.box, PAL.metal, { p: [0, 0.18, 0], s: [leafW, 0.1, 0.09] });
      add(L, GEO.box, PAL.metal, { p: [0, 0.75, 0], s: [leafW, 0.08, 0.09] });
      const bars = 6, topAt = (gx) => 1.55 + 0.38 * Math.cos((Math.abs(gx) / half) * (Math.PI / 2));
      for (let i = 0; i <= bars; i++) {
        const bx = -leafW / 2 + (leafW * i) / bars, gx = sx * (half - leafW / 2) + bx; // gx: from the gate's center
        const top = topAt(gx);
        add(L, GEO.box, PAL.metal, { p: [bx, (0.12 + top) / 2, 0], s: [0.07, top - 0.12, 0.07] });
        if (i < bars) {
          const bx2 = -leafW / 2 + (leafW * (i + 1)) / bars, top2 = topAt(sx * (half - leafW / 2) + bx2);
          const len = Math.hypot(bx2 - bx, top2 - top);
          add(L, GEO.box, PAL.metal, { p: [(bx + bx2) / 2, (top + top2) / 2, 0], s: [len + 0.04, 0.09, 0.1], r: [0, 0, Math.atan2(top2 - top, bx2 - bx)] });
        }
      }
      for (const y of [0.4, 1.3]) add(F, GEO.cyl8, PAL.ink, { p: [0, y, 0.02], s: [0.07, 0.16, 0.07] }); // hinge knuckles
      add(L, GEO.sph, PAL.gold, { p: [-sx * (leafW / 2 - 0.12), 0.95, 0.07], s: [0.06, 0.06, 0.06] }); // handle
    });
    leaves.push({ pivot, open: -sx * 1.65 }); // both swing into the yard
  }
  addGate('main', 'Main gate', g, leaves);
  return g;
}
// A plank door in v2's door wood, arched on top, braced with a Z, black iron straps.
// Built from its hinge (x = 0) out to x = w, or out to x = -w when flip is set.
function woodDoor(F, w, hs, plaque, flip) {
  const m = flip ? -1 : 1, X = (u) => m * u;
  const planks = 4, pw = w / planks, tones = [PAL.doorWood, PAL.doorWood2, PAL.doorWood, PAL.doorWood3];
  add(F, extrude(arch(w, hs), 0.1, 14), PAL.doorWood, { p: [X(w / 2), 0.06, -0.05] });
  for (let i = 0; i < planks; i++) { // plank faces, with dark grooves showing between them
    const h = hs + (i === 0 || i === planks - 1 ? w * 0.14 : w * 0.38);
    add(F, GEO.box, tones[i], { p: [X(pw * (i + 0.5)), 0.06 + h / 2, 0.055], s: [pw - 0.035, h, 0.012] });
  }
  for (const y of [0.22, hs - 0.02]) add(F, GEO.box, PAL.doorBrace, { p: [X(w / 2), y, 0.07], s: [w - 0.1, 0.09, 0.03] });
  const dy = hs - 0.24, dl = Math.hypot(w - 0.2, dy);
  add(F, GEO.box, PAL.doorBrace, { p: [X(w / 2), 0.22 + dy / 2, 0.07], s: [dl, 0.07, 0.025], r: [0, 0, m * Math.atan2(dy, w - 0.2)] });
  for (const y of [0.22, hs - 0.02]) add(F, GEO.box, PAL.ink, { p: [X(0.16), y, 0.09], s: [0.3, 0.05, 0.02] }); // iron straps at the hinge
  add(F, GEO.sph, PAL.ink, { p: [X(w - 0.1), 0.5, 0.11], s: [0.045, 0.045, 0.045] }); // latch knob
  if (plaque) sign(F, 8, 0.4, 0.4, { p: [X(w / 2), hs + 0.08, 0.075] });
}
function smallGate(F, half, isEntrance) {
  for (const sx of [-1, 1]) {
    const px = sx * (half + 0.2);
    add(F, GEO.box, PAL.fence, { p: [px, 0.62, 0], s: [0.4, 1.24, 0.4] });
    add(F, GEO.box, PAL.fenceDark, { p: [px, 1.29, 0], s: [0.5, 0.1, 0.5] });
    lantern(F, px, 1.0, 0.24, 0.6);
  }
  if (!isEntrance) { // exit: arrow board across the top
    add(F, GEO.box, PAL.fence, { p: [0, 1.18, 0], s: [half * 2 + 0.4, 0.12, 0.14] });
    add(F, GEO.box, PAL.fenceDark, { p: [0, 1.48, 0.02], s: [0.95, 0.5, 0.08] });
    sign(F, 9, 0.9, 0.9, { p: [0, 1.48, 0.065] });
  }
}
// A small gate in a fence: the paw-plaque wood door (entrance) or the open arch with the arrow board (exit).
function smallGateAt(key, label, isEntrance, x, z, half, yaw = 0, noDoor = false) {
  const w = half * 2 - 0.08;
  const g = bake(key, (F) => smallGate(F, half, isEntrance), { x, z, yaw });
  if (noDoor) return g;
  // entrance hinges on its left post, exit on its right, so both open away from the main gate path
  const side = isEntrance ? -1 : 1;
  const pivot = hinged(g, key + 'Door', side * (w / 2), (F) => woodDoor(F, w, isEntrance ? 0.72 : 0.6, isEntrance, side > 0));
  addGate(key, label, g, [{ pivot, open: -side * 1.75 }]);
  return g;
}
function buildSmallGates() {
  const z = LAYOUT.frontZ;
  for (const [key, label, isEntrance] of [['pawGate', 'Entrance', true], ['arrowGate', 'Exit', false]]) {
    const { x, half } = LAYOUT[key];
    smallGateAt(key, label, isEntrance, x, z, half);
  }
}

// ---------- cat houses ----------
const HOUSE = { W: 2.6, D: 2.4, H: 1.7, plinth: 0.2 };
function houseWindow(F, x, y, z, yaw = 0) {
  const W = frame(F, x, y, z, yaw);
  add(W, GEO.box, PAL.trim, { p: [0, 0, 0.01], s: [0.4, 0.48, 0.06] });
  add(W, GEO.box, PAL.glow, { p: [0, 0, 0.04], s: [0.28, 0.36, 0.04], b: 'glow' });
  add(W, GEO.box, PAL.trim, { p: [0, -0.27, 0.06], s: [0.46, 0.06, 0.1] });
}
function houseDoor(F, z) {
  const w = 0.92, hs = 0.62;
  add(F, extrude(arch(w, hs), 0.04), PAL.doorIn, { p: [0, HOUSE.plinth, z] });
  add(F, extrude(archFrame(w, hs, 0.14), 0.12), PAL.trim, { p: [0, HOUSE.plinth, z] });
  add(F, GEO.box, PAL.base, { p: [0, 0.07, z + 0.25], s: [w + 0.5, 0.14, 0.5] }); // doorstep
}
// Red clay barrel tiles (Spanish tile, as on Florida houses): rows of half-round tiles
// running down each slope, with a darker seam where each course overlaps the next.
function pitchedRoof(F, W, D, top) {
  const a = W / 2, rh = 1.05, th = Math.atan2(rh, a), L = Math.hypot(a, rh), depth = D + 0.32, len = L + 0.42;
  const tri = new THREE.Shape(); tri.moveTo(-a, 0); tri.lineTo(a, 0); tri.lineTo(0, rh); tri.closePath();
  add(F, extrude(tri, D), PAL.wall, { p: [0, top, -D / 2] }); // gable walls
  for (const sx of [-1, 1]) {
    const ang = -sx * th, ny = Math.cos(th) * 0.09;
    const cx = (sx * a) / 2 + sx * Math.cos(th) * 0.16 + sx * Math.sin(th) * 0.09, cy = top + rh / 2 - Math.sin(th) * 0.16 + ny;
    const S = F.clone().multiply(new THREE.Matrix4().compose(_v.set(cx, cy, 0), _q.setFromEuler(_e.set(0, 0, ang)), _s.set(1, 1, 1)));
    add(S, GEO.box, PAL.roofDark, { s: [len, 0.14, depth] });
    const cols = Math.round(depth / 0.2);
    for (let i = 0; i < cols; i++) { // tile rows run down the slope (along the slab's x)
      const z = -depth / 2 + (depth * (i + 0.5)) / cols;
      add(S, GEO.cyl8, i % 3 === 1 ? PAL.roofLight : PAL.roof, { p: [0, 0.07, z], r: [0, 0, Math.PI / 2], s: [0.092, len, 0.092] });
    }
    for (let k = 1; k < 4; k++) { // course seams
      add(S, GEO.box, PAL.roofDark, { p: [-len / 2 + (len * k) / 4, 0.1, 0], s: [0.035, 0.1, depth] });
    }
    for (let i = 0; i < cols; i++) { // round tile ends along the eave
      const z = -depth / 2 + (depth * (i + 0.5)) / cols;
      add(S, GEO.sph, PAL.roofDark, { p: [sx * len / 2, 0.07, z], s: [0.03, 0.095, 0.095] });
    }
  }
  add(F, GEO.cyl, PAL.roofDark, { p: [0, top + rh + 0.11, 0], r: [Math.PI / 2, 0, 0], s: [0.14, depth + 0.06, 0.14] }); // ridge
  return top + rh * 0.46; // sign height
}
function barrelRoof(F, W, D, top, ears) {
  const r = W / 2, k = 0.8; // k flattens the barrel a little
  const half = new THREE.Shape(); half.moveTo(-r, 0); half.absarc(0, 0, r, Math.PI, 0, true); half.closePath();
  add(F, extrude(half, D, 18), PAL.wall, { p: [0, top, -D / 2] , s: [1, k, 1] }); // rounded gable
  const R = r + 0.08, len = D + 0.34;
  add(F, extrude(archFrame(R * 2, 0, 0.12), len, 20), PAL.roofDark, { p: [0, top - 0.04, -len / 2], s: [1, k, 1] });
  // tile rows follow the curve, one half-round arc every 0.19 units along the roof
  const rows = Math.round(len / 0.19);
  for (let i = 0; i < rows; i++) {
    const z = -len / 2 + (len * (i + 0.5)) / rows;
    add(F, new THREE.TorusGeometry(R + 0.13, 0.085, 6, 22, Math.PI), i % 3 === 1 ? PAL.roofLight : PAL.roof, { p: [0, top - 0.04, z], s: [1, k, 1] });
  }
  for (const z of [-len / 2 - 0.02, len / 2 + 0.02]) { // end caps over the tile ends
    add(F, new THREE.TorusGeometry(R + 0.13, 0.06, 6, 22, Math.PI), PAL.roofDark, { p: [0, top - 0.04, z], s: [1, k, 1] });
  }
  if (ears) { // house 4: cat ears and a little knob on top
    for (const sx of [-1, 1]) {
      add(F, GEO.cone4, PAL.roof, { p: [sx * 0.78, top + (R + 0.2) * k * 0.86 + 0.3, 0.15], r: [0, Math.PI / 4, -sx * 0.36], s: [0.48, 0.75, 0.36] });
      add(F, GEO.cone4, PAL.roofLight, { p: [sx * 0.77, top + (R + 0.2) * k * 0.86 + 0.27, 0.32], r: [0, Math.PI / 4, -sx * 0.36], s: [0.26, 0.48, 0.12] });
    }
    add(F, GEO.sph, PAL.roofDark, { p: [0, top + (R + 0.24) * k + 0.1, 0], s: [0.24, 0.2, 0.24] });
  }
  return top + r * k * 0.5;
}
// One house, built around its own origin with the door facing +z.
function buildHouse(F, n, style, W = HOUSE.W) {
  const { D, H, plinth } = HOUSE;
  add(F, GEO.box, PAL.base, { p: [0, plinth / 2, 0], s: [W + 0.26, plinth, D + 0.26] });
  add(F, GEO.box, PAL.wall, { p: [0, plinth + H / 2, 0], s: [W, H, D] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    add(F, GEO.box, PAL.trim, { p: [sx * W / 2, plinth + H / 2, sz * D / 2], s: [0.16, H, 0.16] });
  }
  add(F, GEO.box, PAL.trim, { p: [0, plinth + H + 0.04, 0], s: [W + 0.14, 0.1, D + 0.14] });
  const top = plinth + H + 0.09;
  houseDoor(F, D / 2);
  const wx = W / 2 - 0.4;
  houseWindow(F, -wx, plinth + 0.95, D / 2);
  houseWindow(F, wx, plinth + 0.95, D / 2);
  houseWindow(F, -W / 2, plinth + 0.95, 0, -Math.PI / 2);
  houseWindow(F, W / 2, plinth + 0.95, 0, Math.PI / 2);
  const signY = style === 'pitch' ? pitchedRoof(F, W, D, top) : barrelRoof(F, W, D, top, style === 'ears');
  const front = style === 'pitch' ? D / 2 + 0.19 : D / 2 + 0.04; // pitched signs hang just in front of the roof edge
  sign(F, n - 1, 1.2, 1.2, { p: [0, signY, front] });
}
const houses = [];
function buildHouses() {
  for (const h of LAYOUT.houses) {
    const g = bake('house' + h.n, (F) => buildHouse(F, h.n, h.style, h.w), h);
    g.userData = { kind: 'house', n: h.n, bounce: -1 };
    houses.push(g);
  }
}

// ---------- props on the lawn ----------
function bush(F, x, z, k) {
  const puffs = [[0, 0.32, 0, 0.42], [0.32, 0.26, 0.1, 0.32], [-0.3, 0.24, 0.08, 0.3], [0.05, 0.22, 0.32, 0.3], [0.02, 0.5, -0.05, 0.3]];
  for (const [px, py, pz, r] of puffs) {
    add(F, GEO.sphLo, (px + pz) > 0.2 ? PAL.bushLight : PAL.bush, { p: [x + px * k, py * k, z + pz * k], s: [r * k, r * k * 0.9, r * k] });
  }
}
function rock(F, x, z, k, i) {
  add(F, GEO.rock, i % 2 ? PAL.rock : PAL.rockDark, { p: [x, k * 0.35, z], r: [0.3 * i, i * 1.7, 0.2], s: [k * 1.25, k * 0.8, k] });
}
function tuft(F, x, z, r) {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + r() * 0.5;
    add(F, GEO.cone4, i ? PAL.grassDark : PAL.grassLight, { p: [x + Math.cos(a) * 0.06, 0.1, z + Math.sin(a) * 0.06], r: [Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35], s: [0.035, 0.22 + r() * 0.08, 0.035] });
  }
}
// the lawn's toys: tunnel tube (a ring, extruded), cube with round holes, little arched bridge
function tunnel(F, x, z, yaw) {
  const T = frame(F, x, 0, z, yaw);
  const ring = new THREE.Shape(); ring.absarc(0, 0, 0.42, 0, Math.PI * 2, false);
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.3, 0, Math.PI * 2, true); ring.holes.push(hole);
  add(T, extrude(ring, 1.5, 18), PAL.tube, { p: [-0.75, 0.42, 0], r: [0, Math.PI / 2, 0] });
  for (const e of [-0.75, 0.69]) add(T, extrude(ring, 0.06, 18), PAL.tubeRim, { p: [e, 0.42, 0], r: [0, Math.PI / 2, 0], s: [1.05, 1.05, 1] });
}
function cube(F, x, z, yaw) {
  const C = frame(F, x, 0, z, yaw);
  add(C, GEO.box, PAL.fence, { p: [0, 0.45, 0], s: [0.9, 0.9, 0.9] });
  for (const [rx, ry, px, pz] of [[0, 0, 0, 0.452], [0, Math.PI, 0, -0.452], [0, Math.PI / 2, 0.452, 0], [0, -Math.PI / 2, -0.452, 0]]) {
    add(C, new THREE.CircleGeometry(0.18, 16), PAL.doorIn, { p: [px, 0.45, pz], r: [rx, ry, 0] });
  }
  add(C, new THREE.CircleGeometry(0.16, 16), PAL.doorIn, { p: [0, 0.902, 0], r: [-Math.PI / 2, 0, 0] });
}
function bridge(F, x, z, yaw) {
  const B = frame(F, x, 0, z, yaw);
  add(B, extrude(archFrame(1.1, 0, 0.26), 0.8, 16), PAL.wood, { p: [0, 0, -0.4] });
  for (const sz of [-1, 1]) add(B, extrude(archFrame(1.1, 0, 0.3), 0.06, 16), PAL.woodDk, { p: [0, 0, sz * 0.4 - (sz > 0 ? 0 : 0.06)] });
}
const OBSTACLES = []; // circles the cats and the ball keep out of: [x, z, radius]
function buildProps() {
  const P = LAYOUT.props;
  bake('props', (F) => {
    const t = P.tunnel; tunnel(F, t.x, t.z, t.yaw); OBSTACLES.push([t.x, t.z, 0.95]);
    const c = P.cube; cube(F, c.x, c.z, c.yaw); OBSTACLES.push([c.x, c.z, 0.75]);
    const b = P.bridge; bridge(F, b.x, b.z, b.yaw); OBSTACLES.push([b.x, b.z, 1.0]);
    // bushes, rocks, grass tufts
    for (const [x, z, k] of P.bushes) { bush(F, x, z, k); OBSTACLES.push([x, z, 0.55 * k + 0.1]); }
    P.rocks.forEach(([x, z, k], i) => { rock(F, x, z, k, i); OBSTACLES.push([x, z, k + 0.12]); });
    const r = rand(5);
    for (let i = 0; i < 70; i++) {
      const x = (r() - 0.5) * 22, z = -10 + r() * 22;
      if (onPath(x, z, 0.4) || Math.abs(x) > 12) continue;
      tuft(F, x, z, r);
    }
  });
}
function onPath(x, z, m = 0) {
  const { r, cz, half, curb } = LAYOUT.path, w = half + curb + m;
  if (z >= cz) return Math.abs(Math.abs(x) - r) < w && z < LAYOUT.frontZ + m;
  return Math.abs(Math.hypot(x, z - cz) - r) < w;
}

// ---------- trees outside the fence ----------
function tree(F, x, z, k, i) {
  const T = frame(F, x, 0, z, i * 1.3);
  add(T, GEO.cyl8, PAL.trunk, { p: [0, 0.55 * k, 0], s: [0.2 * k, 1.1 * k, 0.2 * k] });
  const crowns = [[0, 1.75, 0, 0.95], [0.6, 1.5, 0.2, 0.7], [-0.55, 1.55, 0.15, 0.72], [0.1, 1.45, 0.6, 0.68], [-0.1, 1.5, -0.55, 0.7], [0.15, 2.35, 0.05, 0.62]];
  for (const [px, py, pz, r] of crowns) add(T, GEO.sphLo, py > 2 || px > 0.4 ? PAL.leafLight : PAL.leaf, { p: [px * k, py * k, pz * k], s: [r * k, r * k * 0.92, r * k] });
}
function buildTrees() {
  bake('trees', (F) => { LAYOUT.trees.forEach(([x, z, k], i) => tree(F, x, z, k, i)); });
}

// ---------- soft round shadows (for things that move) ----------
const blobTex = canvasTex(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(60,36,72,0.36)'); g.addColorStop(1, 'rgba(60,36,72,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
});
const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });
function blob(size) {
  const m = new THREE.Mesh(GEO.plane, blobMat);
  m.rotation.x = -Math.PI / 2; m.scale.set(size, size, 1); m.renderOrder = 1;
  scene.add(m);
  return m;
}


// Where cats may walk: the center lawn, inside the path.
function inLawn(x, z, m = 0.35) {
  const { r, cz, half } = LAYOUT.path, inner = r - half - m;
  if (z >= cz) return Math.abs(x) < inner && z < LAYOUT.frontZ - 0.5;
  return Math.hypot(x, z - cz) < inner;
}
function blocked(x, z, m = 0.25) {
  return OBSTACLES.some(([ox, oz, r]) => Math.hypot(x - ox, z - oz) < r + m);
}
function clearLine(ax, az, bx, bz) {
  for (let t = 0.1; t <= 1; t += 0.1) if (blocked(ax + (bx - ax) * t, az + (bz - az) * t, 0.15)) return false;
  return true;
}
const rnd = Math.random;
function lawnPoint(from) {
  for (let i = 0; i < 40; i++) {
    const x = (rnd() - 0.5) * 6, z = -4 + rnd() * 9;
    if (inLawn(x, z) && !blocked(x, z) && (!from || clearLine(from.x, from.z, x, z))) return new THREE.Vector3(x, 0, z);
  }
  return from ? from.clone() : new THREE.Vector3(0, 0, 1);
}

const damp = (cur, tgt, rate, dt) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
function angleTo(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }


// ---------- hearts and sparkles ----------
function iconTexture(draw) { return canvasTex(64, 64, (x) => draw(x)); }
const heartTex = iconTexture((x) => {
  x.translate(32, 34); x.beginPath();
  x.moveTo(0, 18); x.bezierCurveTo(-30, -2, -18, -26, 0, -10); x.bezierCurveTo(18, -26, 30, -2, 0, 18);
  x.fillStyle = '#f0849a'; x.fill(); x.lineWidth = 4; x.strokeStyle = PAL.ink; x.stroke();
});
const starTex = iconTexture((x) => {
  x.translate(32, 32); x.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? 11 : 26; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  x.closePath(); x.fillStyle = '#ffd23f'; x.fill(); x.lineWidth = 4; x.strokeStyle = PAL.ink; x.stroke();
});
const pops = [];
let clock = 0;
function pop(tex, at, n = 3, size = 0.45) {
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    s.position.copy(at).add(new THREE.Vector3((rnd() - 0.5) * 0.6, 0.12 * i, (rnd() - 0.5) * 0.3));
    s.userData = { born: clock, life: 1.2 + i * 0.15, vx: (rnd() - 0.5) * 0.4, size };
    scene.add(s); pops.push(s);
  }
}


// ---------- camera: drag to turn, pinch or wheel to zoom, two fingers to pan ----------
const VIEW = { yaw: 0, pitch: 0.8, zoom: 1, target: new THREE.Vector3(0, 0, -1.4) };
const YARD_FOV = 30;
const cam = { fovGoal: YARD_FOV, yaw: VIEW.yaw, pitch: VIEW.pitch, zoom: VIEW.zoom, target: VIEW.target.clone(), vYaw: 0, spin: false, goal: null };
function fitDistance() {
  const tan0 = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), tanV = tan0 * yardFitK, tanH = tan0 * camera.aspect;
  const F = MAPX ? MAPX.fit : FIT;
  const dW = (camera.aspect < 1 ? F.wTall : F.w) / tanH;                                          // fit the yard's width
  const dH = ((camera.aspect < 1 && F.dTall || F.d) * Math.sin(cam.pitch) + 2.2 * Math.cos(cam.pitch) + 0.6) / tanV; // and its depth (tall screens: with the street in front)
  return Math.max(dW, dH);
}
function placeCamera() {
  const d = fitDistance() * cam.zoom;
  camera.position.set(
    cam.target.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d,
    cam.target.y + Math.sin(cam.pitch) * d,
    cam.target.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * d);
  camera.lookAt(cam.target);
  scene.fog.near = d + 8; scene.fog.far = d + 55;
}
const FIT = { w: 9.9, wTall: 10.4, d: 7.9, x: 10, z0: -11, z1: 9 }; // the old yard's half width (wide / tall screens), half depth, and how far the view may pan
function clampTarget() {
  const F = MAPX ? MAPX.fit : FIT;
  cam.target.x = THREE.MathUtils.clamp(cam.target.x, -F.x, F.x);
  cam.target.z = THREE.MathUtils.clamp(cam.target.z, F.z0, F.z1);
}
function panBy(dxPx, dyPx) {
  const d = fitDistance() * cam.zoom, k = (2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / canvas.clientHeight;
  const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);   // screen right on the ground
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);  // screen up on the ground
  const up = k / Math.max(0.35, Math.sin(cam.pitch));
  cam.target.x -= rx * dxPx * k - fx * dyPx * up;
  cam.target.z -= rz * dxPx * k - fz * dyPx * up;
  clampTarget();
}

/* =====================================================================
   Academy test additions (new, not in the Academy Yard artifact).
   The ball and the white lawn cat are gone; the page's cats (the same
   rigs as the stage room) walk the yard and go into the numbered houses.
   ===================================================================== */
export { scene as yardScene, camera as yardCamera, LAYOUT, HOUSE, houses, pop, heartTex, starTex, cam as yardCam, panBy as panYard, GATES, OBSTACLES };
let shadowDirty = true;
export function takeShadowDirty() { const d = shadowDirty; shadowDirty = false; return d; }

// ---------- places the cats walk to ----------
const houseOf = (n) => LAYOUT.houses[n - 1];
// a point in front of house n's door, `out` units from the door (0 = in the doorway)
export function doorPoint(n, out = 0.9, side = 0) {
  if (MAPX) return MAPX.doorPoint(n, out, side);
  const h = houseOf(n), k = HOUSE.D / 2 + 0.05 + out, s = Math.sin(h.yaw), c = Math.cos(h.yaw);
  return new THREE.Vector3(h.x + s * k + c * side, 0, h.z + c * k - s * side);
}
// How high the ground is at (x, z) in yard units: the cobble path, its curbs, a house's doorstep and plinth,
// the slab and stepping stones at the main gate; 0 on the grass. Walkers stand on this so they never sink
// into the stones (Phill 2026-12-02: cats looked like they were swimming in the cobbles).
export function groundY(x, z) {
  if (MAPX) return MAPX.groundY(x, z);
  let y = 0;
  const { r, cz, half, curb } = LAYOUT.path;
  if (z <= LAYOUT.frontZ - 0.05) {
    const off = Math.abs((z >= cz ? Math.abs(x) : Math.hypot(x, z - cz)) - r);
    if (off <= half) y = PATH_TOP; else if (off <= half + curb) y = CURB_TOP;
  }
  for (const h of LAYOUT.houses) {
    const dx = x - h.x, dz = z - h.z;
    if (dx * dx + dz * dz > 9) continue;
    const s = Math.sin(h.yaw), c = Math.cos(h.yaw), lx = c * dx - s * dz, lz = s * dx + c * dz, W = h.w || HOUSE.W;
    if (Math.abs(lx) <= (W + 0.26) / 2 && Math.abs(lz) <= (HOUSE.D + 0.26) / 2) y = Math.max(y, HOUSE.plinth);
    else if (Math.abs(lx) <= 0.71 && lz >= HOUSE.D / 2 && lz <= HOUSE.D / 2 + 0.5) y = Math.max(y, 0.14); // doorstep
  }
  if (Math.abs(x) <= 1.7 && Math.abs(z - (LAYOUT.frontZ + 0.75)) <= 0.6) y = Math.max(y, 0.08); // slab outside the main gate
  for (const [sx, sz, k] of GATE_STONES) { const ex = (x - sx) / (0.62 * k), ez = (z - sz) / (0.45 * k); if (ex * ex + ez * ez <= 1) y = Math.max(y, 0.08); }
  return y;
}
// where house n's door meets the cobble path
export function pathPoint(n) {
  const d = doorPoint(n, 0.9), { r, cz } = LAYOUT.path;
  if (d.z >= cz) return new THREE.Vector3(Math.sign(d.x) * r, 0, d.z);
  const a = Math.atan2(d.x, d.z - cz);
  return new THREE.Vector3(Math.sin(a) * r, 0, cz + Math.cos(a) * r);
}
// the spot for the k-th cat waiting at house n (0 = first in line, next to the door)
export function queueSpot(n, k) { return doorPoint(n, 0.75 + 0.62 * k, k % 2 ? 0.18 : -0.18); }
export function softLawnPoint(from) { const p = lawnPoint(from); p.soft = true; return p; } // a point on the lawn the cat may give up on
export const GATE_IN = new THREE.Vector3(0, 0, LAYOUT.frontZ + 1.2), GATE_INSIDE = new THREE.Vector3(0, 0, LAYOUT.frontZ - 1.2);
export function openGate(name, sec) {
  const G = GATES.find((g) => g.name === name); if (!G) return;
  G.goal = 1; clearTimeout(G.timer); G.timer = setTimeout(() => { G.goal = 0; }, sec * 1000);
}

// ---------- walking ----------
// c.path: list of points; moves c.x / c.z / c.yaw along it, keeps out of props and houses. Returns true while moving.
const HOUSE_R = 1.75;
export function stepWalk(c, dt, speed, others) {
  if (!c.path || !c.path.length) return false;
  const t = c.path[0], dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz);
  if (d < 0.08) { c.path.shift(); c.stuckT = 0; c.lastD = Infinity; return c.path.length > 0; }
  // stuck against a bush, a rock or another cat: skip to the next point, or step round to the side
  if (d > (c.lastD ?? Infinity) - 0.004 * speed) c.stuckT = (c.stuckT || 0) + dt; else c.stuckT = 0;
  c.lastD = d;
  if (c.stuckT > 1.2) {
    c.stuckT = 0; c.lastD = Infinity;
    if (c.path.length > 1 || t.soft) c.path.shift();
    else c.path.unshift(new THREE.Vector3(c.x + (dz / d) * 0.9, 0, c.z - (dx / d) * 0.9));
    return c.path.length > 0;
  }
  const want = Math.atan2(dx, dz), turn = angleTo(c.yaw, want);
  c.yaw += turn * (1 - Math.exp(-9 * dt));
  const step = Math.min(d, speed * dt * Math.max(0.25, Math.cos(turn)));
  c.x += Math.sin(c.yaw) * step; c.z += Math.cos(c.yaw) * step;
  if (!c.noPush) push(c, others);
  return true;
}
export function push(c, others) {
  for (const [ox, oz, rr] of OBSTACLES) {
    const dx = c.x - ox, dz = c.z - oz, d = Math.hypot(dx, dz), min = rr + 0.2;
    if (d < min && d > 0.001) { c.x = ox + (dx / d) * min; c.z = oz + (dz / d) * min; }
  }
  for (const h of LAYOUT.houses) { // houses: a circle round each one, except when heading for its door
    if (c.house === h.n) continue;
    const dx = c.x - h.x, dz = c.z - h.z, d = Math.hypot(dx, dz), min = HOUSE_R * (h.w ? h.w / HOUSE.W : 1);
    if (d < min && d > 0.001) { c.x = h.x + (dx / d) * min; c.z = h.z + (dz / d) * min; }
  }
  if (others) for (const o of others) if (o !== c && !o.noPush) {
    const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz);
    if (d < 0.5 && d > 0.001) {
      const k = 0.5 - d;
      c.x += (dx / d) * k * 0.5; c.z += (dz / d) * k * 0.5;
      // keep right: if the other cat is ahead, step to the side, so two cats meeting head-on get past each other
      const hx = Math.sin(c.yaw), hz = Math.cos(c.yaw);
      if (c.path && c.path.length && -(dx * hx + dz * hz) > 0) { c.x += hz * k * 0.6; c.z -= hx * k * 0.6; }
    }
  }
}

// ---------- the cats, drawn with the stage room's rigs ----------
export const YARD_CAT = 0.55; // the room's cat, shrunk to fit the yard's houses (Claude's pick)
const yardCats = new Map();
function yardCat(c) {
  let a = yardCats.get(c.id);
  if (!a) {
    const rig = buildCat(LOOKS[c.look] || LOOKS.leek);
    rig.root.userData.catId = c.id;
    scene.add(rig.root);
    a = { id: c.id, rig, shadow: blob(0.7), wWalk: 0, wSit: 0, wUse: 0, wTense: 0, wSleep: 0, walkPhase: 0, tailClock: 0,
      blinkAt: 1 + Math.random() * 2, blinkT: -1, earAt: 2 + Math.random() * 3, earT: -1, spin: 0, shake: 0, hop: -1 };
    yardCats.set(c.id, a);
  }
  return a;
}
export function dropYardCat(id) {
  const a = yardCats.get(id); if (!a) return;
  scene.remove(a.rig.root, a.shadow); yardCats.delete(id);
}
export function hopYardCat(id) { const a = yardCats.get(id); if (a) a.hop = 0; }
// list: [{ id, look, x, z, yaw, vis (0..1), moving, sitting, tense }]
export function syncYardCats(list, dt, t, speed) {
  const seen = new Set();
  for (const c of list) {
    const a = yardCat(c); seen.add(c.id);
    const vis = clamp01(c.vis);
    let lift = 0;
    if (a.hop >= 0) { a.hop += dt / 0.45; lift = Math.sin(Math.PI * Math.min(a.hop, 1)) * 0.3; if (a.hop >= 1) a.hop = -1; }
    a.rig.root.visible = vis > 0.02; a.shadow.visible = vis > 0.02;
    const gy = groundY(c.x, c.z);
    a.rig.root.position.set(c.x, gy + lift, c.z);
    a.rig.root.rotation.y = c.yaw;
    a.rig.root.scale.setScalar(YARD_CAT * Math.max(0.02, vis));
    a.wWalk = damp(a.wWalk, c.moving ? 1 : 0, 10, dt); a.wSit = damp(a.wSit, c.sitting ? 1 : 0, 6, dt);
    a.wTense = damp(a.wTense, c.tense ? 0.7 : 0, 5, dt);
    poseCat(a, dt, t, { tailPeriod: c.tense ? 0.9 : 2.2, speed: speed * 1.15 });
    a.shadow.position.set(c.x, gy + 0.012, c.z);
    const sh = 0.7 * vis * (1 - Math.min(0.5, lift * 2)); a.shadow.scale.set(sh, sh, 1);
  }
  for (const [id, a] of yardCats) if (!seen.has(id)) { a.rig.root.visible = false; a.shadow.visible = false; }
}
const clamp01 = (v) => Math.min(1, Math.max(0, v));
export function yardCatTop(id, out) {
  const a = yardCats.get(id); if (!a || !a.rig.root.visible) return null;
  return out.copy(a.rig.root.position).setY(a.rig.root.position.y + 0.85);
}
export function houseTop(n, out) { const h = MAPX ? MAPX.houseOf(n) : houseOf(n); return out.set(h.x, 3.55, h.z); }
export function bounceHouse(n) { const g = houses[n - 1]; if (g) g.userData.bounce = 0; }

// ---------- camera input: drag to turn, pinch or wheel to zoom, two fingers (or right-drag) to pan ----------
const pointers = new Map();
let drag = null, pinch = null;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
export function attachYardInput(isActive, hooks) {
  canvas.addEventListener('pointerdown', (e) => {
    if (!isActive()) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    cam.goal = null;
    if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, pan: e.button === 2 || e.shiftKey };
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: cam.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      if (drag) drag.moved = true;
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!isActive() || !pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()];
      cam.zoom = THREE.MathUtils.clamp(pinch.zoom * pinch.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), 0.3, 1.4);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      panBy(mx - pinch.mx, my - pinch.my); pinch.mx = mx; pinch.my = my;
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) drag.moved = true;
    if (drag.moved) {
      if (drag.pan) panBy(dx, dy);
      else { cam.yaw -= dx * 0.007; cam.vYaw = -dx * 0.007; cam.pitch = THREE.MathUtils.clamp(cam.pitch + dy * 0.005, 0.35, 1.45); }
    }
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (drag && pointers.size === 0) { if (!drag.moved && isActive()) tap(e.clientX, e.clientY, hooks); drag = null; }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    if (!isActive()) return;
    e.preventDefault(); cam.goal = null;
    cam.zoom = THREE.MathUtils.clamp(cam.zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.3, 1.4);
  }, { passive: false });
}
function tap(x, y, hooks) {
  const rect = canvas.getBoundingClientRect();
  ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const vis = [...yardCats.values()].filter((a) => a.rig.root.visible).map((a) => a.rig.root);
  const ch = ray.intersectObjects(vis, true)[0];
  if (ch) { let o = ch.object; while (o && o.userData.catId === undefined) o = o.parent; if (o) { hooks.onCat(o.userData.catId); return; } }
  const gh = ray.intersectObjects(GATES.map((g) => g.group), true);
  const hh = ray.intersectObjects(houses, true);
  if (gh.length && (!hh.length || gh[0].distance < hh[0].distance)) {
    let o = gh[0].object; while (o && !(o.userData && o.userData.kind === 'gate')) o = o.parent;
    if (o) { const G = GATES[o.userData.gate]; G.goal = G.goal ? 0 : 1; return; }
  }
  if (hh.length) {
    let g = hh[0].object; while (g && g.userData.kind !== 'house') g = g.parent;
    if (g) { g.userData.bounce = 0; hooks.onHouse(g.userData.n); }
  }
}
// Kitten pen view (Phill): from the back of the inner lawn, dead center, looking straight out at the front gates
export function penYardView() {
  if (MAPX) return mapView(MAPX.views.pen());
  const target = new THREE.Vector3(0, 0, PEN_VIEW.lookZ), d = camera.aspect < 1 ? PEN_VIEW.distTall : PEN_VIEW.dist;
  const yaw = Math.round((cam.yaw - Math.PI) / (Math.PI * 2)) * Math.PI * 2 + Math.PI;
  cam.fovGoal = PEN_VIEW.fov;
  cam.goal = { yaw, pitch: camera.aspect < 1 ? PEN_VIEW.pitchTall : PEN_VIEW.pitch, zoom: d / fitDistance(), target, d }; // fitDistance moves with pitch: zoom is re-aimed each frame
}
// Check for giants (Phill): the kitten pen's spot, tilted up to the horizon, where giants walk in from
export function giantYardView() {
  if (MAPX) return mapView(MAPX.views.giants());
  const eye = new THREE.Vector3(...GIANT_VIEW.eye), target = new THREE.Vector3(...GIANT_VIEW.look);
  const off = eye.clone().sub(target), flat = Math.hypot(off.x, off.z), pitch = Math.atan2(off.y, flat), d = off.length();
  const want = Math.atan2(off.x, off.z), yaw = want + Math.round((cam.yaw - want) / (Math.PI * 2)) * Math.PI * 2; // the nearest turn, never a full spin
  cam.fovGoal = camera.aspect < 1 ? GIANT_VIEW.fovTall : GIANT_VIEW.fov;
  cam.goal = { yaw, pitch, zoom: d / fitDistance(), target, d };
}
// Phill's screenshot (2026-12-02, "exactly like this"): just behind and above house 4, dead center, looking over its roof down the middle to the gate and the horizon (numbers matched by Claude)
const GIANT_VIEW = { eye: [0, 6, -13.6], look: [0, 0, 8], fov: 56, fovTall: 84 };
const PEN_VIEW = { eyeZ: -4.0, lookZ: 2.0, pitch: 0.68, pitchTall: 0.82, dist: 14.5, distTall: 23, fov: 45 }; // Phill's screenshot (2026-12-02): from above the lawn's round end, looking down over the whole lawn to the gate; then (2026-12-02) tilted up so the gate and the kitten drop-off people show: aim 0.9 → 2.0, pitch 0.78 → 0.68, tall 0.92 → 0.82 (numbers Claude's)
// Close-up on a cat (Phill 2026-12-03, tapping its profile): the zoom that puts the camera `dist` yard units from its aim
// (fitDistance moves with the tilt and the lens, so this is re-asked every frame)
export function zoomForDist(dist) { return dist / fitDistance(); }
// how far back the camera must sit for something `size` yard units across to fill `fill` of the open window's height and width
export function distToFit(size, fill) {
  const tan0 = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  return Math.max(size / (2 * fill * tan0 * yardFitK), size / (2 * fill * tan0 * camera.aspect));
}
// where the whole-yard view aims; on tall screens the new map aims a little nearer the front fence (MAPX.view.tallDz)
// so the street with the client line shows above the floating camera buttons
export function homeTarget() { const t = VIEW.target.clone(); if (MAPX && MAPX.view.tallDz && camera.aspect < 1) t.z += MAPX.view.tallDz; return t; }
export function resetYardView() { cam.fovGoal = YARD_FOV; cam.goal = { yaw: Math.round(cam.yaw / (Math.PI * 2)) * Math.PI * 2, pitch: VIEW.pitch, zoom: 1, target: homeTarget() }; }

// ---------- size + per-frame update ----------
export function resizeYard(w, h, top, dock) {
  // center the yard in the open window between the top bar and the dock (as the mock does with its buttons)
  const s = Math.max(0, dock - top * 0.6), home0 = homeTarget();
  camera.aspect = w / (h + s);
  if (MAPX && !cam.goal && Math.abs(cam.zoom - 1) < 1e-3 && cam.target.distanceTo(home0) < 0.01) cam.target.copy(homeTarget()); // still on the whole-yard view: keep it framed for the new shape
  camera.setViewOffset(w, h + s, 0, s, w, h);
  camera.updateProjectionMatrix();
  yardFitK = Math.max(120, h - top - dock) / (h + s);
}
let yardFitK = 1;
export function updateYard(dt) {
  animateYard(dt);
  if (cam.goal) {
    const g = cam.goal;
    if (g.d) g.zoom = g.d / fitDistance();
    cam.yaw = damp(cam.yaw, g.yaw, 5, dt); cam.pitch = damp(cam.pitch, g.pitch, 5, dt); cam.zoom = damp(cam.zoom, g.zoom, 5, dt);
    cam.target.lerp(g.target, 1 - Math.exp(-5 * dt));
    if (Math.abs(cam.yaw - g.yaw) + Math.abs(cam.pitch - g.pitch) + Math.abs(cam.zoom - g.zoom) < 0.002 && Math.abs(camera.fov - cam.fovGoal) < 0.05 && cam.target.distanceTo(g.target) < 0.01) cam.goal = null; // Phill 2026-12-02: wait for the pan too, so one tap brings a fixed view all the way back // keep re-aiming zoom until the lens has settled too
  } else if (!drag) { cam.yaw += cam.vYaw; cam.vYaw *= Math.exp(-6 * dt); }
  if (Math.abs(camera.fov - cam.fovGoal) > 0.01) { camera.fov = damp(camera.fov, cam.fovGoal, 5, dt); camera.updateProjectionMatrix(); }
  placeCamera();
}
// houses bouncing, gates swinging, hearts and sparkles floating (the new map's sandbox uses this without the old camera)
export function animateYard(dt) {
  clock += dt;
  let moved = false;
  for (const hs of houses) {
    const u = hs.userData;
    if (u.bounce < 0) continue;
    u.bounce += dt / 0.5; moved = true;
    const k = Math.sin(Math.PI * Math.min(u.bounce, 1));
    hs.scale.set(1 - k * 0.04, 1 + k * 0.08, 1 - k * 0.04);
    if (u.bounce >= 1) { u.bounce = -1; hs.scale.set(1, 1, 1); }
  }
  for (const G of GATES) {
    if (G.t === G.goal) continue;
    G.t = G.goal > G.t ? Math.min(1, G.t + dt / 0.7) : Math.max(0, G.t - dt / 0.7);
    const e = G.t * G.t * (3 - 2 * G.t);
    for (const l of G.leaves) l.pivot.rotation.y = l.open * e;
    moved = true;
  }
  if (moved) shadowDirty = true;
  for (let i = pops.length - 1; i >= 0; i--) {
    const s = pops[i], age = (clock - s.userData.born) / s.userData.life;
    if (age >= 1) { scene.remove(s); s.material.dispose(); pops.splice(i, 1); continue; }
    s.position.y += dt * 0.7; s.position.x += dt * s.userData.vx;
    s.material.opacity = 1 - age * age;
    s.scale.setScalar(s.userData.size * (0.6 + 0.4 * Math.min(1, age * 5)));
  }
}

// ---------- the new map (js/map3d.js, Phill 2026-12-03 "Yes, swap it in"): it hands over its places, its ground, its size and its views ----------
let MAPX = null;
export function useMap(m) {
  MAPX = m;
  OBSTACLES.length = 0; OBSTACLES.push(...m.OBST);
  VIEW.pitch = m.view.pitch; VIEW.target.copy(m.view.target);
  cam.pitch = VIEW.pitch; cam.target.copy(homeTarget());
  sun.position.copy(m.sun.pos); sun.target.position.copy(m.sun.target);
  Object.assign(sun.shadow.camera, m.sun.box); sun.shadow.camera.updateProjectionMatrix();
  shadowDirty = true;
}
// a fixed view given as { target, yaw, pitch, dist, fov } (the new map's sandbox views)
function mapView(v) {
  const yaw = v.yaw + Math.round((cam.yaw - v.yaw) / (Math.PI * 2)) * Math.PI * 2; // the nearest turn, never a full spin
  cam.fovGoal = v.fov;
  cam.goal = { yaw, pitch: v.pitch, zoom: v.dist / fitDistance(), target: v.target.clone(), d: v.dist };
}

// ---------- build the yard (the mock's start-up, minus the ball and lawn cat) ----------
makeAtlas();
// the new map (Phill 2026-12-03, js/map3d.js) builds its own yard from the shapes below; pages that load it set CLT_MAP = 'new'
if (globalThis.CLT_MAP !== 'new') {
  buildGround();
  buildPath();
  buildFence();
  buildMainGate();
  buildSmallGates();
  buildHouses();
  buildProps();
  buildTrees();
}
// the shape builders, for the new map (js/map3d.js)
export { PAL, GEO, MATS, frame, add, bake, bakeGroup, hinged, addGate, sign, extrude, arch, archFrame, buildGround, fencePost, fenceRun,
  lantern, buildMainGate, smallGateAt, buildHouse, bush, rock, tuft, tree, tunnel, cube, bridge, blob, rand, cobbleTexture, canvasTex };
