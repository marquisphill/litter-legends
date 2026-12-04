// =====================================================================
// Chat le Tub 3D: the NEW map's sandbox (map.html, Phill 2026-12-03). Just the map (js/map3d.js), one cat walking the
// path from house to house, and 5 clients waiting outside the front fence, with every camera button the game has
// (View, Kitten pen, Check for giants, No follow lock, Follow, the close-up) plus a view for each place on the map.
// Nothing here is saved and nothing in the game changes: the game (index.html) still draws the old map.
// =====================================================================
import * as THREE from './vendor/three.module.min.js';
import * as Y from './yard3d.js?v=202612040327';
import * as M from './map3d.js?v=202612040327';
import * as C from './chars3d.js?v=202612040327';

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
  if (!drag.moved) return;
  if (ptrs.size >= 2) { // pinch zoom + pan with two fingers
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (drag.d0) cam.dist = THREE.MathUtils.clamp(cam.dist * (drag.d0 / d), 2, 120);
    drag.d0 = d; panBy(dx / 2, dy / 2); return;
  }
  if (drag.pan) panBy(dx, dy);
  else { cam.yaw -= dx * 0.006; cam.pitch = THREE.MathUtils.clamp(cam.pitch + dy * 0.005, 0.05, 1.45); }
});
function panBy(dx, dy) {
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
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.goal = null; cam.dist = THREE.MathUtils.clamp(cam.dist * Math.exp(e.deltaY * 0.0015), 2, 120); }, { passive: false });
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function tap(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(pickable, false)[0];
  if (hit) { select(hit.object.userData.ch); return; } // a tap on a character picks it but doesn't move the camera (the game's rule)
  const hh = ray.intersectObjects(M.houseGroups, true)[0];
  if (hh) { let g = hh.object; while (g && !(g.userData && g.userData.kind === 'house')) g = g.parent; if (g) { g.userData.bounce = 0; Y.pop(Y.starTex, g.position.clone().add(v3(0, 3.6, 0)), 3, 0.6); } }
}

// ---------- the loop ----------
let size = '', last = performance.now(), fpsN = 0, fpsT = 0;
function resize() {
  const w = innerWidth, h = innerHeight, key = w + 'x' + h + 'x' + pixelRatio;
  if (key === size) return;
  const first = !size; size = key;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (first) { const v = VIEWS.view(); cam.yaw = v.yaw; cam.pitch = v.pitch; cam.dist = v.dist; cam.target.copy(v.target); }
}
const tmp = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  resize();
  updateCat(dt, t);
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
window.__map = { M, cam, goTo, VIEWS, cat, chars, follow, select, stopFollow, sim };
if (/[?&]check=1/.test(location.search)) console.log('MAPCHECK ' + JSON.stringify(M.checks()));
const q = new URLSearchParams(location.search);
if (q.get('v')) { const fn = VIEWS[q.get('v')]; if (fn) setTimeout(() => { const v = fn(+q.get('n') || 1); Object.assign(cam, { yaw: v.yaw, pitch: v.pitch, dist: v.dist, fov: v.fov || 34 }); cam.target.copy(v.target); cam.goal = null; }, 50); }
if (q.get('top')) setTimeout(() => { Object.assign(cam, { yaw: 0, pitch: 1.5, dist: +q.get('top'), fov: 34 }); cam.target.set(0, 0, -0.6); cam.goal = null; }, 50);
