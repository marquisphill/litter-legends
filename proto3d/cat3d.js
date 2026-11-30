// Chat le Tub: 3D cat prototype (not part of the game).
// One cat built from simple shapes (spheres, capsules, cones) with three.js,
// toon-shaded with plum outlines to match the V2 sticker look.
import * as THREE from './vendor/three.module.min.js';

// ---------- palette (from the V2 skin) ----------
const PAL = {
  ink: '#3c2448', cream: '#fffaf3', floorA: '#fdf4e8', floorB: '#f2e6f5',
  lav: '#c9a6dd', lav2: '#a77cc0', gold: '#f2b400', gold2: '#ffd23f',
  coral: '#f0849a', mint: '#bfe3d6', box: '#8fb8e6', litter: '#f3e3b8',
  porcelain: '#ffffff', water: '#9fd3f2', rug: '#e4d3f0',
};

// Three of Phill's characters, as colors (names and personalities from v2/js/config.js).
const SKINS = {
  leek:  { name: 'Leek',  fur: '#c8cde6', belly: '#eef0fa', dark: '#3d4396', line: '#262a63', extra: null },
  luna:  { name: 'Luna',  fur: '#c3b0ea', belly: '#f3edfc', dark: '#6b55b0', line: '#3a2a6e', extra: 'collar' },
  mochi: { name: 'Mochi', fur: '#cfe7ec', belly: '#f3fbfc', dark: '#2f7f86', line: '#1f4b5a', extra: 'scarf' },
};

// ---------- renderer, scene, camera ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(pixelRatio);
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

scene.add(new THREE.HemisphereLight(0xffffff, 0xcdb8dc, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.9);
sun.position.set(3, 7, 5);
scene.add(sun);

// ---------- materials ----------
const ramp = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 200, 200, 200, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

const toonCache = new Map();
function toon(color) {
  if (!toonCache.has(color)) toonCache.set(color, new THREE.MeshToonMaterial({ color, gradientMap: ramp }));
  return toonCache.get(color);
}
const flatCache = new Map();
function flat(color) {
  if (!flatCache.has(color)) flatCache.set(color, new THREE.MeshBasicMaterial({ color }));
  return flatCache.get(color);
}
// Outline: the back faces of each part, pushed out along the normal by a fixed
// amount on screen. Gives the drawn, sticker-like edge of the 2D art.
const outlineCache = new Map();
function outline(color, w = 0.0024) {
  const k = color + w;
  if (!outlineCache.has(k)) {
    outlineCache.set(k, new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(color) }, w: { value: w } },
      side: THREE.BackSide,
      vertexShader: `uniform float w;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vec3 n = normalize(normalMatrix * normal);
          mv.xyz += n * w * (-mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform vec3 c;
        void main(){ gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        }`,
    }));
  }
  return outlineCache.get(k);
}

// ---------- geometry helpers ----------
const G = {
  sph: (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h),
  cap: (r, len) => new THREE.CapsuleGeometry(r, len, 5, 12),
  cone: (r, h, seg = 12) => new THREE.ConeGeometry(r, h, seg, 1, true),
};
// A rounded box made from a sphere pulled apart, so its normals stay smooth
// (outlines then have no gaps at the edges).
function roundedBox(w, h, d, r) {
  const g = new THREE.SphereGeometry(r, 17, 13);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x + Math.sign(x) * (w / 2 - r), y + Math.sign(y) * (h / 2 - r), z + Math.sign(z) * (d / 2 - r));
  }
  g.computeBoundingSphere();
  return g;
}

// Add a part: toon mesh plus its outline twin.
function part(parent, geo, color, o = {}) {
  const m = new THREE.Mesh(geo, o.basic ? flat(color) : toon(color));
  if (o.pos) m.position.set(...o.pos);
  if (o.rot) m.rotation.set(...o.rot);
  if (o.scale) m.scale.set(...o.scale);
  if (o.line) m.add(new THREE.Mesh(geo, outline(o.line, o.lw)));
  parent.add(m);
  return m;
}
function group(parent, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...pos);
  g.rotation.set(...rot);
  parent.add(g);
  return g;
}

// ---------- the stage ----------
const STAGE = { xMin: -2.2, xMax: 2.2, zMin: -0.45, zMax: 1.75 };
const tapTargets = [];

function checkerTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = PAL.floorA; x.fillRect(0, 0, 128, 128);
  x.fillStyle = PAL.floorB; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 4);
  t.magFilter = THREE.NearestFilter;
  return t;
}

function buildStage() {
  const LINE = PAL.ink;
  // floor slab
  part(scene, roundedBox(5.4, 0.36, 4.4, 0.14), PAL.cream, { pos: [0, -0.18, -0.05], line: LINE, lw: 0.0017 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 4.1), new THREE.MeshToonMaterial({ map: checkerTexture(), gradientMap: ramp }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.002, -0.05);
  scene.add(floor);
  // round rug
  const rug = part(scene, new THREE.CylinderGeometry(0.95, 0.95, 0.03, 40), PAL.rug, { pos: [0, 0.016, 0.75], scale: [1.25, 1, 1], line: LINE, lw: 0.0014 });
  rug.userData.floor = true;

  // low picket fence along the back
  const fence = group(scene, [0, 0, -2.05]);
  for (let x = -2.45; x <= 2.46; x += 0.35) {
    part(fence, roundedBox(0.24, 0.85, 0.08, 0.06), PAL.cream, { pos: [x, 0.42, 0], line: LINE, lw: 0.0017 });
    part(fence, G.sph(0.045, 10, 8), PAL.gold, { pos: [x, 0.88, 0.02], line: LINE, lw: 0.0017 });
  }
  part(fence, roundedBox(5.1, 0.09, 0.06, 0.03), PAL.lav, { pos: [0, 0.55, 0.06], line: LINE, lw: 0.0017 });
  part(fence, roundedBox(5.1, 0.09, 0.06, 0.03), PAL.lav, { pos: [0, 0.25, 0.06], line: LINE, lw: 0.0017 });

  // bunting above the fence
  const flagColors = [PAL.gold2, PAL.lav, PAL.mint, PAL.coral];
  const tri = new THREE.Shape();
  tri.moveTo(-0.11, 0); tri.lineTo(0.11, 0); tri.lineTo(0, -0.22); tri.closePath();
  const triGeo = new THREE.ShapeGeometry(tri);
  let i = 0;
  for (let x = -2.3; x <= 2.31; x += 0.32, i++) {
    const sag = 0.12 * Math.cos((x / 2.3) * Math.PI * 1.5) ** 2;
    const m = new THREE.Mesh(triGeo, new THREE.MeshToonMaterial({ color: flagColors[i % 4], gradientMap: ramp, side: THREE.DoubleSide }));
    m.position.set(x, 1.32 - sag, -2.0);
    scene.add(m);
  }
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 4.8, 4), flat(LINE));
  string.rotation.z = Math.PI / 2; string.position.set(0, 1.31, -2.0);
  scene.add(string);

  // litter box (the first training stage)
  const lb = group(scene, [-1.35, 0, -1.1]);
  const BOX = PAL.box;
  part(lb, roundedBox(1.0, 0.07, 0.8, 0.03), BOX, { pos: [0, 0.035, 0], line: LINE, lw: 0.0017 });
  part(lb, roundedBox(1.0, 0.26, 0.07, 0.03), BOX, { pos: [0, 0.13, 0.37], line: LINE, lw: 0.0017 });
  part(lb, roundedBox(1.0, 0.34, 0.07, 0.03), BOX, { pos: [0, 0.17, -0.37], line: LINE, lw: 0.0017 });
  part(lb, roundedBox(0.07, 0.3, 0.8, 0.03), BOX, { pos: [0.47, 0.15, 0], line: LINE, lw: 0.0017 });
  part(lb, roundedBox(0.07, 0.3, 0.8, 0.03), BOX, { pos: [-0.47, 0.15, 0], line: LINE, lw: 0.0017 });
  part(lb, new THREE.BoxGeometry(0.88, 0.02, 0.68), PAL.litter, { pos: [0, 0.16, 0] });
  for (const [x, z] of [[-0.2, 0.1], [0.15, -0.12], [0.28, 0.16], [-0.3, -0.18]]) {
    part(lb, G.sph(0.03, 8, 6), '#e2cd96', { pos: [x, 0.17, z], scale: [1, 0.5, 1] });
  }
  addTap(lb, 'litter');

  // toilet (the last stage)
  const tl = group(scene, [1.35, 0, -1.25]);
  const P = PAL.porcelain;
  const prof = [[0, 0], [0.24, 0], [0.25, 0.03], [0.17, 0.1], [0.15, 0.24], [0.22, 0.36], [0.31, 0.44], [0.3, 0.47], [0.21, 0.45], [0.08, 0.38], [0, 0.37]].map(([x, y]) => new THREE.Vector2(x, y));
  part(tl, new THREE.LatheGeometry(prof, 24), P, { scale: [1, 1, 1.2], line: LINE, lw: 0.0017 });
  part(tl, new THREE.CylinderGeometry(0.17, 0.17, 0.01, 24), PAL.water, { pos: [0, 0.42, 0.0], scale: [1, 1, 1.2], basic: true });
  part(tl, new THREE.TorusGeometry(0.255, 0.045, 10, 28), PAL.lav, { pos: [0, 0.49, 0.02], rot: [Math.PI / 2, 0, 0], scale: [1, 1.22, 1], line: LINE, lw: 0.0017 });
  part(tl, roundedBox(0.56, 0.6, 0.06, 0.03), PAL.lav, { pos: [0, 0.8, -0.3], rot: [-0.12, 0, 0], line: LINE, lw: 0.0017 });
  part(tl, roundedBox(0.66, 0.52, 0.28, 0.08), P, { pos: [0, 0.78, -0.46], line: LINE, lw: 0.0017 });
  part(tl, G.sph(0.05, 10, 8), PAL.gold, { pos: [0.18, 1.05, -0.44], scale: [1, 0.6, 1], line: LINE, lw: 0.0017 });
  addTap(tl, 'toilet');

  // a cushion and a potted plant at the front corners, for scale
  part(scene, G.sph(0.42, 20, 12), PAL.gold2, { pos: [-1.8, 0.1, 1.15], scale: [1, 0.32, 0.8], line: LINE, lw: 0.0017 });
  const pot = group(scene, [1.95, 0, 1.2]);
  part(pot, new THREE.CylinderGeometry(0.2, 0.15, 0.32, 16), PAL.coral, { pos: [0, 0.16, 0], line: LINE, lw: 0.0017 });
  for (const [x, z, s] of [[0, 0, 1], [0.1, 0.06, 0.8], [-0.09, 0.05, 0.75]]) {
    part(pot, G.sph(0.17 * s, 12, 10), '#9ccfb8', { pos: [x, 0.42 + 0.08 * s, z], scale: [1, 1.3, 1], line: LINE, lw: 0.0017 });
  }
}
function addTap(obj, kind) {
  obj.traverse((m) => { if (m.isMesh) { m.userData.fx = kind; tapTargets.push(m); } });
}

// Where the cat stands next to each fixture and where it sits on top.
const FIXTURES = {
  litter: { near: new THREE.Vector3(-1.35, 0, -0.32), seat: new THREE.Vector3(-1.35, 0.15, -1.08), face: 0 },
  toilet: { near: new THREE.Vector3(1.35, 0, -0.4), seat: new THREE.Vector3(1.35, 0.5, -1.2), face: 0 },
};

// ---------- the cat ----------
const CAT_SCALE = 0.48;

function buildCat(skin) {
  const S = SKINS[skin];
  const L = S.line;
  const root = new THREE.Group();          // position + facing on the floor
  const body = group(root);                 // bob / hop / lean
  body.scale.setScalar(CAT_SCALE);
  const r = { root, body, skin };

  // torso and fluffy chest
  r.torso = part(body, G.sph(0.36), S.fur, { pos: [0, 0.62, 0], scale: [1, 1.15, 0.95], line: L });
  part(r.torso, G.sph(0.27, 16, 12), S.belly, { pos: [0, -0.03, 0.2], scale: [1, 1.05, 0.55] });
  for (const [x, y] of [[-0.09, 0.05], [0.09, 0.05], [0, -0.06]]) {
    part(r.torso, G.cone(0.035, 0.08, 6), S.dark, { pos: [x, y, 0.35], rot: [Math.PI, 0, 0], basic: true });
  }

  // legs (pivot at the hip)
  r.legs = [-1, 1].map((sx) => {
    const hip = group(body, [0.15 * sx, 0.36, 0]);
    part(hip, G.cap(0.1, 0.16), S.fur, { pos: [0, -0.16, 0], line: L });
    part(hip, G.sph(0.12, 14, 10), S.belly, { pos: [0, -0.29, 0.05], scale: [1, 0.65, 1.25], line: L });
    return hip;
  });
  // arms (pivot at the shoulder)
  r.arms = [-1, 1].map((sx) => {
    const sh = group(body, [0.28 * sx, 0.82, 0.04], [0, 0, 0.18 * sx]);
    part(sh, G.cap(0.075, 0.15), S.fur, { pos: [0, -0.13, 0], line: L });
    part(sh, G.sph(0.09, 12, 10), S.belly, { pos: [0, -0.25, 0.01], line: L });
    return sh;
  });

  // tail: a chain of fluffy beads, fur at the base and dark toward the tip
  r.tail = [];
  let parent = group(body, [0, 0.42, -0.3]);
  r.tailBase = parent;
  const radii = [0.07, 0.09, 0.115, 0.135, 0.14, 0.12, 0.075];
  radii.forEach((rad, i) => {
    const seg = group(parent, [0, i === 0 ? 0 : 0.13, 0]);
    part(seg, G.sph(rad, 12, 10), i < 3 ? S.fur : S.dark, { pos: [0, 0.07, 0], scale: [1, 1.5, 0.8], line: L });
    r.tail.push(seg);
    parent = seg;
  });
  part(r.tail[r.tail.length - 1], G.cone(0.06, 0.16, 8), S.dark, { pos: [0, 0.2, 0], line: L });

  // head
  const neck = group(body, [0, 0.98, 0.02]);
  r.neck = neck;
  r.head = part(neck, G.sph(0.5, 24, 16), S.fur, { pos: [0, 0.32, 0], scale: [1.12, 0.9, 0.95], line: L });
  // cheek fluff, two points per side
  for (const sx of [-1, 1]) {
    for (const [y, a, s] of [[0.2, 0.35, 1], [0.08, 0.8, 0.8]]) {
      part(neck, G.cone(0.12 * s, 0.24 * s, 10), S.fur, { pos: [0.52 * sx, y, 0.04], rot: [0, 0, -sx * (Math.PI / 2 + a)], line: L });
    }
  }
  // ears with tufts like antlers
  r.ears = [-1, 1].map((sx) => {
    const base = group(neck, [0.3 * sx, 0.64, -0.03], [0, 0, -0.28 * sx]);
    part(base, G.cone(0.17, 0.52, 14), S.fur, { pos: [0, 0.24, 0], line: L });
    part(base, G.cone(0.1, 0.34, 12), S.belly, { pos: [0, 0.18, 0.07], scale: [1, 1, 0.5] });
    const tip = group(base, [0, 0.47, 0]);
    part(tip, G.cap(0.022, 0.2), S.dark, { pos: [0, 0.1, 0], line: L, lw: 0.0012 });
    for (const t of [-1, 1]) {
      part(tip, G.cap(0.018, 0.12), S.dark, { pos: [0.05 * t, 0.17, 0], rot: [0, 0, -0.75 * t], line: L, lw: 0.0012 });
    }
    return base;
  });
  // eyes (big and dark, with a shine)
  r.eyes = [-1, 1].map((sx) => {
    const eg = group(neck, [0.18 * sx, 0.3, 0.43], [0, 0.36 * sx, 0]);
    part(eg, G.sph(0.1, 16, 12), S.line, { scale: [0.85, 1.15, 0.5], basic: true });
    part(eg, G.sph(0.032, 8, 6), '#ffffff', { pos: [0.025 * sx, 0.05, 0.05], basic: true });
    part(eg, G.sph(0.016, 6, 5), '#ffffff', { pos: [-0.03 * sx, -0.04, 0.05], basic: true });
    return eg;
  });
  // nose and "w" mouth
  part(neck, G.sph(0.045, 10, 8), S.line, { pos: [0, 0.2, 0.47], scale: [1.3, 0.8, 0.8], basic: true });
  for (const sx of [-1, 1]) {
    part(neck, new THREE.TorusGeometry(0.048, 0.011, 6, 12, Math.PI), S.line, { pos: [0.048 * sx, 0.14, 0.455], rot: [0, 0, Math.PI], basic: true });
  }
  // a blush on each cheek
  for (const sx of [-1, 1]) {
    part(neck, G.sph(0.06, 10, 8), PAL.coral, { pos: [0.33 * sx, 0.15, 0.37], rot: [0, 0.6 * sx, 0], scale: [1, 0.55, 0.3], basic: true });
  }
  // extras that tell the characters apart
  if (S.extra === 'collar') {
    part(neck, new THREE.TorusGeometry(0.26, 0.035, 8, 24), S.line, { pos: [0, -0.02, 0], rot: [Math.PI / 2 - 0.1, 0, 0] });
    part(neck, new THREE.SphereGeometry(0.055, 10, 8), PAL.gold, { pos: [0, -0.07, 0.27], scale: [1, 1.2, 0.5], line: L, lw: 0.0017 });
  }
  if (S.extra === 'scarf') {
    part(neck, new THREE.TorusGeometry(0.25, 0.04, 8, 24), S.dark, { pos: [0, -0.02, 0], rot: [Math.PI / 2 - 0.1, 0, 0], line: L, lw: 0.0017 });
    part(neck, G.cone(0.14, 0.22, 3), S.dark, { pos: [0.06, -0.14, 0.24], rot: [Math.PI, 0, 0.3], scale: [1, 1, 0.4], line: L, lw: 0.0017 });
    part(neck, G.cone(0.025, 0.07, 8), S.dark, { pos: [0, 0.62, 0.38], rot: [-0.4, 0, 0], basic: true });
  }

  root.traverse((m) => { if (m.isMesh) m.userData.cat = true; });
  return r;
}

// soft round shadow under the cat
function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(60,36,72,0.38)'); g.addColorStop(1, 'rgba(60,36,72,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
shadow.rotation.x = -Math.PI / 2;
shadow.renderOrder = 1;
scene.add(shadow);

// little floating hearts and sparkles
function iconTexture(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const heartTex = iconTexture((x) => {
  x.translate(32, 34); x.beginPath();
  x.moveTo(0, 18); x.bezierCurveTo(-30, -2, -18, -26, 0, -10); x.bezierCurveTo(18, -26, 30, -2, 0, 18);
  x.fillStyle = PAL.coral; x.fill(); x.lineWidth = 4; x.strokeStyle = PAL.ink; x.stroke();
});
const starTex = iconTexture((x) => {
  x.translate(32, 32); x.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? 11 : 26; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  x.closePath(); x.fillStyle = PAL.gold2; x.fill(); x.lineWidth = 4; x.strokeStyle = PAL.ink; x.stroke();
});
const pops = [];
function pop(tex, at, n = 3) {
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    s.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.1 * i, (Math.random() - 0.5) * 0.2));
    s.scale.setScalar(0.22);
    s.userData = { born: clock, life: 1.3 + i * 0.15, vx: (Math.random() - 0.5) * 0.3 };
    scene.add(s);
    pops.push(s);
  }
}

// ---------- cat behavior ----------
let clock = 0;
let cat = null;
const C = {
  pos: new THREE.Vector3(0, 0, 0.7), yaw: 0.3, y: 0,
  mode: 'idle', target: null, onArrive: null, speed: 1.0,
  wWalk: 0, wSit: 0, wUse: 0, sitWanted: false, useWanted: false,
  walkPhase: 0, hop: null, blinkAt: 2, blinkT: -1, earAt: 3, earT: -1,
  script: 0, wander: true, seat: null,
};

function setSkin(skin) {
  if (cat) scene.remove(cat.root);
  cat = buildCat(skin);
  scene.add(cat.root);
}

// promise helpers driven by the game clock, so scripts pause with the page
const waiters = [];
const wait = (s) => new Promise((res) => waiters.push({ at: clock + s, res }));
function goTo(p) {
  return new Promise((res) => {
    C.target = p.clone();
    C.onArrive = res;
    C.mode = 'walk';
    C.sitWanted = false;
  });
}
function hopTo(p, dur = 0.55, height = 0.32) {
  return new Promise((res) => {
    C.hop = { from: new THREE.Vector3(C.pos.x, C.y, C.pos.z), to: p.clone(), t: 0, dur, height, res };
    C.mode = 'hop';
  });
}
function faceTo(yaw) {
  return new Promise((res) => { C.faceTarget = yaw; C.onFaced = res; });
}
function stopWalking() {
  if (C.onArrive) { const f = C.onArrive; C.onArrive = null; f(); }
  C.target = null;
  if (C.mode === 'walk') C.mode = 'idle';
}

// Every command starts a new script; older scripts notice and stop.
async function command(fn) {
  const id = ++C.script;
  stopWalking();
  C.sitWanted = false; C.useWanted = false;
  const alive = () => id === C.script;
  if (C.hop) { // let a hop that is in the air land first
    const h = C.hop, done = h.res;
    await new Promise((r) => { h.res = () => { done(); r(); }; });
    if (!alive()) return;
  }
  if (!C.seat && C.y > 0.01) { // landed on a box or the toilet: find which one
    C.seat = Object.values(FIXTURES).reduce((a, b) => (a.seat.distanceTo(C.pos) < b.seat.distanceTo(C.pos) ? a : b));
  }
  if (C.seat) { // get down off the box or toilet first
    const near = C.seat.near;
    C.seat = null;
    await hopTo(near, 0.5, 0.25);
    if (!alive()) return;
  }
  await fn(alive);
}

async function useFixture(kind, alive) {
  const fx = FIXTURES[kind];
  await goTo(fx.near); if (!alive()) return;
  await faceTo(Math.PI); if (!alive()) return;
  await hopTo(fx.seat, 0.6, 0.35); if (!alive()) return;
  C.seat = fx;
  await faceTo(fx.face); if (!alive()) return;
  C.useWanted = true;
  await wait(2.6); if (!alive()) return;
  C.useWanted = false;
  pop(kind === 'toilet' ? starTex : heartTex, cat.root.position.clone().add(new THREE.Vector3(0, 1.15, 0)), kind === 'toilet' ? 4 : 2);
  await wait(0.6); if (!alive()) return;
  C.seat = null;
  await hopTo(fx.near, 0.5, 0.25);
}

function randomFloorPoint() {
  return new THREE.Vector3(
    THREE.MathUtils.lerp(STAGE.xMin + 0.3, STAGE.xMax - 0.3, Math.random()), 0,
    THREE.MathUtils.lerp(STAGE.zMin + 0.1, STAGE.zMax - 0.2, Math.random()));
}

async function wanderLoop(alive) {
  while (alive() && C.wander) {
    const roll = Math.random();
    if (roll < 0.12) await useFixture('litter', alive);
    else if (roll < 0.22) await useFixture('toilet', alive);
    else {
      await goTo(randomFloorPoint());
      if (!alive()) return;
      if (Math.random() < 0.35) { C.sitWanted = true; await wait(2.5 + Math.random() * 2.5); C.sitWanted = false; }
      else await wait(1 + Math.random() * 2);
    }
  }
}

// ---------- per-frame animation ----------
const damp = (cur, tgt, rate, dt) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
function angleTo(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }

function updateCat(dt) {
  // walking
  let moving = false;
  if (C.mode === 'walk' && C.target) {
    const dx = C.target.x - C.pos.x, dz = C.target.z - C.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.04) {
      C.mode = 'idle'; C.target = null;
      const f = C.onArrive; C.onArrive = null; if (f) f();
    } else {
      const want = Math.atan2(dx, dz);
      const turn = angleTo(C.yaw, want);
      C.yaw += turn * (1 - Math.exp(-10 * dt));
      // slow down while turning sharply, so it doesn't moonwalk
      const step = Math.min(d, C.speed * dt * Math.max(0.25, Math.cos(turn)));
      C.pos.x += Math.sin(C.yaw) * step;
      C.pos.z += Math.cos(C.yaw) * step;
      moving = true;
    }
  }
  // turning in place
  if (C.faceTarget !== undefined) {
    const turn = angleTo(C.yaw, C.faceTarget);
    C.yaw += turn * (1 - Math.exp(-9 * dt));
    if (Math.abs(turn) < 0.05) { C.faceTarget = undefined; const f = C.onFaced; C.onFaced = null; if (f) f(); }
  }
  // hopping
  let hopLift = 0, squash = 1;
  if (C.mode === 'hop' && C.hop) {
    const h = C.hop;
    h.t += dt / h.dur;
    const t = Math.min(h.t, 1);
    const e = t * t * (3 - 2 * t);
    C.pos.x = THREE.MathUtils.lerp(h.from.x, h.to.x, e);
    C.pos.z = THREE.MathUtils.lerp(h.from.z, h.to.z, e);
    C.y = THREE.MathUtils.lerp(h.from.y, h.to.y, e);
    hopLift = Math.sin(Math.PI * t) * h.height;
    const dx = h.to.x - h.from.x, dz = h.to.z - h.from.z;
    if (Math.hypot(dx, dz) > 0.05 && C.faceTarget === undefined) C.yaw += angleTo(C.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-8 * dt));
    squash = t < 0.15 || t > 0.85 ? 0.9 : 1.05;
    if (h.t >= 1) { C.hop = null; C.mode = 'idle'; h.res(); }
  }
  // tap-the-cat happy hop (in place)
  let happy = 0;
  if (C.happyT !== undefined) {
    C.happyT += dt / 0.45;
    if (C.happyT >= 1) C.happyT = undefined; else happy = Math.sin(Math.PI * C.happyT) * 0.22;
  }

  C.wWalk = damp(C.wWalk, moving ? 1 : 0, 10, dt);
  C.wSit = damp(C.wSit, C.sitWanted || C.seat ? 1 : 0, 6, dt);
  C.wUse = damp(C.wUse, C.useWanted ? 1 : 0, 5, dt);
  if (moving) C.walkPhase += dt * C.speed * 9.5;

  const t = clock, w = C.wWalk, s = C.wSit, u = C.wUse;
  const ph = C.walkPhase;
  const sinP = Math.sin(ph);

  // root: floor position, facing, height
  cat.root.position.set(C.pos.x, C.y + hopLift + happy, C.pos.z);
  cat.root.rotation.y = C.yaw;

  // body: bob while walking, sink when sitting, wiggle while using the box
  const breathe = Math.sin(t * 2.2) * 0.012;
  cat.body.position.y = CAT_SCALE * (Math.abs(sinP) * 0.065 * w - 0.21 * s);
  cat.body.rotation.z = sinP * 0.06 * w + Math.sin(t * 9) * 0.04 * u;
  cat.body.rotation.x = -0.06 * s + 0.04 * w;
  cat.body.scale.set(CAT_SCALE * (1 - (squash - 1) * 0.5), CAT_SCALE * (squash + breathe), CAT_SCALE);

  // legs: swing while walking, forward when sitting
  cat.legs[0].rotation.x = sinP * 0.75 * w - 1.35 * s;
  cat.legs[1].rotation.x = -sinP * 0.75 * w - 1.35 * s;
  cat.legs[0].rotation.z = -0.12 * s; cat.legs[1].rotation.z = 0.12 * s;
  // arms: swing opposite to the legs, gentle sway at rest, a little wave now and then
  const wave = C.waveT !== undefined ? Math.sin(Math.min(C.waveT, 1) * Math.PI) : 0;
  cat.arms[0].rotation.x = -sinP * 0.6 * w + Math.sin(t * 1.6) * 0.05 * (1 - w) - 0.35 * s;
  cat.arms[1].rotation.x = sinP * 0.6 * w + Math.sin(t * 1.6 + 1) * 0.05 * (1 - w) - 0.35 * s - 2.2 * wave;
  cat.arms[1].rotation.z = 0.18 + 0.5 * wave * Math.sin(t * 14) * 0.3 + 0.3 * wave;

  // head: small nods and looks around at rest
  cat.neck.rotation.x = Math.sin(t * 1.3) * 0.04 * (1 - w) + sinP * 0.03 * w;
  cat.neck.rotation.y = Math.sin(t * 0.55) * 0.28 * (1 - w) * (1 - u) ;
  cat.neck.rotation.z = Math.sin(t * 0.8 + 1) * 0.06 * (1 - w) + Math.sin(t * 9) * 0.05 * u;

  // tail: a wave that runs down the chain; faster while walking, curled when sitting
  const tailSpeed = 2.2 + 4 * w + 3 * u;
  C.tailClock = (C.tailClock || 0) + dt * tailSpeed;
  const amp = 0.22 + 0.15 * w + 0.15 * u - 0.12 * s;
  cat.tailBase.rotation.x = -0.75 - 0.75 * s + 0.4 * u;
  cat.tailBase.rotation.y = 0.9 * s;
  cat.tail.forEach((seg, i) => {
    if (i === 0) return;
    seg.rotation.x = 0.12 - 0.16 * s - 0.05 * u;
    seg.rotation.z = Math.sin(C.tailClock - i * 0.6) * amp * (0.5 + i * 0.15);
  });

  // ears: a twitch every few seconds, back a little while using the box
  if (clock > C.earAt) { C.earT = 0; C.earAt = clock + 3 + Math.random() * 4; C.earSide = Math.random() < 0.5 ? 0 : 1; }
  let twitch = 0;
  if (C.earT >= 0) { C.earT += dt / 0.25; twitch = C.earT < 1 ? Math.sin(C.earT * Math.PI) : 0; if (C.earT >= 1) C.earT = -1; }
  cat.ears.forEach((e, i) => {
    const sx = i ? 1 : -1;
    e.rotation.z = -0.28 * sx - (C.earSide === i ? twitch * 0.35 * sx : 0) - 0.25 * u * sx;
    e.rotation.x = -0.15 * u;
  });

  // blink
  if (clock > C.blinkAt) { C.blinkT = 0; C.blinkAt = clock + 2.5 + Math.random() * 3; }
  let lid = 1;
  if (C.blinkT >= 0) { C.blinkT += dt / 0.16; lid = Math.abs(Math.cos(Math.min(C.blinkT, 1) * Math.PI)); if (C.blinkT >= 1) C.blinkT = -1; }
  if (u > 0.5) lid = Math.min(lid, 0.25); // squints while concentrating
  cat.eyes.forEach((e) => { e.scale.y = Math.max(0.08, lid); });

  if (C.waveT !== undefined) { C.waveT += dt / 1.1; if (C.waveT >= 1) C.waveT = undefined; }

  // shadow follows on the floor (or on the box/toilet), shrinks when in the air
  shadow.position.set(C.pos.x, C.y + 0.008, C.pos.z);
  const sh = 1 - Math.min(0.5, (hopLift + happy) * 1.3);
  shadow.scale.setScalar(sh);
  shadow.material.opacity = sh;
}

// ---------- camera: drag to spin, pinch or wheel to zoom ----------
const cam = { yaw: 0.45, pitch: 0.55, zoom: 1, target: new THREE.Vector3(0, 0.25, 0.1), vYaw: 0 };
function fitDistance() {
  const a = camera.aspect;
  return 8.6 * Math.max(1, Math.pow(1.3 / a, 0.5));
}
function placeCamera() {
  const d = fitDistance() * cam.zoom;
  camera.position.set(
    cam.target.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d,
    cam.target.y + Math.sin(cam.pitch) * d,
    cam.target.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * d);
  camera.lookAt(cam.target);
}

const pointers = new Map();
let drag = null, pinchStart = 0, zoomStart = 1;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, t: performance.now() };
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinchStart = Math.hypot(a.x - b.x, a.y - b.y); zoomStart = cam.zoom; if (drag) drag.moved = true; }
});
canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    cam.zoom = THREE.MathUtils.clamp(zoomStart * pinchStart / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), 0.5, 1.5);
    return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) drag.moved = true;
  if (drag.moved) {
    cam.yaw -= dx * 0.008;
    cam.vYaw = -dx * 0.008;
    cam.pitch = THREE.MathUtils.clamp(cam.pitch + dy * 0.005, 0.12, 1.2);
    hideHint();
  }
  drag.x = e.clientX; drag.y = e.clientY;
});
function endPointer(e) {
  pointers.delete(e.pointerId);
  if (drag && pointers.size === 0) {
    if (!drag.moved) onTap(e.clientX, e.clientY);
    drag = null;
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.zoom = THREE.MathUtils.clamp(cam.zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.5, 1.5); }, { passive: false });

// ---------- taps ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function onTap(x, y) {
  const rect = canvas.getBoundingClientRect();
  ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  hideHint();
  const catHits = ray.intersectObject(cat.root, true);
  const fxHits = ray.intersectObjects(tapTargets, false);
  if (catHits.length && (!fxHits.length || catHits[0].distance < fxHits[0].distance)) {
    C.happyT = 0; C.waveT = 0;
    pop(heartTex, cat.root.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 3);
    return;
  }
  if (fxHits.length) { setWander(false); const k = fxHits[0].object.userData.fx; command((alive) => useFixture(k, alive)); return; }
  const p = new THREE.Vector3();
  if (ray.ray.intersectPlane(floorPlane, p)) {
    p.x = THREE.MathUtils.clamp(p.x, STAGE.xMin, STAGE.xMax);
    p.z = THREE.MathUtils.clamp(p.z, STAGE.zMin, STAGE.zMax);
    setWander(false);
    marker(p);
    command(async (alive) => { await goTo(p); });
  }
}
// a small ring where you tapped
const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.14, 24), new THREE.MeshBasicMaterial({ color: PAL.gold, transparent: true, depthWrite: false }));
ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
let ringT = 0;
function marker(p) { ring.position.set(p.x, 0.02, p.z); ring.visible = true; ringT = 0; }

// ---------- buttons ----------
const $ = (s) => document.querySelector(s);
function setWander(on) {
  C.wander = on;
  $('#wander').setAttribute('aria-pressed', on ? 'true' : 'false');
}
$('#wander').addEventListener('click', () => {
  const on = !C.wander;
  setWander(on);
  if (on) command((alive) => wanderLoop(alive)); else command(async () => {});
});
$('#sit').addEventListener('click', () => {
  setWander(false);
  command(async (alive) => { C.sitWanted = true; await wait(6); if (alive()) C.sitWanted = false; });
});
$('#litter').addEventListener('click', () => { setWander(false); command((alive) => useFixture('litter', alive)); });
$('#toilet').addEventListener('click', () => { setWander(false); command((alive) => useFixture('toilet', alive)); });
document.querySelectorAll('[data-skin]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[data-skin]').forEach((o) => o.setAttribute('aria-pressed', o === b ? 'true' : 'false'));
  setSkin(b.dataset.skin);
  C.happyT = 0;
}));
let hintHidden = false;
function hideHint() { if (!hintHidden) { hintHidden = true; $('#hint').classList.add('gone'); } }

// ---------- size + loop ----------
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // center the room in the space above the buttons, not behind them
  const dock = document.querySelector('.dock').offsetHeight * 0.85;
  camera.setViewOffset(w, h + dock, 0, dock, w, h);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

const fpsEl = $('#fps');
let frames = 0, fpsClock = 0, slow = 0;
let last = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  for (let i = waiters.length - 1; i >= 0; i--) if (clock >= waiters[i].at) { const w = waiters.splice(i, 1)[0]; w.res(); }

  updateCat(dt);

  // camera drift after a flick
  if (!drag) { cam.yaw += cam.vYaw; cam.vYaw *= Math.exp(-6 * dt); }
  // on narrow screens the room is wider than the view: drift with the cat
  if (camera.aspect < 1) {
    cam.target.x = damp(cam.target.x, C.pos.x * 0.75, 2.5, dt);
    cam.target.z = damp(cam.target.z, 0.1 + (C.pos.z - 0.5) * 0.4, 2.5, dt);
  }
  placeCamera();

  // pops rise and fade
  for (let i = pops.length - 1; i >= 0; i--) {
    const s = pops[i], age = (clock - s.userData.born) / s.userData.life;
    if (age >= 1) { scene.remove(s); s.material.dispose(); pops.splice(i, 1); continue; }
    s.position.y += dt * 0.6; s.position.x += dt * s.userData.vx;
    s.material.opacity = 1 - age * age;
    s.scale.setScalar(0.22 * (0.6 + 0.4 * Math.min(1, age * 5)));
  }
  if (ring.visible) { ringT += dt; ring.material.opacity = 1 - ringT / 0.6; ring.scale.setScalar(1 + ringT * 1.5); if (ringT > 0.6) ring.visible = false; }

  renderer.render(scene, camera);

  // frame rate readout; on slow phones drop the resolution a step
  frames++; fpsClock += dt;
  if (fpsClock >= 1) {
    const fps = Math.round(frames / fpsClock);
    fpsEl.textContent = fps + ' fps';
    if (fps < 45 && pixelRatio > 1) { if (++slow >= 2) { pixelRatio = Math.max(1, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); resize(); slow = 0; } } else slow = 0;
    frames = 0; fpsClock = 0;
  }
  requestAnimationFrame(tick);
}

// ---------- start ----------
buildStage();
setSkin('leek');
resize();
const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);
if (params.get('skin') && SKINS[params.get('skin')]) document.querySelector(`[data-skin="${params.get('skin')}"]`).click();
if (reduce || params.has('still')) setWander(false); else command((alive) => wanderLoop(alive));
window.__proto = { C, cam, SKINS, command, useFixture, setWander, get cat() { return cat; } };
requestAnimationFrame(tick);
