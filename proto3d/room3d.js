// Chat le Tub 3D room sandbox (not part of the game).
// The latest 3D academy (scene, stalls, Phill's characters, from 3d/js/game3d.js on main, 2026-12-01) with its own little
// simulation instead of the V2 game: cats share the stalls, so you can add and remove stalls, walk cats in and out, and watch
// them line up, from the full map or from a room view that follows one cat. The rules are knobs, not game rules.
import * as THREE from './vendor/three.module.min.js';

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
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c2e2, 1.55));
const sun = new THREE.DirectionalLight(0xffffff, 1.8);
sun.position.set(-3, 8, 6);
scene.add(sun);

const ramp = new THREE.DataTexture(new Uint8Array([125, 125, 125, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const toon = (c) => memo('t' + c, () => new THREE.MeshToonMaterial({ color: c, gradientMap: ramp }));
const flat = (c) => memo('f' + c, () => new THREE.MeshBasicMaterial({ color: c }));
function outline(color, w = 0.0022) {
  return memo('o' + color + w, () => new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, w: { value: w } },
    side: THREE.BackSide,
    vertexShader: `uniform float w; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vec3 n = normalize(normalMatrix*normal);
      mv.xyz += n * w * (-mv.z); gl_Position = projectionMatrix * mv; }`,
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
scene.add(world);
scene.background = canvasTex(4, 256, (x, w, h) => {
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
const lookKey = (c) => { if (!c) return 'none'; if (c.dog) return 'dog'; const ch = typeof rigOf === 'function' ? rigOf(c) : c.char; return ch && LOOKS[ch] ? ch : 'v1' + c.color + c.stripe + c.pers; };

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

const shadowTex = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(60,36,72,0.36)'); g.addColorStop(1, 'rgba(60,36,72,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
const shadowGeo = new THREE.PlaneGeometry(1, 1);
function makeShadow(s) { const m = new THREE.Mesh(shadowGeo, shadowMat); m.rotation.x = -Math.PI / 2; m.scale.set(s, s, 1); m.renderOrder = 1; world.add(m); return m; }
const ringMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
const selRingMat = ringMat('#f2b400', 0.95), twinRingMat = ringMat('#ff6f8a', 0.55);
const zzzTex = canvasTex(128, 64, (x) => { x.font = '700 40px Fredoka, sans-serif'; x.lineWidth = 6; x.strokeStyle = '#fffaf3'; x.fillStyle = '#6b55b0'; x.strokeText('z', 18, 52); x.fillText('z', 18, 52); x.font = '700 30px Fredoka, sans-serif'; x.strokeText('z', 56, 36); x.fillText('z', 56, 36); x.font = '700 22px Fredoka, sans-serif'; x.strokeText('z', 88, 22); x.fillText('z', 88, 22); });
function makeZzz() { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zzzTex, transparent: true, depthWrite: false })); s.scale.set(0.5, 0.25, 1); return s; }

// one cat on the floor (or a dog): its model plus its animation state
function newAgent(look, key) {
  const rig = buildCat(look);
  world.add(rig.root);
  const a = { rig, key, pos: new THREE.Vector3(), y: 0, yaw: 0, wWalk: 0, wSit: 0, wUse: 0, wTense: 0, wSleep: 0, walkPhase: 0, tailClock: 0,
    blinkAt: rnd(1, 4), blinkT: -1, earAt: rnd(2, 5), earT: -1, hop: null, onBox: false, seen: false, prev: null, spin: 0, shake: 0 };
  a.shadow = makeShadow(0.95);
  a.sel = new THREE.Mesh(G.tor(0.42, 0.035, Math.PI * 2, 32), selRingMat); a.sel.rotation.x = -Math.PI / 2; a.sel.visible = false; world.add(a.sel);
  a.twin = new THREE.Mesh(gm('disc', () => new THREE.CircleGeometry(0.55, 28)), twinRingMat); a.twin.rotation.x = -Math.PI / 2; a.twin.visible = false; world.add(a.twin);
  a.zzz = makeZzz(); a.zzz.visible = false; world.add(a.zzz);
  return a;
}
function dropAgent(a) { world.remove(a.rig.root); world.remove(a.shadow); world.remove(a.sel); world.remove(a.twin); world.remove(a.zzz); }

// pose a cat rig from weights (walk, sit, use the box, tense, sleep) plus hop/spin/shake extras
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


/* =====================================================================================================
   ROOM SANDBOX (not the game): shared stalls, several cats, a full map and a room view.
   Everything below is new for this page. The rules are knobs on the Rules sheet so Phill can try them;
   none of them are game rules yet.
   ===================================================================================================== */
const $ = (id) => document.getElementById(id);
const NAMES = { leek: 'Leek', princess: 'Princess', teal: 'Mochi', lavender: 'Luna', gremlin: 'Gizmo', scaredy: 'Biscuit', cow: 'Tofu' };
const ORDER = ['leek', 'princess', 'teal', 'lavender', 'gremlin', 'scaredy', 'cow'];
const STAGE_NAMES = ['Box on the floor', 'Box on a stool', 'Box beside the toilet', 'Box on the toilet', 'Training seat', 'Seat, small hole', 'Seat, big hole'];
const MAX_CATS = 8, MAX_STALLS = 12, RETRY_SEC = 6;
const SAVE = 'chat-le-tub-room';

// the rules Phill can change (defaults are Claude's picks)
const R = { pick: 'nearest', busy: 'wait', claim: 'arrive', needSec: 20, useSec: 5, giveUp: 0, skipDirty: false, speed: 1, labels: true };
let ST = [];             // stalls: { id, stage, uses, occ (cat id on it or reserved), line: [cat ids] }
const cats = [];         // the cats in the room
const stats = { visits: 0, waits: 0, longest: 0, gaveUp: 0, steals: 0 };
let simT = 0, nextId = 1, selCat = null, selStall = null, mode = 'map';

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE) || 'null');
    if (s && s.R) Object.assign(R, s.R);
    if (s && Array.isArray(s.stalls) && s.stalls.length) ST = s.stalls.slice(0, MAX_STALLS).map((x) => ({ id: nextId++, stage: x.stage | 0, uses: x.uses | 0, occ: null, line: [] }));
  } catch (e) { /* private window: start fresh */ }
  if (!ST.length) ST = [newStall(0)];
}
function save() { try { localStorage.setItem(SAVE, JSON.stringify({ R, stalls: ST.map((s) => ({ stage: s.stage, uses: s.uses })) })); } catch (e) { /* no storage */ } }
function newStall(stage) { return { id: nextId++, stage, uses: 0, occ: null, line: [] }; }
const dirty = (s) => s.uses >= LITTER.dirtyAfter;
const catById = (id) => cats.find((c) => c.id === id);

/* ---------- where things are ---------- */
function stallSpots() {
  const n = ST.length, span = WX * 0.94, gap = span / n, w = Math.min(WX * 0.17, gap * 0.94);
  return ST.map((s, i) => ({ x: -span / 2 + gap * (i + 0.5), w }));
}
let spots = [];
const approach = (s) => { const i = ST.indexOf(s); return new THREE.Vector3(spots[i] ? spots[i].x : 0, 0, ZF); };
function lineSlot(s, k) {
  const a = approach(s);
  return new THREE.Vector3(a.x + (k % 2 ? 0.22 : -0.22) * (k ? 1 : 0), 0, Math.max(ZW + 0.35, ZF - 0.62 - k * 0.5));
}

/* ---------- walking: a small grid around the furniture ---------- */
const CELL = 0.2, GX0 = -WX / 2 + 0.3, GZ0 = ZW + 0.25, GZ1 = ZF + 0.02;
const GW = Math.ceil((WX / 2 - 0.3 - GX0) / CELL) + 1, GH = Math.ceil((GZ1 - GZ0) / CELL) + 1;
const blocked = new Uint8Array(GW * GH);
const feet = []; // furniture foot boxes in 3D
function buildBlocks() {
  blocked.fill(0); feet.length = 0;
  for (const f of ACADEMY) {
    if (!f.foot) continue;
    const o = furn.get(f.img); if (!o) continue;
    const bb = new THREE.Box3().setFromObject(o);
    feet.push({ x0: bb.min.x - 0.22, x1: bb.max.x + 0.22, z0: bb.min.z - 0.22, z1: bb.max.z + 0.22 });
  }
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = GX0 + i * CELL, z = GZ0 + j * CELL;
    if (feet.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) blocked[j * GW + i] = 1;
  }
}
const cellOf = (p) => [THREE.MathUtils.clamp(Math.round((p.x - GX0) / CELL), 0, GW - 1), THREE.MathUtils.clamp(Math.round((p.z - GZ0) / CELL), 0, GH - 1)];
const free = (i, j) => i >= 0 && j >= 0 && i < GW && j < GH && !blocked[j * GW + i];
function nearestFree([i, j]) {
  if (free(i, j)) return [i, j];
  for (let r = 1; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (free(i + di, j + dj)) return [i + di, j + dj];
  return [i, j];
}
function sees(a, b) {
  const n = Math.ceil(a.distanceTo(b) / (CELL * 0.5));
  for (let k = 1; k < n; k++) { const p = a.clone().lerp(b, k / n); const [i, j] = cellOf(p); if (!free(i, j) && p.z >= GZ0 && p.z <= GZ1) return false; }
  return true;
}
function pathTo(from, to) {
  // inside the floor: A* on the grid, then cut corners; outside (the door) it is a straight line
  const inside = (p) => p.z >= GZ0 - 0.05 && p.z <= GZ1 + 0.05;
  if (!inside(from) || !inside(to) || sees(from, to)) return [to.clone()];
  const s = nearestFree(cellOf(from)), g = nearestFree(cellOf(to)), key = (i, j) => j * GW + i;
  const open = [[s[0], s[1]]], gs = new Map([[key(...s), 0]]), came = new Map(), h = (i, j) => Math.hypot(i - g[0], j - g[1]);
  const fs = new Map([[key(...s), h(...s)]]), closed = new Set();
  let found = false, guard = 0;
  while (open.length && guard++ < 4000) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (fs.get(key(...open[k])) < fs.get(key(...open[bi]))) bi = k;
    const [ci, cj] = open.splice(bi, 1)[0], ck = key(ci, cj);
    if (ci === g[0] && cj === g[1]) { found = true; break; }
    closed.add(ck);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = ci + di, nj = cj + dj, nk = key(ni, nj);
      if (!free(ni, nj) || closed.has(nk) || (di && dj && (!free(ci + di, cj) || !free(ci, cj + dj)))) continue;
      const ng = gs.get(ck) + Math.hypot(di, dj);
      if (ng < (gs.get(nk) ?? Infinity)) { gs.set(nk, ng); fs.set(nk, ng + h(ni, nj)); came.set(nk, ck); if (!open.some(([a, b]) => a === ni && b === nj)) open.push([ni, nj]); }
    }
  }
  if (!found) return [to.clone()];
  const cells = []; let k = key(...g);
  while (k !== undefined) { cells.unshift(new THREE.Vector3(GX0 + (k % GW) * CELL, 0, GZ0 + Math.floor(k / GW) * CELL)); k = came.get(k); }
  cells.push(to.clone());
  const out = []; let cur = from.clone(), i = 0;
  while (i < cells.length - 1) { let j = cells.length - 1; while (j > i + 1 && !sees(cur, cells[j])) j--; out.push(cells[j]); cur = cells[j]; i = j; }
  if (!out.length) out.push(to.clone());
  return out;
}
function randomFloorPoint(awayFrom) {
  for (let k = 0; k < 40; k++) {
    const p = new THREE.Vector3(rnd(GX0 + 0.2, -GX0 - 0.2), 0, rnd(GZ0 + 0.1, ZF - 0.5));
    const [i, j] = cellOf(p);
    if (!free(i, j)) continue;
    if (awayFrom && p.distanceTo(awayFrom) < 2.5 && k < 30) continue;
    return p;
  }
  return new THREE.Vector3(0, 0, (GZ0 + ZF) / 2);
}

/* ---------- the cats ---------- */
const DOOR_OUT = () => new THREE.Vector3(DOOR_X(), 0, ZW - 0.6);
const DOOR_IN = () => new THREE.Vector3(DOOR_X(), 0, ZW + 0.7);
function addCat(char, opts = {}) {
  if (cats.length >= MAX_CATS) return null;
  char = char || ORDER.find((k) => !cats.some((c) => c.char === k)) || ORDER[cats.length % ORDER.length];
  const c = { id: nextId++, char, name: NAMES[char], pos: opts.at ? opts.at.clone() : DOOR_OUT(), path: [], state: 'enter', t: 0,
    need: opts.need != null ? opts.need : rnd(0.1, 0.5), rate: rnd(0.75, 1.3), stall: null, waitT: 0, retryAt: 0, home: null, agent: null, hop: null, label: null };
  c.home = homeFor(c);
  c.agent = newAgent(LOOKS[char], char);
  c.agent.pos.copy(c.pos); c.agent.prev = c.pos.clone(); c.agent.seen = true; c.agent.yaw = 0;
  if (!opts.at) goTo(c, DOOR_IN()); else { c.state = 'idle'; c.t = rnd(0.5, 1.5); }
  cats.push(c);
  makeLabel(c);
  return c;
}
function homeFor(c) {
  // "Own stall": the stall with the fewest cats calling it home
  let best = null, bn = 1e9;
  for (const s of ST) { const n = cats.filter((o) => o !== c && o.home === s).length; if (n < bn) { bn = n; best = s; } }
  return best;
}
function goTo(c, p) { c.path = pathTo(c.pos, p); c.goal = p.clone(); }
function leaveStallThings(c) {
  for (const s of ST) { if (s.occ === c.id) s.occ = null; const k = s.line.indexOf(c.id); if (k >= 0) s.line.splice(k, 1); }
  c.stall = null;
}
function sendOut(c) {
  if (!c || c.state === 'leave') return;
  if (c.state === 'use' || c.state === 'hopup') hopDown(c);
  leaveStallThings(c);
  c.state = 'leave'; goTo(c, DOOR_OUT());
  if (selCat === c) selectCat(null);
}
function wander(c, away) { c.state = 'walk'; goTo(c, randomFloorPoint(away)); }

// a cat needs to go: pick a stall by the rules
function decide(c, not) {
  leaveStallThings(c);
  const ok = ST.filter((s) => s !== not && !(R.skipDirty && dirty(s)));
  if (!ok.length) { c.state = 'idle'; c.t = 1.5; c.retryAt = simT + 2; c.note = R.skipDirty && ST.length ? 'all dirty' : 'no stall'; return; }
  const freeNow = (s) => s.occ == null && s.line.length === 0;
  const dist = (s) => c.pos.distanceTo(approach(s));
  const busyness = (s) => (s.occ != null ? 1 : 0) + s.line.length;
  let s = null;
  if (R.pick === 'own') {
    if (!c.home || !ST.includes(c.home)) c.home = homeFor(c);
    s = c.home && ok.includes(c.home) ? c.home : null;
    if ((!s || !freeNow(s)) && R.busy === 'other') { const f = ok.filter(freeNow).sort((a, b) => dist(a) - dist(b))[0]; if (f) s = f; }
    if (!s) s = ok.slice().sort((a, b) => busyness(a) - busyness(b) || dist(a) - dist(b))[0];
  } else if (R.pick === 'nearest') {
    s = ok.filter(freeNow).sort((a, b) => dist(a) - dist(b))[0] || null;
    if (!s) s = ok.slice().sort((a, b) => busyness(a) - busyness(b) || dist(a) - dist(b))[0];
  } else {
    s = ok.slice().sort((a, b) => busyness(a) - busyness(b) || dist(a) - dist(b))[0];
  }
  c.note = '';
  if (!freeNow(s) && R.busy === 'later') { c.retryAt = simT + RETRY_SEC; c.note = 'later'; wander(c); return; }
  c.stall = s;
  if (freeNow(s) && R.claim === 'decide') s.occ = c.id;
  if (freeNow(s) || s.occ === c.id) { c.state = 'seek'; goTo(c, approach(s)); }
  else joinLine(c, s);
}
function joinLine(c, s) {
  if (!s.line.includes(c.id)) s.line.push(c.id);
  c.stall = s; c.state = 'queue'; c.waitT = 0; stats.waits++;
  goTo(c, lineSlot(s, s.line.indexOf(c.id)));
}
function arrive(c) {
  const s = c.stall;
  if (!s || !ST.includes(s)) return decide(c);
  if (s.occ === c.id || (s.occ == null && (s.line.length === 0 || s.line[0] === c.id))) {
    s.occ = c.id; const k = s.line.indexOf(c.id); if (k >= 0) s.line.splice(k, 1);
    hopUp(c);
  } else {
    stats.steals++;            // someone got there first
    if (R.busy === 'later') { c.retryAt = simT + RETRY_SEC; c.note = 'later'; c.stall = null; wander(c); }
    else if (R.busy === 'other' && ST.some((o) => o !== s && o.occ == null && o.line.length === 0 && !(R.skipDirty && dirty(o)))) decide(c, s);
    else joinLine(c, s);
  }
}
function seatOf(s) { const i = ST.indexOf(s); return stalls.seats[i] || approach(s).setY(0.3); }
function hopUp(c) { c.state = 'hopup'; c.hop = { from: c.pos.clone(), to: seatOf(c.stall).clone(), t: 0 }; }
function hopDown(c) { c.hop = { from: c.pos.clone(), to: c.stall ? approach(c.stall) : new THREE.Vector3(c.pos.x, 0, ZF), t: 0 }; c.state = 'hopdown'; }

function stepPath(c, dt, speed = 1.15) {
  if (!c.path.length) return true;
  let go = speed * dt;
  while (go > 0 && c.path.length) {
    const tgt = c.path[0], d = Math.hypot(tgt.x - c.pos.x, tgt.z - c.pos.z);
    if (d <= go) { c.pos.x = tgt.x; c.pos.z = tgt.z; c.path.shift(); go -= d; }
    else { c.pos.x += (tgt.x - c.pos.x) / d * go; c.pos.z += (tgt.z - c.pos.z) / d * go; go = 0; }
  }
  return !c.path.length;
}

function tickCat(c, dt) {
  const urgent = c.need >= 1;
  if (c.state !== 'use' && c.state !== 'hopup' && c.state !== 'hopdown') c.need = Math.min(1.5, c.need + dt * c.rate / R.needSec);
  switch (c.state) {
    case 'enter': if (stepPath(c, dt)) { c.state = 'idle'; c.t = rnd(0.6, 1.5); } break;
    case 'idle':
      c.t -= dt;
      if (urgent && simT >= c.retryAt) decide(c);
      else if (c.t <= 0) wander(c);
      break;
    case 'walk':
      if (urgent && simT >= c.retryAt) { decide(c); break; }
      if (stepPath(c, dt)) { c.state = 'idle'; c.t = rnd(1.5, 4); }
      break;
    case 'seek':
      if (!c.stall || !ST.includes(c.stall)) { decide(c); break; }
      if (stepPath(c, dt, 1.4)) arrive(c);
      break;
    case 'queue': {
      const s = c.stall;
      if (!s || !ST.includes(s)) { decide(c); break; }
      c.waitT += dt; stats.longest = Math.max(stats.longest, c.waitT);
      const k = s.line.indexOf(c.id);
      if (k < 0) { decide(c); break; }
      if (k === 0 && s.occ == null) { s.occ = c.id; s.line.shift(); c.state = 'seek'; goTo(c, approach(s)); break; }
      if (R.giveUp > 0 && c.waitT > R.giveUp) { stats.gaveUp++; leaveStallThings(c); c.retryAt = simT + RETRY_SEC; c.note = 'gave up'; wander(c, approach(s)); break; }
      if (R.busy === 'other' && ST.some((o) => o !== s && o.occ == null && o.line.length === 0 && !(R.skipDirty && dirty(o)))) { decide(c, s); break; }
      const slot = lineSlot(s, k);
      if (!c.goal || c.goal.distanceTo(slot) > 0.05) goTo(c, slot);
      stepPath(c, dt);
      break;
    }
    case 'hopup': case 'hopdown': {
      c.hop.t += dt / 0.45;
      const k = Math.min(1, c.hop.t), e = k * k * (3 - 2 * k);
      c.pos.lerpVectors(c.hop.from, c.hop.to, e);
      c.lift = Math.sin(Math.PI * k) * 0.35;
      if (c.hop.t >= 1) {
        c.lift = 0; c.hop = null;
        if (c.state === 'hopup') { c.state = 'use'; c.t = R.useSec * rnd(0.85, 1.15); }
        else { const from = c.stall ? approach(c.stall) : null; leaveStallThings(c); c.pos.y = 0; if (c.need >= 1) decide(c); else wander(c, from); }
      }
      break;
    }
    case 'use':
      if (c.stall && ST.includes(c.stall)) c.pos.copy(seatOf(c.stall));
      c.t -= dt;
      if (c.t <= 0) { stats.visits++; if (c.stall) c.stall.uses++; c.need = 0; c.note = ''; hopDown(c); }
      break;
    case 'leave':
      if (stepPath(c, dt)) { dropCat(c); }
      break;
  }
}
function dropCat(c) {
  leaveStallThings(c);
  dropAgent(c.agent); if (c.label) c.label.remove();
  cats.splice(cats.indexOf(c), 1);
  if (selCat === c) selectCat(null);
}
// cats on the floor keep a little room between them
function spread(dt) {
  const floor = cats.filter((c) => ['idle', 'walk', 'seek', 'queue'].includes(c.state) && c.pos.z > GZ0 - 0.05);
  for (let i = 0; i < floor.length; i++) for (let j = i + 1; j < floor.length; j++) {
    const a = floor[i], b = floor[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
    if (d > 0.5 || d < 1e-4) continue;
    const push = (0.5 - d) * 0.5 * Math.min(1, dt * 8), ux = dx / d, uz = dz / d;
    for (const [c, sgn] of [[a, -1], [b, 1]]) {
      const nx = c.pos.x + ux * push * sgn, nz = THREE.MathUtils.clamp(c.pos.z + uz * push * sgn, GZ0, ZF);
      const [ci, cj] = cellOf(new THREE.Vector3(nx, 0, nz));
      if (free(ci, cj)) { c.pos.x = nx; c.pos.z = nz; }
    }
  }
}

/* ---------- the stalls in 3D (same fixtures as the game, shared by every cat) ---------- */
const stalls = { key: '', group: null, seats: [], litter: [], centers: [] };
const STAGE_SEAT = (st) => st === 0 ? [0, 0.22, 0.02] : st === 1 ? [0, 0.52, 0.02] : st === 2 ? [-0.48, 0.8, 0.02] : st === 3 ? [0, 0.79, 0.04] : [0, 0.7, 0.05];
const selStallMat = ringMat('#f2b400', 0.9);
function buildStalls() {
  spots = stallSpots();
  const key = ST.map((s) => [s.stage, s.uses, s === selStall ? 'S' : ''].join(',')).join(';');
  if (key === stalls.key) return;
  stalls.key = key;
  if (stalls.group) world.remove(stalls.group);
  const Gp = stalls.group = grp(world);
  stalls.seats = []; stalls.litter = []; stalls.centers = [];
  ST.forEach((s, i) => {
    const { x: cx, w } = spots[i], st = s.stage, dt = dirty(s);
    const P = grp(Gp, [cx, 0, ZSTALL]);
    const sc = Math.min(1, w / 2.05);
    P.scale.setScalar(sc);
    stalls.centers.push({ x: cx, w });
    const kind = ['box_paw', 'box', 'box2'][i % 3];
    part(P, G.box(1.9, 0.02, 1.15, 0.01), s === selStall ? '#ffe39a' : '#efc3d0', { pos: [0, 0.012, 0] });
    let lit;
    if (st === 0) { litterBox(P, [0, 0, 0], 1, kind, dt); lit = [0, 0.24, 0]; }
    else if (st === 1) { stool(P, [0, 0, 0], 0.3); litterBox(P, [0, 0.3, 0], 1, kind, dt); lit = [0, 0.54, 0]; }
    else if (st === 2) { toilet(P, [0.42, 0, -0.08]); stool(P, [-0.48, 0, 0], 0.58, 0.75, 0.55); litterBox(P, [-0.48, 0.58, 0], 0.72, kind, dt); lit = [-0.48, 0.74, 0]; }
    else if (st === 3) { toilet(P, [0, 0, -0.05]); litterBox(P, [0, 0.6, 0.04], 0.68, kind, dt); lit = [0, 0.76, 0.04]; }
    else { toilet(P, [0, 0, -0.05]); trainingSeat(P, [0, 0.6, 0.0], [0, 0.07, 0.14][st - 4]); lit = [0, 0.69, 0.04]; if (dt) for (const [x, z] of [[-0.12, 0.05], [0.12, -0.04]]) part(P, G.sph(0.05, 10, 8), '#8a6040', { pos: [x, 0.7, z], scale: [1, 0.7, 1], line: LINE, lw: 0.0016 }); }
    if (dt) stinkLines(P, [lit[0], lit[1] + 0.08, lit[2]]);
    // visits since the litter was changed, on a plaque on the fence
    const pl = grp(P, [0, 0.27, ZFENCE - ZSTALL + 0.06]);
    const N = LITTER.dirtyAfter, pw = 0.16 + N * 0.12;
    part(pl, G.box(pw, 0.16, 0.03, 0.03), PAL.cream, { line: LINE, lw: 0.0016 });
    for (let k = 0; k < N; k++) part(pl, G.cyl(0.04, 0.04, 0.02, 12), k < s.uses ? (dt ? '#9a6a3a' : '#7cc49a') : '#e6dbe8', { pos: [-pw / 2 + 0.14 + k * 0.12, 0, 0.02], rot: [Math.PI / 2, 0, 0], basic: true });
    if (s === selStall) { const ring = new THREE.Mesh(G.tor(0.95, 0.04, Math.PI * 2, 40), selStallMat); ring.rotation.x = -Math.PI / 2; ring.scale.set(1, 0.62, 1); ring.position.y = 0.03; P.add(ring); }
    const toWorld = (v) => new THREE.Vector3(cx + v[0] * sc, v[1] * sc, ZSTALL + v[2] * sc);
    stalls.seats.push(toWorld(STAGE_SEAT(st)));
    stalls.litter.push(toWorld(lit));
  });
}

/* ---------- clients waiting on the street (scenery here) ---------- */
const people = [];
function buildClients() {
  [['dave', 'princess'], ['blueshirt', 'teal'], ['cardigan', 'scaredy']].forEach(([who, held], k) => {
    const rig = buildPerson(PEOPLE3[who], LOOKS[held]);
    rig.root.position.set(X(SCENE.clientsLeft + 4 + k * 11), STREET_Y, ZCLIENT);
    world.add(rig.root); people.push(rig);
  });
}

/* ---------- drawing the cats ---------- */
function poseAll(dt, t) {
  for (const c of cats) {
    const a = c.agent;
    const dx = c.pos.x - a.prev.x, dz = c.pos.z - a.prev.z, sp = Math.hypot(dx, dz) / Math.max(dt, 1e-3);
    a.prev.copy(c.pos);
    const onSeat = c.state === 'use' || c.state === 'hopup' || c.state === 'hopdown';
    const moving = sp > 0.12 && !c.hop;
    let face = null;
    if (moving) face = Math.atan2(dx, dz);
    else if (c.state === 'queue' && c.stall) { const p = approach(c.stall); face = Math.atan2(p.x - c.pos.x, p.z - c.pos.z); }
    else if (onSeat) face = 0;
    if (face != null) a.yaw += angleTo(a.yaw, face) * (1 - Math.exp(-(moving ? 10 : 6) * dt));
    const waiting = c.state === 'queue' && !moving;
    a.wWalk = damp(a.wWalk, moving ? 1 : 0, 10, dt);
    a.wSit = damp(a.wSit, waiting || (c.state === 'idle' && c.t > 1.2) ? 1 : 0, 6, dt);
    a.wUse = damp(a.wUse, c.state === 'use' ? 1 : 0, 5, dt);
    a.wTense = damp(a.wTense, waiting && c.waitT > 6 ? 1 : 0, 4, dt);
    a.wSleep = 0;
    // fidgety tail when it really needs to go; a little hop on the spot while it waits its turn
    const fidget = waiting && c.need > 1.15 ? Math.abs(Math.sin(t * 7 + c.id)) * 0.08 : 0;
    poseCat(a, dt, t, { speed: c.state === 'seek' ? 1.25 : 1, tailPeriod: c.need >= 1 ? 0.6 : 2.4, eager: c.need >= 1 ? 1 : 0 });
    const hidden = c.pos.z < ZW - 0.25;
    a.rig.root.visible = a.shadow.visible = !hidden;
    a.rig.root.position.set(c.pos.x, c.pos.y + (c.lift || 0) + fidget, c.pos.z);
    a.rig.root.rotation.y = a.yaw;
    a.shadow.position.set(c.pos.x, c.pos.y + 0.012, c.pos.z);
    a.sel.visible = !hidden && c === selCat;
    a.sel.position.set(c.pos.x, c.pos.y + 0.02, c.pos.z);
    a.sel.scale.setScalar(1 + Math.sin(t * 4) * 0.05);
  }
  people.forEach((p, k) => { p.head.rotation.z = Math.sin(t * 0.9 + k * 1.7) * 0.08; p.root.rotation.y = Math.sin(t * 0.4 + k) * 0.12; const hr = p.held; if (hr) { hr.tail.forEach((s2, i) => { if (i) s2.rotation.z = Math.sin(t * 2 - i * 0.6) * 0.25; }); hr.neck.rotation.y = Math.sin(t * 0.7 + k) * 0.3; } });
}

/* ---------- labels over cats and stalls ---------- */
const labelLayer = $('labels');
function makeLabel(c) { const el = document.createElement('div'); el.className = 'lab'; labelLayer.appendChild(el); c.label = el; }
const stallLabels = [];
function stateText(c) {
  const s = c.stall, n = s ? ST.indexOf(s) + 1 : 0;
  switch (c.state) {
    case 'enter': return 'walking in';
    case 'leave': return 'leaving';
    case 'seek': return 'going to stall ' + n;
    case 'queue': { const k = s ? s.line.indexOf(c.id) : -1; return `waiting ${Math.floor(c.waitT)}s · ${k <= 0 ? 'next' : ordinal(k + 1) + ' in line'} · stall ${n}`; }
    case 'hopup': case 'use': return 'using stall ' + n;
    case 'hopdown': return 'done';
    default:
      if (c.need >= 1 && c.note === 'later') return 'needs to go · back in ' + Math.max(0, Math.ceil(c.retryAt - simT)) + 's';
      if (c.need >= 1 && c.note === 'gave up') return 'gave up · tries again soon';
      if (c.need >= 1 && c.note) return 'needs to go · ' + c.note;
      return c.state === 'idle' ? 'resting' : 'wandering';
  }
}
const ordinal = (n) => n + (n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
const tv = new THREE.Vector3();
function toScreen(v) { tv.copy(v).project(camera); const r = canvas.getBoundingClientRect(); return { x: r.left + (tv.x * 0.5 + 0.5) * r.width, y: r.top + (-tv.y * 0.5 + 0.5) * r.height, z: tv.z }; }
function placeLabels() {
  const show = R.labels;
  for (const c of cats) {
    const el = c.label; if (!el) continue;
    const p = toScreen(tv.set(c.pos.x, c.pos.y + (c.lift || 0) + 1.05, c.pos.z).clone());
    const hidden = !show || p.z > 1 || !c.agent.rig.root.visible;
    el.hidden = hidden; if (hidden) continue;
    const need = Math.min(1, c.need);
    const html = `<b>${c.name}</b><span>${stateText(c)}</span><i style="--n:${(need * 100).toFixed(0)}%" class="${c.need >= 1 ? 'hot' : ''}"></i>`;
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
    el.classList.toggle('sel', c === selCat);
    el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
  }
  while (stallLabels.length < ST.length) { const el = document.createElement('div'); el.className = 'lab stl'; labelLayer.appendChild(el); stallLabels.push(el); }
  stallLabels.forEach((el, i) => {
    const s = ST[i];
    if (!s || !show) { el.hidden = true; return; }
    const p = toScreen(tv.set(spots[i].x, 0, ZSTALL + 0.75).clone());
    el.hidden = p.z > 1;
    const txt = `<b>Stall ${i + 1}</b><span>${s.occ != null && catById(s.occ) && ['use', 'hopup'].includes(catById(s.occ).state) ? 'in use' : s.occ != null ? 'claimed' : 'free'}${s.line.length ? ' · ' + s.line.length + ' waiting' : ''}${dirty(s) ? ' · dirty' : ''}</span>`;
    if (el.dataset.h !== txt) { el.innerHTML = txt; el.dataset.h = txt; }
    el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, 0)`;
  });
}

/* ---------- camera: the full map, or the room view that follows a cat ---------- */
const cam = { yaw: 0, pitch: 0.6, zoom: 1, panX: 0, tx: 0, base: 10, userAt: -1e9, ryaw: Math.PI - 0.6, rpitch: 0.52, rzoom: 1, rt: new THREE.Vector3(0, 0.45, 0) };
const FIT = [[-6.4, 0, ZFRONT], [6.4, 0, ZFRONT], [-6.4, 3.0, ZCLIENT - 0.3], [6.4, 3.0, ZCLIENT - 0.3]].map((p) => new THREE.Vector3(...p));
const narrowView = () => camera.aspect < 1.25;
const NARROW_SHOW = 0.5; // phones: the map shows about half of the courtyard's width and pans for the rest (Claude's pick)
function camPos(d, tx) {
  const tgt = new THREE.Vector3(tx, 0.55, 0.15);
  camera.position.set(tgt.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d, tgt.y + Math.sin(cam.pitch) * d, tgt.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * d);
  camera.lookAt(tgt);
  camera.updateMatrixWorld();
}
function fitDistance() {
  let lo = 3, hi = 60;
  const saveYaw = cam.yaw; cam.yaw = 0;
  for (let k = 0; k < 28; k++) {
    const d = (lo + hi) / 2; camPos(d, 0);
    let ok = true;
    for (const p of FIT) { const q = p.clone(); if (narrowView()) q.x *= NARROW_SHOW; const v = q.project(camera); if (Math.abs(v.y) > 0.96 || Math.abs(v.x) > 0.97) { ok = false; break; } }
    if (ok) hi = d; else lo = d;
  }
  cam.yaw = saveYaw;
  return hi;
}
function halfWidthAt(d) { const vh = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d; return vh * camera.aspect; }
const roomTarget = () => selCat && cats.includes(selCat) ? selCat : cats[0] || null;
function placeCamera(dt) {
  if (mode === 'map') {
    const d = cam.base * cam.zoom;
    const span = Math.max(0, WX / 2 + 0.3 - halfWidthAt(d) * 0.85);
    if (performance.now() - cam.userAt > 1500 && span > 0.2) {
      // follow the picked cat; with none picked, keep the cats in frame (their middle)
      const fx = selCat ? selCat.pos.x : cats.length ? cats.reduce((a, c) => a + c.pos.x, 0) / cats.length : 0;
      cam.panX = damp(cam.panX, fx, selCat ? 3 : 1.2, dt);
    }
    cam.panX = THREE.MathUtils.clamp(cam.panX, -span, span);
    cam.tx = damp(cam.tx, cam.panX, 10, dt);
    camPos(d, cam.tx);
    for (const r of people) r.root.visible = true;
    return;
  }
  // room view: low and close, orbiting the cat it follows; it stays inside the courtyard
  const c = roomTarget();
  const want = c ? new THREE.Vector3(c.pos.x, c.pos.y + (c.lift || 0) + 0.45, Math.max(c.pos.z, ZW + 0.2)) : new THREE.Vector3(0, 0.45, 0.6);
  cam.rt.x = damp(cam.rt.x, want.x, 4, dt); cam.rt.y = damp(cam.rt.y, want.y, 4, dt); cam.rt.z = damp(cam.rt.z, want.z, 4, dt);
  const d = 4.6 * cam.rzoom;
  const p = new THREE.Vector3(cam.rt.x + Math.sin(cam.ryaw) * Math.cos(cam.rpitch) * d, cam.rt.y + Math.sin(cam.rpitch) * d, cam.rt.z + Math.cos(cam.ryaw) * Math.cos(cam.rpitch) * d);
  p.x = THREE.MathUtils.clamp(p.x, -WX / 2 + 0.1, WX / 2 - 0.1);
  // pushed against the street wall: rise up instead, so the view stays wide and looks down over the cat
  const backZ = ZW + 0.45; if (p.z < backZ) { p.y += (backZ - p.z) * 0.9; p.z = backZ; }
  p.z = Math.min(p.z, ZFRONT + 3);
  p.y = Math.max(0.45, p.y);
  camera.position.copy(p);
  camera.lookAt(cam.rt);
  camera.updateMatrixWorld();
  // a cat right in front of the lens would fill the screen: hide it while it is that close
  for (const r of people) r.root.visible = Math.hypot(r.root.position.x - p.x, r.root.position.z - p.z) > 2.4;
  for (const o of cats) if (o !== c) { const near = o.pos.distanceTo(p) < 1.5; o.agent.rig.root.visible = o.agent.rig.root.visible && !near; if (near && o.label) o.label.hidden = true; }
}
function resetView() { cam.yaw = 0; cam.pitch = 0.6; cam.zoom = 1; cam.panX = 0; cam.ryaw = Math.PI - 0.6; cam.rpitch = 0.52; cam.rzoom = 1; }

/* ---------- screen size: the canvas fills the screen; the map is framed in the open window between the bars ---------- */
const hole = $('hole');
let size = '';
function resize(force) {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
  const hr = hole.getBoundingClientRect();
  const hx = Math.round(hr.left), hy = Math.round(hr.top), hw = Math.max(40, Math.round(hr.width)), hh = Math.max(40, Math.round(hr.height));
  const k = [w, h, hx, hy, hw, hh, mode].join('x');
  if (k === size && !force) return;
  size = k;
  renderer.setSize(w, h, false);
  camera.aspect = hw / hh;
  camera.clearViewOffset();
  if (mode === 'map') {
    camera.fov = camera.aspect < 0.9 ? 38 : 30;
    camera.updateProjectionMatrix();
    cam.base = fitDistance();
    camPos(cam.base, 0);
    let lo = 9, hi = -9;
    for (const p of FIT) { const v = p.clone().project(camera); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
    cam.offY = -((lo + hi) / 2) * hh / 2;
  } else { camera.fov = camera.aspect < 0.9 ? 58 : 44; cam.offY = 0; }
  camera.setViewOffset(hw, hh, -hx, -hy + cam.offY, w, h);
  camera.updateProjectionMatrix();
}
new ResizeObserver(() => resize()).observe(hole);
addEventListener('resize', () => resize());

/* ---------- touch: drag to look, pinch or wheel to zoom, tap a cat or a stall ---------- */
const pointers = new Map();
let drag = null, pinch = null;
hole.addEventListener('pointerdown', (e) => {
  if (e.button > 0) return;
  hole.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: mode === 'map' ? cam.zoom : cam.rzoom }; if (drag) drag.moved = true; }
});
hole.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size >= 2 && pinch) {
    const [a, b] = [...pointers.values()], z = pinch.z * pinch.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y));
    if (mode === 'map') cam.zoom = THREE.MathUtils.clamp(z, 0.45, 1.25); else cam.rzoom = THREE.MathUtils.clamp(z, 0.4, 2.2);
    cam.userAt = performance.now(); return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 10) drag.moved = true;
  if (drag.moved) {
    if (mode === 'map') {
      const d = cam.base * cam.zoom, span = WX / 2 + 0.3 - halfWidthAt(d) * 0.85;
      if (span > 0.2) cam.panX -= dx * (2 * halfWidthAt(d)) / Math.max(1, hole.clientWidth);
      else cam.yaw = THREE.MathUtils.clamp(cam.yaw - dx * 0.003, -0.55, 0.55);
      cam.pitch = THREE.MathUtils.clamp(cam.pitch + dy * 0.003, 0.35, 1.2);
    } else {
      cam.ryaw -= dx * 0.006;
      cam.rpitch = THREE.MathUtils.clamp(cam.rpitch + dy * 0.004, 0.08, 1.25);
    }
    cam.userAt = performance.now();
  }
  drag.x = e.clientX; drag.y = e.clientY;
});
const endPointer = (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (pointers.size === 0) { if (drag && !drag.moved) tapAt(e.clientX, e.clientY); drag = null; }
};
hole.addEventListener('pointerup', endPointer);
hole.addEventListener('pointercancel', endPointer);
hole.addEventListener('wheel', (e) => { e.preventDefault(); const k = Math.exp(e.deltaY * 0.0012); if (mode === 'map') cam.zoom = THREE.MathUtils.clamp(cam.zoom * k, 0.45, 1.25); else cam.rzoom = THREE.MathUtils.clamp(cam.rzoom * k, 0.4, 2.2); cam.userAt = performance.now(); }, { passive: false });

function tapAt(x, y) {
  // nearest cat on screen first, then a stall
  let best = null, bd = 1e9;
  for (const c of cats) {
    if (c.pos.z < ZW - 0.25) continue;
    const a = toScreen(tv.set(c.pos.x, c.pos.y + (c.lift || 0) + 0.35, c.pos.z).clone()), b = toScreen(tv.set(c.pos.x, c.pos.y + 0.9, c.pos.z).clone());
    const rad = Math.max(26, Math.abs(a.y - b.y) * 0.9), d = Math.hypot(a.x - x, a.y - y);
    if (d < rad && d < bd) { bd = d; best = c; }
  }
  if (best) { selectStall(null); selectCat(best === selCat && mode === 'map' ? null : best); return; }
  for (let i = 0; i < ST.length; i++) {
    const { x: cx, w } = spots[i];
    const a = toScreen(new THREE.Vector3(cx - w * 0.45, 0, ZSTALL + 0.55)), b = toScreen(new THREE.Vector3(cx + w * 0.45, 1.3, ZSTALL - 0.5));
    if (x >= Math.min(a.x, b.x) && x <= Math.max(a.x, b.x) && y >= Math.min(a.y, b.y) && y <= Math.max(a.y, b.y)) { selectCat(mode === 'room' ? selCat : null); selectStall(ST[i] === selStall ? null : ST[i]); return; }
  }
  selectStall(null);
  if (mode === 'map') selectCat(null);
}

/* ---------- the controls ---------- */
function selectCat(c) { selCat = c; ui(); }
function selectStall(s) { selStall = s; ui(); }
function setMode(m) {
  mode = m;
  document.documentElement.dataset.mode = m;
  if (m === 'room' && !roomTarget()) addCat(null, {});
  if (m === 'room' && !selCat) selCat = roomTarget();
  if (m === 'room' && selCat) cam.rt.set(selCat.pos.x, 0.45, Math.max(selCat.pos.z, ZW + 0.2));
  resize(true); ui();
}
function addStall() { if (ST.length >= MAX_STALLS) return; ST.push(newStall(0)); for (const c of cats) if (!c.home) c.home = homeFor(c); save(); ui(); }
function removeStall(s) {
  s = s || selStall || ST[ST.length - 1];
  if (!s || ST.length <= 1) { flash('Keep at least one stall'); return; }
  // whoever was on it, on the way to it or waiting for it has to choose again
  for (const c of cats) if (c.stall === s) {
    if (c.state === 'use' || c.state === 'hopup') { c.hop = { from: c.pos.clone(), to: approach(s), t: 0 }; c.state = 'hopdown'; }
    else if (c.state !== 'hopdown') { leaveStallThings(c); c.state = 'idle'; c.t = 0.3; c.retryAt = 0; }
  }
  // the hop down needs the stall's spot, so take it away once that is worked out
  const at = approach(s);
  for (const c of cats) if (c.state === 'hopdown' && c.hop && c.stall === s) c.hop.to = at;
  ST.splice(ST.indexOf(s), 1);
  for (const c of cats) { if (c.home === s) c.home = homeFor(c); if (c.stall === s && c.state === 'hopdown') c.stall = null; }
  if (selStall === s) selStall = null;
  save(); ui();
}
function cycleStage(s, d) { s.stage = (s.stage + d + 7) % 7; save(); ui(); }
function cleanStall(s) { if (s) s.uses = 0; else ST.forEach((x) => { x.uses = 0; }); save(); ui(); }
let flashT = 0;
function flash(t) { const el = $('flash'); el.textContent = t; el.hidden = false; clearTimeout(flashT); flashT = setTimeout(() => { el.hidden = true; }, 1800); }

function ui() {
  $('modemap').setAttribute('aria-pressed', mode === 'map');
  $('moderoom').setAttribute('aria-pressed', mode === 'room');
  $('catcount').textContent = cats.filter((c) => c.state !== 'leave').length;
  $('stallcount').textContent = ST.length;
  $('addcat').disabled = cats.length >= MAX_CATS;
  $('addstall').disabled = ST.length >= MAX_STALLS;
  $('rmstall').disabled = ST.length <= 1;
  $('rmcat').disabled = !cats.some((c) => c.state !== 'leave');
  // the chip for what's picked: a stall, or (on the map) a cat
  const chip = $('chip');
  if (selStall && ST.includes(selStall)) {
    const i = ST.indexOf(selStall);
    chip.innerHTML = `<b>Stall ${i + 1}</b><span class="st">${STAGE_NAMES[selStall.stage]}</span>
      <button data-a="stage-" aria-label="Previous stage">◀</button><button data-a="stage+" aria-label="Next stage">▶</button>
      <button data-a="clean">Clean</button><button data-a="rmthis" class="warn">Remove</button><button data-a="unsel" aria-label="Close">✕</button>`;
    chip.hidden = false;
  } else if (selCat && cats.includes(selCat)) {
    chip.innerHTML = `<b>${selCat.name}</b><span class="st" id="chipstate"></span>
      ${mode === 'map' ? '<button data-a="watch">Watch in room</button>' : '<button data-a="prevcat" aria-label="Previous cat">◀</button><button data-a="nextcat" aria-label="Next cat">▶</button>'}
      <button data-a="sendout" class="warn">Send out</button>${mode === 'map' ? '<button data-a="unsel" aria-label="Close">✕</button>' : ''}`;
    chip.hidden = false;
  } else chip.hidden = true;
  // rules sheet
  for (const el of document.querySelectorAll('[data-r]')) {
    const k = el.dataset.r;
    if (el.type === 'checkbox') el.checked = !!R[k];
    else if (el.tagName === 'SELECT' || el.type === 'range') el.value = R[k];
    const out = document.querySelector(`[data-out="${k}"]`);
    if (out) out.textContent = k === 'giveUp' ? (R[k] > 0 ? R[k] + ' s' : 'never') : R[k] + (k === 'speed' ? '×' : ' s');
  }
}
function stats1() {
  $('stats').textContent = `Visits ${stats.visits} · Waits ${stats.waits} · Longest wait ${Math.floor(stats.longest)}s · Beaten to it ${stats.steals} · Gave up ${stats.gaveUp}`;
  const cs = $('chipstate'); if (cs && selCat) cs.textContent = stateText(selCat);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const a = b.dataset.a;
  if (!a) return;
  if (a === 'map') setMode('map');
  else if (a === 'room') setMode('room');
  else if (a === 'addcat') { const c = addCat(null, {}); if (c && mode === 'room') selCat = c; ui(); }
  else if (a === 'rmcat') { const c = (selCat && selCat.state !== 'leave' && selCat) || [...cats].reverse().find((o) => o.state !== 'leave'); sendOut(c); if (mode === 'room') selCat = cats.find((o) => o.state !== 'leave') || null; ui(); }
  else if (a === 'addstall') addStall();
  else if (a === 'rmstall') removeStall();
  else if (a === 'stage-') cycleStage(selStall, -1);
  else if (a === 'stage+') cycleStage(selStall, 1);
  else if (a === 'clean') cleanStall(selStall);
  else if (a === 'cleanall') cleanStall(null);
  else if (a === 'rmthis') removeStall(selStall);
  else if (a === 'unsel') { selStall = null; if (mode === 'map') selCat = null; ui(); }
  else if (a === 'watch') setMode('room');
  else if (a === 'sendout') { sendOut(selCat); if (mode === 'room') selCat = cats.find((o) => o.state !== 'leave') || null; ui(); }
  else if (a === 'prevcat' || a === 'nextcat') { const live = cats.filter((o) => o.state !== 'leave'); if (live.length) { const k = live.indexOf(selCat); selCat = live[(k + (a === 'nextcat' ? 1 : -1) + live.length) % live.length]; ui(); } }
  else if (a === 'rules') { $('rules').hidden = !$('rules').hidden; b.setAttribute('aria-expanded', !$('rules').hidden); }
  else if (a === 'closerules') { $('rules').hidden = true; $('rulesbtn').setAttribute('aria-expanded', 'false'); }
  else if (a === 'view') resetView();
  else if (a === 'resetstats') { Object.assign(stats, { visits: 0, waits: 0, longest: 0, gaveUp: 0, steals: 0 }); }
});
document.addEventListener('input', (e) => {
  const el = e.target, k = el.dataset && el.dataset.r; if (!k) return;
  R[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
  if (k === 'pick') for (const c of cats) c.home = c.home && ST.includes(c.home) ? c.home : homeFor(c);
  save(); ui();
});

/* ---------- main loop ---------- */
let last = performance.now(), fpsN = 0, fpsT = 0;
function loop(now) {
  const real = Math.min(0.1, (now - last) / 1000); last = now;
  const t = now / 1000;
  resize();
  buildStalls();
  // the simulation runs in small steps (faster with the speed knob)
  let left = real * R.speed;
  while (left > 0) { const dt = Math.min(0.05, left); left -= dt; simT += dt; for (const c of [...cats]) tickCat(c, dt); spread(dt); }
  poseAll(real, t);
  for (const g of stalls.group ? stalls.group.children : []) g.traverse((m) => { if (m.userData && m.userData.k !== undefined) { const ph = (t * 0.8 + m.userData.k * 0.33) % 1; m.position.y = ph * 0.25; m.scale.setScalar(1 - ph * 0.4); } });
  const B = bunting && bunting.userData.flags; if (B) B.forEach((f) => { f.rotation.x = Math.sin(t * 1.6 + f.userData.sway) * 0.12; });
  placeCamera(real);
  renderer.render(scene, camera);
  placeLabels();
  if ((fpsN & 7) === 0) stats1();
  fpsN++; fpsT += real;
  if (fpsT > 2) { const fps = fpsN / fpsT; window.__fps3d = Math.round(fps); if (fps < 40 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - 0.5); renderer.setPixelRatio(pixelRatio); size = ''; } fpsN = 0; fpsT = 0; }
  requestAnimationFrame(loop);
}

buildParis();
const wallGroup = buildWall();
const bunting = wallGroup.userData.bunting;
buildFloor();
buildFence();
placeFurniture();
buildBlocks();
buildClients();
document.fonts && document.fonts.ready.then(() => { if (signMat) { signMat.map = signTexture(); signMat.needsUpdate = true; } });
load();
spots = stallSpots();
// two cats to start: one already inside, one walking in; both will need the stall soon, a few seconds apart
addCat('leek', { at: new THREE.Vector3(-2.2, 0, -0.6), need: 0.78 });
addCat('princess', { need: 0.7 });
selCat = null;
document.documentElement.dataset.mode = mode;
resize(true);
ui();
requestAnimationFrame(loop);
window.__room = { cats, ST, R, stats, cam, setMode, addCat, addStall, removeStall, sendOut, camera, get mode() { return mode; }, get selCat() { return selCat; } };
