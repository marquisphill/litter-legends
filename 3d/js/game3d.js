// Chat le Tub 3D: draws the game in 3D. The V2 rules run as they are (menus, chats, shop, tutorial, sounds).
// Two views (Phill 2026-12-01): the Academy yard map (yard3d.js: 7 stage houses round a cobbled path, a lawn
// for kittens) and the inside of one stage room (room3d.js). This file reads the game's state every frame
// (cats, stalls, clients, dogs, litter piles, treat rushes), puts the cats on the yard's path, sends a cat into
// its stage's house when it goes to its stall, and moves each invisible V2 button over its 3D model.
import * as THREE from './vendor/three.module.min.js';
import * as Yard from './yard3d.js?v=202612050303';
import * as Map3D from './map3d.js?v=202612050303';
import * as Kit from './kitten3d.js?v=202612050303';
import * as Room from './room3d.js?v=202612050303';

/* ================= basics: renderer, materials, shape helpers ================= */
const PAL = {
  ink: '#3c2448', cream: '#fffaf3', gold: '#f2b400', gold2: '#ffd23f', coral: '#f0849a', lav: '#c9a6dd', lav2: '#a77cc0',
  pink: '#f6cdd8', pinkWall: '#f3bfd0', wallTop: '#fbe2ea', porcelain: '#ffffff', water: '#9fd3f2', litter: '#f3dca5',
  box: '#a77cc9', boxRim: '#cdb0ea', wood: '#f0c182', woodDk: '#d79e5e', leaf: '#8fcf8a', leafDk: '#5ea86a', wisteria: '#b48ae0',
};
const LINE = PAL.ink;

const yard = document.querySelector('.yard'), wrap = document.querySelector('.yardwrap');
const canvas = document.createElement('canvas');
canvas.id = 'c3d';
canvas.setAttribute('aria-hidden', 'true');
yard.prepend(canvas);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // the yard is still: its shadows are redrawn only when something in it moves
renderer.setClearColor('#e7dcef');
Yard.setYardCanvas(canvas);
const scene = Yard.yardScene;
let camera = Yard.yardCamera; // the view on screen: the yard's camera, or the room's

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
const texMat = (t, o = {}) => new THREE.MeshToonMaterial({ map: t, gradientMap: ramp, transparent: !!o.transparent, side: o.side || THREE.FrontSide });
const damp = (cur, tgt, rate, dt) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
const angleTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const rnd = (a, b) => a + Math.random() * (b - a);

/* ================= the academy's floor plan: V2's floor (x, y in %) → 3D (x, z) ================= */
const WX = 12.4;            // floor width
const ZW = -2.55;           // the back wall's base (y = 0 on the V2 floor)
const ZF = 1.45;            // where cats stop at the fence (y = walkMaxY)
const ZFENCE = 1.85;        // the paw fence
const ZSTALL = 2.5;         // the stall fixtures, in front of the fence
const ZFRONT = 3.5;         // the floor's front edge
const WALL_H = 1.55, STREET_Y = 0.72, ZCLIENT = -3.35;
const X = (x) => (x / 100 - 0.5) * WX;
function Z(y) {
  const m = typeof walkMaxY === 'number' ? walkMaxY : 70;
  if (y < 0) return ZW + y * 0.07;
  if (y <= m) return ZW + (y / m) * (ZF - ZW);
  return ZF + (Math.min(100, y) - m) / (100 - m) * (ZFRONT - 0.4 - ZF);
}
const DOOR_X = () => X(SCENE.door);

/* ================= the static scene: sky, Paris, street, courtyard wall, floor, fence ================= */
const world = new THREE.Group();
// world: everything the game moves (cats, dogs, clients, piles, the treat ring), in the old courtyard's units,
// shrunk to the yard's scale. Positions in it are yard positions / K.
const K = Yard.YARD_CAT;
world.scale.setScalar(K);
scene.add(world);
const oldSky = () => canvasTex(4, 256, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#bfdcf6'); g.addColorStop(0.55, '#e3ecfb'); g.addColorStop(1, '#f7e8f3');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
});

function buildParis() {
  const P = grp(world);
  // a row of cream Haussmann buildings with blue-grey roofs
  const houses = [[-7.4, 2.2, 3.2], [-4.9, 2.4, 2.7], [-2.4, 2.1, 3.4], [0.2, 2.6, 3.0], [2.8, 2.3, 3.3], [5.4, 2.5, 2.9], [7.9, 2.2, 3.1]];
  const winTex = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#f7ecdc'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const X0 = 14 + c * 40, Y0 = 12 + r * 40;
      x.fillStyle = '#6f86b8'; x.fillRect(X0, Y0, 20, 26); x.strokeStyle = '#3c2448'; x.lineWidth = 3; x.strokeRect(X0, Y0, 20, 26);
      x.fillStyle = '#3c2448'; x.fillRect(X0 - 3, Y0 + 26, 26, 4);
    }
  });
  houses.forEach(([x, w, h], i) => {
    const tx = winTex.clone(); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(Math.round(w / 1.1), Math.round(h / 1.1)); tx.needsUpdate = true;
    const mat = texMat(tx);
    const bg = new THREE.BoxGeometry(w, h, 1.4);
    const body = new THREE.Mesh(bg, [toon('#f2e4cf'), toon('#f2e4cf'), toon('#f2e4cf'), toon('#f2e4cf'), mat, toon('#f2e4cf')]);
    body.position.set(x, STREET_Y + h / 2, -7.2 - (i % 2) * 0.5);
    body.add(new THREE.Mesh(G.box(w, h, 1.4, 0.06), outline(LINE, 0.0012)));
    body.children[0].scale.set(0.995, 0.995, 0.99);
    P.add(body);
    const roof = part(P, gm('roof' + w, () => { const g = new THREE.CylinderGeometry(0.0001, 1, 1, 4, 1); g.rotateY(Math.PI / 4); return g; }), '#8f9fc0',
      { pos: [x, STREET_Y + h + 0.38, body.position.z], scale: [w * 0.74, 0.8, 1.05], line: LINE, lw: 0.0012 });
    part(roof, G.cyl(0.08, 0.08, 0.5, 8), '#e8a58c', { pos: [0.3, 0.45, 0], scale: [1 / (w * 0.74), 1.25, 1], line: LINE, lw: 0.0012 });
  });
  // the Eiffel Tower, far behind
  const T = grp(P, [-2.8, STREET_Y, -12]);
  const iron = '#9a8aae';
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = part(T, G.cyl(0.07, 0.16, 3.2, 6), iron, { pos: [sx * 0.62, 1.5, sz * 0.62], rot: [sz * 0.36, 0, -sx * 0.36], line: LINE, lw: 0.001 });
    leg.userData.static = true;
  }
  part(T, G.cyl(0.95, 1.05, 0.14, 4), iron, { pos: [0, 1.15, 0], rot: [0, Math.PI / 4, 0], line: LINE, lw: 0.001 });
  part(T, G.cyl(0.55, 0.62, 0.12, 4), iron, { pos: [0, 2.9, 0], rot: [0, Math.PI / 4, 0], line: LINE, lw: 0.001 });
  part(T, G.cyl(0.05, 0.32, 3.6, 4), iron, { pos: [0, 4.7, 0], rot: [0, Math.PI / 4, 0], line: LINE, lw: 0.001 });
  part(T, G.cyl(0.015, 0.03, 0.8, 4), iron, { pos: [0, 6.9, 0], line: LINE, lw: 0.001 });
  // street trees
  for (const x of [-6.2, -1.2, 3.6, 7.0]) {
    part(P, G.cyl(0.07, 0.1, 1.2, 8), '#a07050', { pos: [x, STREET_Y + 0.6, -5.4], line: LINE, lw: 0.0012 });
    for (const [dx, dy, s] of [[0, 1.45, 0.55], [0.35, 1.25, 0.42], [-0.35, 1.3, 0.4]]) part(P, G.sph(s, 14, 10), '#8cc88a', { pos: [x + dx, STREET_Y + dy, -5.4], line: LINE, lw: 0.0012 });
  }
  // the street the clients stand on
  const cob = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#e7d6e6'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d3bcd6'; x.lineWidth = 3;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { x.beginPath(); x.roundRect(c * 32 + (r % 2) * 16 + 2, r * 32 + 2, 28, 28, 6); x.stroke(); }
  }, [10, 3]);
  const st = new THREE.Mesh(new THREE.PlaneGeometry(26, 6), texMat(cob));
  st.rotation.x = -Math.PI / 2; st.position.set(0, STREET_Y, -5.6);
  P.add(st);
  part(P, G.box(26, STREET_Y, 6, 0.05), '#d9c3dc', { pos: [0, STREET_Y / 2 - 0.01, -5.6] });
  // 3D-v1: the scene now runs behind the panels, so the street and the ground go on past the academy
  const far = cob.clone(); far.wrapS = far.wrapT = THREE.RepeatWrapping; far.repeat.set(30, 3); far.needsUpdate = true;
  const st2 = new THREE.Mesh(new THREE.PlaneGeometry(80, 6), texMat(far));
  st2.rotation.x = -Math.PI / 2; st2.position.set(0, STREET_Y - 0.004, -5.6);
  P.add(st2);
  const gnd = cob.clone(); gnd.wrapS = gnd.wrapT = THREE.RepeatWrapping; gnd.repeat.set(30, 12); gnd.needsUpdate = true;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 34), texMat(gnd));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.31, 14.4);
  P.add(ground);
}

let signMat = null;
function signTexture() {
  return canvasTex(512, 220, (x, w, h) => {
    x.fillStyle = '#4b2a52'; x.beginPath(); x.roundRect(8, 8, w - 16, h - 16, 34); x.fill();
    x.lineWidth = 10; x.strokeStyle = '#f2c35a'; x.stroke();
    x.fillStyle = '#ffe8a8'; x.textAlign = 'center';
    x.font = '700 76px Fredoka, Nunito, sans-serif'; x.fillText('Chat le Tub', w / 2, 102);
    x.font = '600 38px Fredoka, Nunito, sans-serif'; x.fillText('Académie de la Propreté', w / 2, 160);
    x.fillStyle = '#f2c35a';
    for (const [cx, r] of [[w / 2, 13], [w / 2 - 20, 7], [w / 2 + 20, 7], [w / 2 - 11, 6], [w / 2 + 11, 6]]) { x.beginPath(); x.arc(cx, cx === w / 2 ? 40 : 26 + Math.abs(cx - w / 2) * 0.2, r, 0, 7); x.fill(); }
  });
}

function buildWall() {
  const W = grp(world);
  const zf = ZW - 0.18; // the wall's front face
  // main low wall, with a taller block on the left for the door and the sign
  const tile = canvasTex(256, 128, (x, w, h) => {
    x.fillStyle = PAL.pinkWall; x.fillRect(0, 0, w, h); x.strokeStyle = '#eaaabd'; x.lineWidth = 2;
    for (let r = 0; r < 4; r++) { x.beginPath(); x.moveTo(0, r * 32); x.lineTo(w, r * 32); x.stroke(); for (let c = 0; c < 4; c++) { const bx = c * 64 + (r % 2) * 32; x.beginPath(); x.moveTo(bx, r * 32); x.lineTo(bx, r * 32 + 32); x.stroke(); } }
  }, [6, 1.5]);
  const wallMat = texMat(tile);
  const leftEnd = DOOR_X() + 1.7;
  const main = new THREE.Mesh(G.box(WX + 0.4 - (leftEnd + WX / 2 + 0.2), WALL_H, 0.36, 0.05), wallMat);
  main.position.set((leftEnd + WX / 2 + 0.2) / 2, WALL_H / 2, ZW - 0.36);
  main.add(new THREE.Mesh(main.geometry, outline(LINE, 0.0014)));
  W.add(main);
  const tallH = 2.45, tallW = leftEnd + WX / 2 + 0.2;
  const tall = new THREE.Mesh(G.box(tallW, tallH, 0.42, 0.06), wallMat);
  tall.position.set(-WX / 2 - 0.2 + tallW / 2, tallH / 2, ZW - 0.36);
  tall.add(new THREE.Mesh(tall.geometry, outline(LINE, 0.0014)));
  W.add(tall);
  part(W, G.box(WX + 0.5 - tallW, 0.12, 0.46, 0.05), PAL.wallTop, { pos: [(leftEnd + WX / 2 + 0.25) / 2, WALL_H + 0.04, ZW - 0.36], line: LINE, lw: 0.0014 });
  part(W, G.box(tallW + 0.08, 0.14, 0.52, 0.05), PAL.wallTop, { pos: [-WX / 2 - 0.2 + tallW / 2, tallH + 0.05, ZW - 0.36], line: LINE, lw: 0.0014 });
  // the open door (cats walk out through it into the street)
  const dx = DOOR_X(), D = grp(W, [dx, 0, zf]);
  const arch = gm('arch', () => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(-0.5, 0.95); s.absarc(0, 0.95, 0.5, Math.PI, 0, true); s.lineTo(0.5, 0); s.closePath(); return new THREE.ShapeGeometry(s, 16); });
  part(D, arch, '#efe2d0', { pos: [0, 0, 0.005], scale: [1.22, 1.12, 1], basic: true });
  part(D, arch, '#3a2340', { pos: [0, 0, 0.012], basic: true });
  const leaf = grp(D, [0.5, 0, 0.02], [0, -1.2, 0]);
  part(leaf, G.box(0.5, 1.4, 0.06, 0.03), '#9a5f4c', { pos: [-0.25, 0.7, 0], line: LINE, lw: 0.0014 });
  part(leaf, G.box(0.36, 0.5, 0.02, 0.01), '#ffd27a', { pos: [-0.25, 1.05, 0.035], basic: true });
  part(leaf, G.sph(0.035, 8, 6), PAL.gold, { pos: [-0.44, 0.65, 0.05] });
  part(D, G.box(1.3, 0.05, 0.3, 0.02), '#efe2d0', { pos: [0, 0.025, 0.12], line: LINE, lw: 0.0014 });
  // the sign over the door
  signMat = new THREE.MeshBasicMaterial({ map: signTexture(), transparent: true });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.03), signMat);
  sign.position.set(dx + 0.05, 1.86, zf + 0.04);
  W.add(sign);
  // lanterns either side of the door
  for (const s of [-1, 1]) {
    const L = grp(W, [dx + s * 0.92, 1.18, zf + 0.12]);
    part(L, G.box(0.05, 0.05, 0.22, 0.02), '#3a2a3a', { pos: [0, 0.18, -0.08] });
    part(L, G.box(0.2, 0.28, 0.2, 0.04), '#3a2a3a', { pos: [0, 0, 0], line: LINE, lw: 0.0014 });
    part(L, G.box(0.15, 0.22, 0.21, 0.03), '#ffd88a', { basic: true });
    part(L, G.cone(0.14, 0.12, 4), '#3a2a3a', { pos: [0, 0.2, 0], rot: [0, Math.PI / 4, 0] });
  }
  // three gold arched windows
  for (const wx of [0.4, 2.2, 4.0]) {
    const F = grp(W, [wx, 0.32, zf + 0.005]);
    part(F, arch, '#f6ead8', { scale: [0.82, 0.62, 1], basic: true });
    part(F, arch, '#ffcf6a', { pos: [0, 0.03, 0.006], scale: [0.68, 0.55, 1], basic: true });
    for (const mx of [-0.11, 0.11]) part(F, G.box(0.03, 0.82, 0.01, 0.005), '#c58a3a', { pos: [mx, 0.42, 0.012], basic: true });
    part(F, G.box(0.68, 0.03, 0.01, 0.005), '#c58a3a', { pos: [0, 0.5, 0.012], basic: true });
    part(F, G.box(0.9, 0.06, 0.12, 0.02), '#f6ead8', { pos: [0, -0.02, 0.05], line: LINE, lw: 0.0014 });
  }
  // wisteria hanging over the wall top
  const wis = [[-5.9, 2.45], [-3.0, 2.45], [-1.4, WALL_H], [1.3, WALL_H], [3.1, WALL_H], [5.6, WALL_H]];
  for (const [x, y] of wis) {
    const Wg = grp(W, [x, y, zf + 0.05]);
    for (let k = 0; k < 5; k++) part(Wg, G.sph(0.12, 10, 8), PAL.leaf, { pos: [rnd(-0.4, 0.4), rnd(-0.05, 0.12), rnd(0, 0.08)], scale: [1.2, 0.8, 0.7], line: LINE, lw: 0.0012 });
    for (let k = 0; k < 4; k++) {
      const len = rnd(0.35, 0.6);
      part(Wg, G.cone(0.08, len, 8), k % 2 ? PAL.wisteria : '#cfaef0', { pos: [rnd(-0.35, 0.35), -len / 2, 0.06], rot: [Math.PI, 0, 0], line: LINE, lw: 0.0012 });
    }
  }
  // tricolor bunting with lavender bows, hung across the wall top
  const B = grp(W, [0, 0, zf + 0.25]);
  const x0 = -2.2, x1 = 2.6, yTop = 2.15;
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0, yTop, 0), new THREE.Vector3((x0 + x1) / 2, yTop - 0.55, 0.1), new THREE.Vector3(x1, yTop, 0));
  part(B, new THREE.TubeGeometry(curve, 24, 0.012, 5), '#c49a6a', { basic: true });
  const flagG = gm('flag', () => { const s = new THREE.Shape(); s.moveTo(-0.22, 0); s.lineTo(0.22, 0); s.lineTo(0.22, -0.5); s.lineTo(0, -0.38); s.lineTo(-0.22, -0.5); s.closePath(); return new THREE.ShapeGeometry(s); });
  [0.18, 0.39, 0.61, 0.82].forEach((t, i) => {
    const p = curve.getPoint(t), F = grp(B, [p.x, p.y, p.z]);
    ['#2f5bb7', '#ffffff', '#e2475b'].forEach((c, k) => {
      const m = new THREE.Mesh(flagG, new THREE.MeshToonMaterial({ color: c, gradientMap: ramp, side: THREE.DoubleSide }));
      m.scale.set(0.33, 1, 1); m.position.set((k - 1) * 0.147, 0, 0.002); F.add(m);
    });
    const o = new THREE.Mesh(flagG, outline(LINE, 0.0012)); o.material = memo('flagline', () => { const mm = outline(LINE, 0.0012).clone(); mm.side = THREE.DoubleSide; return mm; });
    F.userData.sway = i;
    B.userData.flags = (B.userData.flags || []).concat(F);
  });
  for (const x of [x0, x1]) {
    const bow = grp(B, [x, yTop + 0.02, 0.04]);
    for (const s of [-1, 1]) part(bow, G.sph(0.15, 12, 8), '#c9a6ec', { pos: [s * 0.16, 0, 0], scale: [1.2, 0.8, 0.5], line: LINE, lw: 0.0014 });
    part(bow, G.sph(0.07, 10, 8), '#b48ae0', { line: LINE, lw: 0.0014 });
    for (const s of [-1, 1]) part(bow, G.box(0.07, 0.3, 0.03, 0.015), '#c9a6ec', { pos: [s * 0.07, -0.2, 0], rot: [0, 0, s * 0.3], line: LINE, lw: 0.0014 });
  }
  W.userData.bunting = B;
  return W;
}

let floorMesh = null;
function buildFloor() {
  const tile = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#f8d3dc'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#f4c7d2'; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128);
    x.strokeStyle = '#e7adbe'; x.lineWidth = 4; x.strokeRect(0, 0, 128, 128); x.strokeRect(128, 128, 128, 128); x.strokeRect(128, 0, 128, 128); x.strokeRect(0, 128, 128, 128);
    x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(30, 30, 8, 0, 7); x.fill(); x.beginPath(); x.arc(158, 158, 8, 0, 7); x.fill();
  }, [7, 3.5]);
  const depth = ZFRONT - ZW + 0.2;
  part(world, G.box(WX + 0.5, 0.3, depth + 0.1, 0.12), '#f6e6ee', { pos: [0, -0.15, (ZFRONT + ZW) / 2 - 0.05], line: LINE, lw: 0.0014 });
  floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(WX + 0.3, depth), texMat(tile));
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, 0.003, (ZFRONT + ZW) / 2 - 0.1);
  world.add(floorMesh);
}

// the paw fence in front of the stalls (cats hop over it onto their box)
function buildFence() {
  const F = grp(world, [0, 0, ZFENCE]);
  const n = 8, span = WX + 0.2, step = span / n, H = 0.55;
  const pawTex = canvasTex(64, 64, (x) => {
    x.fillStyle = '#f2c35a'; x.strokeStyle = '#3c2448'; x.lineWidth = 3;
    x.beginPath(); x.ellipse(32, 40, 13, 10, 0, 0, 7); x.fill(); x.stroke();
    for (const [cx, cy] of [[16, 26], [26, 18], [38, 18], [48, 26]]) { x.beginPath(); x.ellipse(cx, cy, 5.5, 6.5, 0, 0, 7); x.fill(); x.stroke(); }
  });
  const pawMat = new THREE.MeshBasicMaterial({ map: pawTex, transparent: true });
  for (let i = 0; i <= n; i++) {
    const x = -span / 2 + i * step;
    part(F, G.cyl(0.06, 0.07, H + 0.08, 12), PAL.gold2, { pos: [x, (H + 0.08) / 2, 0], line: LINE, lw: 0.0014 });
    part(F, G.sph(0.09, 12, 10), PAL.gold2, { pos: [x, H + 0.14, 0], line: LINE, lw: 0.0014 });
    if (i === n) continue;
    const cx = x + step / 2;
    part(F, G.box(step - 0.12, H - 0.08, 0.05, 0.02), '#c3a1e0', { pos: [cx, (H - 0.08) / 2 + 0.03, 0], line: LINE, lw: 0.0014 });
    for (let k = 1; k < 6; k++) part(F, G.box(0.015, H - 0.22, 0.01, 0.005), '#a985cc', { pos: [cx - (step - 0.12) / 2 + k * (step - 0.12) / 6, 0.26, 0.03], basic: true });
    part(F, G.box(step - 0.1, 0.06, 0.08, 0.03), '#f6d27a', { pos: [cx, H - 0.03, 0.01], line: LINE, lw: 0.0014 });
    const arc = part(F, G.tor(0.3, 0.035, Math.PI, 16), '#f6d27a', { pos: [cx, H - 0.05, 0.01], scale: [1.6, 0.5, 1], line: LINE, lw: 0.0014 });
    arc.userData.x = 1;
    const paw = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), pawMat);
    paw.position.set(cx, H + 0.03, 0.05);
    F.add(paw);
  }
}

/* ================= academy furniture (V2's ACADEMY list, placed where V2's cats walk around it) ================= */
const furn = new Map();
function buildFurniture(kind) {
  const R = new THREE.Group();
  if (kind === 'cattree') {
    part(R, G.box(1.15, 0.22, 0.8, 0.08), '#b48ad6', { pos: [0, 0.11, 0], line: LINE });
    const rope = (x, y0, y1) => { part(R, G.cyl(0.09, 0.09, y1 - y0, 12), '#ead2a4', { pos: [x, (y0 + y1) / 2, 0], line: LINE }); for (let y = y0 + 0.1; y < y1; y += 0.12) part(R, G.tor(0.093, 0.012, Math.PI * 2, 14), '#d8b880', { pos: [x, y, 0], rot: [Math.PI / 2, 0, 0], basic: true }); };
    rope(-0.32, 0.2, 1.0); rope(0.3, 0.2, 1.65);
    part(R, G.cyl(0.36, 0.36, 0.08, 20), '#f2a8d4', { pos: [-0.32, 1.02, 0.05], line: LINE });
    part(R, G.cyl(0.3, 0.3, 0.08, 20), '#f2a8d4', { pos: [0.3, 1.67, 0], line: LINE });
    part(R, G.tor(0.26, 0.05, Math.PI * 2, 18), '#e48cc0', { pos: [0.3, 1.74, 0], rot: [Math.PI / 2, 0, 0], line: LINE });
    part(R, G.box(0.62, 0.5, 0.55, 0.08), '#e9cfa0', { pos: [0.22, 0.48, 0.05], line: LINE });
    part(R, G.cyl(0.15, 0.15, 0.02, 18), '#4a2c50', { pos: [0.22, 0.46, 0.33], rot: [Math.PI / 2, 0, 0], basic: true });
    part(R, G.sph(0.08, 10, 8), '#f0849a', { pos: [-0.55, 0.82, 0.12], line: LINE });
    part(R, G.cyl(0.006, 0.006, 0.22, 4), LINE, { pos: [-0.55, 0.93, 0.12], basic: true });
  } else if (kind === 'rug') {
    const t = canvasTex(256, 160, (x, w, h) => {
      x.fillStyle = '#d8c2f0'; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 26); x.fill(); x.lineWidth = 6; x.strokeStyle = '#3c2448'; x.stroke();
      x.setLineDash([10, 8]); x.lineWidth = 4; x.strokeStyle = '#fff'; x.beginPath(); x.roundRect(18, 18, w - 36, h - 36, 18); x.stroke(); x.setLineDash([]);
      x.fillStyle = '#b593e0';
      for (const [cx, cy, s] of [[70, 60, 1], [130, 100, 1.1], [190, 58, 0.9], [100, 120, 0.7], [170, 118, 0.7]]) {
        x.beginPath(); x.ellipse(cx, cy + 6 * s, 11 * s, 9 * s, 0, 0, 7); x.fill();
        for (const [dx, dy] of [[-12, -6], [-5, -13], [5, -13], [12, -6]]) { x.beginPath(); x.ellipse(cx + dx * s, cy + dy * s, 4 * s, 5 * s, 0, 0, 7); x.fill(); }
      }
    });
    const m = new THREE.Mesh(G.box(2.5, 0.04, 1.6, 0.02), texMat(t));
    m.position.y = 0.02; R.add(m);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(2.48, 1.58), texMat(t));
    top.rotation.x = -Math.PI / 2; top.position.y = 0.042; R.add(top);
  } else if (kind === 'cushion') {
    part(R, G.box(0.95, 0.22, 0.8, 0.11), '#f39cbd', { pos: [0, 0.12, 0], line: LINE });
    part(R, G.box(0.75, 0.05, 0.6, 0.025), '#f8bcd2', { pos: [0, 0.23, 0] });
    for (const [x, z] of [[-0.2, -0.15], [0.2, -0.15], [-0.2, 0.15], [0.2, 0.15], [0, 0]]) part(R, G.sph(0.03, 8, 6), '#ffffff', { pos: [x, 0.255, z], scale: [1, 0.5, 1] });
  } else if (kind === 'catbed') {
    part(R, G.tor(0.48, 0.16, Math.PI * 2, 24), '#b58ae0', { pos: [0, 0.16, 0], rot: [Math.PI / 2, 0, 0], scale: [1.15, 1, 1], line: LINE });
    part(R, G.cyl(0.5, 0.52, 0.12, 24), '#f6ecd6', { pos: [0, 0.07, 0], scale: [1.12, 1, 0.95], line: LINE });
    for (let k = 0; k < 5; k++) part(R, G.sph(0.05, 8, 6), '#e6d7b4', { pos: [Math.cos(k * 1.3) * 0.25, 0.13, Math.sin(k * 1.3) * 0.2], scale: [1, 0.4, 1] });
  } else {
    // potted plants
    part(R, G.cyl(0.2, 0.15, 0.32, 16), '#e48b5f', { pos: [0, 0.16, 0], line: LINE });
    part(R, G.cyl(0.22, 0.22, 0.06, 16), '#ef9e72', { pos: [0, 0.33, 0], line: LINE });
    if (kind === 'pot_flower') {
      for (let k = 0; k < 6; k++) part(R, G.sph(0.11, 10, 8), PAL.leaf, { pos: [Math.cos(k) * 0.14, 0.45 + (k % 2) * 0.06, Math.sin(k) * 0.12], line: LINE, lw: 0.0014 });
      for (let k = 0; k < 6; k++) part(R, G.sph(0.08, 10, 8), k % 2 ? '#b07ae0' : '#d2a8f2', { pos: [Math.cos(k * 1.1) * 0.15, 0.58 + (k % 3) * 0.05, Math.sin(k * 1.1) * 0.12], line: LINE, lw: 0.0014 });
    } else {
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * Math.PI * 2;
        part(R, G.sph(0.09, 10, 8), k % 2 ? PAL.leaf : PAL.leafDk, { pos: [Math.cos(a) * 0.12, 0.55, Math.sin(a) * 0.1], rot: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6], scale: [0.7, 2.2, 0.5], line: LINE, lw: 0.0014 });
      }
    }
  }
  return R;
}
function placeFurniture() {
  const m = sceneM(), fy = (v) => (m.base + v * m.H - m.top) / m.fh * 100;
  const fw = { cattree: 16, rug: 30, cushion: 10, catbed: 13, pot_flower: 5, pot_leaf: 5 };
  ACADEMY.forEach((f) => {
    let o = furn.get(f.img);
    if (!o) { o = buildFurniture(f.img); furn.set(f.img, o); world.add(o); }
    const cx = f.foot ? f.foot.x + f.foot.w / 2 : f.x + (fw[f.img] || 10) / 2;
    const cy = f.foot ? fy(f.foot.top + f.foot.h / 2) : fy(f.top + f.h / 2);
    o.position.set(X(cx), 0, Math.max(ZW + 0.4, Math.min(ZF - 0.3, Z(cy))));
  });
}

/* ================= stalls: every training stage as a 3D fixture ================= */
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
function stinkLines(parent, at) {
  const S2 = grp(parent, at);
  S2.userData.stink = true;
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(new THREE.Vector3(Math.sin(k / 12 * Math.PI * 2) * 0.05, k / 12 * 0.42, 0));
  const g = gm('stink', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.016, 5));
  [-0.15, 0, 0.15].forEach((x, k) => { const m = part(S2, g, '#9db35a', { pos: [x, 0, 0], basic: true }); m.userData.k = k; });
  return S2;
}
const stalls = { key: '', group: null, seats: [], litter: [], boxes: [] };
const STAGE_SEAT = (st) => st === 0 ? [0, 0.22, 0.02] : st === 1 ? [0, 0.52, 0.02] : st === 2 ? [-0.48, 0.8, 0.02] : st === 3 ? [0, 0.79, 0.04] : [0, 0.7, 0.05];
function stallKey() {
  if (typeof S === 'undefined' || !S) return '';
  const n = stallCap();
  return n + '|' + Array.from({ length: n }, (_, i) => {
    const sl = S.slots[i]; if (!sl) return 'L';
    const c = sl.cat, dirty = (sl.uses || 0) >= LITTER.dirtyAfter;
    return [c ? c.stage : '-', c && c.blocked ? 'B' : '', dirty ? 'D' : '', sl.uses || 0, c ? c.color : ''].join(',');
  }).join(';') + '|' + geo3().left.join(',');
}
const geo3 = () => geo();
function buildStalls() {
  const key = stallKey();
  if (key === stalls.key) return;
  stalls.key = key;
  if (stalls.group) { world.remove(stalls.group); }
  const Gp = stalls.group = grp(world);
  stalls.seats = []; stalls.litter = []; stalls.centers = [];
  const g = geo3(), n = stallCap(), w = g.w / 100 * WX;
  for (let i = 0; i < n; i++) {
    const cx = X(g.left[i] + g.w / 2), sl = S.slots[i], c = sl && sl.cat, st = c ? c.stage : 0;
    const P = grp(Gp, [cx, 0, ZSTALL]);
    const sc = Math.min(1, w / 2.05);
    P.scale.setScalar(sc);
    stalls.centers.push({ x: cx, w });
    const kind = ['box_paw', 'box', 'box2'][i % 3], dirty = sl && (sl.uses || 0) >= LITTER.dirtyAfter;
    // a soft shadow tile under the stall
    part(P, G.box(1.9, 0.02, 1.15, 0.01), '#efc3d0', { pos: [0, 0.012, 0] });
    let seat = null, lit = null;
    if (!sl) {
      litterBox(P, [0, 0, 0], 1, 'box2', false, true);
      const L = grp(P, [0, 0.42, 0.45]);
      part(L, G.tor(0.12, 0.035, Math.PI, 14), '#f3c85a', { pos: [0, 0.14, 0], line: LINE, lw: 0.0016 });
      part(L, G.box(0.34, 0.28, 0.12, 0.05), '#f3c85a', { line: LINE, lw: 0.0016 });
      part(L, G.sph(0.035, 8, 6), LINE, { pos: [0, 0.02, 0.06], basic: true });
      part(L, G.box(0.025, 0.08, 0.01, 0.005), LINE, { pos: [0, -0.04, 0.062], basic: true });
    } else if (c && c.blocked) {
      toilet(P, [0, 0, -0.05], 'down');
      lit = [0.45, 0.4, 0.15];
    } else if (st === 0) { litterBox(P, [0, 0, 0], 1, kind, dirty); lit = [0, 0.24, 0]; }
    else if (st === 1) { stool(P, [0, 0, 0], 0.3); litterBox(P, [0, 0.3, 0], 1, kind, dirty); lit = [0, 0.54, 0]; }
    else if (st === 2) { toilet(P, [0.42, 0, -0.08]); stool(P, [-0.48, 0, 0], 0.58, 0.75, 0.55); litterBox(P, [-0.48, 0.58, 0], 0.72, kind, dirty); lit = [-0.48, 0.74, 0]; }
    else if (st === 3) { toilet(P, [0, 0, -0.05]); litterBox(P, [0, 0.6, 0.04], 0.68, kind, dirty); lit = [0, 0.76, 0.04]; }
    else { toilet(P, [0, 0, -0.05]); trainingSeat(P, [0, 0.6, 0.0], [0, 0.07, 0.14][st - 4]); lit = [0, 0.69, 0.04]; if (dirty) for (const [x, z] of [[-0.12, 0.05], [0.12, -0.04]]) part(P, G.sph(0.05, 10, 8), '#8a6040', { pos: [x, 0.7, z], scale: [1, 0.7, 1], line: LINE, lw: 0.0016 }); }
    if (sl && c && !c.blocked) seat = STAGE_SEAT(st);
    if (dirty && lit) stinkLines(P, [lit[0], lit[1] + 0.08, lit[2]]);
    // litter pips (one per visit since it was changed) and the cat's colour tag on a little plaque on the fence
    if (sl) {
      const pl = grp(P, [0, 0.27, ZFENCE - ZSTALL + 0.06]);
      const N = LITTER.dirtyAfter, pw = 0.16 + N * 0.12;
      part(pl, G.box(pw, 0.16, 0.03, 0.03), PAL.cream, { line: LINE, lw: 0.0016 });
      const uses = sl.uses || 0;
      for (let k = 0; k < N; k++) part(pl, G.cyl(0.04, 0.04, 0.02, 12), k < uses ? (dirty ? '#9a6a3a' : '#7cc49a') : '#e6dbe8', { pos: [-pw / 2 + 0.14 + k * 0.12, 0, 0.02], rot: [Math.PI / 2, 0, 0], basic: true });
      if (c) part(pl, G.sph(0.06, 10, 8), c.color || '#f0849a', { pos: [-pw / 2 - 0.06, 0, 0.02], line: LINE, lw: 0.0016 });
    }
    const toWorld = (v) => v && new THREE.Vector3(cx + v[0] * sc, v[1] * sc, ZSTALL + v[2] * sc);
    stalls.seats.push(toWorld(seat));
    stalls.litter.push(toWorld(lit));
  }
}

/* ================= cats: Phill's characters built from simple shapes ================= */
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

const shadowTex = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(60,36,72,0.36)'); g.addColorStop(1, 'rgba(60,36,72,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
const shadowGeo = new THREE.PlaneGeometry(1, 1);
function makeShadow(s) { const m = new THREE.Mesh(shadowGeo, shadowMat); m.rotation.x = -Math.PI / 2; m.scale.set(s, s, 1); m.renderOrder = 1; world.add(m); return m; }
const ringMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
const selRingMat = ringMat('#f2b400', 0.95), twinRingMat = ringMat('#ff6f8a', 0.55);
const zzzTex = canvasTex(128, 64, (x) => { x.font = '700 40px Fredoka, sans-serif'; x.lineWidth = 6; x.strokeStyle = '#fffaf3'; x.fillStyle = '#6b55b0'; x.strokeText('z', 18, 52); x.fillText('z', 18, 52); x.font = '700 30px Fredoka, sans-serif'; x.strokeText('z', 56, 36); x.fillText('z', 56, 36); x.font = '700 22px Fredoka, sans-serif'; x.strokeText('z', 88, 22); x.fillText('z', 88, 22); });
function makeZzz() { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zzzTex, transparent: true, depthWrite: false })); s.scale.set(0.5, 0.25, 1); return s; }

// Each character moves in its own way (Phill 2026-12-02: no walking in step or mirroring): its own walking pace, stride
// rate, idle sway clock, tail rhythm and a lane of its own across the path. Ranges in MOVE_RANDOM (Claude's picks).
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
function newAgent(look, key) {
  const rig = buildCat(look);
  world.add(rig.root);
  const a = { rig, key, pos: new THREE.Vector3(), y: 0, yaw: 0, wWalk: 0, wSit: 0, wUse: 0, wTense: 0, wSleep: 0, walkPhase: 0, tailClock: 0,
    blinkAt: rnd(1, 4), blinkT: -1, earAt: rnd(2, 5), earT: -1, hop: null, onBox: false, seen: false, prev: null, spin: 0, shake: 0 };
  quirks(a);
  a.shadow = makeShadow(0.95);
  a.sel = new THREE.Mesh(G.tor(0.42, 0.035, Math.PI * 2, 32), selRingMat); a.sel.rotation.x = -Math.PI / 2; a.sel.visible = false; world.add(a.sel);
  a.twin = new THREE.Mesh(gm('disc', () => new THREE.CircleGeometry(0.55, 28)), twinRingMat); a.twin.rotation.x = -Math.PI / 2; a.twin.visible = false; world.add(a.twin);
  a.zzz = makeZzz(); a.zzz.visible = false; world.add(a.zzz);
  return a;
}
function dropAgent(a) { world.remove(a.rig.root); world.remove(a.shadow); world.remove(a.sel); world.remove(a.twin); world.remove(a.zzz); }

// pose a cat rig from weights (walk, sit, use the box, tense, sleep) plus hop/spin/shake extras
// Phill (2026-12-02): yard tails must always show. Turns a yard cat's tail out to the side the camera can see (YARD_TAIL.lean).
function leanTail(a, dt) {
  if (camera !== Yard.yardCamera) { a.tailLean = damp(a.tailLean || 0, 0, 4, dt); return; }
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

/* ================= dynamic things: cats, dogs, clients, litter piles, the treat ring ================= */
const agents = new Map(), dogAgents = new Map(), clients3 = new Map(), piles3 = [];
let treatRing = null;
function treatRingMesh() {
  const g = grp(world);
  const dash = G.box(0.22, 0.03, 0.06, 0.02);
  for (let k = 0; k < 18; k++) { const m = part(g, dash, PAL.gold2, { line: LINE, lw: 0.0014 }); const a = (k / 18) * Math.PI * 2; m.position.set(Math.cos(a), 0.03, Math.sin(a)); m.rotation.y = -a + Math.PI / 2; }
  const fish = grp(g, [0, 0.25, 0]);
  part(fish, G.sph(0.14, 12, 8), '#ff9f6a', { scale: [1.4, 0.8, 0.5], line: LINE });
  part(fish, G.cone(0.1, 0.16, 3), '#ff9f6a', { pos: [-0.24, 0, 0], rot: [0, 0, Math.PI / 2], scale: [1, 1, 0.4], line: LINE });
  g.userData.fish = fish;
  return g;
}
function pileMesh() {
  const g = grp(world);
  g.scale.setScalar(1.7);
  part(g, G.sph(0.32, 14, 8), '#f2dfae', { pos: [0, 0.02, 0], scale: [1, 0.22, 0.6], line: LINE });
  for (const [x, z, s] of [[-0.12, 0.02, 1], [0.08, -0.06, 0.9], [0.18, 0.06, 0.8], [-0.02, 0.1, 0.7]]) part(g, G.sph(0.04 * s, 8, 6), '#c9a96a', { pos: [x, 0.08, z], scale: [1, 0.6, 1] });
  for (const [x, z] of [[-0.42, 0.08], [0.44, -0.04], [0.3, 0.2]]) part(g, G.sph(0.035, 8, 6), '#f2dfae', { pos: [x, 0.02, z], scale: [1, 0.6, 1], line: LINE, lw: 0.0014 });
  return g;
}

/* ================= the yard's cobbled path: where the game's cats walk (Phill: adult cats stay on the cobbles) ================= */
// The new map (Phill 2026-12-04: "Yes, swap it in", map3d.js): the cobbles branch, so the cats walk one long walkway laid along
// them (map3d's WAY): from past house 6 round the east side to the front, out the entry's east lane to just inside the main gate,
// back up its west lane, round the west side and the back loop to the exit. Two stretches are walked both ways (the entry's two
// lanes, and the bit past house 6): a cat may hop across there (wayStep) to take the short way. It's drawn sliding over smoothly.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const PLEN = Map3D.WAY.L;
// s: 0..1 along the walkway; o: -1..1 across it (+ = the houses' side at each door)
const pathXZ = Map3D.wayXZ;
// where each house's door spur meets the walkway
const HOUSE_S = Map3D.WAY.houseS.slice();
// the shortest way from s to ts: straight along, or across one of the two shared stretches (a hop costs WAY_HOP yard units, so
// straight wins a tie). Returns { s: where to head now } or { jump: the other lane's s }.
const WAY_HOP = 0.3;
const PORTALS = Map3D.WAY.portals.flatMap((p) => { // both ways round: from [a0, a1] to [b0, b1] (rev: the b side runs backward)
  const fw = (s) => p.b0 + (p.rev ? (p.a1 - s) : (s - p.a0)) / (p.a1 - p.a0) * (p.b1 - p.b0);
  const bw = (s) => p.a0 + (p.rev ? (p.b1 - s) : (s - p.b0)) / (p.b1 - p.b0) * (p.a1 - p.a0);
  return [{ lo: p.a0, hi: p.a1, map: fw, inv: bw, lo2: p.b0, hi2: p.b1 }, { lo: p.b0, hi: p.b1, map: bw, inv: fw, lo2: p.a0, hi2: p.a1 }];
});
function wayStep(s, ts) {
  let best = Math.abs(ts - s) * PLEN, go = { s: ts };
  for (const P of PORTALS) {
    const tIn = clamp(P.inv(clamp(ts, P.lo2, P.hi2)), P.lo, P.hi); // the hop-on point that lands right by the target
    const on = s >= P.lo && s <= P.hi; // already on the shared stretch: it steps straight across (never back along it first)
    for (const x of on ? [s] : [P.lo, P.hi, tIn]) {
      const c = (Math.abs(x - s) + Math.abs(P.map(x) - ts)) * PLEN + WAY_HOP;
      if (c < best - 1e-6) { best = c; go = Math.abs(x - s) * PLEN < 0.05 ? { jump: P.map(x), lo: P.lo2, hi: P.hi2 } : { s: x }; }
    }
  }
  return go;
}
// hop a walker across to the other lane: same spot on the ground (as near as the lanes allow); the rest is drawn easing away
function wayJump(a, j) {
  const [x0, z0] = pathXZ(a.s, a.o), q = Map3D.wayNearest(x0, z0, Math.max(0, j.lo - 0.002), Math.min(1, j.hi + 0.002));
  a.s = q.s; a.o = clamp(q.o, -0.95, 0.95);
  const [x1, z1] = pathXZ(a.s, a.o);
  a.jx = (a.jx || 0) + x0 - x1; a.jz = (a.jz || 0) + z0 - z1;
}
// where a walker is drawn: its walkway spot plus what's left of a hop's slide (eased away; called once a frame per walker)
function drawXZ(a, dt) {
  let [x, z] = pathXZ(a.s, a.o);
  if (a.jx || a.jz) { const k = Math.exp(-7 * dt); a.jx *= k; a.jz *= k; if (Math.hypot(a.jx, a.jz) < 0.003) a.jx = a.jz = 0; x += a.jx; z += a.jz; }
  return [x, z];
}
// the V2 floor (x, y in %) laid along the path: x runs from house 1 round to house 7, y across the cobbles
function v2ToPath(x, y) {
  const m = typeof walkMaxY === 'number' ? walkMaxY : 70;
  return { s: clamp((x - 3) / 94, 0, 1), o: clamp(1 - 2 * (y / m), -1, 1) };
}
const toLocal = (x, z, y = 0) => new THREE.Vector3(x / K, y / K, z / K);
// the ground's height in world units at yard (x, z): on top of the cobbles, curbs, doorsteps, gate slab (Phill 2026-12-02: cats sank into the cobbles)
const groundL = (x, z) => Yard.groundY(x, z) / K;
// an agent's feet height, eased so a step up onto a curb or doorstep isn't a jump
function settle(a, x, z, dt) { const g = groundL(x, z); a.gy = a.gy == null ? g : damp(a.gy, g, 18, dt); return a.gy; }
function floorPos(x, y) { const q = v2ToPath(x, y), [px, pz] = pathXZ(q.s, q.o); return toLocal(px, pz, Yard.groundY(px, pz)); }
const WALK = 1.25;
const DOOR_SEC = 1.9; // at least this many seconds to walk from the path through a house door (Claude's pick) // WALK: yard units a second a cat walks on the path (Claude's pick; the V2 floor maps onto a much longer path)
// the way in to each house on the new map: from the walkway up the house's own cobbled spur to the doorstep, then on through the
// doorway (where the wall hides the cat). DOOR_T[n]: seconds for the whole walk in, at a stroll (90% of WALK; Claude's pick)
const DOOR_WALK = [null], DOOR_T = [0];
for (let n = 1; n <= 7; n++) {
  const sp = Map3D.STRANDS.find((q) => q.id === 'door' + n), pts = [];
  for (let i = sp.n; i >= 0; i--) pts.push([sp.xs[i], sp.zs[i]]);
  const inn = Map3D.doorPoint(n, -0.75); pts.push([inn.x, inn.z]);
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  DOOR_WALK[n] = { pts, cum, L: cum[cum.length - 1] };
  DOOR_T[n] = Math.max(DOOR_SEC, (DOOR_WALK[n].L + 0.8) / (WALK * 0.9));
}
// a cat e (0..1) of the way in to house n, starting from (px, pz) on the walkway
function doorWalk(n, px, pz, e) {
  const D = DOOR_WALK[n], d0 = Math.hypot(D.pts[0][0] - px, D.pts[0][1] - pz), want = e * (d0 + D.L);
  if (want <= d0) { const u = d0 > 1e-6 ? want / d0 : 1; return [px + (D.pts[0][0] - px) * u, pz + (D.pts[0][1] - pz) * u]; }
  const w = want - d0; let i = 1; while (i < D.cum.length - 1 && D.cum[i] < w) i++;
  const u = Math.min(1, (w - D.cum[i - 1]) / Math.max(1e-6, D.cum[i] - D.cum[i - 1])), [ax, az] = D.pts[i - 1], [bx, bz] = D.pts[i];
  return [ax + (bx - ax) * u, az + (bz - az) * u];
}
// Solid bodies (Phill 2026-12-03: "they should be solid not like ghosts"): every cat, dog and attendant on the path is a round
// body (radius in yard units) and never walks through another one. After its step, a walker that overlaps another is pushed back
// out (at most SOLID.push yard units a second, so it shuffles rather than jumps); one that bumps into somebody in its way steps
// aside (SOLID.dodge, across the path) to go round them, then drifts back into its own lane. Kittens on the lawn do the same
// among themselves; the giant is solid too and walkers get out of its way. Numbers are Claude's picks.
const SOLID = { cat: 0.25, kitten: 0.2, push: 5, dodge: 1.6, dodgeMax: 1.4, dodgeBack: 0.8, stuck: 1.5, doorSide: 0.35, flip: 0.7 };
let solidUid = 0;
function pathJ(s, o) { // how a step in s and in o moves a walker on the ground (yard units): along and across the path
  const e = 1e-3, sc = clamp(s, e, 1 - e), oc = clamp(o, -1 + e, 1 - e);
  const [x1, z1] = pathXZ(sc + e, o), [x0, z0] = pathXZ(sc - e, o), [x3, z3] = pathXZ(s, oc + e), [x2, z2] = pathXZ(s, oc - e);
  return { sx: (x1 - x0) / (2 * e), sz: (z1 - z0) / (2 * e), ox: (x3 - x2) / (2 * e), oz: (z3 - z2) / (2 * e) };
}
// everybody solid on the path this frame, as { a, x, z, r }; the giant (off the path) too
function solidBodies(me) {
  const out = [], add = (b) => { if (b !== me && b.solid && fin(b.s) && fin(b.o)) { const [x, z] = pathXZ(b.s, b.o); out.push({ a: b, x, z, r: b.rad || SOLID.cat }); } };
  agents.forEach(add); dogAgents.forEach(add); attAgents.forEach(add);
  if (giantA) out.push({ a: giantA.a, x: giantA.x, z: giantA.z, r: SOLID.cat * GIANT.size });
  return out;
}
// push a walker on the path out of anybody it overlaps; returns the side to step to (+1 / -1 across the path) when someone is
// in its way as it walks (rem = how far it still has to go along the path, yard units, + or -), else 0. Somebody standing on
// the very spot it's heading for isn't in its way: it just waits beside them.
function solidPush(a, rem, dt) {
  const dir = Math.sign(rem);
  const ra = a.rad || SOLID.cat, [ax, az] = pathXZ(a.s, a.o), J = pathJ(a.s, a.o);
  const tl = Math.hypot(J.sx, J.sz) || 1, ol = Math.hypot(J.ox, J.oz) || 1;
  let px = 0, pz = 0, side = 0;
  for (const b of solidBodies(a)) {
    let dx = ax - b.x, dz = az - b.z, d = Math.hypot(dx, dz);
    const need = ra + b.r;
    if (d >= need) continue;
    if (d < 1e-5) { const k = (a.uid || 0) > (b.a.uid || 0) ? 1 : -1; dx = (J.ox / ol + J.sx / tl) * k; dz = (J.oz / ol + J.sz / tl) * k; d = Math.hypot(dx, dz); } // right on top: apart, on a slant
    const nx = dx / d, nz = dz / d;
    px += nx * (need - d); pz += nz * (need - d);
    const ahead = -(nx * J.sx + nz * J.sz) / tl * dir; // 1 = straight ahead of it
    if (dir && !side && ahead > 0.3 && Math.abs(rem) > ahead * d + 0.75 * need) { // they're in its way: go round on the side it's already on
      const across = (nx * J.ox + nz * J.oz) / ol;
      side = Math.abs(across) > 0.15 ? Math.sign(across) : Math.abs(a.o) > 0.5 ? -Math.sign(a.o) : ((a.uid || 0) % 2 ? 1 : -1);
      if (a.o > 0.85 && side > 0) side = -1; else if (a.o < -0.85 && side < 0) side = 1; // no room past the edge
    }
  }
  if (!px && !pz) return 0;
  const L = Math.hypot(px, pz), cap = SOLID.push * dt;
  if (L > cap) { px *= cap / L; pz *= cap / L; }
  const det = J.sx * J.oz - J.ox * J.sz;
  if (Math.abs(det) > 1e-6) {
    let ds = (px * J.oz - J.ox * pz) / det, o2 = a.o + (J.sx * pz - px * J.sz) / det;
    const lo = a.oMin == null ? -1 : a.oMin; // cats waiting at a door keep to the houses' side, so the rest can get by
    if (o2 > 1 || o2 < lo) { // squeezed against the path's edge: the rest of the push goes along the path instead
      const lost = (o2 > 1 ? o2 - 1 : lo - o2) * ol / tl, k = Math.abs(ds) > 1e-7 ? Math.sign(ds) : ((a.uid || 0) % 2 ? 1 : -1);
      ds += k * lost; o2 = clamp(o2, lo, 1);
    }
    a.s = clamp(a.s + ds, 0, 1); a.o = o2;
  }
  return side;
}
// move an agent's (s, o) toward a target along the path, never across the lawn, never through anybody
// Standing cats don't slide (Phill 2026-12-03): fix / done / rate = how far off its lane (share of the path's half width) a
// standing cat may be before it steps over, how close counts as there, how fast it steps. A cat that is moved while it stands
// (stepping over, or nudged by a passer-by) is drawn taking steps: speed / full = yard units a second where its feet start / are
// fully walking. All Claude's picks.
const SLIDE = { fix: 0.12, done: 0.015, rate: 4, speed: 0.03, full: 0.2 };
const stepW = (a, moving, dx, dz, dt) => (moving ? 1 : clamp((Math.hypot(dx, dz) * K / Math.max(dt, 1e-3) - SLIDE.speed) / (SLIDE.full - SLIDE.speed), 0, 1));
function stepPath(a, ts, to, speed, dt) {
  speed *= a.pace || 1; // its own walking pace
  let way = wayStep(a.s, ts); // the short way there (across a shared stretch if that's shorter: hop over first)
  if (way.jump != null) { wayJump(a, way); way = wayStep(a.s, ts); if (way.jump != null) way = { s: ts }; }
  const [x0, z0] = pathXZ(a.s, a.o), goal = way.s;
  const ds = goal - a.s, max = speed * dt / PLEN, wants = Math.abs(ds) > max * 0.25 || Math.abs(ts - goal) * PLEN > 0.05;
  const press = a.stuckT > 0.3 && Math.abs(ts - a.s) * PLEN < 1.2 && goal === ts ? 0.2 : 1; // held up right by its spot: it stops shoving the cats already there
  a.s += clamp(ds, -max * press, max * press);
  // across the path: a walker eases into its lane as it goes. Phill (2026-12-03): standing cats slid. A cat standing still no
  // longer creeps sideways after its lane: it waits until it is SLIDE.fix off, then steps over in one go (and is drawn stepping).
  const oGoal = clamp(to + (a.dodge || 0), -0.95, 0.95), oOff = Math.abs(oGoal - a.o);
  if (wants || a.oFix || oOff > SLIDE.fix) { a.oFix = !wants && oOff > SLIDE.done; a.o = damp(a.o, oGoal, a.oFix ? SLIDE.rate : 2.5, dt); }
  const side = solidPush(a, wants ? (goal - a.s) * PLEN + Math.sign(goal - a.s) * Math.abs(ts - goal) * PLEN : 0, dt); solidPush(a, 0, dt); // a second pass settles a squeeze between several
  if (side) {
    if (!a.dodgeDir) { a.dodgeDir = side; a.flipT = 0; }
    else if ((a.dodgeDir > 0 ? a.o > 0.88 : a.o < (a.oMin == null ? -1 : a.oMin) + 0.12) && (a.flipT = (a.flipT || 0) + dt) > SOLID.flip) { a.dodgeDir = -a.dodgeDir; a.flipT = 0; } // no way round on this side: try the other
    a.dodge = clamp((a.dodge || 0) + a.dodgeDir * SOLID.dodge * dt, -SOLID.dodgeMax, SOLID.dodgeMax); }
  else { a.dodgeDir = 0; a.dodge = damp(a.dodge || 0, 0, SOLID.dodgeBack, dt); }
  const [x1, z1] = pathXZ(a.s, a.o), moved = Math.hypot(x1 - x0, z1 - z0) > speed * dt * 0.2;
  a.stuckT = wants && !moved ? (a.stuckT || 0) + dt : 0; // how long it's been held up
  return wants && moved;
}

// ===== lines at the doors (Phill 2026-12-03: cats "wait their turn like civilized cats"; only Gremlins may try to skip) =====
// One line per house door. Cats waiting for a stall stand single file on the houses' side of the path, QUEUE.front yard units from
// the door (the doorway stays clear for cats going in and out) and STALL_USE.lineGap apart, facing the front. The line runs toward
// the longer stretch of walkway beside each door, away from its neighbours' doors (LINE_DIR, Claude's picks for the new map: houses 6
// and 7 toward lower s (house 6's runs on west along the back path), the rest toward higher s, so no line runs into the next door's). Cats on their way join at
// the back, nearest first; render.js only runs the stall check once a cat is at its spot (atLine), so the order is the order they
// got there. Ready cats lingering at a door (NEXT_LINGER) stand single file on its other side; at the arch out, back from the arch.
// A Gremlin trying to cut walks up the inner lane and stands beside the first in line (render.js decides if it gets away with it).
const LINE_DIR = [0, 1, 1, 1, 1, 1, -1, -1], lineDir = (n) => LINE_DIR[n];
const TAIL_END = Map3D.WAY.portals[1].b1; // the walkway's start (past house 6) is this same spot further along, walked the other way
function lineSpotAt(n, dir, dist, o) { // `dist` yard units from door n going `dir`; past the walkway's start a line carries on along
  // the same cobbles (further along the walkway, on the same side of them); past its end (the exit) it folds back on the inner lane
  let s = HOUSE_S[n] + dir * dist / PLEN;
  if (s > 1) { s = 2 - s - 0.3 / PLEN; o -= 0.85; } else if (s < 0) { s = TAIL_END - s; o = -o; }
  return { s: clamp(s, 0, 1), o };
}
const ARCH_P = Map3D.gateSpot('exit', 1.1), ARCH_XZ = () => [ARCH_P.x, ARCH_P.z]; // just outside the exit gate, where cats leave the academy
function lineRole(w, c) {
  if (!c || w.nap || w.mode || w.blocked || !w.el.isConnected || w.el.style.visibility === 'hidden') return null;
  const house = clamp((c.stage | 0) + 1, 1, 7);
  if (w.queued != null) return { role: 'line', house };
  if (w.onBox) return { role: 'box', house };
  if (w.toStall) return { role: 'approach', house };
  if (w.toNext || w.atNext) return house >= 7 ? { role: 'linger', house: 8 } : { role: 'linger', house: house + 1 };
  return null;
}
// Long lines (Phill 2026-12-05: "make sure the cats form long lines so they can stay single file... the lines can go as far back as
// needed"). Spots are laid by real ground distance along the line's own lane (on the inside of a bend the lane is shorter, so spots
// laid by the middle of the path squeezed together there and pushed cats into a double row). Every line on the path shares one map
// of taken stretches: spot k of every line is laid before spot k+1 of any line, so lines grow outward together and the front of each
// stays put; a line that reaches another line, or another house's doorway (LINE_SKIP.door either side, kept clear for cats going in),
// steps past it and carries on behind, single file, as far back as it needs. LINE_SKIP numbers are Claude's picks.
const LINE_SKIP = { door: 0.5, step: 0.05, maxRun: 400 };
function laneSide(o) { return o > 0.4 ? 1 : o < -0.4 ? -1 : 0; }
function lineTaken(taken, sp, xz, gap) { // is this spot too close to a spot someone already has (or in another house's doorway)?
  // measured on the ground: on the inside of a hairpin the lane folds over itself, and two stretches of the winding path can run close
  if (laneSide(sp.o) === 1) for (let m = 1; m <= 7; m++) if (m !== sp.house && Math.abs(sp.s - HOUSE_S[m]) * PLEN < LINE_SKIP.door + gap / 2) return true;
  for (const q of taken) if (Math.hypot(q[0] - xz[0], q[1] - xz[1]) < gap) return true;
  return false;
}
function laneLines(lines) { // lines: [{n, dir, o, count, out: []}]; fills each line's `out` with `count` spots, round-robin by place in line
  const taken = [], gap = STALL_USE.lineGap;
  for (const L of lines) { L.dist = QUEUE.front; L.prev = null; L.out = []; }
  for (let k = 0, more = true; more; k++) {
    more = false;
    for (const L of lines) {
      if (L.out.length >= L.count) continue;
      let sp = null, run = 0, walked = 0, last = L.prev ? pathXZ(L.prev.s, L.prev.o) : null;
      while (run++ < LINE_SKIP.maxRun) { // walk the lane in small steps until a free spot at least one gap past the last one
        const c = lineSpotAt(L.n, L.dir, L.dist, L.o), xz = pathXZ(c.s, c.o);
        if (last) { walked += Math.hypot(xz[0] - last[0], xz[1] - last[1]); last = xz; }
        c.house = L.n;
        if ((!L.prev || walked >= gap) && !lineTaken(taken, c, xz, gap * 0.98)) { sp = c; break; }
        if (!last) last = xz;
        L.dist += LINE_SKIP.step;
      }
      if (!sp) sp = lineSpotAt(L.n, L.dir, L.dist, L.o); // nowhere left: stand on the end (can't happen on this map)
      delete sp.house; taken.push(pathXZ(sp.s, sp.o)); L.out.push(sp); L.prev = sp;
      if (L.out.length < L.count) more = true;
    }
  }
}
function planLines(t) {
  const doors = new Map(), at = (n) => { let d = doors.get(n); if (!d) doors.set(n, d = { q: [], ap: [], lg: [] }); return d; };
  for (const w of walkers.values()) {
    const a = agents.get(w.id); if (!a || !a.seen) continue;
    const r = lineRole(w, catOfW(w)); a.role = r ? r.role : null; a.spot = null; a.faceTo = null;
    if (!r || r.role === 'box') continue;
    const d = at(r.house); (r.role === 'line' ? d.q : r.role === 'approach' ? d.ap : d.lg).push(a);
  }
  const gap = STALL_USE.lineGap, xz = (sp) => pathXZ(sp.s, sp.o);
  // lay every door's spots first, together, so lines and lingering ready cats never stand on the same stretch
  const lanes = [];
  for (const [n, d] of doors) {
    if (n === 8) continue;
    const cut = d.q.length ? d.ap.filter((a) => a.w.cutTry).length : 0;
    d.line = { n, dir: lineDir(n), o: 0.85, count: d.q.length + d.ap.length - cut + 1 }; // +1: the spot behind the last, where newcomers aim
    d.ling = { n, dir: -lineDir(n), o: 0.85, count: d.lg.length };
    lanes.push(d.line); if (d.lg.length) lanes.push(d.ling);
  }
  laneLines(lanes);
  const byLinger = (s0) => (x, y) => ((x.lingerT ? 0 : 1) - (y.lingerT ? 0 : 1)) || (x.lingerT && y.lingerT ? x.lingerT - y.lingerT : Math.abs(x.s - s0) - Math.abs(y.s - s0));
  for (const [n, d] of doors) {
    if (n === 8) { // stage 7: ready cats hang round the arch out, the first right by it, the rest back along the inner lane
      d.lg.sort(byLinger(1));
      d.lg.forEach((a, k) => { a.spot = k ? { s: 1 - k * gap / PLEN, o: -0.4 } : { s: 1, o: 0 }; a.faceTo = k ? xz(d.lg[k - 1].spot) : ARCH_XZ(); });
      continue;
    }
    const dir = lineDir(n), door = Yard.doorPoint(n, 0), spot = (k) => d.line.out[Math.min(k, d.line.out.length - 1)];
    d.q.sort((x, y) => (x.w.qT || 0) - (y.w.qT || 0)); // the order they got there
    d.q.forEach((a, k) => { a.spot = spot(k); a.faceTo = k ? xz(spot(k - 1)) : [door.x, door.z]; });
    let free = 0; // stalls nobody is using, when nobody is waiting: the first ones on their way walk straight to the door
    if (!d.q.length) { const st = n - 1; let used = 0; for (const w of walkers.values()) if (w.onBox) { const c = catOfW(w); if (c && (c.stage | 0) === st) used++; } free = Math.max(0, ((S.rooms && S.rooms[st]) || 0) - used); }
    const cutters = d.q.length ? d.ap.filter((a) => a.w.cutTry) : [];
    const back = spot(d.q.length).s, rest = d.ap.filter((a) => !cutters.includes(a)).sort((x, y) => Math.abs(x.s - back) - Math.abs(y.s - back));
    rest.forEach((a, k) => {
      if (k < free) { a.spot = { s: HOUSE_S[n], o: 1, door: true }; a.faceTo = [door.x, door.z]; return; }
      const j = d.q.length + k - free; a.spot = spot(j); a.faceTo = j ? xz(spot(j - 1)) : [door.x, door.z];
    });
    cutters.forEach((a, k) => { a.spot = { s: spot(k).s, o: 0.05, cut: true }; a.faceTo = [door.x, door.z]; }); // beside the first in line, on the inner lane
    d.lg.sort(byLinger(HOUSE_S[n])); // lingering ready cats: single file on the door's other side
    d.lg.forEach((a, k) => { a.spot = d.ling.out[k]; a.faceTo = k ? xz(d.lg[k - 1].spot) : [door.x, door.z]; });
  }
}

// each rushing cat gets its own spot round the treated cat (0, 1, 2… alternating sides)
const rushSlots = new Map();
function rushSlot(id) {
  if (!feast) { rushSlots.clear(); return 0; }
  if (rushSlots.feast !== feast) { rushSlots.clear(); rushSlots.feast = feast; }
  if (!rushSlots.has(id)) rushSlots.set(id, rushSlots.size);
  return rushSlots.get(id);
}
// cats' spots on the path, kept in this browser so a refresh puts them back where they were (Phill 2026-12-01)
const POS_KEY = 'chat-le-tub-3d-pos2'; // pos2: spots on the new map's walkway (the old map's spots don't fit it)
let savedPos = {}; try { savedPos = JSON.parse(localStorage.getItem(POS_KEY) || '{}') || {}; } catch (e) { savedPos = {}; }
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
// only well-formed spots are used (a bad one, from a cat that had no spot yet, froze the game on every refresh)
for (const k of Object.keys(savedPos)) { const v = savedPos[k]; if (!Array.isArray(v) || !fin(v[0]) || !fin(v[1])) delete savedPos[k]; }
let posSavedAt = 0;
function savePositions(t) {
  if (t - posSavedAt < 1) return; posSavedAt = t;
  const out = {}; for (const [id, a] of agents) if (a.seen && fin(a.s) && fin(a.o) && fin(a.yaw)) out[id] = [+a.s.toFixed(4), +a.o.toFixed(3), a.inH >= 0.98 ? 1 : 0, +a.yaw.toFixed(2)];
  try { localStorage.setItem(POS_KEY, JSON.stringify(out)); } catch (e) {}
}
addEventListener('pagehide', () => { posSavedAt = -9; savePositions(0); });
function updateAgents(dt, t) {
  const seen = new Set();
  planLines(t);
  for (const w of walkers.values()) {
    const c = catOfW(w);
    const key = c ? lookKey(c) : (agents.get(w.id) || {}).key;
    seen.add(w.id);
    let a = agents.get(w.id);
    if (!a || (c && a.key !== key)) { if (a) dropAgent(a); a = c && c.orphan ? agentFromRig(orphanRig(c.coat), key) : newAgent(c ? lookOf(c) : LOOKS.leek, key); if (c && c.orphan) a.rad = SOLID.kitten * KITTEN.orphanSize; if (c && c.human) humanize(a, c.who); agents.set(w.id, a); }
    a.w = w;
    const cls = w.el.classList, hidden = !w.el.isConnected || w.el.style.visibility === 'hidden';
    // where the 3D cat goes: V2's spot laid on the path; to its stage's house when V2 sends it to its stall
    // (inside it, it's in the room view); out by house 7 when it leaves or escapes
    const house = c ? clamp((c.stage | 0) + 1, 1, 7) : 1;
    // it walks to its house's door when V2 sends it to its stall, goes in once it's on a stall, and waits at the door when the room is full
    const atDoor = !!(w.onBox || w.denied || w.queued != null || (w.toStall && !w.blocked)), wantIn = !!w.onBox;
    const leaving = w.mode === 'escape' || w.mode === 'leave';
    // Phill (2026-12-03): readiness shows by lingering at the NEXT stage's house (stage 7: by the arch out), NEXT_LINGER in config.js
    const lastStage = house >= 7, lingerNext = !!(w.toNext || w.atNext) && !atDoor && !leaving && !w.mode && !w.blocked && !w.nap;
    if (!a.seen) { // where it was before a refresh (Phill), else its own spot laid on the path, never all at Room 1
      const sv = savedPos[w.id], q = sv ? null : (fin(w.x) && fin(w.y) ? v2ToPath(w.x, w.y) : null);
      a.s = sv ? sv[0] : q && fin(q.s) ? q.s : Math.random(); a.o = sv ? sv[1] : q && fin(q.o) ? q.o : 0;
      a.inH = sv && sv[2] ? 1 : 0; a.outT = 0; a.seen = true; a.yaw = sv && fin(sv[3]) ? sv[3] : Math.PI;
      const [x0, z0] = pathXZ(a.s, a.o); a.prev = toLocal(x0, z0);
    }
    a.house = house; a.oMin = a.role === 'line' || a.lineArrived ? Math.min(SOLID.doorSide, a.spot ? a.spot.o - 0.1 : 1, fin(a.o) ? a.o : 1) : null; // cats in line keep to the houses' side (never snapped across), so cats on their way get past on the inner lane
    let ts, to, sp = WALK * (w.mode === 'escape' || w.mode === 'feast' || w.fast ? 1.8 : 1);
    const lineUp = a.spot && (a.role === 'line' || a.role === 'approach'); // in a room's line, or on the way to it (planLines, Phill 2026-12-03)
    if (atDoor && lineUp) { ts = a.spot.s; to = a.spot.o; }
    else if (atDoor) { ts = HOUSE_S[house]; to = 1; }
    else if (leaving) { ts = 1; to = 0; }
    else if (lingerNext && a.spot) { ts = a.spot.s; to = a.spot.o; } // a ready cat hangs round its next stage, single file (Phill 2026-12-03)
    else if (lingerNext) { ts = lastStage ? 1 : HOUSE_S[house + 1]; to = lastStage ? 0 : 1; }
    else if ((w.mode === 'feast' || w.mode === 'demand') && feast && agents.get(feast.id) && agents.get(feast.id).seen) {
      // treat rush (Phill): the others run to the treated cat itself and crowd round it on the path
      const h = agents.get(feast.id), k = rushSlot(w.id);
      ts = clamp(h.s + (k % 2 ? 1 : -1) * (0.5 + 0.45 * Math.floor(k / 2)) / PLEN, 0, 1); 
      to = clamp(h.o + (k % 3 - 1) * 0.5, -0.9, 0.9); // spots 0.5, then 0.95… yard units either side of it, spread across the path
    }
    else { const q = v2ToPath(w.x, w.y); ts = q.s; to = clamp(q.o + (a.lane || 0), -0.85, 0.85); } // its own lane across the path
    let moving = false;
    if (a.inH > 0 && !wantIn) a.inH = Math.max(0, a.inH - dt / DOOR_T[a.inHouse || house]);           // coming back out of the house
    else if (wantIn && (a.inH > 0 || Math.abs(a.s - ts) * PLEN < 0.12 || (a.stuckT > SOLID.stuck && Math.abs(a.s - ts) * PLEN < 0.7))) { if (a.inH <= 0) a.inHouse = house; a.inH = Math.min(1, a.inH + dt / DOOR_T[a.inHouse || house]); } // up the spur and through the door
    else moving = stepPath(a, ts, to, sp, dt);
    if (leaving && (1 - a.s) * PLEN < 0.3) a.outT = Math.min(1, a.outT + dt / 1.2); else a.outT = Math.max(0, a.outT - dt);
    // the linger only starts once the 3D cat is really at the door (it walks the long way round the path)
    const atNext = lingerNext && Math.abs(a.s - ts) * PLEN < 0.6; // 0.6: a neighbour at the same door may nudge it a step aside
    if (atNext && w.atNext) a.lingerT = a.lingerT || t; else if (!lingerNext) a.lingerT = 0; // first there, first in the linger line
    // got to its place in line (or the door): render.js runs the stall check now (atLine)
    a.lineArrived = a.role === 'approach' && !!a.spot && (Math.abs(a.s - ts) * PLEN < (a.spot.door ? 0.3 : 0.4) || ((a.stuckT || 0) > 1 && Math.abs(a.s - ts) * PLEN < 1));
    if (w.atNext && lingerNext && !atNext && w.wait > 0 && (a.holdT || 0) < NEXT_LINGER.holdMax) { w.wait += dt; a.holdT = (a.holdT || 0) + dt; }
    if (!w.atNext) a.holdT = 0;
    a.gateT = damp(a.gateT || 0, lingerNext && lastStage && (1 - a.s) * PLEN < 0.9 && !(a.spot && a.spot.o < 0) ? 0.3 : 0, 3, dt); // stage 7: a step toward the arch graduates leave by
    let [px, pz] = drawXZ(a, dt);
    if (a.gateT > 0.001) { px += (ARCH_P.x - px) * a.gateT; pz += (ARCH_P.z - pz) * a.gateT; }
    // through the door (Phill: show it walking in, not vanishing): walkway → up its house's spur → on through the doorway, where the wall hides it
    if (a.inH > 0) { [px, pz] = doorWalk(a.inHouse || house, px, pz, a.inH); moving = true; }
    if (a.outT > 0) { px += (ARCH_P.x - px) * a.outT; pz += (ARCH_P.z - pz) * a.outT; moving = true; }
    if (a.outT > 0.02 || a.gateT > 0.1) Yard.openGate('exitGate', 2.5); // the exit gate swings open for a cat going out
    a.pos.copy(toLocal(px, pz)); a.pos.y = settle(a, px, pz, dt);
    const hopLift = 0, squash = 1;
    const dx = a.pos.x - a.prev.x, dz = a.pos.z - a.prev.z;
    a.prev.copy(a.pos);
    // in line it faces the front (the cat ahead, or the door), even while shuffling up or stepping back a place (Phill 2026-12-03)
    const holdFront = a.faceTo && a.inH <= 0 && ((atDoor && lineUp && (a.role === 'line' || a.lineArrived || Math.abs(a.s - ts) * PLEN < 0.9)) || (atNext && w.atNext && !moving));
    if (holdFront) a.yaw += angleTo(a.yaw, Math.atan2(a.faceTo[0] - a.pos.x * K, a.faceTo[1] - a.pos.z * K)) * (1 - Math.exp(-6 * dt));
    else if (moving && Math.hypot(dx, dz) > 1e-4) a.yaw += angleTo(a.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-10 * dt)); // a nudge from a neighbour doesn't turn it
    else if (!moving && atNext && w.atNext) { // facing the next house's door (or the arch out), the way a cat waits to be let in
      const d = lastStage ? ARCH_P : Yard.doorPoint(house + 1, 0);
      a.yaw += angleTo(a.yaw, Math.atan2(d.x - a.pos.x * K, d.z - a.pos.z * K)) * (1 - Math.exp(-5 * dt));
    }
    else if (!moving && cls.contains('atstall') || w.mode === 'demand') a.yaw += angleTo(a.yaw, 0) * (1 - Math.exp(-5 * dt));
    a.inside = a.inH >= 0.98;
    const nap = cls.contains('napping') || (w.nap && c && c.stayAsk);
    a.wWalk = damp(a.wWalk, stepW(a, moving, dx, dz, dt), 10, dt); // moved while standing (stepping over, nudged): its feet step, it doesn't slide
    a.wSit = damp(a.wSit, !moving && cls.contains('atstall') ? 1 : 0, 6, dt);
    a.wUse = damp(a.wUse, 0, 5, dt);
    a.wTense = damp(a.wTense, cls.contains('tense') || cls.contains('scared') || w.denied ? 1 : 0, 5, dt);
    a.wSleep = damp(a.wSleep, nap ? 1 : 0, 3, dt);
    // party moves: graduation, treat-rush hops, a fright when the dog catches it
    const cele = cls.contains('celebrate') || (c && celebrating.has(c.id));
    let extra = 0;
    if (cele) { a.spin += dt * 5; extra = Math.abs(Math.sin(t * 6)) * 0.35; } else a.spin = damp(a.spin, Math.round(a.spin / (Math.PI * 2)) * Math.PI * 2, 6, dt);
    if (w.mode === 'demand' || (cls.contains('eager') && (cls.contains('atstall') || (atNext && w.atNext && !moving)))) extra = Math.max(extra, Math.abs(Math.sin(t * 7)) * 0.16);
    a.shake = damp(a.shake, cls.contains('scared') || cls.contains('caught') ? 1 : 0, 12, dt);
    const tail = parseFloat(w.el.style.getPropertyValue('--tail')) || 2.4;
    // Phill (2026-12-03): fast tail = ready, so a tense (nervous) cat keeps its slow readiness swing and droops it (it used to flick at 0.5 s and look ready)
    poseCat(a, dt, t, { speed: w.mode === 'escape' || w.mode === 'feast' || w.fast ? 1.8 : 1, sneak: w.mode === 'escape', squash, tailPeriod: tail, wag: wagOf(tail), eager: cls.contains('eager') ? 1 : 0, cheer: cele ? 1 : 0 });
    const gone = hidden || a.inside || a.outT >= 0.98;
    a.solid = !gone && a.inH <= 0 && a.outT <= 0; // solid on the path (not while going through a door or out the gate)
    a.rig.root.visible = !gone;
    a.rig.root.scale.setScalar(1 - 0.5 * a.outT);
    a.rig.root.position.set(a.pos.x, a.pos.y + hopLift + extra, a.pos.z);
    a.rig.root.rotation.y = a.yaw;
    leanTail(a, dt);
    a.shadow.visible = !gone;
    a.shadow.position.set(a.pos.x, a.pos.y + 0.012, a.pos.z);
    a.sel.visible = !gone && cls.contains('sel');
    a.sel.position.set(a.pos.x, a.pos.y + 0.02, a.pos.z);
    a.sel.scale.setScalar(1 + Math.sin(t * 4) * 0.05);
    a.twin.visible = !gone && (cls.contains('twinglow') || cls.contains('twin'));
    a.twin.position.set(a.pos.x, a.pos.y + 0.015, a.pos.z);
    twinRingMat.opacity = 0.35 + Math.sin(t * 3) * 0.15;
    a.zzz.visible = !gone && a.wSleep > 0.5;
    a.zzz.position.set(a.pos.x + 0.25, a.pos.y + 1.15 + Math.sin(t * 1.5) * 0.06, a.pos.z);
  }
  for (const [id, a] of agents) if (!seen.has(id)) { dropAgent(a); agents.delete(id); }
  savePositions(t);
}

const DOG_IN = Map3D.WAY.K.inA / Map3D.WAY.M; // the walkway's end just inside the main gate
function updateDogs(dt, t) {
  const seen = new Set();
  for (const d of dogs) {
    seen.add(d.o.id);
    let a = dogAgents.get(d.o.id);
    if (!a) { a = newAgent(LOOKS.dog, 'dog'); a.solid = true; dogAgents.set(d.o.id, a); }
    a.d = d;
    const q = v2ToPath(d.x, d.y);
    if (!a.seen) { a.s = DOG_IN; a.o = 0; const [x0, z0] = pathXZ(a.s, 0); a.prev = toLocal(x0, z0); a.seen = true; Yard.openGate('main', 3); } // in through the main gate
    const moving = stepPath(a, q.s, q.o, WALK * 2.2, dt);
    const [px, pz] = drawXZ(a, dt);
    a.pos.copy(toLocal(px, pz)); a.pos.y = settle(a, px, pz, dt);
    const dx = a.pos.x - a.prev.x, dz = a.pos.z - a.prev.z;
    a.prev.copy(a.pos);
    if (moving) a.yaw += angleTo(a.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-12 * dt));
    a.wWalk = damp(a.wWalk, stepW(a, moving, dx, dz, dt), 12, dt);
    a.shake = damp(a.shake, d.el.classList.contains('flinch') ? 1 : 0, 12, dt);
    poseCat(a, dt, t, { speed: 2, tailPeriod: 0.3, eager: 1 });
    a.rig.root.visible = a.shadow.visible = true;
    a.rig.root.position.set(a.pos.x, a.pos.y + Math.abs(Math.sin(a.walkPhase)) * 0.06 * a.wWalk, a.pos.z);
    a.rig.root.rotation.y = a.yaw;
    leanTail(a, dt);
    a.shadow.position.set(a.pos.x, a.pos.y + 0.012, a.pos.z);
  }
  for (const [id, a] of dogAgents) if (!seen.has(id)) { dropAgent(a); dogAgents.delete(id); }
}


/* ================= 3D: kittens on the lawn, the kitten dropper, attendants (Phill, 2026-12-01; stand-in art until Claude duet's characters) ================= */
const ATT_SCALE = 1.08;
const kitAgents = new Map(), attAgents = new Map();
const coatOf = (name) => Kit.KITTEN_PRESETS[name] || Kit.KITTEN_COLORS;
const personOf = (name) => Kit.PERSON_PRESETS[name] || Kit.PERSON_LOOK;
// a spot in the kitten pen (the new map's fenced lawn in the middle), clear of its props
const PEN = Map3D.PEN_AT, PEN_IN = Map3D.gateSpot('pen', -1.3); // PEN_IN: just inside the pen's gate
function lawnPoint() {
  for (let n = 0; n < 40; n++) {
    const x = PEN.x + rnd(-PEN.ax, PEN.ax), z = PEN.z + rnd(-PEN.az, PEN.az);
    if (!Map3D.inPen(x, z, 0.7)) continue;
    if (Yard.OBSTACLES.some(([ox, oz, r]) => Math.hypot(x - ox, z - oz) < r + 0.25)) continue;
    return { x, z };
  }
  return { x: PEN_IN.x, z: PEN_IN.z };
}
// push a lawn kitten out of the other kittens and the giant (solid bodies, Phill 2026-12-03)
function kitPush(a, dt) {
  let px = 0, pz = 0;
  const hit = (x, z, r) => { let dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz); const need = SOLID.kitten + r; if (d >= need) return; if (d < 1e-5) { dx = 1; dz = 0; d = 1; } px += dx / d * (need - d); pz += dz / d * (need - d); };
  for (const b of kitAgents.values()) if (b !== a && fin(b.x) && fin(b.z)) hit(b.x, b.z, SOLID.kitten);
  if (giantA) hit(giantA.x, giantA.z, SOLID.cat * GIANT.size);
  const L = Math.hypot(px, pz), cap = SOLID.push * dt;
  if (L > cap) { px *= cap / L; pz *= cap / L; }
  a.x += px; a.z += pz;
}
// a kitten on the lawn: Phill's kitten (kitten3d.js) in its coat, posed by the mock's poseKitten; walking adds a little trot
function newKitAgent(k, at) {
  const a = Kit.kittenState(Kit.buildKitten(coatOf(k.coat)));
  world.add(a.rig.root);
  a.shadow = makeShadow(0.6);
  a.x = at.x; a.z = at.z; a.yaw = Math.PI; a.tgt = lawnPoint(); a.wait = rnd(0.5, 2); a.trot = rnd(0, Math.PI * 2); a.walk = 0;
  quirks(a);
  return a;
}
let dropLanded = null; // where the drop-off kitten landed (yard units), so the lawn kitten starts there
function updateKittens(dt, t) {
  const seen = new Set();
  (S.kittens || []).forEach((k) => {
    seen.add(k.id);
    let a = kitAgents.get(k.id);
    if (!a) {
      const at = k.from === 'drop' && dropLanded ? dropLanded : k.from === 'drop' ? { x: GATE_IN.x, z: GATE_IN.z } : lawnPoint();
      a = newKitAgent(k, at); kitAgents.set(k.id, a);
      if (k.from === 'drop') { a.path = Map3D.route(at.x, at.z, PEN_IN.x, PEN_IN.z).pts.map((p) => ({ x: p.x, z: p.z })); a.tgt = a.path.shift(); a.wait = 0.4; dropLanded = null; } // up the cobbles to the pen
      else if (k.from !== 'drop') Yard.pop(Yard.heartTex, new THREE.Vector3(a.x, 0.6, a.z), 3, 0.35);
    }
    let moving = false;
    if (a.wait > 0) a.wait -= dt;
    else { const dx = a.tgt.x - a.x, dz = a.tgt.z - a.z, d = Math.hypot(dx, dz), st = 0.7 * a.pace * dt;
      if (d <= st && a.path && a.path.length) { a.x = a.tgt.x; a.z = a.tgt.z; a.tgt = a.path.shift(); } // on its way to the pen
      else if (d <= st) { a.x = a.tgt.x; a.z = a.tgt.z; a.path = null; a.tgt = lawnPoint(); a.wait = Math.random() < 0.2 ? rnd(5, 10) : rnd(0.8, 4.5); a.wSitGoal = Math.random() < 0.5 ? 1 : 0; }
      else { a.x += dx / d * st; a.z += dz / d * st; moving = true; a.wSitGoal = 0; a.yaw += angleTo(a.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-10 * dt)); }
    }
    // solid (Phill 2026-12-03): pushed back out of any kitten (or the giant) it walks into; held up too long, it picks somewhere else
    const x0 = a.x, z0 = a.z; kitPush(a, dt);
    if (a.path) { // the gates swing open as it walks through
      if (Math.hypot(a.x - GATE_IN.x, a.z - GATE_IN.z) < 2.2) Yard.openGate('main', 2);
      if (Math.hypot(a.x - PEN_IN.x, a.z - PEN_IN.z) < 2.6) Yard.openGate('penGate', 2.5);
    }
    if (moving && Math.hypot(a.x - x0, a.z - z0) > 0.35 * a.pace * dt) { moving = false; a.stuckT = (a.stuckT || 0) + dt; if (a.stuckT > SOLID.stuck && !a.path) { a.tgt = lawnPoint(); a.wait = rnd(0.3, 1); a.stuckT = 0; } }
    else a.stuckT = 0;
    a.rig.root.position.copy(toLocal(a.x, a.z)); a.rig.root.position.y = settle(a, a.x, a.z, dt); a.rig.root.rotation.y = a.yaw;
    a.shadow.position.set(a.rig.root.position.x, a.rig.root.position.y + 0.01, a.rig.root.position.z);
    const tk = t * a.rate + a.tOff;
    if (a.clockSet == null) { a.clockSet = 1; a.blinkAt = tk + rnd(0.3, 4); a.earAt = tk + rnd(1, 6); a.flickAt = tk + rnd(1, 6); }
    Kit.poseKitten(a, dt, tk);
    a.walk = damp(a.walk, moving ? 1 : 0, 10, dt);
    if (a.walk > 0.02) { a.trot += dt * 13 * a.gait; const sp = Math.sin(a.trot); a.rig.body.position.y += Math.abs(sp) * 0.05 * a.walk; a.rig.legs.forEach((l, i) => { l.rotation.x += (i ? -sp : sp) * 0.7 * a.walk; }); a.rig.arms.forEach((m, i) => { m.rotation.x += (i ? sp : -sp) * 0.6 * a.walk; }); }
  });
  for (const [id, a] of kitAgents) if (!seen.has(id)) { world.remove(a.rig.root); world.remove(a.shadow); kitAgents.delete(id); }
}
// the drop-off: one of Phill's drop-off people (PERSON_PRESETS) walks in from the street on the right to the front gate with the kitten
// in their arms, then plays the mock's drop-off (bend down, set the kitten down, straighten up, wave) and walks away.
// Tap them before they reach the gate to turn them away
let dropP = null; // { id, person, kitten, x, z, yaw, phase: 'in' | 'drop' | 'out', d, walk }
// the new map: they walk along the street outside the front fence from the right, up to the main gate, and set the kitten
// down just inside it (DROP_*: the street spot in front of the gate, the gate, the street's far end; yard units)
const MAIN = Map3D.GATES_AT.main, MAIN_OUT = { x: Math.sin(MAIN.yaw), z: Math.cos(MAIN.yaw) }; // the way out of the main gate
const GATE_IN = Map3D.gateSpot('main', -1.2), DROP_FRONT = Map3D.gateSpot('main', 2.1), DROP_GATE = Map3D.gateSpot('main', 0.55);
const DROP_FAR = { x: DROP_FRONT.x + MAIN_OUT.z * 12, z: DROP_FRONT.z - MAIN_OUT.x * 12 }; // 12 along the street, to the right
const dropBtn = document.createElement('button');
dropBtn.type = 'button'; dropBtn.className = 'drop3d'; dropBtn.hidden = true;
document.body.appendChild(dropBtn);
dropBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (typeof dropTurnAway !== 'function' || !dropTurnAway()) { if (typeof playSound === 'function') playSound('notreats'); return; }
  if (typeof playSound === 'function') playSound('pass');
  if (dropP) dropP.phase = 'out';
});
function dropPos(u) { // u 0..1 along: street → in front of the gate → up to the gate
  const a = 0.8, lerp = (p, q, e) => ({ x: p.x + (q.x - p.x) * e, z: p.z + (q.z - p.z) * e });
  return u < a ? lerp(DROP_FAR, DROP_FRONT, u / a) : lerp(DROP_FRONT, DROP_GATE, (u - a) / (1 - a));
}
const _wl = new THREE.Vector3(), FWD_IN = new THREE.Vector3(-MAIN_OUT.x, 0, -MAIN_OUT.z); // into the yard through the main gate
const toWorldLocal = (v) => world.worldToLocal(v);
function freeDropper() { if (!dropP) return; world.remove(dropP.person.rig.root); world.remove(dropP.shadow); if (dropP.kitten && !dropP.kitten.handed) world.remove(dropP.kitten.rig.root); dropP = null; dropBtn.hidden = true; }
function updateDropper(dt, t) {
  const d = S.dropper;
  if (d && (!dropP || dropP.id !== d.id)) {
    freeDropper();
    const person = Kit.personState(Kit.buildPerson(personOf(d.look)));
    const kitten = Kit.kittenState(Kit.buildKitten(coatOf(d.kit.coat)));
    kitten.rig.root.scale.setScalar(Kit.HELD_SCALE); kitten.wSitGoal = 1;
    world.add(person.rig.root, kitten.rig.root);
    dropP = { id: d.id, person, kitten, x: DROP_FAR.x, z: DROP_FAR.z, yaw: Math.atan2(DROP_FRONT.x - DROP_FAR.x, DROP_FRONT.z - DROP_FAR.z), phase: 'in', d: { phase: 'hold', t: 0, from: new THREE.Vector3(), to: new THREE.Vector3() }, walk: 0, step: 0, shadow: makeShadow(0.9) };
  }
  if (!dropP) { dropBtn.hidden = true; return; }
  const P = dropP; let moving = false;
  if (P.phase === 'in' && d && d.id === P.id) {
    d.t = Math.min(1, (d.t || 0) + dt / KITTEN.walkSec);
    const q = dropPos(d.t); if (Math.hypot(q.x - P.x, q.z - P.z) > 1e-4) { P.yaw = Math.atan2(q.x - P.x, q.z - P.z); moving = true; } P.x = q.x; P.z = q.z;
    if (d.t >= 0.95) Yard.openGate('main', 6);
    if (d.t >= 1) { P.phase = 'drop'; P.yaw = MAIN.yaw + Math.PI; P.d.phase = 'drop'; P.d.t = 0; } // facing into the yard
  } else if (P.phase === 'drop') {
    if (P.d.t >= 1.35 && !P.kitten.handed) { // the kitten is on the ground: it's the academy's now
      _wl.copy(P.kitten.rig.root.position); dropLanded = { x: _wl.x * K, z: _wl.z * K };
      world.remove(P.kitten.rig.root); P.kitten.handed = true;
      if (typeof dropArrive === 'function') dropArrive();
      Yard.pop(Yard.heartTex, new THREE.Vector3(dropLanded.x, 0.7, dropLanded.z), 4, 0.4);
    }
    if (P.d.phase === 'done') P.phase = 'out';
  } else {
    P.phase = 'out';
    const st = 2.2 * dt; moving = true; // back out to the street, then away along it
    if (!P.onStreet) { const dx = DROP_FRONT.x - P.x, dz = DROP_FRONT.z - P.z, d = Math.hypot(dx, dz); if (d <= st) { P.x = DROP_FRONT.x; P.z = DROP_FRONT.z; P.onStreet = true; } else { P.x += dx / d * st; P.z += dz / d * st; P.yaw = Math.atan2(dx, dz); } }
    else { const dx = DROP_FAR.x - DROP_FRONT.x, dz = DROP_FAR.z - DROP_FRONT.z, d = Math.hypot(dx, dz); P.x += dx / d * st; P.z += dz / d * st; P.yaw = Math.atan2(dx, dz); P.gone = (P.gone || 0) + st; if (P.gone > d + 1) { freeDropper(); return; } }
  }
  const root = P.person.rig.root;
  const py = settle(P, P.x, P.z, dt);
  root.position.set(P.x / K, py, P.z / K); root.rotation.y = P.yaw;
  P.shadow.position.set(P.x / K, py + 0.01, P.z / K);
  Kit.dropPose(P.person, P.kitten.handed ? null : P.kitten, P.d, dt, t, toWorldLocal, FWD_IN);
  if (!P.kitten.handed) { P.kitten.rig.root.rotation.y = P.yaw; Kit.poseKitten(P.kitten, dt, t); }
  // walking: the mock's person stands still, so swing the legs a little while they walk (Claude's addition)
  P.walk = damp(P.walk, moving ? 1 : 0, 10, dt);
  if (P.walk > 0.02) { P.step += dt * 9; const sp = Math.sin(P.step); P.person.rig.legs.forEach((l, i) => { l.rotation.x += (i ? -sp : sp) * 0.55 * P.walk; }); P.person.rig.body.position.y += Math.abs(sp) * 0.04 * P.walk; }
}
function placeDropBtn() {
  if (!dropP || dropP.phase !== 'in' || view.mode !== 'map' || (S.dropper && S.dropper.first)) { dropBtn.hidden = true; return; } // the first kitten (the opening) can't be turned away
  const a = screenOf(new THREE.Vector3(dropP.x / K, 2.7, dropP.z / K));
  const left = turnsLeft(), k = left + '|' + !!left;
  if (dropBtn.dataset.k !== k) { dropBtn.dataset.k = k; dropBtn.innerHTML = left ? 'Turn away <small>' + left + ' left</small>' : 'Kitten coming <small>no turn-aways left</small>'; dropBtn.disabled = !left; dropBtn.setAttribute('aria-label', left ? 'Turn the kitten dropper away (' + left + ' left)' : 'A kitten is coming (no turn-aways left)'); }
  dropBtn.hidden = false;
  dropBtn.style.left = a.x.toFixed(1) + 'px'; dropBtn.style.top = a.y.toFixed(1) + 'px';
}
// giants (Phill 2026-12-01): a cat that missed its deadline comes back big (GIANT.size), walks in through the front gate at half a cat's
// speed to its house, and touching the house takes its stalls (giantHit); then it walks back out. GIANT.shooTaps taps on it: poof. No smash animation yet
let giantA = null; // { gid, a (cat agent), pts, k, x, z, back }
const giantBtn = document.createElement('button');
giantBtn.type = 'button'; giantBtn.className = 'giant3d'; giantBtn.hidden = true;
document.body.appendChild(giantBtn);
giantBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const left = typeof giantTap === 'function' ? giantTap() : -1;
  if (left < 0) return;
  if (left === 0) { if (giantA) Yard.pop(Yard.starTex, new THREE.Vector3(giantA.x, 1.6, giantA.z), 8, 0.7); if (typeof playSound === 'function') playSound('giantpoof'); freeGiant(); return; }
  const b = giantBtn.querySelector('b'); if (b) b.textContent = left; giantBtn.classList.remove('bump'); void giantBtn.offsetWidth; giantBtn.classList.add('bump');
  if (giantA) giantA.flinch = 1; // it squashes and stops for a moment, no shaking (Phill 2026-12-05: giants never shake the screen or map; the tutorial never says to tap it: Phill)
});
function freeGiant() { if (giantA) { dropAgent(giantA.a); giantA = null; } giantBtn.hidden = true; }
function giantRoute(n) { // from far out in front of the main gate, in through it, then along the cobbles to the house's doorstep
  const far = Map3D.gateSpot('main', GIANT.fromFar), out = Map3D.gateSpot('main', 0.4), d = Yard.doorPoint(n, 1.3);
  const way = Map3D.route(GATE_IN.x, GATE_IN.z, d.x, d.z).pts.map((p) => ({ x: p.x, z: p.z }));
  return [{ x: far.x, z: far.z }, { x: out.x, z: out.z }, { x: GATE_IN.x, z: GATE_IN.z }, ...way];
}
function updateGiant(dt, t) {
  const g = typeof S !== 'undefined' && S.giant;
  if (!g) { if (giantA) freeGiant(); return; }
  if (!giantA || giantA.gid !== g.gid) {
    freeGiant();
    const a = g.cat.orphan ? agentFromRig(orphanRig(g.cat.coat), 'giant') : newAgent(lookOf(g.cat), 'giant'); a.sel.visible = false; // the tutorial's giant is a released orphan
    if (g.cat.orphan) a.rad = SOLID.kitten * KITTEN.orphanSize;
    const pts = giantRoute(g.target + 1);
    giantA = { gid: g.gid, a, pts, k: g.hit ? pts.length - 1 : 1, x: pts[g.hit ? pts.length - 1 : 0].x, z: pts[g.hit ? pts.length - 1 : 0].z, back: !!g.hit };
    const quiet = !!g.tut; // the tutorial's giant: no "Shoo!" label, the player finds out by tapping (Phill)
    giantBtn.classList.toggle('quiet', quiet);
    giantBtn.innerHTML = quiet ? '' : 'Shoo! <b>' + (GIANT.shooTaps - (g.taps || 0)) + '</b>';
    giantBtn.setAttribute('aria-label', quiet ? 'The giant' : 'Tap the giant to shoo it away');
    if (typeof playSound === 'function') playSound('giant');
  }
  const G = giantA, a = G.a; G.flinch = Math.max(0, (G.flinch || 0) - dt * 2.5); const sp = WALK / GIANT.slow * (G.flinch > 0.4 ? 0 : 1);
  const goal = G.pts[G.k];
  const dx = goal.x - G.x, dz = goal.z - G.z, dist = Math.hypot(dx, dz);
  let moving = true;
  if (dist < 0.05) {
    if (!G.back) {
      if (G.k < G.pts.length - 1) G.k++;
      else { // touched the house
        if (typeof giantHit === 'function' && giantHit()) { if (typeof playSound === 'function') playSound('giantsmash'); if (typeof render === 'function') { lastKey = ''; render(); } }
        G.back = true; G.k--;
      }
    } else if (G.k > 0) G.k--;
    else { if (typeof giantGone === 'function') giantGone(); freeGiant(); return; }
    moving = false;
  } else { const st = Math.min(dist, sp * dt); G.x += dx / dist * st; G.z += dz / dist * st; a.yaw += angleTo(a.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-6 * dt)); }
  if (Math.hypot(G.x - MAIN.x, G.z - MAIN.z) < 2.6) Yard.openGate('main', 3);
  a.wWalk = damp(a.wWalk, moving ? 1 : 0, 8, dt);
  a.shake = 0; // a giant never shakes (Phill 2026-12-05)
  poseCat(a, dt, t, { speed: 1 / GIANT.slow, tailPeriod: 2.4 });
  const sc = GIANT.size, fl = Math.sin(Math.min(1, G.flinch || 0) * Math.PI); // a tapped giant squashes down and back up
  a.rig.root.scale.set(sc * (1 + 0.08 * fl), sc * (1 - 0.14 * fl), sc * (1 + 0.08 * fl));
  const gy = settle(a, G.x, G.z, dt);
  a.rig.root.position.set(G.x / K, gy, G.z / K); a.rig.root.rotation.y = a.yaw;
  a.shadow.scale.set(0.95 * sc, 0.95 * sc, 1); a.shadow.position.set(G.x / K, gy + 0.012, G.z / K);
}
function placeGiantBtn() {
  if (!giantA || view.mode !== 'map') { giantBtn.hidden = true; return; }
  const p = screenOf(new THREE.Vector3(giantA.x / K, 1.15 * GIANT.size, giantA.z / K));
  giantBtn.hidden = !(p.z < 1);
  giantBtn.style.left = p.x.toFixed(1) + 'px'; giantBtn.style.top = p.y.toFixed(1) + 'px';
}
// dirty rooms (Phill 2026-12-01): a sponge over each dirty house on the map; one tap cleans that room
const cleanBtns = [];
function cleanTap(stage, e) {
  e.stopPropagation();
  if (typeof cleanRoom !== 'function' || !cleanRoom(stage)) return;
  if (typeof playSound === 'function') { playSound('litterscrub'); playSound('litterchange'); }
  if (typeof render === 'function') { lastKey = ''; render(); }
}
for (let i = 0; i < 7; i++) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'clean3d'; b.hidden = true; b.innerHTML = '🧽 Clean';
  b.setAttribute('aria-label', 'Clean Room ' + (i + 1));
  b.addEventListener('click', (e) => cleanTap(i, e));
  document.body.appendChild(b); cleanBtns.push(b);
}
const _ht = new THREE.Vector3();
function placeCleanBtns() {
  cleanBtns.forEach((b, i) => {
    const on = view.mode === 'map' && typeof roomDirty === 'function' && roomDirty(i);
    if (!on) { b.hidden = true; return; }
    Yard.houseTop(i + 1, _ht);
    const a = screenOf(_ht.set(_ht.x / K, _ht.y / K, _ht.z / K));
    b.hidden = !(a.z < 1 && a.x > cr.left && a.x < cr.right && a.y > cr.top && a.y < cr.bottom);
    b.style.left = a.x.toFixed(1) + 'px'; b.style.top = a.y.toFixed(1) + 'px';
  });
}
// a grown orphan: the kitten drawn bigger (KITTEN.orphanSize), wrapped so the cat walk/pose code can drive it
function orphanRig(coat) {
  const k = Kit.buildKitten(coatOf(coat)), root = new THREE.Group();
  k.root.scale.setScalar(KITTEN.orphanSize); root.add(k.root);
  return { root, body: k.body, neck: k.neck, legs: k.legs, arms: k.arms, ears: k.ears, eyes: k.eyes, tailBase: k.tailBase, tail: k.tail, look: {} };
}
function agentFromRig(rig, key) {
  world.add(rig.root);
  const a = { rig, key, pos: new THREE.Vector3(), y: 0, yaw: 0, wWalk: 0, wSit: 0, wUse: 0, wTense: 0, wSleep: 0, walkPhase: 0, tailClock: 0,
    blinkAt: rnd(1, 4), blinkT: -1, earAt: rnd(2, 5), earT: -1, hop: null, onBox: false, seen: false, prev: null, spin: 0, shake: 0 };
  quirks(a);
  a.shadow = makeShadow(0.95);
  a.sel = new THREE.Mesh(G.tor(0.42, 0.035, Math.PI * 2, 32), selRingMat); a.sel.rotation.x = -Math.PI / 2; a.sel.visible = false; world.add(a.sel);
  a.twin = new THREE.Mesh(gm('disc', () => new THREE.CircleGeometry(0.55, 28)), twinRingMat); a.twin.rotation.x = -Math.PI / 2; a.twin.visible = false; world.add(a.twin);
  a.zzz = makeZzz(); a.zzz.visible = false; world.add(a.zzz);
  return a;
}
// attendants walk the cobblestones: cleaning first, otherwise wandering; a cat they walk past may get a boost (Phill 2026-12-04)
function updateAttendants(dt, t) {
  const seen = new Set();
  (S.attendants || []).forEach((m) => {
    seen.add(m.id);
    let a = attAgents.get(m.id);
    if (!a) { a = m.coat ? agentFromRig(orphanRig(m.coat), 'att' + m.coat) : newAgent(lookOf({ char: m.char, pers: 'steady' }), 'att' + m.char); a.s = 0; a.o = 0; a.goal = null; a.wait = 0; a.ring = new THREE.Mesh(G.tor(0.46, 0.05, Math.PI * 2, 28), attRingMat); a.ring.rotation.x = -Math.PI / 2; world.add(a.ring); a.solid = true; a.rad = SOLID.cat * ATT_SCALE * (m.coat ? KITTEN.orphanSize * SOLID.kitten / SOLID.cat : 1); attAgents.set(m.id, a); }
    if (!a.goal) a.goal = cleanJob(a); // sweeping and cleaning first (Phill: attendants sweep and clean toilets)
    if (!a.goal) a.goal = { s: Math.random(), o: rnd(-0.7, 0.7) };
    attPassBy(m, a);
    let moving = false;
    if (a.wait > 0) a.wait -= dt;
    else {
      moving = stepPath(a, a.goal.s, a.goal.o, WALK * 0.9, dt);
      if (!moving && (Math.abs(a.s - a.goal.s) * PLEN < 0.15 || a.stuckT > SOLID.stuck * 2)) { // there, or as close as the crowd lets it get
        if (a.goal.pile) { // sweep the pile it walked to
          const k = S.event && S.event.spots ? S.event.spots.indexOf(a.goal.pile) : -1;
          if (k >= 0) { sweep(k); if (typeof playSound === 'function') playSound('sweep'); const [x, z] = pathXZ(a.s, a.o); Yard.pop(Yard.starTex, new THREE.Vector3(x, 0.8, z), 3, 0.35); if (typeof render === 'function') { lastKey = ''; render(); } }
          a.wait = ATTEND.sweepSec;
        } else if (a.goal.clean != null) { // clean the dirty room it walked to
          if (typeof cleanRoom === 'function' && cleanRoom(a.goal.clean)) { if (typeof attCleaned === 'function') attCleaned(m.id); if (typeof playSound === 'function') { playSound('litterscrub'); playSound('litterchange'); } const [x, z] = pathXZ(a.s, a.o); Yard.pop(Yard.starTex, new THREE.Vector3(x, 1, z), 4, 0.4); if (typeof render === 'function') { lastKey = ''; render(); } }
          a.wait = ATTEND.sweepSec;
        } else a.wait = rnd(1, 3);
        a.goal = null;
      }
    }
    const [px, pz] = drawXZ(a, dt), pos = toLocal(px, pz); pos.y = settle(a, px, pz, dt);
    if (a.prev) { const dx = pos.x - a.prev.x, dz = pos.z - a.prev.z; if (moving && Math.hypot(dx, dz) > 1e-4) a.yaw += angleTo(a.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-10 * dt)); }
    const mdx = a.prev ? pos.x - a.prev.x : 0, mdz = a.prev ? pos.z - a.prev.z : 0, stepK = stepW(a, moving, mdx, mdz, dt);
    a.prev = pos.clone();
    a.wWalk = damp(a.wWalk, stepK, 8, dt); a.wSit = damp(a.wSit, stepK > 0.5 ? 0 : 0.6, 4, dt);
    a.rig.root.position.copy(pos); a.rig.root.rotation.y = a.yaw; a.rig.root.scale.setScalar(ATT_SCALE);
    a.shadow.position.set(pos.x, pos.y + 0.01, pos.z); a.ring.position.set(pos.x, pos.y + 0.03, pos.z);
    poseCat(a, dt, t, { speed: 0.9, tailPeriod: 2 });
  });
  for (const [id, a] of attAgents) if (!seen.has(id)) { world.remove(a.ring); dropAgent(a); attAgents.delete(id); }
}
// a cat the attendant walks past (within ATTEND.passReach on the path) gets one roll for a boost, until the two part again
function attPassBy(m, a) {
  if (!fin(a.s) || !fin(a.o)) return;
  const [ax, az] = pathXZ(a.s, a.o), near = a.near || (a.near = new Set());
  agents.forEach((b, id) => {
    const close = b.solid && fin(b.s) && fin(b.o) && b.rig.root.visible && (() => { const [x, z] = pathXZ(b.s, b.o); return Math.hypot(x - ax, z - az) < ATTEND.passReach; })();
    if (!close) { near.delete(id); return; }
    if (near.has(id)) return;
    near.add(id);
    if (attendantPass(m.id, id)) { const [x, z] = pathXZ(b.s, b.o); Yard.pop(Yard.starTex, new THREE.Vector3(x, 1, z), 5, 0.4); if (typeof playSound === 'function') playSound('up'); if (typeof render === 'function') { lastKey = ''; render(); } }
  });
}
// an attendant's next cleaning job: the nearest litter pile on the path, else a dirty room's door; one attendant per job
function cleanJob(a) {
  const taken = (k, v) => [...attAgents.values()].some((b) => b !== a && b.goal && b.goal[k] === v);
  const spots = S.event && S.event.type === 'litter' && S.event.spots;
  if (spots && spots.length) {
    let best = null, bd = Infinity;
    for (const sp of spots) { if (taken('pile', sp)) continue; const q = v2ToPath(sp.x, typeof messY === 'function' ? messY(sp.y) : sp.y), d = Math.abs(q.s - a.s); if (d < bd) { bd = d; best = { s: q.s, o: q.o, pile: sp }; } }
    if (best) return best;
  }
  const dirty = (S.roomDirty || []).map((v, i) => v ? i : -1).filter((i) => i >= 0 && !taken('clean', i));
  if (dirty.length) { const i = dirty.reduce((b, x) => Math.abs(HOUSE_S[x + 1] - a.s) < Math.abs(HOUSE_S[b + 1] - a.s) ? x : b); return { s: HOUSE_S[i + 1], o: 0.8, clean: i }; }
  return null;
}
const attRingMat = new THREE.MeshBasicMaterial({ color: '#7fc8a9', transparent: true, opacity: 0.9, depthWrite: false });
// a released orphan in line: the cat, big, holding their little human
function buildOwnerCat(coat, P) {
  const cat = orphanRig(coat), root = new THREE.Group();
  cat.root.scale.setScalar(1.15); root.add(cat.root);
  const kid = buildPerson(P, null); kid.root.scale.setScalar(0.32); kid.root.position.set(0, 0.55, 0.42); root.add(kid.root);
  return { root, head: cat.neck, held: null, cat };
}
// a little human training like a cat: a cat rig (for the walk/pose code) with its parts hidden and a small person on it
function humanize(a, who) {
  a.rig.body.children.forEach((ch) => { ch.visible = false; });
  const kid = buildPerson(personLook({ who }), null); kid.root.scale.setScalar(0.42 / CAT_SCALE); kid.root.position.y = -0.05; a.rig.body.add(kid.root);
  a.human = kid;
}

// clients wait in line outside the small door by house 1, along the front fence (Phill 2026-12-01)
// the new map (Phill 2026-12-04): outside the front fence, right of the main gate, as on the map's sandbox page
function clientX(k) { return (MAIN.x + Map3D.MAP.gate.half + 2.4 + k * 1.35) / K; }
const clientZ = (x) => Map3D.fenceZ(x * K, 1) + 1.55; // x in world units; yard units back
function updateClients(dt, t) {
  const seen = new Set(), els = document.getElementById('clients').children;
  S.queue.forEach((o, k) => {
    seen.add(o.id);
    const held = o.dog ? LOOKS.dog : lookOf(o), key = o.released ? 'rel' + o.ownerChar + o.who : (o.who || 'x' + o.skin + o.shirt + (o.french ? 'f' : '')) + '|' + (o.dog ? 'dog' : lookKey(o));
    let p = clients3.get(o.id);
    if (!p || p.key !== key) { if (p) { world.remove(p.rig.root); world.remove(p.ring); } const rig = o.released ? buildOwnerCat(o.ownerCoat, personLook({ who: o.who })) : buildPerson(personLook(o), held); world.add(rig.root); p = { rig, key, x: clientX(k), ring: null }; clients3.set(o.id, p);
      p.ring = new THREE.Mesh(G.tor(0.38, 0.04, Math.PI * 2, 28), selRingMat); p.ring.rotation.x = -Math.PI / 2; world.add(p.ring); }
    let tx = clientX(k);
    if (o.leaveSec != null) tx += (1 - o.leaveSec / LINE_TALK.walkSec) * (-12 / K - tx);
    p.x = damp(p.x, tx, 4, dt);
    const el = els[k], cls = el ? el.classList : { contains: () => false };
    const walking = Math.abs(tx - p.x) > 0.02;
    const talk = cls.contains('talking');
    p.rig.root.position.set(p.x, (talk ? Math.abs(Math.sin(t * 6)) * 0.08 : 0) + (walking ? Math.abs(Math.sin(t * 9)) * 0.05 : 0), clientZ(p.x) / K);
    p.rig.root.rotation.y = walking ? -Math.PI / 2 : -0.5 + Math.sin(t * 0.4 + k) * 0.12;
    p.rig.head.rotation.z = Math.sin(t * 0.9 + k * 1.7) * 0.08 + (talk ? Math.sin(t * 5) * 0.1 : 0);
    p.rig.head.rotation.x = cls.contains('upset') ? 0.15 : 0;
    if (o.released) p.rig.root.rotation.y = walking ? -Math.PI / 2 : 0.2;
    if (p.rig.held) { p.rig.held.root.visible = !cls.contains('lent'); const hr = p.rig.held; hr.tail.forEach((s2, i) => { if (i) s2.rotation.z = Math.sin(t * 2 - i * 0.6) * 0.25; }); hr.neck.rotation.y = Math.sin(t * 0.7 + k) * 0.3; }
    p.ring.visible = cls.contains('sel');
    p.ring.position.set(p.x, 0.02, clientZ(p.x) / K);
    p.k = k;
  });
  for (const [id, p] of clients3) if (!seen.has(id)) { world.remove(p.rig.root); world.remove(p.ring); clients3.delete(id); }
}

function updatePiles() {
  const spots = S.event && S.event.type === 'litter' ? S.event.spots : (S.event && S.event.spots) || [];
  while (piles3.length < spots.length) piles3.push(pileMesh());
  piles3.forEach((g, k) => { g.visible = k < spots.length; if (g.visible) { const p = floorPos(spots[k].x, messY(spots[k].y)); g.position.copy(p); } });
}
function updateTreatRing(t) {
  if (feast) {
    if (!treatRing) treatRing = treatRingMesh();
    treatRing.visible = true;
    const r = TREAT_RUSH.radius / 100 * WX * 0.6;
    const ha = agents.get(feast.id);
    if (ha && ha.seen && ha.rig.root.visible) treatRing.position.set(ha.pos.x, floorPos(feast.cx, feast.cy).y, ha.pos.z); // round the treated cat itself
    else treatRing.position.copy(floorPos(feast.cx, feast.cy));
    treatRing.scale.set(r, 1, r * 0.8);
    treatRing.rotation.y = t * 0.6;
    treatRing.userData.fish.position.y = 0.3 + Math.sin(t * 4) * 0.06;
    treatRing.userData.fish.scale.set(1 / r, 1, 1 / (r * 0.8));
  } else if (treatRing) treatRing.visible = false;
}

/* ================= views: the yard map, or one stage room (Phill 2026-12-01) ================= */
// view.mode 'map' | 'room'; in a room: its stage (0..6) and the cat to center on
const view = { mode: 'map', stage: 0, focusCat: null };
// Follow into the rooms: when the followed cat goes into its house, its room opens; a moment after it comes out, the map comes back.
// ◀ Map while it's inside keeps the map until it comes out (skipRoom)
let autoRoom = null, autoOut = 0, skipRoom = null;
const isInside = (id) => { const a = id && agents.get(id); return !!(a && (a.inside || (a.w && a.w.onBox))); };
function followRoom(t) {
  if (autoRoom) {
    if (view.mode !== 'room' || view.focusCat !== autoRoom) autoRoom = null;
    else if (isInside(autoRoom)) autoOut = 0;
    else if (!autoOut) autoOut = t;
    else if (t - autoOut > 0.9) { autoRoom = null; autoOut = 0; setView('map'); }
  }
  const id = typeof camLock !== 'undefined' ? camLock : null;
  if (skipRoom && !isInside(skipRoom)) skipRoom = null;
  const a = id && agents.get(id);
  // open the room only once the cat has walked all the way through its door (Phill)
  if (!a || skipRoom === id || !a.inside) return;
  if (view.mode !== 'room' || view.stage !== a.house - 1 || view.focusCat !== id) { setView('room', a.house - 1, id); autoRoom = id; autoOut = 0; }
}
const html = document.documentElement;
function setView(mode, stage, catId) {
  view.mode = mode;
  if (stage != null) view.stage = stage;
  view.focusCat = catId || null;
  camera = mode === 'room' ? Room.roomCamera : Yard.yardCamera;
  html.classList.toggle('g3room', mode === 'room');
  roomBar.hidden = mode !== 'room';
  if (mode === 'room') { roomTitle.textContent = 'Room ' + (view.stage + 1); roomSub.textContent = (typeof STAGES !== 'undefined' && STAGES[view.stage] ? STAGES[view.stage].name || STAGES[view.stage] : ''); }
  size = '';
  renderer.shadowMap.needsUpdate = true;
}
// open the room a cat is in (the panel's tap, Phill: "they see the cat sitting on the toilet/litter")
function openCatRoom(id) { const a = agents.get(id); if (!a || a.house == null) return false; setView('room', a.house - 1, id); return true; }
window.g3dView = { setView, openCatRoom, get mode() { return view.mode; }, get stage() { return view.stage; } };

// the cats each room shows: the academy cats at that stage (they share the room's stalls, S.rooms)
function roomCats(stage) {
  const list = [];
  S.slots.forEach((sl, i) => { const c = sl && sl.cat; if (c && !c.human && (c.stage | 0) === stage) list.push({ c, i }); });
  return list;
}
const roomStalls = (stage) => Math.max(0, (S.rooms && S.rooms[stage]) || 0); // 0 after a giant wrecked the house
const inTimes = new Map(); // cat id -> { t0, out } when it went onto / came off its box, for the hop up/down
function syncRoom(dt, t) {
  const list = roomCats(view.stage), n = roomStalls(view.stage);
  const dirtyHere = typeof roomDirty === 'function' && roomDirty(view.stage);
  Room.setRoom(view.stage, n, t, dirtyHere);
  roomCleanBtn.hidden = !dirtyHere;
  syncAddBtn();
  const shown = [];
  list.forEach(({ c }, k) => {
    const a = agents.get(c.id), w = a && a.w;
    const on = !!(w && w.onBox);
    let rec = inTimes.get(c.id);
    if (on && (!rec || rec.out != null)) { rec = { t0: t, out: null }; inTimes.set(c.id, rec); }
    if (!on && rec && rec.out == null) rec.out = t;
    if (!rec) return;
    let phase, p;
    if (rec.out == null) { const e = t - rec.t0; if (e < 0.5) { phase = 'hopup'; p = e / 0.5; } else { phase = 'use'; p = 0; } }
    else { const e = t - rec.out; if (e < 0.5) { phase = 'hopdown'; p = e / 0.5; } else { inTimes.delete(c.id); return; } }
    if (on) rec.stall = Math.max(0, Math.min(n - 1, w.stallNo | 0));
    const k2 = rec.stall | 0;
    shown.push({ id: c.id, look: rigOf ? rigOf(c) : c.char, build: c.orphan ? () => orphanRig(c.coat) : null, phase, p, stall: k2, tense: w && w.el.classList.contains('tense'), tail: w ? parseFloat(w.el.style.getPropertyValue('--tail')) || 0 : 0 });
    if (view.focusCat === c.id) Room.setFocusStall(k2, t);
  });
  Room.syncRoomCats(shown, dt, t);
  Room.updateRoom(dt, t);
  const who = shown.length ? shown.map((x) => (S.slots.find((sl) => sl && sl.cat && sl.cat.id === x.id) || {}).cat).filter(Boolean).map((c) => c.name).join(', ') : '';
  const txt = (who ? who + (shown.length > 1 ? ' are' : ' is') + ' in here' : 'Nobody in here right now') + ' · ' + (n ? n + (n > 1 ? ' stalls' : ' stall') : 'No stalls (a giant wrecked them): buy new ones') + (dirtyHere ? ' · Dirty' : '');
  if (roomNote.textContent !== txt) roomNote.textContent = txt;
}

/* ================= yard camera: drag to turn, pinch or wheel to zoom; in a room, drag swings it a little ================= */
const YC = Yard.yardCam;
function resetView() { if (view.mode === 'room') Room.centerRoom(); else Yard.resetYardView(); }
window.panTo = () => {}; // V2's academy pans don't apply to the yard map (it shows the whole yard)

const pointers = new Map();
let drag = null, pinch = null, suppressClick = false;
const ZOOM_MIN = 0.35, ZOOM_MAX = 1.5; // the closest and farthest zoom (Phill 2026-12-02: less restricted; was 1.3 out)
const YARD_MID = new THREE.Vector3(0, 0, -0.9); // the new map's middle (map3d.js useMap view)
let followId = null, followZoom = false;
// Close-up (Phill 2026-12-03): tapping a cat's profile picture swings the camera to the kitten pen side of that cat, at almost eye level, close
// enough to see its whole body and tail, and keeps following it. It ends (normal camera back) when Follow lets go (drag, pinch,
// ✕ on the follow tag, a view button, another cat) or the profile closes (another cat picked, or the card gone).
// Phill (2026-12-03, after trying it): keep the cat centered while it walks, and look from almost eye level so the buildings
// behind it show. pitch: 0.15 rad (about 9° down, Claude's pick). frame: the height, in yard units, kept in view around a cat
// at scale 1 (a yard cat is about 0.7 tall, 0.9 with the tail out; Claude's pick), × the cat's own scale (orphans are bigger).
// fill: how much of the open window that frame fills. mid: the cat's middle, where the camera aims. glide: how fast the aim
// catches up after the tap (afterwards it rides with the cat, so walking never pulls it off center). turn / zoomEase: swing-round
// and zoom rates. reach: how far past the lawn's middle line the camera may sit, so it stays over the pen (the lawn is 3.3 each
// side of it). Phill (2026-12-03, "too close, zoom out a bit"): fill 0.5 → 0.38 and reach 1.0 → 2.4, about a third farther back;
// then ("zoom out more") fill 0.28 and reach 3.2 (the camera still stays over the lawn), about a third farther again.
const CLOSE = { pitch: 0.15, frame: 0.9, fill: 0.28, mid: 0.32, glide: 3, turn: 1.4, zoomEase: 2.2, reach: 3.2,
  propH: 1.15, rockH: 0.5, clear: 0.15 }; // propH / rockH: how tall a lawn prop (tunnel, cube, bridge, bush) / a rock is; when one stands between the camera and the cat, the camera tilts up just enough to look over it (+ clear)
// View mode (Phill 2026-12-03, the tracker lines): the overview the game starts in and ⟲ View brings back. Kitten pen, Check for giants,
// the close-up and Follow end it; dragging, pinching and zooming the overview keep it. Only ⟲ View starts it again.
let viewCam = true;
let attLockId = null; // the attendant the camera is locked on (Phill 2026-12-04: tapping an attendant locks the camera on them like a cat's profile does)
function dropAtt() { if (!attLockId) return; attLockId = null; if (typeof lastKey !== 'undefined') lastKey = ''; if (typeof render === 'function') render(); }
let shot = null; // a tutorial shot (Phill 2026-12-05), see startShot at the end of this file
let closeId = null, closeOff = null, closeOwnLock = false, closeLocked = false; // closeLocked: Follow took the cat too (not on layouts without Follow)
const closeAim = new THREE.Vector3();
function startClose(id) {
  const a = agents.get(id); if (!a) return;
  if (typeof setCamLock === 'function' && (typeof camLock === 'undefined' || camLock !== id)) { setCamLock(id); closeOwnLock = true; }
  else closeOwnLock = false;
  closeLocked = typeof camLock !== 'undefined' && camLock === id;
  viewCam = false;
  closeId = id; closeOff = null; followId = id; followZoom = false; YC.goal = null; YC.fovGoal = 30; YC.vYaw = 0;
  leaveGiantMode();
}
function endClose(release) {
  shot = null; // any other camera move ends a tutorial shot
  dropAtt();
  if (!closeId) return;
  if (release && closeOwnLock && typeof camLock !== 'undefined' && camLock === closeId && typeof setCamLock === 'function') setCamLock(null);
  closeId = null; closeOff = null; closeOwnLock = false; closeLocked = false;
}
// Phill (2026-12-03): the close-up camera always sits on the kitten pen side of the cat, looking out at it, so the houses and
// what's going on behind the cat show. The camera's yaw = the way from the cat to the nearest point of the pen's middle line
// (on the new map: along the pen's long side, through its middle, half its length). null when the cat is on that line.
function penSide(x, z) {
  const cx = THREE.MathUtils.clamp(x, PEN.x - PEN.ax * 0.5, PEN.x + PEN.ax * 0.5);
  const dx = cx - x, dz = PEN.z - z, d = Math.hypot(dx, dz);
  return d < 0.3 ? null : { yaw: Math.atan2(dx, dz), d };
}
// the lowest tilt that sees the cat over every lawn prop between it and the camera (the camera's spot on the ground at that yaw)
function overProps(aim, yaw, dist) {
  let pitch = CLOSE.pitch;
  const flat = dist * Math.cos(CLOSE.pitch), ux = Math.sin(yaw), uz = Math.cos(yaw);
  for (const [ox, oz, r] of Yard.OBSTACLES) {
    const t = (ox - aim.x) * ux + (oz - aim.z) * uz; // how far along the line from the cat toward the camera
    if (t <= 0 || t >= flat + r) continue;
    const side = Math.abs((ox - aim.x) * uz - (oz - aim.z) * ux);
    if (side >= r) continue;
    const near = Math.max(0.2, t - Math.sqrt(r * r - side * side)); // where the line enters the prop
    const h = (r < 0.5 ? CLOSE.rockH : CLOSE.propH) + CLOSE.clear - aim.y;
    if (h > 0) pitch = Math.max(pitch, Math.atan2(h, near));
  }
  return Math.min(pitch, 1.0);
}
function closeUp(a, dt) {
  const p = a.rig.root.position, sc = a.rig.root.scale.x || 1;
  closeAim.set(p.x * K, p.y * K + CLOSE.mid * sc, p.z * K);
  // the aim rides with the cat; only the gap left from the tap glides shut, so the cat stays centered as it walks
  if (!closeOff) closeOff = YC.target.clone().sub(closeAim);
  closeOff.multiplyScalar(Math.exp(-CLOSE.glide * dt));
  YC.goal = null; YC.vYaw = 0;
  YC.target.copy(closeAim).add(closeOff);
  const pen = penSide(closeAim.x, closeAim.z);
  if (pen) YC.yaw += angleTo(YC.yaw, pen.yaw) * (1 - Math.exp(-CLOSE.turn * dt));
  let dist = Yard.distToFit(CLOSE.frame * sc, CLOSE.fill);
  if (pen) dist = Math.min(dist, (pen.d + CLOSE.reach) / Math.cos(CLOSE.pitch)); // never past the far side of the pen
  YC.pitch = damp(YC.pitch, overProps(closeAim, YC.yaw, dist), CLOSE.zoomEase, dt);
  YC.zoom = damp(YC.zoom, Yard.zoomForDist(dist), CLOSE.zoomEase, dt);
}
// Camera controls (Phill 2026-12-02: smoother, freer): one finger / left mouse drags the yard around at any zoom; two fingers pinch to zoom,
// move together to pan and twist to turn; right mouse (or Ctrl + drag) turns and tilts; the wheel zooms. Zooming back out drifts the
// yard back to the middle, so all the way out it is centered. Dragging lets go of Follow.
function zoomTo(z) {
  z = THREE.MathUtils.clamp(z, Math.min(ZOOM_MIN, YC.zoom), ZOOM_MAX); // never jumps out when a fixed view sits closer than ZOOM_MIN
  if (z > YC.zoom && YC.fovGoal === 30) { const f = YC.zoom >= 1 ? 1 : THREE.MathUtils.clamp((z - YC.zoom) / (1 - YC.zoom), 0, 1); YC.target.lerp(Yard.homeTarget ? Yard.homeTarget() : YARD_MID, f); }
  YC.zoom = z; followZoom = false; endClose(false);
}
function letGoFollow() { endClose(false); dropAtt(); if (typeof camLock !== 'undefined' && camLock && typeof setCamLock === 'function') setCamLock(null); followZoom = false; }
const twoUp = () => { const [a, b] = [...pointers.values()]; return { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, ang: Math.atan2(b.y - a.y, b.x - a.x) }; };
wrap.addEventListener('pointerdown', (e) => {
  if (e.button === 1 || e.button > 2) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, turn: e.button === 2 || e.ctrlKey };
  if (pointers.size === 2) { const g = twoUp(); pinch = { ...g, z: YC.zoom, d0: g.d }; if (drag) drag.moved = true; }
  YC.goal = null;
}, true);
wrap.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size >= 2 && pinch) {
    if (view.mode === 'map') {
      const g = twoUp(); letGoFollow();
      zoomTo(pinch.z * pinch.d0 / g.d);
      Yard.panYard(g.mx - pinch.mx, g.my - pinch.my);
      let da = g.ang - pinch.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); YC.yaw -= da;
      pinch.mx = g.mx; pinch.my = g.my; pinch.ang = g.ang;
    }
    return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) { drag.moved = true; yard.classList.add('dragging'); if (view.mode === 'map') letGoFollow(); }
  if (drag.moved) {
    if (view.mode === 'room') Room.swingRoom(-dx * 1.6 / Math.max(320, wrap.clientWidth));
    else if (drag.turn) { YC.yaw -= dx * 0.006; YC.pitch = THREE.MathUtils.clamp(YC.pitch + dy * 0.004, 0.3, 1.45); }
    else Yard.panYard(dx, dy);
  }
  drag.x = e.clientX; drag.y = e.clientY;
});
const endPointer = (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (pointers.size === 1 && drag) { const [p] = [...pointers.values()]; drag.x = p.x; drag.y = p.y; drag.moved = true; } // one finger left after a pinch: carry on from where it is, no jump
  if (pointers.size === 0) {
    if (drag && drag.moved) { suppressClick = true; setTimeout(() => { suppressClick = false; }, 80); }
    else if (drag && view.mode === 'map' && (e.target === canvas || (wrap.contains(e.target) && !e.target.closest('button, [data-act], a, input')))) tapYard(e.clientX, e.clientY);
    drag = null; yard.classList.remove('dragging');
  }
};
addEventListener('pointerup', endPointer);
addEventListener('pointercancel', endPointer);
addEventListener('click', (e) => { if (suppressClick && wrap.contains(e.target)) { e.stopPropagation(); e.preventDefault(); suppressClick = false; } }, true);
wrap.addEventListener('wheel', (e) => { e.preventDefault(); if (view.mode === 'map') { YC.goal = null; zoomTo(YC.zoom * Math.exp(e.deltaY * 0.0015)); } }, { passive: false });
// a tap on a house opens its room
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function tapYard(x, y) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, Yard.yardCamera);
  // as in Phill's yard mock: a gate opens or closes when tapped; a house bounces (with stars) and opens its stage room
  const gh = ray.intersectObjects(Yard.GATES.map((g) => g.group), true), hh = ray.intersectObjects(Yard.houses, true);
  if (gh.length && (!hh.length || gh[0].distance < hh[0].distance)) {
    let o = gh[0].object; while (o && !(o.userData && o.userData.kind === 'gate')) o = o.parent;
    if (o) { const G = Yard.GATES[o.userData.gate]; G.goal = G.goal ? 0 : 1; return; }
  }
  const hit = hh[0];
  if (!hit) return;
  let g = hit.object; while (g && !(g.userData && g.userData.kind === 'house')) g = g.parent;
  if (g) { Yard.bounceHouse(g.userData.n); Yard.pop(Yard.starTex, g.position.clone().add(new THREE.Vector3(0, 3.6, 0)), 3, 0.6); setView('room', g.userData.n - 1, null); }
}
// the panel's cat taps (face list, fold row, Cats sheet): a cat that's inside its house opens its room
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act="rosterpick"], [data-act="pick"], [data-act="catface"], [data-act="select"], [data-act="camlock"], .stackcard[data-id], #catpick [data-id], .portrait');
  if (!b) return;
  if (b.classList.contains('attpic')) return; // an attendant's picture (render.js attgo)
  const id = b.dataset.id || (b.classList.contains('portrait') && typeof selCat !== 'undefined' ? selCat : null); if (!id) return;
  if (b.dataset.act === 'camlock' && typeof camLock !== 'undefined' && camLock === id) return; // turning Follow off
  // the profile picture: the close-up (Phill 2026-12-03). It's a camera button of its own, so it works with No follow lock on too.
  if (b.classList.contains('portrait')) {
    if (skipRoom === id) skipRoom = null;
    setTimeout(() => {
      const a = agents.get(id); if (!a) return;
      if (a.inside || (a.w && a.w.onBox)) { openCatRoom(id); return; } // inside its house: its room, as before
      if (view.mode === 'room') { if (view.focusCat && isInside(view.focusCat)) skipRoom = view.focusCat; autoRoom = null; setView('map'); }
      startClose(id);
    }, 0);
    return;
  }
  if (typeof noFollow !== 'undefined' && noFollow && b.dataset.act !== 'camlock') return; // No follow lock: picking a cat keeps the view
  if (skipRoom === id) skipRoom = null;
  setTimeout(() => {
    const a = agents.get(id);
    if (a && (a.inside || (a.w && a.w.onBox))) openCatRoom(id);
    else if (a && view.mode === 'room') { // a cat outside: leave the room and go to it (Phill)
      if (view.focusCat && isInside(view.focusCat)) skipRoom = view.focusCat;
      autoRoom = null; setView('map');
    }
  }, 0);
}, true);

const viewBtn = document.createElement('button');
viewBtn.className = 'viewbtn'; viewBtn.type = 'button'; viewBtn.textContent = '⟲ View';
viewBtn.setAttribute('aria-label', 'Reset the 3D view');
viewBtn.addEventListener('click', (e) => { e.stopPropagation(); endClose(true); resetView(); });
// Kitten pen view (Phill): a button beside View that looks out at the gates from inside the lawn
const penBtn = document.createElement('button');
penBtn.className = 'viewbtn penbtn3d'; penBtn.type = 'button'; penBtn.textContent = 'Kitten pen';
penBtn.setAttribute('aria-label', 'Look out at the gates from the kitten pen');
penBtn.addEventListener('click', (e) => {
  e.stopPropagation(); endClose(true);
  if (typeof camLock !== 'undefined' && camLock && typeof setCamLock === 'function') setCamLock(null);
  if (view.mode === 'room') { if (view.focusCat && isInside(view.focusCat)) skipRoom = view.focusCat; autoRoom = null; setView('map'); }
  Yard.penYardView();
});
// Check for giants (Phill): the kitten pen's spot, tilted up to the horizon where giants walk in from
const giantViewBtn = document.createElement('button');
giantViewBtn.className = 'viewbtn giantbtn3d'; giantViewBtn.type = 'button'; giantViewBtn.textContent = 'Check for giants';
giantViewBtn.setAttribute('aria-label', 'Look out to the horizon for giants');
giantViewBtn.addEventListener('click', (e) => {
  e.stopPropagation(); endClose(true);
  if (typeof camLock !== 'undefined' && camLock && typeof setCamLock === 'function') setCamLock(null);
  if (view.mode === 'room') { if (view.focusCat && isInside(view.focusCat)) skipRoom = view.focusCat; autoRoom = null; setView('map'); }
  Yard.giantYardView(); giantMode = true; if (typeof setViewMute === 'function') setViewMute(true);
});
// the giant view's quiet (Phill): the music comes back when you pick another view, open a room or follow a cat
let giantMode = false;
function leaveGiantMode() { if (!giantMode) return; giantMode = false; if (typeof setViewMute === 'function') setViewMute(false); }
viewBtn.addEventListener('click', leaveGiantMode); penBtn.addEventListener('click', leaveGiantMode);
viewBtn.addEventListener('click', () => { viewCam = true; }); penBtn.addEventListener('click', () => { viewCam = false; }); giantViewBtn.addEventListener('click', () => { viewCam = false; });
// No follow lock (Phill 2026-12-03): moved out of the cat panel into a floating pill with the other camera buttons; the game's own
// click handler (data-act="nofollow") switches it, and placeNoFollow keeps its look in step
const nfBtn = document.createElement('button');
nfBtn.className = 'viewbtn nofollow3d'; nfBtn.type = 'button'; nfBtn.dataset.act = 'nofollow'; nfBtn.textContent = 'No follow lock';
nfBtn.title = "When on, tapping a cat doesn't move the camera";
function placeNoFollow() {
  const on = typeof noFollow !== 'undefined' && !!noFollow, show = typeof camAvail !== 'function' || camAvail();
  if (nfBtn.classList.contains('on') !== on) { nfBtn.classList.toggle('on', on); nfBtn.setAttribute('aria-pressed', String(on)); }
  if (nfBtn.hidden === show) nfBtn.hidden = !show;
}
placeNoFollow();
const viewBtns = document.createElement('div');
viewBtns.className = 'viewbtns';
viewBtns.append(nfBtn, giantViewBtn, penBtn, viewBtn);
const hole = document.createElement('div');
hole.className = 'hole3d';
yard.appendChild(hole);
hole.appendChild(viewBtns);

/* Tracker lines (Phill 2026-12-03): on slab phones, while the more-cats faces are open over the academy and the camera is in View
   mode, a thin blue line runs from each face to its cat and follows it every frame. Claude's picks: a cat inside its house gets a
   dashed line to that house's door; a cat off the edge of the academy window gets a line to that edge with an arrowhead pointing
   its way; a face scrolled out of the column, or a cat that isn't on the map (going out the gate), gets no line. */
const TRACK = { color: '#3b63e0', width: 2, halo: 4, dot: 3.5, arrow: 8, edge: 4, mid: 0.4 }; // mid: where on the cat the line ends, world units above its feet (a cat is about 1 tall)
const SVGNS = 'http://www.w3.org/2000/svg';
const trackSvg = document.createElementNS(SVGNS, 'svg');
trackSvg.setAttribute('class', 'track3d'); trackSvg.setAttribute('aria-hidden', 'true'); trackSvg.style.display = 'none';
document.body.appendChild(trackSvg);
const trackLines = new Map(); // cat id -> { g, halo, line, dot, arrow }
function trackEl(id) {
  let t = trackLines.get(id); if (t) return t;
  const g = document.createElementNS(SVGNS, 'g'), mk = (n) => { const e = document.createElementNS(SVGNS, n); g.appendChild(e); return e; };
  t = { g, halo: mk('line'), line: mk('line'), dot: mk('circle'), arrow: mk('polygon') };
  t.halo.setAttribute('class', 'trh'); t.line.setAttribute('class', 'trl'); t.dot.setAttribute('class', 'trd'); t.arrow.setAttribute('class', 'tra');
  t.dot.setAttribute('r', TRACK.dot);
  trackSvg.appendChild(g); trackLines.set(id, t); return t;
}
// the part of the line from s to e inside box b: the end point (with t, how far along), or null when the line never enters the box
function clipEnd(s, e, b) {
  let t0 = 0, t1 = 1; const dx = e.x - s.x, dy = e.y - s.y;
  for (const [p, q] of [[-dx, s.x - b.l], [dx, b.r - s.x], [-dy, s.y - b.t], [dy, b.b - s.y]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return t1 > t0 ? { x: s.x + dx * t1, y: s.y + dy * t1, t: t1 } : null;
}
const trackV = new THREE.Vector3();
function placeTrackers() {
  // the desktop See all faces (Phill 2026-12-05) get their lines in any camera mode on the map; the phone column only in View mode
  const fl = document.getElementById('seefloat'), st = fl ? fl.querySelector('.sfgrid') : document.querySelector('body > .catstack'), side = document.getElementById('side'), chat = document.getElementById('chatsheet');
  const lk = typeof camLock !== 'undefined' ? camLock : null;
  if (lk) viewCam = false; // Follow took over the camera
  const on = !!st && view.mode === 'map' && cr && (fl ? true : viewCam && !closeId && !lk && !giantMode && (typeof foldQ === 'undefined' || !foldQ.matches))
    && (!chat || chat.hidden) && !(side && /^(door|catlist|ups)$/.test(side.dataset.tab || ''));
  const used = new Set();
  if (on) {
    const wr = wrap.getBoundingClientRect(), sr = st.getBoundingClientRect();
    const box = { l: wr.left + TRACK.edge, r: wr.right - TRACK.edge, t: wr.top + TRACK.edge, b: wr.bottom - TRACK.edge };
    for (const f of st.querySelectorAll('.catface[data-id]')) {
      const id = f.dataset.id, a = agents.get(id); if (!a) continue;
      const fr = f.getBoundingClientRect();
      const fy = (fr.top + fr.bottom) / 2; if (fy < sr.top || fy > sr.bottom) continue; // scrolled out of the column
      let inside = false;
      if (a.rig.root.visible) { const p = a.rig.root.position; trackV.set(p.x, p.y + TRACK.mid * (a.rig.root.scale.x || 1), p.z); }
      else if (a.inside && a.house) { const d = Yard.doorPoint(a.house, 0.1); trackV.set(d.x / K, 0.45 / K, d.z / K); inside = true; }
      else continue;
      const e = screenOf(trackV); if (!(e.z < 1)) continue; // behind the camera
      const c = { x: (fr.left + fr.right) / 2, y: fy }, dx = e.x - c.x, dy = e.y - c.y;
      if (Math.hypot(dx, dy) < fr.width / 2) continue; // the cat is right under its own face
      const k = Math.min((fr.width / 2 + 1) / Math.max(1e-6, Math.abs(dx)), (fr.height / 2 + 1) / Math.max(1e-6, Math.abs(dy)));
      const s = { x: c.x + dx * k, y: c.y + dy * k }; // where the line leaves the face's edge
      const offEdge = e.x < box.l || e.x > box.r || e.y < box.t || e.y > box.b;
      const end = offEdge ? clipEnd(s, e, box) : e; if (!end) continue;
      const t = trackEl(id); used.add(id); t.g.style.display = '';
      for (const ln of [t.halo, t.line]) { ln.setAttribute('x1', s.x.toFixed(1)); ln.setAttribute('y1', s.y.toFixed(1)); ln.setAttribute('x2', end.x.toFixed(1)); ln.setAttribute('y2', end.y.toFixed(1)); }
      t.g.classList.toggle('inroom', inside); t.g.classList.toggle('offmap', offEdge);
      if (offEdge) { // an arrowhead at the edge, pointing on toward the cat
        const ang = Math.atan2(e.y - s.y, e.x - s.x), A = TRACK.arrow, ca = Math.cos(ang), sa = Math.sin(ang);
        const pt = (u, v) => (end.x + u * ca - v * sa).toFixed(1) + ',' + (end.y + u * sa + v * ca).toFixed(1);
        t.arrow.setAttribute('points', pt(0, 0) + ' ' + pt(-A, -A * 0.55) + ' ' + pt(-A, A * 0.55));
      } else { t.dot.setAttribute('cx', end.x.toFixed(1)); t.dot.setAttribute('cy', end.y.toFixed(1)); }
    }
  }
  for (const [id, t] of trackLines) if (!used.has(id)) { if (!agents.has(id)) { t.g.remove(); trackLines.delete(id); } else t.g.style.display = 'none'; }
  const show = used.size > 0; if ((trackSvg.style.display !== 'none') !== show) trackSvg.style.display = show ? '' : 'none';
}
window.__g3dTrack = { get viewCam() { return viewCam; }, lines: () => [...trackLines].filter(([, t]) => t.g.style.display !== 'none').map(([id, t]) => ({ id, x1: +t.line.getAttribute('x1'), y1: +t.line.getAttribute('y1'), x2: +t.line.getAttribute('x2'), y2: +t.line.getAttribute('y2'), inroom: t.g.classList.contains('inroom'), offmap: t.g.classList.contains('offmap') })) };
// the Attendants square (Phill 2026-12-02): floats over the academy at the bottom left, like the view buttons on the right
const attFloat = document.createElement('div'); attFloat.className = 'attfloat'; hole.appendChild(attFloat);
function placeAttFloat() { const h = view.mode === 'map' && typeof window.attBtn === 'function' ? window.attBtn() : ''; if (attFloat.dataset.h !== h) { attFloat.dataset.h = h; attFloat.innerHTML = h; } }
for (const id of ['alerts', 'camtag']) { const el = document.getElementById(id); if (el) hole.appendChild(el); }
// the room view's bar: which room, who's in it, back to the map
const roomBar = document.createElement('div');
roomBar.className = 'roombar3d'; roomBar.hidden = true;
roomBar.innerHTML = '<button type="button" class="back3d" aria-label="Back to the academy map">◀ Map</button><span class="rn3d"><b></b><small></small></span>';
const roomTitle = roomBar.querySelector('b'), roomSub = roomBar.querySelector('small');
roomBar.querySelector('.back3d').addEventListener('click', (e) => { e.stopPropagation(); if (view.focusCat && isInside(view.focusCat)) skipRoom = view.focusCat; autoRoom = null; setView('map'); });
hole.appendChild(roomBar);
// add a stall to this room (Phill: bought inside the room view)
const addBtn = document.createElement('button');
addBtn.type = 'button'; addBtn.className = 'add3d';
addBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (typeof buyRoomStall !== 'function' || !buyRoomStall(view.stage)) { if (typeof playSound === 'function') playSound('notreats'); return; }
  if (typeof playSound === 'function') playSound('flush');
  if (typeof render === 'function') { lastKey = ''; render(); }
  if (typeof live === 'function') live();
  // no new-stall celebration in 3D (Phill 2026-12-05: removed); the flush still plays
  Room.setRoom(view.stage, roomStalls(view.stage), performance.now() / 1000, typeof roomDirty === 'function' && roomDirty(view.stage));
});
roomBar.appendChild(addBtn);
const roomCleanBtn = document.createElement('button');
roomCleanBtn.type = 'button'; roomCleanBtn.className = 'clean3d inroom'; roomCleanBtn.hidden = true; roomCleanBtn.innerHTML = '🧽 Clean room';
roomCleanBtn.setAttribute('aria-label', 'Clean this room');
roomCleanBtn.addEventListener('click', (e) => cleanTap(view.stage, e));
roomBar.appendChild(roomCleanBtn);
let addKey = '';
function syncAddBtn() {
  const price = ROOMS.stallPrice, can = S.coins >= price, k = price + '|' + can;
  if (k === addKey) return; addKey = k;
  addBtn.innerHTML = '+ Stall <small>🪙 ' + price + '</small>';
  addBtn.disabled = !can;
  addBtn.setAttribute('aria-label', 'Add a stall to this room, ' + price + ' coins');
}
const roomNote = document.createElement('p');
roomNote.className = 'roomnote3d';
roomBar.appendChild(roomNote);

/* ================= the V2 buttons ride on top of their 3D models ================= */
let cr = null;
const parentRects = new Map();
function prect(el) { const p = el.offsetParent || el.parentElement; if (!p) return null; let r = parentRects.get(p); if (!r) { r = p.getBoundingClientRect(); parentRects.set(p, r); } return r; }
const tmpV = new THREE.Vector3();
// v: a point in world's units (yard / K)
function screenOf(v) { tmpV.copy(v).applyMatrix4(world.matrixWorld).project(camera); return { x: cr.left + (tmpV.x * 0.5 + 0.5) * cr.width, y: cr.top + (-tmpV.y * 0.5 + 0.5) * cr.height, z: tmpV.z }; }
function pin(el, feet, height, wRatio = 0.85, minW = 30) {
  if (!el || !el.isConnected) return null;
  const r = prect(el); if (!r) return null;
  const a = screenOf(feet), b = screenOf(new THREE.Vector3(feet.x, feet.y + height, feet.z));
  const h = Math.max(24, a.y - b.y);
  el.style.left = (a.x - r.left).toFixed(1) + 'px';
  el.style.top = (a.y - r.top).toFixed(1) + 'px';
  el.style.setProperty('--h3', h.toFixed(1) + 'px');
  el.style.setProperty('--w3', Math.max(minW, h * wRatio).toFixed(1) + 'px');
  return h;
}
function pinAt(el, feet, lift) {
  if (!el || !el.isConnected) return;
  const r = prect(el); if (!r) return;
  const a = screenOf(feet);
  el.style.left = (a.x - r.left).toFixed(1) + 'px';
  el.style.top = (a.y - r.top).toFixed(1) + 'px';
  if (lift != null) el.style.setProperty('--lift', lift.toFixed(1) + 'px');
}
const OFF = (el) => { if (el && el.isConnected) { el.style.left = '-9999px'; el.style.top = '-9999px'; } };
function placeOverlays() {
  parentRects.clear();
  cr = canvas.getBoundingClientRect();
  if (view.mode === 'room') return; // the yard's buttons are hidden in the room view (CSS: html.g3room)
  for (const [id, a] of agents) {
    const w = a.w; if (!w) continue;
    if (!a.rig.root.visible) { OFF(w.el); if (w.cta) OFF(w.cta); if (w.dem) OFF(w.dem); if (w.dct) OFF(w.dct); if (w.use && w.use.bar) OFF(w.use.bar); continue; }
    const feet = a.rig.root.position;
    const h = pin(w.el, feet, a.wSleep > 0.5 ? 0.75 : 1.15, 0.8) || 40;
    if (w.cta) pinAt(w.cta, feet, h);
    if (w.dem) pinAt(w.dem, feet, h + 6);
    if (w.dct) pinAt(w.dct, feet, h + 6); // the ding countdown over a cat waiting at a full room
    if (w.use && w.use.bar) pinAt(w.use.bar, feet, h + 4);
    if (feast && feast.shoo && feast.id === id) pinAt(feast.shoo, feet, h + 10);
  }
  for (const a of dogAgents.values()) { const d = a.d; if (!d) continue; const h = pin(d.el, a.rig.root.position, 1.1, 0.8) || 40; if (d.btn) pinAt(d.btn, a.rig.root.position, h); }
  const els = document.getElementById('clients').children;
  for (const p of clients3.values()) { const el = els[p.k]; if (el) pin(el, new THREE.Vector3(p.x, 0.85, clientZ(p.x) / K), 1.25, 0.55); }
  // stalls: each V2 stall box sits on the door of its cat's house (the clean-up sponge with it); empty ones go off screen
  const se = document.getElementById('stalls').children, perHouse = {};
  for (let i = 0; i < se.length; i++) {
    const el = se[i], sl = S.slots[i], c = sl && sl.cat, r = prect(el); if (!r) continue;
    if (!c) { OFF(el); continue; }
    const n = clamp((c.stage | 0) + 1, 1, 7), k = perHouse[n] = (perHouse[n] || 0) + 1;
    const d = Yard.doorPoint(n, 0.2, (k - 1) * 0.5);
    const a = screenOf(new THREE.Vector3((d.x - 0.35) / K, 0, d.z / K)), b = screenOf(new THREE.Vector3((d.x + 0.35) / K, 0.7 / K, d.z / K));
    const L = Math.min(a.x, b.x), T = Math.min(a.y, b.y), W = Math.max(26, Math.abs(b.x - a.x)), H = Math.max(26, Math.abs(a.y - b.y));
    Object.assign(el.style, { left: (L - r.left).toFixed(1) + 'px', top: (T - r.top).toFixed(1) + 'px', width: W.toFixed(1) + 'px', height: H.toFixed(1) + 'px' });
  }
  const pe = document.getElementById('mess').children;
  for (let k = 0; k < pe.length; k++) if (piles3[k] && piles3[k].visible) { const h = pin(pe[k], piles3[k].position, 0.3, 2.2, 36); if (h) pe[k].style.transform = 'translate(-50%,-70%)'; }
}

/* ================= main loop ================= */
let last = performance.now(), fpsN = 0, fpsT = 0, size = '';
function resize() {
  // the canvas fills the screen; the yard / room is framed in the hole (the open window between the panels)
  const w = Math.max(1, yard.clientWidth), h = Math.max(1, yard.clientHeight);
  const yr = yard.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
  const hy = Math.round(wr.top - yr.top), hh = Math.max(40, Math.round(wr.height)), hx = Math.round(wr.left - yr.left), hw = Math.max(40, Math.round(wr.width));
  const k = [w, h, hx, hy, hw, hh, view.mode].join('x');
  if (k === size) return;
  size = k;
  Object.assign(hole.style, { left: hx + 'px', top: hy + 'px', width: hw + 'px', height: hh + 'px' });
  renderer.setSize(w, h, false);
  const top = hy, dock = Math.max(0, h - (hy + hh));
  Yard.resizeYard(w, h, top, dock);
  Room.resizeRoom(w, h, top, dock, performance.now() / 1000);
  renderer.shadowMap.needsUpdate = true;
}
new ResizeObserver(() => { size = ''; }).observe(yard);
function loop(now) {
  try { loopBody(now); } catch (err) {
    if (!loop.warned) { loop.warned = true; console.error('3D frame error (the game keeps running):', err); }
    // a broken spot or camera can't stick: drop saved spots and put the camera back
    savedPos = {}; try { localStorage.removeItem(POS_KEY); } catch (e) {}
    for (const a of agents.values()) if (!fin(a.s) || !fin(a.o) || !fin(a.yaw)) { a.s = Math.random(); a.o = 0; a.yaw = Math.PI; }
    if (!fin(YC.target.x) || !fin(YC.target.z) || !fin(YC.zoom) || !fin(YC.yaw) || !fin(YC.pitch)) { YC.target.set(0, 0, -1.4); YC.zoom = 1; YC.yaw = 0; YC.pitch = 0.8; YC.goal = null; }
    requestAnimationFrame(loop);
  }
}
function loopBody(now) {
  if (!fin(YC.target.x) || !fin(YC.target.z) || !fin(YC.zoom)) { YC.target.set(0, 0, -1.4); YC.zoom = 1; YC.goal = null; } // never stuck on a broken camera
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const t = now / 1000;
  if (typeof S !== 'undefined' && S) {
    resize();
    updateAgents(dt, t);
    updateDogs(dt, t);
    updateClients(dt, t);
    updateKittens(dt, t);
    const hold = typeof tutPause === 'function' && tutPause(); // a tutorial tip is up: the drop-off and the giant wait too
    updateDropper(hold ? 0 : dt, t);
    updateGiant(hold ? 0 : dt, t);
    updateAttendants(dt, t);
    updatePiles();
    updateTreatRing(t);
    followRoom(t);
    if (view.mode === 'room') {
      leaveGiantMode();
      syncRoom(dt, t);
      Room.OUTLINE_K && (Room.OUTLINE_K.value = Room.OUTLINE_K.value); Kit.KIT_OUTK.value = Room.OUTLINE_K.value; // orphans in a room: the room's own thinning
      renderer.render(Room.roomScene, Room.roomCamera);
    } else {
      Yard.updateYard(dt);
      // follow the cat V2's Follow locks onto, when zoomed in
      const lockA = typeof camLock !== 'undefined' && camLock && agents.get(camLock);
      // Follow (Phill): the camera glides over to the cat and zooms in, slowly, to the closest zoom; then it keeps the cat centered
      const lockId = lockA ? camLock : null;
      if (giantMode && lockId) leaveGiantMode();
      const lkNow = typeof camLock !== 'undefined' ? camLock : null;
      if (closeId && (closeLocked ? lkNow !== closeId : !!lkNow)) endClose(false); // Follow let go or moved to another cat
      if (closeId && (typeof selCat === 'undefined' || selCat !== closeId || !document.getElementById('portrait'))) endClose(true); // the profile closed
      if (lockId !== followId && !(closeId && !lockId)) { followId = lockId; followZoom = !!lockId && !closeId; if (lockId) { YC.goal = null; YC.fovGoal = 30; } }
      if (attLockId && (lockId || closeId || !attAgents.has(attLockId))) dropAtt(); // a cat took the camera, or the attendant is gone
      const closeA = closeId && agents.get(closeId), attA = attLockId && attAgents.get(attLockId);
      if (shot) runShot(dt);
      else if (closeA && closeA.rig.root.visible) closeUp(closeA, dt);
      else if (attA && attA.rig.root.visible) closeUp(attA, dt);
      else if (lockA && lockA.rig.root.visible) {
        const p = lockA.rig.root.position; YC.target.x = damp(YC.target.x, p.x * K, followZoom ? 1.0 : 1.6, dt); YC.target.z = damp(YC.target.z, p.z * K, followZoom ? 1.0 : 1.6, dt);
        if (followZoom) { YC.zoom = damp(YC.zoom, ZOOM_MIN, 0.6, dt); if (YC.zoom - ZOOM_MIN < 0.004) followZoom = false; }
      }
      if (!closeId && !shot && YC.target.y) { YC.target.y = damp(YC.target.y, 0, 3, dt); if (Math.abs(YC.target.y) < 1e-3) YC.target.y = 0; } // the close-up's aim at the cat's middle sinks back to the ground
      // outlines (Phill): as now when zoomed all the way in, thinner as the camera pulls back (screen-space lines would look thick on small far cats)
      const of = THREE.MathUtils.clamp(ZOOM_MIN / Math.max(0.05, YC.zoom), OUT_MINF, 1);
      Room.OUTLINE_K.value = 0.6 * of; OUTK.value = 0.55 * of; Kit.KIT_OUTK.value = of;
      if (Yard.takeShadowDirty()) renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, Yard.yardCamera);
    }
    lockWatch();
    placeOverlays();
    placeDropBtn();
    placeCleanBtns();
    placeGiantBtn();
    placeAttFloat();
    placeNoFollow();
    placeTrackers();
  }
  fpsN++; fpsT += dt;
  if (fpsT > 2) { const fps = fpsN / fpsT; window.__fps3d = Math.round(fps); if (fps < 40 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - 0.5); renderer.setPixelRatio(pixelRatio); size = ''; } fpsN = 0; fpsT = 0; }
  requestAnimationFrame(loop);
}
resize();
requestAnimationFrame(loop);
function goAtt(id) { // HUD Attendants list: the camera locks on that attendant, close up like a cat's profile picture (Phill 2026-12-04)
  const a = attAgents.get(id); if (!a) return;
  if (view.mode === 'room') { if (view.focusCat && isInside(view.focusCat)) skipRoom = view.focusCat; autoRoom = null; setView('map'); }
  endClose(false); if (typeof camLock !== 'undefined' && camLock && typeof setCamLock === 'function') setCamLock(null);
  viewCam = false; closeOff = null; followId = null; followZoom = false; YC.goal = null; YC.fovGoal = 30; YC.vYaw = 0;
  attLockId = id;
  if (typeof leaveGiantMode === 'function') leaveGiantMode();
}
// render.js asks whether a cat on its way to its stall has reached its place in line (true), is still walking (false), or isn't in 3D (undefined)
function atLine(id) { const a = agents.get(id); if (!a || !a.seen || a.role !== 'approach') return undefined; return !!a.lineArrived; }
/* Nobody left to lock on (Phill 2026-12-05: "whenever there are no more cats for the camera to lock on to, make sure camera goes to
   the wide view mode"): when the cat or attendant the camera was on (Follow, the profile close-up, an attendant close-up) is gone
   (left, graduated, kept, released, ran off), the camera goes back to the wide view (⟲ View), also out of a room. Letting go on purpose
   (a drag, a view button, ✕) leaves the camera where it is, because the cat is still there */
let lockWas = null; // { id, att } the camera was on last frame
const subjectHere = (w) => w.att ? (S.attendants || []).some((m) => m.id === w.id) : S.slots.some((sl) => sl && sl.cat && sl.cat.id === w.id && !sl.cat.graduating);
function lockWatch() {
  const lk = typeof camLock !== 'undefined' ? camLock : null;
  const now = lk ? { id: lk } : closeId ? { id: closeId } : attLockId ? { id: attLockId, att: true } : null;
  if (!now && lockWas && !shot && !subjectHere(lockWas)) {
    if (view.mode === 'room') { autoRoom = null; setView('map'); }
    leaveGiantMode(); YC.fovGoal = 30; viewCam = true; resetView();
  }
  lockWas = now;
}
/* Tutorial shots (Phill 2026-12-05): the first kitten drop-off, the first client and the first escape don't pause the game.
   The camera cuts to a close-up of who it's about while the tip shows.
   - drop: the drop-off person walking up with the kitten; once the kitten is set down the camera follows it to the pen, slowly
     zooming out, then glides back to the main view (⟲ View).
   - client: the first client waiting in line, until the tip closes; then the main view.
   - escape: the cat slipping out, followed, until the tip closes and the escape is over; then the main view.
   A drag, pinch, wheel, view button, Follow or close-up takes the camera back from it (endClose clears it).
   SHOT numbers are Claude's picks: frame = the height kept in view around who it's about (yard units; a cat is about 0.7 tall,
   a person about 1.5), outRate = how fast the kitten shot zooms out (frame grows per second, up to outMax), outPitch = the tilt
   it rises to as it zooms out, lostSec = how long it waits for someone who isn't on the map before giving up */
const SHOT = { fill: 0.45, person: 1.6, kitten: 0.8, cat: 0.9, outRate: 0.45, outMax: 8, outPitch: 0.6, lostSec: 4, streetTurn: 0.45, streetPitch: 0.2 }; // streetTurn / streetPitch: people outside the front fence are seen from the street (the fence would hide them from the yard side), turned a little toward the gate
const shotAim = new THREE.Vector3();
function startShot(kind, id, kit) {
  if (view.mode === 'room') { if (view.focusCat && isInside(view.focusCat)) skipRoom = view.focusCat; autoRoom = null; setView('map'); }
  endClose(false);
  if (typeof camLock !== 'undefined' && camLock && typeof setCamLock === 'function') setCamLock(null);
  leaveGiantMode();
  viewCam = false; followId = null; followZoom = false; YC.goal = null; YC.fovGoal = 30; YC.vYaw = 0;
  shot = { kind, id, kit, phase: kind === 'drop' ? 'person' : 'on', t: 0, out: 0, lost: 0, cut: true };
}
function shotSubject() { // [root, frame] or null
  const s = shot;
  if (s.kind === 'drop') {
    const k = kitAgents.get(s.kit);
    if (k) { if (s.phase === 'person') { s.phase = 'kitten'; s.out = 0; } return [k.rig.root, SHOT.kitten]; }
    if (dropP && dropP.id === s.id) return [dropP.person.rig.root, SHOT.person];
    return null;
  }
  if (s.kind === 'client') { const p = clients3.get(s.id); return p ? [p.rig.root, SHOT.person] : null; }
  const a = agents.get(s.id); return a && a.rig.root.visible ? [a.rig.root, SHOT.cat * (a.rig.root.scale.x || 1)] : null;
}
// a street shot picks the turn (around the street side) with nothing of the map (trees, posts, gate) between the camera and the person
const shotRay = new THREE.Raycaster(), _so = new THREE.Vector3(), _sd = new THREE.Vector3();
function shotClear(aim, yaw, pitch, dist) {
  _sd.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  _so.copy(aim).addScaledVector(_sd, 0.6); // start just off the person, so they don't count
  shotRay.set(_so, _sd); shotRay.far = dist - 0.6;
  const map = scene.children.filter((o) => o !== world && o.visible && !o.isLight);
  return shotRay.intersectObjects(map, true).filter((h) => h.object.visible && !(h.object.material && h.object.material.transparent && h.object.material.opacity < 0.5)).length === 0;
}
function streetYaw(s, aim, dist) {
  if (s.yawAt != null && s.t - s.yawAt < 1) return s.yaw;
  const base = MAIN.yaw + SHOT.streetTurn;
  if (s.yaw != null && shotClear(aim, s.yaw, SHOT.streetPitch, dist)) { s.yawAt = s.t; return s.yaw; } // still clear: keep it
  let pick = base;
  for (const d of [0, -0.35, 0.35, -0.7, 0.7, -1.05, 1.05]) if (shotClear(aim, base + d, SHOT.streetPitch, dist)) { pick = base + d; break; }
  s.yaw = pick; s.yawAt = s.t; return pick;
}
function shotDone() { shot = null; viewCam = true; resetView(); }
function runShot(dt) {
  const s = shot; s.t += dt;
  const tipUp = typeof t3Cur !== 'undefined' && t3Cur && t3Cur.key === ({ drop: 'kittens', client: 'client', escape: 'escape' })[s.kind];
  if (s.kind === 'drop' && s.phase === 'kitten') { const k = kitAgents.get(s.kit); if (!k || !k.path) return shotDone(); } // the kitten is in the pen
  if (s.kind === 'client' && !tipUp) return shotDone();
  if (s.kind === 'escape' && !tipUp) { const w = typeof walkers !== 'undefined' && walkers.get(s.id); if (!w || w.mode !== 'escape') return shotDone(); }
  const sub = shotSubject();
  if (!sub) { s.lost += dt; if (s.lost > SHOT.lostSec) shotDone(); return; }
  s.lost = 0;
  const [root, frame0] = sub, p = root.position;
  let frame = frame0, pitch = CLOSE.pitch;
  if (s.kind === 'drop' && s.phase === 'kitten') { s.out += dt; frame = Math.min(SHOT.outMax, frame0 + s.out * SHOT.outRate); pitch = CLOSE.pitch + (SHOT.outPitch - CLOSE.pitch) * (frame - frame0) / (SHOT.outMax - frame0); }
  shotAim.set(p.x * K, p.y * K + frame * 0.4, p.z * K);
  YC.goal = null; YC.vYaw = 0;
  const street = s.kind === 'client' || (s.kind === 'drop' && s.phase === 'person');
  let dist = Yard.distToFit(frame, SHOT.fill);
  const pen = street ? { yaw: streetYaw(s, shotAim, dist) } : penSide(shotAim.x, shotAim.z);
  if (pen && !street && frame <= frame0) dist = Math.min(dist, (pen.d + CLOSE.reach) / Math.cos(CLOSE.pitch));
  const yaw = pen ? pen.yaw : YC.yaw, tilt = street ? SHOT.streetPitch : Math.max(pitch, overProps(shotAim, yaw, dist));
  if (s.cut) { // a cut, not a glide
    s.cut = false; YC.yaw = yaw; YC.pitch = tilt; YC.target.copy(shotAim); YC.zoom = Yard.zoomForDist(dist);
    return;
  }
  if (!s.off || s.offKey !== s.phase) { s.off = YC.target.clone().sub(shotAim); s.offKey = s.phase; } // the gap glides shut; then the aim rides with them
  s.off.multiplyScalar(Math.exp(-CLOSE.glide * dt));
  YC.target.copy(shotAim).add(s.off);
  if (pen) YC.yaw += angleTo(YC.yaw, yaw) * (1 - Math.exp(-CLOSE.turn * dt));
  YC.pitch = damp(YC.pitch, tilt, CLOSE.zoomEase, dt);
  YC.zoom = damp(YC.zoom, Yard.zoomForDist(dist), s.kind === 'drop' && s.phase === 'kitten' ? 1.2 : CLOSE.zoomEase, dt);
}
/* The first dirty room (Phill 2026-12-05: "when the first room gets messy, do a view of the messy room so player can see the room and
   the clean button"): while the Messy rooms tip is up, the view goes inside that room (its dirt and its Clean room button show);
   when the tip closes (Got it, or cleaning it) the map comes back in the wide view */
let roomShotStage = null;
function startRoomShot(stage) {
  endClose(false);
  if (typeof camLock !== 'undefined' && camLock && typeof setCamLock === 'function') setCamLock(null);
  leaveGiantMode(); viewCam = false; autoRoom = null;
  setView('room', stage, null); roomShotStage = stage;
}
function endRoomShot() {
  if (roomShotStage == null) return;
  const st = roomShotStage; roomShotStage = null;
  if (view.mode === 'room' && view.stage === st) setView('map');
  if (view.mode === 'map') { viewCam = true; resetView(); }
}
window.__g3d = { atLine, goAtt, startShot, startRoomShot, endRoomShot, get shot() { return shot; }, get attLock() { return attLockId; }, dropAtt, K, scene, yc: YC, get camera() { return camera; }, agents, clients3, renderer, resetView, view, setView, HOUSE_S, pathXZ, PLEN };
