// =====================================================================
// Chat le Tub 3D: the NEW map's sandbox (map.html, Phill 2026-12-03). Just the map (js/map3d.js), one cat walking the
// path from house to house, and 5 clients waiting outside the front fence, with every camera button the game has
// (View, Kitten pen, Check for giants, No follow lock, Follow, the close-up) plus a view for each place on the map.
// The game (index.html) draws this map too. Nothing here changes the game; 🎬 Shots (Phill 2026-12-04) lets Phill set and
// label camera angles, saved in this browser, which he sends to Claude (Copy shots) to put into the game.
// =====================================================================
import * as THREE from './vendor/three.module.min.js';
import * as Y from './yard3d.js?v=202612050253';
import * as M from './map3d.js?v=202612050253';
import * as C from './chars3d.js?v=202612050253';

const K = Y.YARD_CAT; // characters live in a group scaled like the game's (the room's cats shrunk to the yard)
const scene = Y.yardScene;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(2, window.devicePixelRatio || 1);
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // like the game: shadows redraw only when something that casts one moves
renderer.setClearColor('#e7dcef');
// the new map is bigger than the old yard: widen the sun's shadow box to cover it
scene.traverse((o) => {
  if (o.isDirectionalLight) { o.position.set(-12, 22, 11); o.target.position.set(0, 0, -0.6); Object.assign(o.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 70 }); o.shadow.camera.updateProjectionMatrix(); }
});

const camera = new THREE.PerspectiveCamera(34, 1, 0.3, 400);
C.setCharCamera(camera, K);
const world = new THREE.Group(); world.scale.setScalar(K); scene.add(world);

// ---------- the camera: orbit round a target, with goals it eases to ----------
const cam = { yaw: 0, pitch: 0.85, dist: 50, fov: 34, target: new THREE.Vector3(0, 0, -0.6), goal: null, follow: null, close: false };
const WHOLE = { target: new THREE.Vector3(0, 0, -0.9), yaw: 0, pitch: 0.92, r: 17.6 };
function fitDist(r, pitch = WHOLE.pitch) { // far enough back that a circle of radius r round the target fits on screen
  const a = camera.aspect, vf = THREE.MathUtils.degToRad(cam.fov) / 2, hf = Math.atan(Math.tan(vf) * a);
  return r / Math.sin(Math.min(vf * (0.9 + 0.1 * Math.cos(pitch)), hf));
}
function place() {
  const cp = Math.cos(cam.pitch);
  camera.position.set(cam.target.x + cam.dist * Math.sin(cam.yaw) * cp, cam.target.y + cam.dist * Math.sin(cam.pitch), cam.target.z + cam.dist * Math.cos(cam.yaw) * cp);
  camera.lookAt(cam.target);
  if (Math.abs(camera.fov - cam.fov) > 0.01) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  scene.fog.near = cam.dist + 12; scene.fog.far = cam.dist + 70;
}
function goTo(g) { cam.goal = { yaw: cam.yaw + angleTo(cam.yaw, g.yaw), pitch: g.pitch, dist: g.dist, fov: g.fov || 34, target: g.target.clone() }; }
function angleTo(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// ---------- the places the camera buttons look at (yard units) ----------
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const PEN = M.PEN_AT, GA = M.GATES_AT;
const CLIENT_ROW = []; // set below
const VIEWS = {
  view: () => ({ target: WHOLE.target, yaw: 0, pitch: WHOLE.pitch, dist: fitDist(WHOLE.r) }),
  // the game's Kitten pen view: from above the pen's back, looking down over the pen to the front gates
  pen: () => ({ target: v3(PEN.x, 0, PEN.z + 3.2), yaw: 0, pitch: 0.7, dist: camera.aspect < 0.8 ? 27 : 19, fov: 45 }),
  // the game's Check for giants view: from the back of the map, low, out over the front fence to the horizon
  giants: () => ({ target: v3(GA.main.x * 0.5, 2.2, 22), yaw: Math.PI, pitch: 0.12, dist: 30, fov: camera.aspect < 0.8 ? 80 : 56 }),
  gate: () => ({ target: v3(GA.main.x, 0.6, GA.main.z - 1.5), yaw: 0.25, pitch: 0.55, dist: 13 }),
  exit: () => ({ target: v3(GA.exit.x, 0.6, GA.exit.z + 2.5), yaw: 0.2, pitch: 0.6, dist: 13 }),
  clients: () => { const a = CLIENT_ROW[0], b = CLIENT_ROW[CLIENT_ROW.length - 1]; return { target: v3((a.x + b.x) / 2, 0.8, (a.z + b.z) / 2 - 0.6), yaw: 0.1, pitch: 0.35, dist: 12 }; },
  house: (n) => { const h = M.HOUSES[n - 1], d = M.doorPoint(n, 1.6); return { target: v3(d.x, 0.9, d.z), yaw: h.yaw, pitch: 0.5, dist: 11 }; },
};

// ---------- characters ----------
const shadowTex = C.canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(60,36,72,.38)'); g.addColorStop(1, 'rgba(60,36,72,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
const shadowGeo = new THREE.PlaneGeometry(1, 1);
function makeShadow(s) { const m = new THREE.Mesh(shadowGeo, shadowMat); m.rotation.x = -Math.PI / 2; m.scale.set(s, s, 1); m.renderOrder = 1; world.add(m); return m; }
const selMat = new THREE.MeshBasicMaterial({ color: '#f2b400', transparent: true, opacity: 0.95, depthWrite: false });
const selRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 32), selMat); selRing.rotation.x = -Math.PI / 2; world.add(selRing);
const chars = []; // { kind: 'cat' | 'client', name, root, pos (yard units), ... }
const pickable = [];
function tagPick(root, ch) { root.traverse((o) => { if (o.isMesh) { o.userData.ch = ch; pickable.push(o); } }); }

// the cat: tours the doors 1 → 7, out of the exit, back round to the main gate and in again
const catRig = C.buildCat(C.LOOKS.leek);
world.add(catRig.root);
const cat = { kind: 'cat', name: 'Leek', rig: catRig, root: catRig.root, pos: new THREE.Vector3(), yaw: 0, wWalk: 0, wSit: 0, wUse: 0, wTense: 0, wSleep: 0, walkPhase: 0, tailClock: 0,
  blinkAt: 1, blinkT: -1, earAt: 3, earT: -1, spin: 0, shake: 0, shadow: makeShadow(0.95), path: [], wait: 0, plan: [], faceTo: null };
C.quirks(cat);
chars.push(cat); tagPick(catRig.root, cat);
const outFront = v3(GA.main.x - 0.25, 0, GA.main.z + 6.2), outBack = v3(GA.exit.x + 0.2, 0, GA.exit.z - 5.2);
function catPlan() { // the next stops: each door, then out and round
  const stops = [];
  for (let n = 1; n <= 7; n++) stops.push({ to: M.queueSpot(n, 0), door: n, stay: 2.6 });
  stops.push({ to: M.gateSpot('exit', 0.9), gate: 'exitGate' }, { to: outBack, out: true });
  return stops;
}
function startIn() { // appears out on the stepping stones in front of the main gate and walks in
  cat.pos.copy(outFront); cat.yaw = Math.PI;
  cat.path = [M.gateSpot('main', 1.0), M.gateSpot('main', -1.3)].map((p) => p.clone());
  cat.plan = catPlan(); cat.wait = 0; cat.gateAsk = 'main';
}
startIn();
function nextLeg() {
  const s = cat.plan.shift();
  if (!s) { startIn(); return; }
  cat.stop = s;
  if (s.out) { cat.path = [s.to.clone ? s.to.clone() : v3(s.to.x, 0, s.to.z)]; return; }
  const R = M.route(cat.pos.x, cat.pos.z, s.to.x, s.to.z);
  cat.path = R.pts.slice(1);
}
const SPEED = 1.15; // yard units a second (Claude's pick, close to the game's cats)
function updateCat(dt, t) {
  let moving = false;
  if (cat.path.length) {
    const p = cat.path[0], dx = p.x - cat.pos.x, dz = p.z - cat.pos.z, d = Math.hypot(dx, dz), step = SPEED * (cat.pace || 1) * dt;
    if (d <= step) { cat.pos.x = p.x; cat.pos.z = p.z; cat.path.shift(); }
    else { cat.pos.x += (dx / d) * step; cat.pos.z += (dz / d) * step; }
    moving = true;
    cat.yaw += angleTo(cat.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-10 * dt));
    if (!cat.path.length && cat.stop) { cat.wait = cat.stop.stay || 0; }
  } else if (cat.wait > 0) {
    cat.wait -= dt;
    if (cat.stop && cat.stop.door) { const d = M.doorPoint(cat.stop.door, 0); cat.yaw += angleTo(cat.yaw, Math.atan2(d.x - cat.pos.x, d.z - cat.pos.z)) * (1 - Math.exp(-6 * dt)); }
  } else if (cat.stop && cat.stop.out) { cat.stop = null; startIn(); }
  else nextLeg();
  // the gates swing open as it comes near
  if (Math.hypot(cat.pos.x - GA.main.x, cat.pos.z - GA.main.z) < 3) Y.openGate('main', 2.5);
  if (Math.hypot(cat.pos.x - GA.exit.x, cat.pos.z - GA.exit.z) < 3) Y.openGate('exitGate', 2.5);
  cat.wWalk = damp(cat.wWalk, moving ? 1 : 0, 10, dt);
  cat.wSit = damp(cat.wSit, !moving && cat.wait > 0.6 ? 1 : 0, 5, dt);
  C.poseCat(cat, dt, t, { speed: 1, tailPeriod: 1.6, wag: C.wagOf ? C.wagOf(1.6) : 0.4 });
  const y = M.groundY(cat.pos.x, cat.pos.z);
  cat.root.position.set(cat.pos.x / K, y / K, cat.pos.z / K);
  cat.root.rotation.y = cat.yaw;
  C.leanTail(cat, dt);
  cat.shadow.position.set(cat.pos.x / K, y / K + 0.012, cat.pos.z / K);
  cat.top = y + 0.55;
}

// 5 clients waiting outside the front fence, right of the main gate, each holding a cat (the game's clients and cats)
const WHO = ['dave', 'blueshirt', 'cardigan', 'dave', 'blueshirt'];
const HELD = ['princess', 'teal', 'gremlin', 'lavender', 'cow'];
for (let k = 0; k < 5; k++) {
  const x = GA.main.x + M.MAP.gate.half + 2.4 + k * 1.35, z = M.fenceZ(x, 1) + 1.55;
  CLIENT_ROW.push({ x, z });
  const rig = C.buildPerson(C.personLook({ who: WHO[k] }), C.LOOKS[HELD[k]]);
  world.add(rig.root);
  const ch = { kind: 'client', name: 'Client ' + (k + 1), rig, root: rig.root, pos: v3(x, 0, z), k, shadow: makeShadow(1.0) };
  ch.root.position.set(x / K, 0, z / K);
  ch.shadow.position.set(x / K, 0.012, z / K);
  chars.push(ch); tagPick(rig.root, ch);
}
function updateClients(t) {
  for (const ch of chars) {
    if (ch.kind !== 'client') continue;
    const k = ch.k, r = ch.rig;
    r.root.rotation.y = -0.15 + Math.sin(t * 0.4 + k) * 0.12;
    r.head.rotation.z = Math.sin(t * 0.9 + k * 1.7) * 0.08;
    if (r.held) { r.held.tail.forEach((s, i) => { if (i) s.rotation.z = Math.sin(t * 2 - i * 0.6) * 0.25; }); r.held.neck.rotation.y = Math.sin(t * 0.7 + k) * 0.3; }
    ch.top = 2.0 * K + 0.1;
  }
}

// ---------- buttons ----------
const hud = document.getElementById('hud');
const el = (tag, cls, text, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const places = el('div', 'bar places'), chips = el('div', 'bar chars'), cams = el('div', 'bar cams');
hud.append(places, chips, cams);
places.append(el('span', 'tag', 'New map sandbox'));
const placeBtn = (label, fn) => { const b = el('button', 'pill', label, { type: 'button' }); b.addEventListener('click', (e) => { e.stopPropagation(); stopFollow(); fn(); }); places.append(b); return b; };
placeBtn('Main gate', () => goTo(VIEWS.gate()));
placeBtn('Clients', () => goTo(VIEWS.clients()));
for (let n = 1; n <= 7; n++) placeBtn('House ' + n, () => goTo(VIEWS.house(n)));
placeBtn('Exit', () => goTo(VIEWS.exit()));
// the game's camera pill: No follow lock, Check for giants, Kitten pen, View
let noFollow = false;
const camBtn = (label, fn, cls = '') => { const b = el('button', 'pill ' + cls, label, { type: 'button' }); b.addEventListener('click', (e) => { e.stopPropagation(); fn(b); }); cams.append(b); return b; };
const nfBtn = camBtn('No follow lock', (b) => { noFollow = !noFollow; b.classList.toggle('on', noFollow); b.setAttribute('aria-pressed', String(noFollow)); });
nfBtn.title = "When on, picking a character doesn't move the camera";
camBtn('Check for giants', () => { stopFollow(); goTo(VIEWS.giants()); });
camBtn('Kitten pen', () => { stopFollow(); goTo(VIEWS.pen()); });
camBtn('⟲ View', () => { stopFollow(); goTo(VIEWS.view()); });
// characters: pick one (follows it unless No follow lock is on), then Follow or Close-up on whoever is picked
let sel = cat;
const charBtns = new Map();
for (const ch of chars) {
  const b = el('button', 'pill', ch.name, { type: 'button' });
  b.addEventListener('click', (e) => { e.stopPropagation(); select(ch); if (!noFollow) follow(ch, false); });
  chips.append(b); charBtns.set(ch, b);
}
chips.append(el('span', 'sep'));
const followBtn = el('button', 'pill gold', '🎯 Follow', { type: 'button' });
followBtn.addEventListener('click', (e) => { e.stopPropagation(); if (cam.follow === sel && !cam.close) stopFollow(); else follow(sel, false); });
const closeBtn = el('button', 'pill gold', 'Close-up', { type: 'button' });
closeBtn.addEventListener('click', (e) => { e.stopPropagation(); if (cam.follow === sel && cam.close) stopFollow(); else follow(sel, true); });
chips.append(followBtn, closeBtn);
function select(ch) { sel = ch; for (const [c2, b] of charBtns) b.classList.toggle('on', c2 === ch); syncFollowBtns(); }
function follow(ch, close) {
  cam.follow = ch; cam.close = close;
  const p = ch.pos;
  if (close) { // the game's close-up: eye level, the character centered, from in front of it
    const yaw = ch.kind === 'cat' ? ch.yaw + 0.5 : ch.root.rotation.y;
    cam.goal = { yaw: cam.yaw + angleTo(cam.yaw, yaw), pitch: 0.16, dist: ch.kind === 'cat' ? 3.4 : 4.6, fov: 34, target: v3(p.x, ch.kind === 'cat' ? 0.32 : 0.75, p.z) };
  } else cam.goal = { yaw: cam.yaw, pitch: Math.min(Math.max(cam.pitch, 0.45), 0.9), dist: 11, fov: 34, target: v3(p.x, 0.4, p.z) };
  syncFollowBtns();
}
function stopFollow() { cam.follow = null; cam.close = false; syncFollowBtns(); }
function syncFollowBtns() {
  followBtn.classList.toggle('on', !!cam.follow && cam.follow === sel && !cam.close);
  closeBtn.classList.toggle('on', !!cam.follow && cam.follow === sel && cam.close);
  followBtn.textContent = cam.follow === sel && !cam.close ? '🎯 Following' : '🎯 Follow';
}
select(cat);

// ---------- touch and mouse: drag turns, two fingers or right-drag pans, pinch or wheel zooms; a tap picks ----------
const ptrs = new Map();
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  drag = { sx: e.clientX, sy: e.clientY, moved: false, pan: e.button === 2 || e.shiftKey, d0: null };
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p || !drag) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) { drag.moved = true; cam.goal = null; if (!cam.close) stopFollow(); }
  const fk = ED.fine ? 0.2 : 1; // Fine (shot editor): slower drags for precise moves
  if (!drag.moved) return;
  if (ptrs.size >= 2) { // pinch zoom + pan with two fingers
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (drag.d0) cam.dist = THREE.MathUtils.clamp(cam.dist * (drag.d0 / d) ** fk, 1, 120);
    drag.d0 = d; panBy(dx / 2, dy / 2); return;
  }
  if (drag.pan) panBy(dx * fk, dy * fk);
  else { cam.yaw -= dx * 0.006 * fk; cam.pitch = THREE.MathUtils.clamp(cam.pitch + dy * 0.005 * fk, 0.05, 1.45); }
});
function panBy(dx, dy) {
  if (shotAimsAtChar()) return; // a character shot keeps the character in the middle
  if (cam.follow) stopFollow();
  const k = cam.dist * 0.0016, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
  cam.target.x += (-dx * c - dy * s) * k; cam.target.z += (dx * s - dy * c) * k;
}
const up = (e) => {
  ptrs.delete(e.pointerId);
  if (drag && !drag.moved && ptrs.size === 0) tap(e.clientX, e.clientY);
  if (ptrs.size === 0) drag = null; else if (drag) drag.d0 = null;
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.goal = null; cam.dist = THREE.MathUtils.clamp(cam.dist * Math.exp(e.deltaY * 0.0015 * (ED.fine ? 0.2 : 1)), 1, 120); }, { passive: false });
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function tap(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(pickable, false)[0];
  if (hit) { select(hit.object.userData.ch); return; } // a tap on a character picks it but doesn't move the camera (the game's rule)
  const hh = ray.intersectObjects(M.houseGroups, true)[0];
  if (hh) { let g = hh.object; while (g && !(g.userData && g.userData.kind === 'house')) g = g.parent; if (g) { g.userData.bounce = 0; Y.pop(Y.starTex, g.position.clone().add(v3(0, 3.6, 0)), 3, 0.6); } }
}

// ---------- 🎬 Shots: Phill sets camera angles for the game (Phill 2026-12-04) ----------
// While it is open the sandbox frames the picture exactly like the game: the game's lens (30°), its top bar and its button dock
// (the shaded bands; the panel sits where the game's dock is), so the clear window shows what the game would show.
// Each slot keeps a Wide version and a Tall version (tall = portrait phones, the way the game tells them apart); Save stores the
// one for the screen it is on. Saved in this browser (localStorage); Copy shots copies them all to send to Claude.
const deg = THREE.MathUtils.radToDeg, rad = THREE.MathUtils.degToRad;
const GF = { top: 0, dock: 0, k: 1, aspect: 1 }; // the game's framing for this screen
function gameBands(w, h) { // the game's top bar and button dock heights, measured in the game (2026-12-04)
  return { top: w <= 560 || h <= 480 ? 78 : 72, dock: w <= 560 ? 286 : (h <= 480 ? 183 : 226) };
}
function gameFrame(w, h) { // Yard.resizeYard's projection, for the sandbox's camera
  const b = gameBands(w, h), s = Math.max(0, b.dock - b.top * 0.6);
  camera.aspect = w / (h + s); camera.setViewOffset(w, h + s, 0, s, w, h);
  Object.assign(GF, b, { k: Math.max(120, h - b.top - b.dock) / (h + s), aspect: camera.aspect });
  document.documentElement.style.setProperty('--gtop', b.top + 'px');
  document.documentElement.style.setProperty('--gdock', b.dock + 'px');
}
const tall = () => (ED.open ? GF.aspect : camera.aspect) < 1;
// the game's own numbers (yard3d's fitDistance / distToFit / homeTarget with the map's GAME_CAM), so the game's shots can be shown here
function gameFit(pitch, fov = 30) {
  const F = M.GAME_CAM.fit, a = camera.aspect, t0 = Math.tan(rad(fov / 2));
  const dW = (a < 1 ? F.wTall : F.w) / (t0 * a);
  const dH = ((a < 1 && F.dTall || F.d) * Math.sin(pitch) + 2.2 * Math.cos(pitch) + 0.6) / (t0 * GF.k);
  return Math.max(dW, dH);
}
const distToFit = (size, fill, fov = 30) => { const t0 = Math.tan(rad(fov / 2)); return Math.max(size / (2 * fill * t0 * GF.k), size / (2 * fill * t0 * camera.aspect)); };
function homeTarget() { const t = M.GAME_CAM.view.target.clone(); if (camera.aspect < 1) t.z += M.GAME_CAM.view.tallDz; return t; }
function penYaw(x, z) { // game3d's penSide: from the cat toward the kitten pen's middle line
  const cx = THREE.MathUtils.clamp(x, PEN.x - PEN.ax * 0.5, PEN.x + PEN.ax * 0.5), dx = cx - x, dz = PEN.z - z;
  return Math.hypot(dx, dz) < 0.3 ? null : Math.atan2(dx, dz);
}
// the slots: the game's camera shots today, then blank ones for Phill to name
const SLOTS = [
  { id: 'whole', label: 'Whole yard', for: 'The view the game starts on, and the ⟲ View button', kind: 'map',
    game: () => { const p = M.GAME_CAM.view.pitch; return { target: homeTarget(), yaw: 0, pitch: p, dist: gameFit(p), fov: 30 }; } },
  { id: 'pen', label: 'Kitten pen', for: 'The Kitten pen camera button', kind: 'map', game: () => M.VIEWS.pen(camera.aspect) },
  { id: 'giants', label: 'Check for giants', for: 'The Check for giants camera button', kind: 'map', game: () => M.VIEWS.giants(camera.aspect) },
  { id: 'close', label: 'Close-up', for: "Tapping a cat's profile picture", kind: 'char', turn: 'pen',
    game: () => ({ yaw: 0, pitch: 0.15, dist: distToFit(0.9, 0.28), fov: 30, h: 0.32 }) },
  { id: 'follow', label: 'Follow', for: '🎯 Follow on a cat', kind: 'char', turn: 'keep',
    game: () => ({ yaw: cam.yaw, pitch: cam.pitch, dist: 0.35 * gameFit(cam.pitch), fov: 30, h: 0 }) },
];
const BLANKS = 6; // blank slots (Claude's pick)
for (let n = 1; n <= BLANKS; n++) SLOTS.push({ id: 'shot' + n, label: '', for: '', kind: 'map', blank: true });
const TURNS = { pen: 'Turn: toward the pen', keep: 'Turn: keeps the current turn', fixed: 'Turn: fixed' };
const STORE = 'chat-le-tub-3d-shots';
function loadShots() {
  let data = null; try { data = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { data = null; }
  const saved = (data && data.shots) || {};
  for (const sl of SLOTS) { const o = saved[sl.id]; if (!o) continue; for (const k of ['label', 'for', 'kind', 'turn', 'locked', 'wide', 'tall']) if (o[k] !== undefined) sl[k] = o[k]; }
}
function shotsJSON() {
  const shots = {};
  for (const sl of SLOTS) shots[sl.id] = { label: sl.label, for: sl.for, kind: sl.kind, turn: sl.kind === 'char' ? sl.turn || 'fixed' : undefined, locked: !!sl.locked, wide: sl.wide || null, tall: sl.tall || null };
  return { v: 1, map: 'new', units: 'yard', note: 'Chat le Tub 3D camera shots from the map sandbox (wide = landscape screens, tall = portrait)', shots };
}
function storeShots() { try { localStorage.setItem(STORE, JSON.stringify(shotsJSON())); } catch (e) { toast("This browser couldn't save. Use Copy shots to keep them."); } }
loadShots();

const ED = { open: false, slot: SLOTS[0], fine: false, hold: false, h: 0.32, lastPen: null, armSave: -1e9, armClear: -1e9 };
const isChar = () => ED.slot.kind === 'char';
function shotAimsAtChar() { return ED.open && isChar(); }
function charFeet(ch) { return ch.kind === 'cat' ? M.groundY(ch.pos.x, ch.pos.z) : 0; }
function charAim(ch = sel) { return v3(ch.pos.x, charFeet(ch) + ED.h, ch.pos.z); }

// --- the panel ---
const shotsBtn = el('button', 'pill gold', '🎬 Shots', { type: 'button' });
shotsBtn.addEventListener('click', (e) => { e.stopPropagation(); openShots(!ED.open); });
places.insertBefore(shotsBtn, places.children[1]);
const gband = el('div', 'gband'), gframe = el('div', 'gframe'); gframe.append(el('span', '', 'What the game shows'));
const panel = el('div', 'shots');
hud.append(gband, gframe, panel);
const slotRow = el('div', 'srow slots'), nameRow = el('div', 'srow names'), actRow = el('div', 'srow acts'), fieldGrid = el('div', 'sgrid');
panel.append(slotRow, nameRow, actRow, fieldGrid);
const closeEd = el('button', 'pill', '✕', { type: 'button', 'aria-label': 'Close shots' });
closeEd.addEventListener('click', () => openShots(false));
slotRow.append(closeEd);
const slotBtns = new Map();
for (const sl of SLOTS) {
  const b = el('button', 'pill slot', '', { type: 'button' });
  b.addEventListener('click', () => pickSlot(sl, true));
  slotRow.append(b); slotBtns.set(sl, b);
}
const labelIn = el('input', 'tin', null, { type: 'text', placeholder: 'Name this shot', 'aria-label': 'Shot name', maxlength: '40' });
const forIn = el('input', 'tin for', null, { type: 'text', placeholder: 'What it is for in the game', 'aria-label': 'What the shot is for', maxlength: '120' });
const kindBtn = el('button', 'pill', '', { type: 'button' });
const turnBtn = el('button', 'pill', '', { type: 'button' });
nameRow.append(labelIn, forIn, kindBtn, turnBtn);
labelIn.addEventListener('input', () => { ED.slot.label = labelIn.value; storeShots(); syncSlots(); });
forIn.addEventListener('input', () => { ED.slot.for = forIn.value; storeShots(); });
kindBtn.addEventListener('click', () => { // blank slots: a shot of a place, or one that aims at a character
  const sl = ED.slot; if (sl.locked || !sl.blank) return;
  sl.kind = sl.kind === 'map' ? 'char' : 'map'; if (sl.kind === 'char' && !sl.turn) sl.turn = 'fixed';
  if (sl.kind === 'char') { ED.h = 0.32; ED.lastPen = null; }
  storeShots(); syncPanel();
});
turnBtn.addEventListener('click', () => { // character shots: how the camera turns round the character
  const sl = ED.slot; if (sl.locked) return;
  const order = ['pen', 'keep', 'fixed']; sl.turn = order[(order.indexOf(sl.turn || 'fixed') + 1) % 3]; ED.lastPen = null;
  storeShots(); syncPanel();
});
const act = (label, fn, cls = '') => { const b = el('button', 'pill ' + cls, label, { type: 'button' }); b.addEventListener('click', (e) => { e.stopPropagation(); fn(b); }); actRow.append(b); return b; };
const goBtn = act('▶ Go', () => goShot(ED.slot));
const saveBtn = act('Save', saveShot, 'gold');
// Lock in (Phill 2026-12-04: "I set the camera angle and lock it in"): one tap saves the camera as it is now for this screen
// shape and locks the slot; tapping again unlocks it (the saved angle stays)
const lockBtn = act('🔒 Lock in', () => {
  const sl = ED.slot;
  if (sl.locked) { sl.locked = false; storeShots(); syncPanel(); toast('Unlocked. The saved angle stays until you lock in a new one.'); return; }
  if (sl.blank && !sl.label) { sl.label = 'Shot ' + sl.id.slice(4); labelIn.value = sl.label; }
  sl[versionOf(sl).key] = currentShot(); sl.locked = true; ED.armSave = -1e9; storeShots(); syncPanel();
  toast('Locked in the ' + (tall() ? 'Tall' : 'Wide') + ' version of “' + (sl.label || sl.id) + '”.');
});
const clearBtn = act('Clear', clearShot);
const gameBtn = act("Game's now", () => { const g = ED.slot.game && ED.slot.game(); if (g) applyShot(ED.slot, g, false); });
const onBtn = act('', () => { const i = chars.indexOf(sel); select(chars[(i + 1) % chars.length]); ED.lastPen = null; syncPanel(); });
const holdBtn = act('Hold cat', () => { ED.hold = !ED.hold; syncPanel(); });
const fineBtn = act('Fine', () => { ED.fine = !ED.fine; syncPanel(); });
act('📋 Copy shots', copyShots);

// the number fields: type a value, or tap − / + (hold to repeat); Fine makes the steps 10× smaller
const FIELDS = [
  { k: 'yaw', label: 'Turn °', step: 1, get: () => deg(isChar() && (ED.slot.turn === 'pen') && ED.lastPen != null ? angleTo(ED.lastPen, cam.yaw) : cam.yaw), set: (v) => { cam.yaw = (isChar() && ED.slot.turn === 'pen' && ED.lastPen != null ? ED.lastPen : 0) + rad(v); } },
  { k: 'pitch', label: 'Tilt °', step: 1, min: 3, max: 83, get: () => deg(cam.pitch), set: (v) => { cam.pitch = rad(v); } },
  { k: 'dist', label: 'Distance', step: 0.5, min: 1, max: 120, get: () => cam.dist, set: (v) => { cam.dist = v; } },
  { k: 'h', label: 'Height', step: 0.1, min: -2, max: 12, get: () => (isChar() ? ED.h : cam.target.y), set: (v) => { if (isChar()) ED.h = v; else cam.target.y = v; } },
  { k: 'x', label: 'X', step: 0.25, map: true, get: () => cam.target.x, set: (v) => { cam.target.x = v; } },
  { k: 'z', label: 'Z', step: 0.25, map: true, get: () => cam.target.z, set: (v) => { cam.target.z = v; } },
  { k: 'fov', label: 'Lens °', step: 1, min: 10, max: 100, get: () => cam.fov, set: (v) => { cam.fov = v; } },
];
const fieldEls = [];
for (const f of FIELDS) {
  const box = el('label', 'sfield'), cap = el('span', 'cap', f.label), row = el('span', 'ctl');
  const minus = el('button', 'step', '−', { type: 'button', 'aria-label': f.label + ' down' });
  const input = el('input', 'num', null, { type: 'text', inputmode: 'decimal', 'aria-label': f.label });
  const plus = el('button', 'step', '+', { type: 'button', 'aria-label': f.label + ' up' });
  row.append(minus, input, plus); box.append(cap, row); fieldGrid.append(box);
  const nudge = (sign) => { cam.goal = null; setField(f, f.get() + sign * f.step * (ED.fine ? 0.1 : 1)); };
  for (const [b, sign] of [[minus, -1], [plus, 1]]) {
    let rep = 0, wait = 0;
    const stop = () => { clearTimeout(wait); clearInterval(rep); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); nudge(sign); wait = setTimeout(() => { rep = setInterval(() => nudge(sign), 60); }, 380); });
    b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
  }
  const commit = () => { const v = parseFloat(input.value.replace(',', '.')); if (isFinite(v)) { cam.goal = null; setField(f, v); } input.blur(); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') input.blur(); e.stopPropagation(); });
  input.addEventListener('change', commit);
  fieldEls.push({ f, box, input });
}
function setField(f, v) {
  if (f.min != null) v = Math.max(f.min, v);
  if (f.max != null) v = Math.min(f.max, v);
  f.set(v);
  if (f.k !== 'pitch' && f.k !== 'yaw') return;
  cam.pitch = THREE.MathUtils.clamp(cam.pitch, rad(3), rad(83));
}
const fmt = (f, v) => (f.k === 'dist' || f.k === 'h' || f.k === 'x' || f.k === 'z' ? v.toFixed(ED.fine ? 2 : 2) : v.toFixed(1));

// --- the shots themselves ---
function versionOf(sl) { const t = tall(); return { key: t ? 'tall' : 'wide', other: t ? 'wide' : 'tall' }; }
function currentShot() { // what Save stores for the open slot (yard units; dist also as a zoom of the game's whole-yard distance)
  const o = { yaw: +cam.yaw.toFixed(4), pitch: +cam.pitch.toFixed(4), dist: +cam.dist.toFixed(3), fov: +cam.fov.toFixed(2),
    zoom: +(cam.dist / gameFit(cam.pitch)).toFixed(4), screen: innerWidth + 'x' + innerHeight };
  if (isChar()) { o.h = +ED.h.toFixed(3); if (ED.slot.turn === 'pen' && ED.lastPen != null) o.yaw = +angleTo(ED.lastPen, cam.yaw).toFixed(4); }
  else { o.tx = +cam.target.x.toFixed(3); o.ty = +cam.target.y.toFixed(3); o.tz = +cam.target.z.toFixed(3); }
  return o;
}
function applyShot(sl, s, saved) { // ease the camera to a shot (a saved one, or the game's: { target, yaw, pitch, dist, fov[, h] })
  stopFollow();
  if (sl.kind === 'char') {
    ED.h = s.h != null ? s.h : 0.32;
    const pen = penYaw(sel.pos.x, sel.pos.z); ED.lastPen = pen;
    const turn = sl.turn || 'fixed', yaw = turn === 'pen' && pen != null ? pen + s.yaw : turn === 'keep' && !saved ? cam.yaw : s.yaw;
    cam.goal = { yaw: cam.yaw + angleTo(cam.yaw, yaw), pitch: s.pitch, dist: s.dist, fov: s.fov || 30, target: charAim() };
  } else {
    const target = s.target ? s.target.clone() : v3(s.tx, s.ty, s.tz);
    cam.goal = { yaw: cam.yaw + angleTo(cam.yaw, s.yaw), pitch: s.pitch, dist: s.dist, fov: s.fov || 30, target };
  }
}
function goShot(sl) {
  const v = versionOf(sl);
  if (sl[v.key]) { applyShot(sl, sl[v.key], true); return; }
  if (sl[v.other]) { applyShot(sl, sl[v.other], true); toast('No ' + (v.key === 'tall' ? 'Tall' : 'Wide') + ' version saved yet: showing the ' + (v.other === 'tall' ? 'Tall' : 'Wide') + ' one.'); return; }
  if (sl.game) { applyShot(sl, sl.game(), false); toast("Not saved yet: showing the game's current angle."); return; }
  toast('Not set yet. Move the camera, then Save.');
}
function saveShot() {
  const sl = ED.slot; if (sl.locked) return;
  const now = performance.now();
  if (now - ED.armSave > 2500) { ED.armSave = now; ED.armClear = -1e9; syncPanel(); toast('Tap Save again to keep this angle.'); setTimeout(syncPanel, 2600); return; }
  ED.armSave = -1e9;
  if (sl.blank && !sl.label) { sl.label = 'Shot ' + sl.id.slice(4); labelIn.value = sl.label; }
  sl[versionOf(sl).key] = currentShot(); storeShots(); syncPanel();
  toast('Saved the ' + (tall() ? 'Tall' : 'Wide') + ' version of “' + (sl.label || sl.id) + '”.');
}
function clearShot() {
  const sl = ED.slot, v = versionOf(sl); if (sl.locked || !sl[v.key]) return;
  const now = performance.now();
  if (now - ED.armClear > 2500) { ED.armClear = now; ED.armSave = -1e9; syncPanel(); toast('Tap Clear again to remove the ' + (v.key === 'tall' ? 'Tall' : 'Wide') + ' version.'); setTimeout(syncPanel, 2600); return; }
  ED.armClear = -1e9; sl[v.key] = null; storeShots(); syncPanel(); toast('Cleared.');
}
function shotGame(id) { const sl = SLOTS.find((s) => s.id === id); return sl && sl.game ? sl.game() : null; }
async function copyShots() {
  const text = JSON.stringify(shotsJSON(), null, 1);
  try { await navigator.clipboard.writeText(text); toast('Copied. Paste it in the chat with Claude.'); }
  catch (e) { showCopyBox(text); }
}
function showCopyBox(text) { // when the browser won't copy: show the text to select and copy by hand
  const back = el('div', 'copyback'), box = el('div', 'copybox'), ta = el('textarea', '', null, { readonly: '' }), ok = el('button', 'pill', 'Done', { type: 'button' });
  ta.value = text; box.append(el('div', '', 'Select all and copy, then paste it in the chat with Claude.'), ta, ok); back.append(box); document.body.append(back);
  ok.addEventListener('click', () => back.remove()); setTimeout(() => { ta.focus(); ta.select(); }, 30);
}
let toastEl = null, toastT = 0;
function toast(msg) {
  if (!toastEl) { toastEl = el('div', 'stoast'); document.body.append(toastEl); }
  toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2600);
}

function pickSlot(sl, go) {
  ED.slot = sl; ED.armSave = ED.armClear = -1e9; ED.lastPen = null;
  if (sl.kind === 'char' && !sl.turn) sl.turn = 'fixed';
  syncPanel(); if (go) goShot(sl);
}
function syncSlots() {
  for (const [sl, b] of slotBtns) {
    b.textContent = (sl.locked ? '🔒 ' : '') + (sl.label || (sl.blank ? 'Blank ' + sl.id.slice(4) : sl.id)) + (sl.wide || sl.tall ? ' ✓' + (sl.wide ? 'W' : '') + (sl.tall ? 'T' : '') : '');
    b.classList.toggle('on', sl === ED.slot); b.classList.toggle('blank', !!sl.blank && !sl.label);
  }
}
function syncPanel() {
  const sl = ED.slot, v = versionOf(sl), locked = !!sl.locked, ch = sl.kind === 'char';
  syncSlots();
  if (document.activeElement !== labelIn) labelIn.value = sl.label || '';
  if (document.activeElement !== forIn) forIn.value = sl.for || '';
  labelIn.disabled = forIn.disabled = locked;
  kindBtn.textContent = ch ? 'Aims at a character' : 'A place on the map'; kindBtn.disabled = locked || !sl.blank;
  turnBtn.hidden = !ch; turnBtn.textContent = TURNS[sl.turn || 'fixed']; turnBtn.disabled = locked;
  saveBtn.textContent = performance.now() - ED.armSave < 2500 ? 'Tap again to save' : 'Save ' + (v.key === 'tall' ? 'Tall' : 'Wide');
  saveBtn.disabled = locked; saveBtn.classList.toggle('on', performance.now() - ED.armSave < 2500);
  lockBtn.textContent = locked ? '🔒 Locked (tap to unlock)' : '🔒 Lock in ' + (v.key === 'tall' ? 'Tall' : 'Wide'); lockBtn.classList.toggle('on', locked);
  clearBtn.textContent = performance.now() - ED.armClear < 2500 ? 'Tap again to clear' : 'Clear';
  clearBtn.disabled = locked || !sl[v.key];
  gameBtn.hidden = !sl.game;
  onBtn.hidden = !ch; onBtn.textContent = 'On: ' + sel.name;
  holdBtn.classList.toggle('on', ED.hold); holdBtn.textContent = ED.hold ? 'Cat held' : 'Hold cat';
  fineBtn.classList.toggle('on', ED.fine);
  for (const fe of fieldEls) { fe.box.hidden = !!fe.f.map && ch; fe.box.querySelector('.cap').textContent = fe.f.k === 'h' ? (ch ? 'Height (above feet)' : 'Height') : fe.f.k === 'yaw' && ch && sl.turn === 'pen' ? 'Turn ° (from pen side)' : fe.f.label; }
  panel.dataset.ver = v.key;
}
function openShots(on) {
  ED.open = on; document.body.classList.toggle('shotsopen', on); shotsBtn.classList.toggle('on', on);
  size = ''; // reframe like the game (or back to the plain sandbox)
  if (on) { stopFollow(); resize(); pickSlot(ED.slot, true); }
  else { ED.hold = false; resize(); }
}
// each frame while open: character shots ride with the character (and turn with the pen side for a "toward the pen" shot);
// the number fields show the camera's values
function shotFrame(dt) {
  if (isChar()) {
    const aim = charAim();
    if (cam.goal) cam.goal.target.copy(aim); else cam.target.lerp(aim, 1 - Math.exp(-12 * dt));
    if (ED.slot.turn === 'pen') {
      const p = penYaw(sel.pos.x, sel.pos.z);
      if (p != null) { if (ED.lastPen != null) { const d = angleTo(ED.lastPen, p) * (1 - Math.exp(-1.4 * dt)); cam.yaw += d; if (cam.goal) cam.goal.yaw += d; ED.lastPen += d; } else ED.lastPen = p; }
    }
  }
  for (const fe of fieldEls) if (document.activeElement !== fe.input && !fe.box.hidden) { const s = fmt(fe.f, fe.f.get()); if (fe.input.value !== s) fe.input.value = s; }
  const t = tall() ? 'tall' : 'wide';
  if (panel.dataset.ver !== t) syncPanel(); // the screen turned: Save now stores the other version
}
syncPanel();

// ---------- the loop ----------
let size = '', last = performance.now(), fpsN = 0, fpsT = 0;
function resize() {
  const w = innerWidth, h = innerHeight, key = w + 'x' + h + 'x' + pixelRatio;
  if (key === size) return;
  const first = !size; size = key;
  renderer.setSize(w, h, false);
  if (ED.open) gameFrame(w, h); else { camera.clearViewOffset(); camera.aspect = w / h; GF.k = 1; }
  camera.updateProjectionMatrix();
  if (first) { const v = VIEWS.view(); cam.yaw = v.yaw; cam.pitch = v.pitch; cam.dist = v.dist; cam.target.copy(v.target); }
}
const tmp = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  resize();
  updateCat(ED.open && ED.hold ? 0 : dt, t);
  updateClients(t);
  Y.animateYard(dt);
  // camera: follow the character it's locked on, ease to a goal
  if (cam.follow) {
    const p = cam.follow.pos, ty = cam.close ? (cam.follow.kind === 'cat' ? 0.32 : 0.75) : 0.4;
    if (cam.goal) cam.goal.target.set(p.x, ty, p.z); else cam.target.lerp(tmp.set(p.x, ty, p.z), 1 - Math.exp(-6 * dt));
  }
  if (cam.goal) {
    const g = cam.goal;
    cam.yaw = damp(cam.yaw, g.yaw, 5, dt); cam.pitch = damp(cam.pitch, g.pitch, 5, dt); cam.dist = damp(cam.dist, g.dist, 5, dt); cam.fov = damp(cam.fov, g.fov, 5, dt);
    cam.target.lerp(g.target, 1 - Math.exp(-5 * dt));
    if (Math.abs(cam.yaw - g.yaw) + Math.abs(cam.pitch - g.pitch) + Math.abs(cam.dist - g.dist) * 0.05 + Math.abs(cam.fov - g.fov) * 0.01 < 0.002 && cam.target.distanceTo(g.target) < 0.01) cam.goal = null;
  }
  if (ED.open) shotFrame(dt);
  place();
  // the picked character's ring
  selRing.visible = !!sel;
  if (sel) { const y = sel.kind === 'cat' ? M.groundY(sel.pos.x, sel.pos.z) : 0; selRing.position.set(sel.pos.x / K, y / K + 0.02, sel.pos.z / K); selRing.scale.setScalar((sel.kind === 'client' ? 1.1 : 1) * (1 + Math.sin(t * 4) * 0.05)); }
  C.OUTK.value = THREE.MathUtils.clamp(14 / cam.dist, 0.22, 1) * 0.55 / 0.55 * 0.55; // thinner outlines from far away, like the game's yard
  renderer.shadowMap.needsUpdate = true; // characters move every frame
  renderer.render(scene, camera);
  fpsN++; fpsT += dt;
  if (fpsT > 2) { const fps = fpsN / fpsT; window.__fps = Math.round(fps); if (fps < 40 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - 0.5); renderer.setPixelRatio(pixelRatio); size = ''; } fpsN = 0; fpsT = 0; }
}
requestAnimationFrame(frame);

// for checking: ?check=1 prints the map's checks to the console; window.__map gives scripts a handle
// sim(sec): walks the cat ahead without drawing and reports where it went (for checking its tour off-screen)
function sim(sec) {
  const log = { worst: 1, worstAt: null, doors: [], outs: 0, ins: 0 }; let lastDoor = 0, wasOut = false;
  for (let t = 0; t < sec; t += 0.05) {
    updateCat(0.05, t);
    const p = cat.pos, inside = M.fenceK(p.x, p.z) < 0.97, f = M.pathF(p.x, p.z);
    const nearDoor = M.HOUSES.some((h) => M.inStep(h, p.x, p.z, 0.3));
    if (inside && !nearDoor && f > -0.15 && f > log.worst - 1 + 0) { if (log.worstAt === null || f > log.worst) { log.worst = f; log.worstAt = [+p.x.toFixed(2), +p.z.toFixed(2)]; } }
    if (cat.stop && cat.stop.door && cat.wait > 0 && cat.stop.door !== lastDoor) { lastDoor = cat.stop.door; log.doors.push(lastDoor); }
    const out = !inside; if (out && !wasOut) log.outs++; wasOut = out;
  }
  if (log.worstAt === null) log.worst = 'never off the cobbles';
  return log;
}
window.__map = { M, cam, goTo, VIEWS, cat, chars, follow, select, stopFollow, sim, ED, GF, SLOTS, openShots, shotGame };
if (/[?&]check=1/.test(location.search)) console.log('MAPCHECK ' + JSON.stringify(M.checks()));
const q = new URLSearchParams(location.search);
if (q.get('shots')) setTimeout(() => openShots(true), 60);
if (q.get('v')) { const fn = VIEWS[q.get('v')]; if (fn) setTimeout(() => { const v = fn(+q.get('n') || 1); Object.assign(cam, { yaw: v.yaw, pitch: v.pitch, dist: v.dist, fov: v.fov || 34 }); cam.target.copy(v.target); cam.goal = null; }, 50); }
if (q.get('top')) setTimeout(() => { Object.assign(cam, { yaw: 0, pitch: 1.5, dist: +q.get('top'), fov: 34 }); cam.target.set(0, 0, -0.6); cam.goal = null; }, 50);
