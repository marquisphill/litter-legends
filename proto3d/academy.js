// =====================================================================
// Chat le Tub: academy test (proto3d/academy.html). Not the game.
// The Academy yard map and the stage rooms in one page, so Phill can try
// several cats sharing a room's stalls before the new map and room view
// go into the 3D game.
//   academy-yard.js ... the yard map (from the Academy Yard mock)
//   academy-room.js ... one stage room (from the Stage Room mock)
//   this file ........ the rules (need, walking to the house, claiming a
//                      stall, being blocked, the line at the door), the
//                      buttons, labels and the loop
// Every number here is Claude's pick unless it says otherwise.
// Reference for Claude Code, not game code: see proto3d/HANDOFF.md.
// =====================================================================
import * as THREE from './vendor/three.module.min.js';
import * as Room from './academy-room.js';
import * as Yard from './academy-yard.js';

const { STAGES, OUTLINE_K, ROOM_TIMES } = Room;
const $ = (id) => document.getElementById(id);
const canvas = $('c');

/* ---------- one renderer for both views ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(pixelRatio);
renderer.setClearColor('#e7dcef');
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // the yard is still, so its shadows are drawn only when something moves

/* ---------- the rules Phill can change (Rules sheet) ---------- */
const SAVE = 'chat-le-tub-academy';
const DEF_RULES = {
  blocked: 'wait', // a cat that finds every stall busy: 'wait' = waits at the door, 'retry' = walks off and comes back
  needSec: 25,     // a cat needs to go about this often (seconds)
  useSec: 6,       // time on the stall (seconds)
  speed: 1,        // 1x to 4x
  names: 'all',    // name tags: 'all', 'busy' (only cats going to, waiting at or in a room), 'none'
};
const RETRY_SEC = 8;   // 'retry': comes back after this long
const WALK = 1.1;      // walking speed in the yard (units a second)
const MAX_CATS = 7, MAX_STALLS = 100;
const ROSTER = [ // names and looks from Phill's characters (Tofu's personality isn't set yet)
  { look: 'leek', name: 'Leek', stage: 3, need: 0.86 },
  { look: 'princess', name: 'Princess', stage: 3, need: 0.68 },
  { look: 'teal', name: 'Mochi', stage: 3, need: 0.5 },
  { look: 'lavender', name: 'Luna', stage: 0, need: 0.3 },
  { look: 'scaredy', name: 'Biscuit', stage: 5, need: 0.15 },
  { look: 'gremlin', name: 'Gizmo', stage: 1, need: 0.4 },
  { look: 'cow', name: 'Tofu', stage: 6, need: 0.1 },
];
const START_CATS = 5;

let R = { ...DEF_RULES };
let rooms = [];   // one per stage: { stalls, occ: [cat id or null], queue: [cat ids] }
let cats = [];
let stats = { visits: 0, blocked: 0, longest: 0, bumped: 0 };
const ui = { mode: 'map', room: 3, sel: null };
let nextId = 1;

/* ---------- saving (rules, stalls per room, the cats and their stages) ---------- */
function save() {
  try { localStorage.setItem(SAVE, JSON.stringify({ v: 1, rules: R, stalls: rooms.map((r) => r.stalls), cats: cats.map((c) => ({ look: c.look, name: c.name, stage: c.nextStage ?? c.stage })) })); } catch (e) { /* private window */ }
}
function load() {
  try { const d = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (d && d.v === 1) return d; } catch (e) { /* ignore */ }
  return null;
}

/* ---------- cats ---------- */
function makeCat(spec, at) {
  const p = at || Yard.softLawnPoint();
  return {
    id: nextId++, look: spec.look, name: spec.name, stage: spec.stage, nextStage: null,
    need: spec.need ?? 0, rate: 0.8 + Math.random() * 0.4, // each cat needs to go a bit sooner or later
    state: 'roam', x: p.x, z: p.z, yaw: Math.random() * 6.28, path: [], vis: 1, house: 0, roomIdx: -1, stall: -1,
    phase: '', p: 0, waitT: 0, retryT: 0, sitT: 1 + Math.random() * 2, moving: false, keepNeed: false, from: null,
  };
}
const catById = (id) => cats.find((c) => c.id === id);
const doorOf = (c) => c.roomIdx + 1;

function goToRoom(c) {
  const n = c.stage + 1;
  c.state = 'toRoom'; c.house = n;
  c.path = [Yard.pathPoint(n), Yard.doorPoint(n, 0.9)];
}
function walkOff(c) { // from a door back to the lawn
  const n = c.house || c.stage + 1;
  c.path = [Yard.doorPoint(n, 1.1), Yard.pathPoint(n), Yard.softLawnPoint()];
}
function claim(c, i, s) {
  rooms[i].occ[s] = c.id; c.roomIdx = i; c.stall = s; c.house = i + 1;
}
function arriveDoor(c) {
  const i = c.stage, r = rooms[i], free = r.occ.indexOf(null);
  if (free >= 0 && !r.queue.length) { claim(c, i, free); startGoIn(c); return; }
  stats.blocked++;
  flash(`${c.name} is blocked: ${r.stalls === 1 ? `Room ${i + 1}'s stall is busy` : `all ${r.stalls} stalls in Room ${i + 1} are busy`}`);
  if (R.blocked === 'wait') { r.queue.push(c.id); c.state = 'queue'; c.waitT = 0; c.roomIdx = i; }
  else { c.state = 'roam'; c.retryT = RETRY_SEC; walkOff(c); }
}
function serve(i) { // the first cat in line takes any free stall
  const r = rooms[i];
  let free;
  while (r.queue.length && (free = r.occ.indexOf(null)) >= 0) {
    const c = catById(r.queue.shift()); if (!c) continue;
    claim(c, i, free); c.state = 'claimed'; c.path = [Yard.doorPoint(i + 1, 0.15)];
  }
}
function startGoIn(c) { c.state = 'goIn'; c.p = 0; c.from = { x: c.x, z: c.z }; c.path = []; }
function freeStall(i, s) { rooms[i].occ[s] = null; serve(i); }
function leaveQueue(c) {
  for (const r of rooms) { const k = r.queue.indexOf(c.id); if (k >= 0) r.queue.splice(k, 1); }
}
function releaseStall(c) { // used when a cat is taken out, or its stall is removed
  if (c.stall >= 0 && rooms[c.roomIdx] && rooms[c.roomIdx].occ[c.stall] === c.id) rooms[c.roomIdx].occ[c.stall] = null;
  c.stall = -1;
}

const PHASES = ['in', 'hopup', 'use', 'hopdown', 'out'];
const phaseSec = (ph) => ph === 'use' ? R.useSec : ROOM_TIMES[ph];

function stepCat(c, dt) {
  c.moving = false;
  const others = cats;
  switch (c.state) {
    case 'arrive':
      c.moving = Yard.stepWalk(c, dt, WALK, others);
      if (!c.path.length) { c.state = 'roam'; c.sitT = 1; }
      break;
    case 'roam': {
      c.need += dt / (R.needSec * c.rate);
      if (c.retryT > 0) c.retryT -= dt;
      if (c.path.length) { c.moving = Yard.stepWalk(c, dt, WALK, others); if (!c.path.length) { c.house = 0; c.sitT = 1.5 + Math.random() * 3; } }
      else if ((c.sitT -= dt) <= 0) { if (Math.random() < 0.6) c.path = [Yard.softLawnPoint(new THREE.Vector3(c.x, 0, c.z))]; else c.sitT = 2 + Math.random() * 3; }
      if (c.need >= 1 && c.retryT <= 0 && (!c.path.length || !c.house)) goToRoom(c);
      break;
    }
    case 'toRoom':
      c.need += dt / (R.needSec * c.rate);
      c.moving = Yard.stepWalk(c, dt, WALK, others);
      if (!c.path.length) arriveDoor(c);
      break;
    case 'queue': {
      const r = rooms[c.roomIdx], k = r.queue.indexOf(c.id);
      c.waitT += dt; stats.longest = Math.max(stats.longest, c.waitT);
      const spot = Yard.queueSpot(c.roomIdx + 1, Math.max(0, k));
      if (Math.hypot(spot.x - c.x, spot.z - c.z) > 0.08) { c.path = [spot]; c.moving = Yard.stepWalk(c, dt, WALK * 0.8, others); }
      else { const d = Yard.doorPoint(c.roomIdx + 1, 0); const want = Math.atan2(d.x - c.x, d.z - c.z); c.yaw += angleTo(c.yaw, want) * (1 - Math.exp(-6 * dt)); }
      break;
    }
    case 'claimed':
      c.moving = Yard.stepWalk(c, dt, WALK, others);
      if (!c.path.length) startGoIn(c);
      break;
    case 'goIn': { // through the door, shrinking out of sight
      c.p += dt / 0.55;
      const d = Yard.doorPoint(doorOf(c), -0.15), u = Math.min(1, c.p);
      c.x = c.from.x + (d.x - c.from.x) * u; c.z = c.from.z + (d.z - c.from.z) * u;
      c.yaw += angleTo(c.yaw, Math.atan2(d.x - c.from.x, d.z - c.from.z) || c.yaw) * 0.3;
      c.vis = 1 - u; c.moving = true;
      if (c.p >= 1) { c.state = 'inside'; c.phase = 'in'; c.p = 0; c.vis = 0; c.waitT = 0; Yard.bounceHouse(doorOf(c)); }
      break;
    }
    case 'inside': {
      c.p += dt / phaseSec(c.phase);
      if (c.p >= 1) {
        const k = PHASES.indexOf(c.phase);
        if (c.phase === 'hopdown') freeStall(c.roomIdx, c.stall); // the stall is free as soon as the cat hops down
        if (k === PHASES.length - 1) startGoOut(c);
        else { c.phase = PHASES[k + 1]; c.p = 0; }
      }
      break;
    }
    case 'goOut': {
      c.p += dt / 0.55;
      const a = Yard.doorPoint(doorOf(c), -0.15), b = Yard.doorPoint(doorOf(c), 0.8), u = Math.min(1, c.p);
      c.x = a.x + (b.x - a.x) * u; c.z = a.z + (b.z - a.z) * u; c.yaw = Math.atan2(b.x - a.x, b.z - a.z);
      c.vis = u; c.moving = true;
      if (c.p >= 1) finishVisit(c);
      break;
    }
  }
  c.noPush = c.vis < 0.5;
}
function startGoOut(c) { c.state = 'goOut'; c.p = 0; c.phase = ''; c.stall = -1; }
function finishVisit(c) {
  const bumped = c.keepNeed;
  c.vis = 1; c.keepNeed = false;
  if (!bumped) { c.need = 0; stats.visits++; Yard.pop(Yard.starTex, new THREE.Vector3(c.x, 0.9, c.z), 2, 0.35); }
  if (c.nextStage !== null) { c.stage = c.nextStage; c.nextStage = null; }
  c.roomIdx = -1;
  if (bumped) { // straight back to the door (or to its new room)
    if (c.house === c.stage + 1) { c.state = 'toRoom'; c.path = [Yard.doorPoint(c.house, 0.9)]; } else goToRoom(c);
  } else { c.state = 'roam'; c.sitT = 1; walkOff(c); }
}
function angleTo(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }

/* ---------- what the buttons do ---------- */
function addStall(i) {
  const r = rooms[i];
  if (r.stalls >= MAX_STALLS) return flash(`Room ${i + 1} is at the test's limit of ${MAX_STALLS} stalls`);
  r.stalls++; r.occ.push(null); serve(i); save(); refresh(true);
}
function rmStall(i) {
  const r = rooms[i];
  if (r.stalls <= 1) return flash(`Every room keeps at least one stall`);
  r.stalls--;
  const id = r.occ.pop();
  const c = id ? catById(id) : null;
  if (c) bump(c);
  save(); refresh(true);
}
// the stall a cat was using (or heading for) is gone: it comes back out still needing to go
function bump(c) {
  stats.bumped++;
  flash(`${c.name} lost a stall that was taken away`);
  const i = c.roomIdx;
  c.stall = -1;
  if (c.state === 'inside') { c.keepNeed = true; c.need = Math.max(c.need, 1); startGoOut(c); c.roomIdx = i; }
  else if (c.state === 'claimed' || c.state === 'goIn') { c.vis = 1; c.state = 'toRoom'; c.path = [Yard.doorPoint(i + 1, 0.9)]; }
}
function addCat() {
  if (cats.length >= MAX_CATS) return flash(`The test has room for ${MAX_CATS} cats`);
  const used = new Set(cats.map((c) => c.look));
  const spec = ROSTER.find((s) => !used.has(s.look)) || ROSTER[0];
  const c = makeCat({ ...spec, need: 0.2 }, Yard.GATE_IN);
  c.state = 'arrive'; c.yaw = Math.PI; c.path = [Yard.GATE_INSIDE, Yard.softLawnPoint()];
  Yard.openGate('main', 3);
  cats.push(c); save(); refresh(true);
  flash(`${c.name} walks in (Room ${c.stage + 1})`);
}
function rmCat() {
  const c = catById(ui.sel) || cats[cats.length - 1];
  if (!c) return;
  if (cats.length <= 1) return flash('Keep at least one cat');
  const i = c.roomIdx, had = c.stall >= 0;
  leaveQueue(c); releaseStall(c);
  cats = cats.filter((o) => o !== c);
  Yard.dropYardCat(c.id); Room.dropRoomCat(c.id);
  if (had && i >= 0) serve(i);
  if (ui.sel === c.id) ui.sel = null;
  flash(`${c.name} went home`);
  save(); refresh(true);
}
function setStage(c, st) {
  st = Math.max(0, Math.min(6, st));
  if (['claimed', 'goIn', 'inside', 'goOut'].includes(c.state)) { c.nextStage = st === c.stage ? null : st; flash(`${c.name} moves to Room ${st + 1} after this visit`); }
  else {
    const wasQueued = c.state === 'queue' || c.state === 'toRoom';
    leaveQueue(c); c.stage = st; c.roomIdx = -1;
    if (wasQueued) goToRoom(c);
  }
  save(); refresh(true);
}
function selectCat(id) { ui.sel = id; const c = catById(id); if (c) Yard.hopYardCat(id); refresh(true); }
function viewCat(id) { // from the panel: open the room this cat uses and follow it
  const c = catById(id); if (!c) return;
  ui.sel = id; ui.room = c.roomIdx >= 0 ? c.roomIdx : c.stage;
  setMode('room');
}
function viewHouse(n) {
  ui.room = n - 1;
  const r = rooms[ui.room], busy = r.occ.findIndex((x) => x !== null);
  pendingFocus = busy >= 0 ? busy : 0;
  setMode('room');
}
let pendingFocus = null;
function setMode(m) {
  ui.mode = m;
  document.body.dataset.mode = m;
  $('modemap').setAttribute('aria-pressed', m === 'map'); $('moderoom').setAttribute('aria-pressed', m === 'room');
  if (m === 'room') { Room.setRoom(ui.room, rooms[ui.room].stalls, now()); Room.centerRoom(); }
  refresh(true);
}
const now = () => performance.now() / 1000;

/* ---------- small messages ---------- */
let flashT = 0;
function flash(text) {
  const el = $('flash'); el.textContent = text; el.hidden = false; el.classList.add('on');
  clearTimeout(flashT); flashT = setTimeout(() => { el.classList.remove('on'); }, 2600);
}

/* ---------- what each cat is doing, in words ---------- */
const ord = (k) => k + (k === 1 ? 'st' : k === 2 ? 'nd' : k === 3 ? 'rd' : 'th');
function status(c) {
  const n = c.stage + 1;
  switch (c.state) {
    case 'arrive': return 'walking in';
    case 'roam': return c.retryT > 0 ? `blocked, trying Room ${n} again soon` : c.need > 0.8 ? 'needs to go soon' : 'on the lawn';
    case 'toRoom': return `heading to Room ${n}`;
    case 'queue': { const k = rooms[c.roomIdx].queue.indexOf(c.id) + 1; return `waiting at Room ${c.roomIdx + 1}'s door (${ord(k)})`; }
    case 'claimed': case 'goIn': return `going into Room ${c.roomIdx + 1}`;
    case 'inside': return c.phase === 'use' || c.phase === 'hopup' ? `on stall ${c.stall + 1} in Room ${c.roomIdx + 1}` : c.phase === 'in' ? `walking to stall ${c.stall + 1}` : `leaving Room ${c.roomIdx + 1}`;
    case 'goOut': return c.keepNeed ? 'bumped out, still needs to go' : `leaving Room ${c.roomIdx + 1}`;
  }
  return '';
}
const DOT = { arrive: 'g', roam: 'g', toRoom: 'y', queue: 'r', claimed: 'y', goIn: 'y', inside: 'p', goOut: 'p' };
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

/* ---------- panel ---------- */
let pillKey = '';
function refresh(force) {
  // cat pills (rebuilt only when the list or selection changes)
  const key = cats.map((c) => c.id + c.name).join() + '|' + ui.sel;
  if (force || key !== pillKey) {
    pillKey = key;
    $('pills').innerHTML = cats.map((c) => `<button type="button" class="pill" data-cat="${c.id}" aria-pressed="${c.id === ui.sel}" aria-label="Watch ${esc(c.name)} in its room"><i class="dot" data-d=""></i>${esc(c.name)}<small></small></button>`).join('');
  }
  for (const b of $('pills').children) {
    const c = catById(+b.dataset.cat); if (!c) continue;
    b.querySelector('.dot').dataset.d = DOT[c.state] || 'g';
    b.querySelector('small').textContent = (c.nextStage ?? c.stage) + 1;
  }
  // room chip
  const i = ui.room, r = rooms[i], busy = r.occ.filter((x) => x !== null).length;
  $('roomname').textContent = `Room ${i + 1}`;
  $('roomstage').textContent = STAGES[i];
  $('stallcount').textContent = r.stalls;
  $('stallword').textContent = r.stalls === 1 ? 'stall' : 'stalls';
  $('roombusy').textContent = `${busy} busy${r.queue.length ? ` · ${r.queue.length} waiting` : ''}`;
  $('rmstall').disabled = r.stalls <= 1; $('addstall').disabled = r.stalls >= MAX_STALLS;
  $('lookbtn').textContent = ui.mode === 'map' ? 'Look inside' : 'Back to map';
  // cat chip
  const c = catById(ui.sel);
  $('catchip').hidden = !c;
  if (c) {
    $('catname').textContent = c.name;
    $('catstage').textContent = (c.nextStage ?? c.stage) + 1;
    $('catstatus').textContent = status(c);
    $('prevstage').disabled = (c.nextStage ?? c.stage) <= 0; $('nextstage').disabled = (c.nextStage ?? c.stage) >= 6;
  }
  $('catcount').textContent = cats.length;
  $('rmcat').disabled = cats.length <= 1; $('addcat').disabled = cats.length >= MAX_CATS;
  $('stats').textContent = `Visits ${stats.visits} · Blocked ${stats.blocked} · Longest wait ${Math.round(stats.longest)} s · Bumped ${stats.bumped}`;
  $('sub').textContent = ui.mode === 'map' ? 'Academy map · test page' : `Room ${i + 1} · ${STAGES[i]}`;
  // room view banner: who is waiting outside, and where the followed cat is
  if (ui.mode === 'room') {
    const q = r.queue.map((id) => catById(id)).filter(Boolean).map((o) => o.name);
    let line = q.length ? `Waiting at the door: ${q.join(', ')}` : (busy ? 'Nobody waiting at the door' : 'Nobody in here right now');
    if (c && !(c.roomIdx === i && ['claimed', 'goIn', 'inside'].includes(c.state))) line += ` · ${c.name} is ${status(c)}`;
    $('banner').textContent = line; $('banner').hidden = false;
  } else $('banner').hidden = true;
}

/* ---------- name tags and house badges ---------- */
const tags = new Map(), badges = [];
const _v = new THREE.Vector3();
function project(v, cam) { v.project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, ok: v.z < 1 && v.z > -1 }; }
function tagFor(id) {
  let el = tags.get(id);
  if (!el) { el = document.createElement('span'); el.className = 'tag'; $('labels').appendChild(el); tags.set(id, el); }
  return el;
}
function drawLabels() {
  const seen = new Set();
  const busyState = (c) => c.state !== 'roam' && c.state !== 'arrive' || c.retryT > 0;
  for (const c of cats) {
    let p = null;
    if (ui.mode === 'map') { if (c.vis > 0.3 && Yard.yardCatTop(c.id, _v)) p = project(_v, Yard.yardCamera); }
    else if (c.state === 'inside' && c.roomIdx === ui.room && Room.roomCatTop(c.id, _v)) p = project(_v, Room.roomCamera);
    const show = R.names === 'all' || (R.names === 'busy' && busyState(c)) || c.id === ui.sel;
    if (!p || !p.ok || !show) continue;
    const el = tagFor(c.id); seen.add(c.id);
    const t = (c.state === 'queue' ? '⏳ ' : c.retryT > 0 && c.state === 'roam' ? '✋ ' : '') + c.name;
    if (el.textContent !== t) el.textContent = t;
    el.classList.toggle('sel', c.id === ui.sel);
    el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
    el.hidden = false;
  }
  for (const [id, el] of tags) if (!seen.has(id)) el.hidden = true;
  // house badges on the map: a dot per stall (filled = busy) and the line at the door
  for (let i = 0; i < 7; i++) {
    let el = badges[i];
    if (!el) { el = badges[i] = document.createElement('span'); el.className = 'hb'; $('labels').appendChild(el); }
    if (ui.mode !== 'map') { el.hidden = true; continue; }
    const p = project(Yard.houseTop(i + 1, _v), Yard.yardCamera);
    if (!p.ok) { el.hidden = true; continue; }
    const r = rooms[i], busy = r.occ.filter((x) => x !== null).length;
    const dots = r.stalls <= 6 ? r.occ.map((x) => x ? '●' : '○').join('') : `${busy}/${r.stalls}`;
    const h = `<b>${dots}</b>${r.queue.length ? `<i>⏳${r.queue.length}</i>` : ''}`;
    if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h; }
    el.classList.toggle('on', i === ui.room);
    el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
    el.hidden = false;
  }
}

/* ---------- buttons, rules sheet ---------- */
document.addEventListener('click', (e) => {
  const pill = e.target.closest('[data-cat]');
  if (pill) return viewCat(+pill.dataset.cat);
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  const c = catById(ui.sel);
  switch (b.dataset.a) {
    case 'map': setMode('map'); break;
    case 'room': setMode('room'); break;
    case 'toggleview': setMode(ui.mode === 'map' ? 'room' : 'map'); break;
    case 'prevroom': ui.room = (ui.room + 6) % 7; if (ui.mode === 'room') setMode('room'); else refresh(true); break;
    case 'nextroom': ui.room = (ui.room + 1) % 7; if (ui.mode === 'room') setMode('room'); else refresh(true); break;
    case 'addstall': addStall(ui.room); break;
    case 'rmstall': rmStall(ui.room); break;
    case 'addcat': addCat(); break;
    case 'rmcat': rmCat(); break;
    case 'prevstage': if (c) setStage(c, (c.nextStage ?? c.stage) - 1); break;
    case 'nextstage': if (c) setStage(c, (c.nextStage ?? c.stage) + 1); break;
    case 'unsel': ui.sel = null; refresh(true); break;
    case 'view': if (ui.mode === 'map') Yard.resetYardView(); else Room.centerRoom(); break;
    case 'rules': openRules(true); break;
    case 'closerules': openRules(false); break;
    case 'resetstats': stats = { visits: 0, blocked: 0, longest: 0, bumped: 0 }; refresh(); break;
    case 'resetall': try { localStorage.removeItem(SAVE); } catch (err) { /* ignore */ } location.reload(); break;
  }
});
function openRules(on) { $('rules').hidden = !on; $('rulesbtn').setAttribute('aria-expanded', on); }
function fillRules() {
  for (const el of document.querySelectorAll('[data-r]')) {
    const k = el.dataset.r;
    if (el.type === 'checkbox') el.checked = !!R[k]; else el.value = R[k];
  }
  const out = { needSec: `${R.needSec} s`, useSec: `${R.useSec} s`, speed: `${R.speed}×` };
  for (const el of document.querySelectorAll('[data-out]')) el.textContent = out[el.dataset.out];
}
document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-r]'); if (!el) return;
  const k = el.dataset.r;
  R[k] = el.type === 'range' ? +el.value : el.value;
  fillRules(); save(); refresh();
});
window.addEventListener('keydown', (e) => {
  if (e.target.closest('select, input')) return;
  if (e.key === 'Escape') openRules(false);
  else if (ui.mode === 'room' && e.key === 'ArrowLeft') Room.swingRoom(0.12);
  else if (ui.mode === 'room' && e.key === 'ArrowRight') Room.swingRoom(-0.12);
});

/* ---------- taps on the 3D scenes ---------- */
Yard.attachYardInput(() => ui.mode === 'map', { onCat: (id) => selectCat(id), onHouse: (n) => viewHouse(n) });
Room.attachRoomInput(canvas, () => ui.mode === 'room', (id) => selectCat(id));

/* ---------- size ---------- */
let W = 1, H = 1;
function resize() {
  W = canvas.clientWidth; H = canvas.clientHeight;
  renderer.setSize(W, H, false);
  const top = document.querySelector('.top').getBoundingClientRect().bottom;
  const dock = H - document.querySelector('.dock').getBoundingClientRect().top;
  document.body.style.setProperty('--dockh', dock + 'px');
  Yard.resizeYard(W, H, top, dock);
  Room.resizeRoom(W, H, top, dock, now());
}
window.addEventListener('resize', resize);
if (window.ResizeObserver) { const ro = new ResizeObserver(() => resize()); ro.observe(document.querySelector('.dock')); ro.observe(document.querySelector('.top')); }

/* ---------- start ---------- */
function start() {
  const d = load();
  R = { ...DEF_RULES, ...(d && d.rules) };
  rooms = Array.from({ length: 7 }, (_, i) => {
    const n = Math.max(1, Math.min(MAX_STALLS, (d && d.stalls && d.stalls[i]) | 0 || 1));
    return { stalls: n, occ: Array(n).fill(null), queue: [] };
  });
  const list = d && Array.isArray(d.cats) && d.cats.length ? d.cats.slice(0, MAX_CATS).map((s, k) => {
    const r = ROSTER.find((x) => x.look === s.look) || ROSTER[k % ROSTER.length];
    return { look: r.look, name: r.name, stage: Math.max(0, Math.min(6, s.stage | 0)), need: r.need };
  }) : ROSTER.slice(0, START_CATS);
  cats = list.map((s) => makeCat(s));
  fillRules();
  setMode('map');
}
start();
resize();

/* ---------- loop ---------- */
let last = now(), frames = 0, fpsClock = 0, slow = 0, uiClock = 0, fps = 0;
function loop() {
  const t = now(), real = Math.max(0, t - last), dt = Math.min(0.05, real); last = t;
  // the rules follow the real clock (up to a quarter second a frame), in small steps so 4x speed stays steady
  const sdt = Math.min(0.25, real) * R.speed, steps = Math.max(1, Math.ceil(sdt / 0.05));
  for (let k = 0; k < steps; k++) for (const c of cats) stepCat(c, sdt / steps);
  if (ui.mode === 'map') {
    Yard.syncYardCats(cats.filter((c) => c.state !== 'inside'), dt, t, R.speed);
    Yard.updateYard(dt);
    OUTLINE_K.value = 0.6;
    if (Yard.takeShadowDirty()) renderer.shadowMap.needsUpdate = true;
    renderer.render(Yard.yardScene, Yard.yardCamera);
  } else {
    const r = rooms[ui.room];
    Room.setRoom(ui.room, r.stalls, t);
    const c = catById(ui.sel);
    if (c && c.roomIdx === ui.room && c.stall >= 0 && ['claimed', 'goIn', 'inside'].includes(c.state)) Room.setFocusStall(c.stall, t);
    else if (pendingFocus !== null) Room.setFocusStall(pendingFocus, t);
    pendingFocus = null;
    Room.syncRoomCats(cats.filter((o) => o.state === 'inside' && o.roomIdx === ui.room && o.stall >= 0).map((o) => ({ id: o.id, look: o.look, phase: o.phase, p: o.p, stall: o.stall })), dt, t);
    Room.updateRoom(dt, t);
    renderer.render(Room.roomScene, Room.roomCamera);
  }
  drawLabels();
  if ((uiClock += dt) > 0.25) { uiClock = 0; refresh(); }
  frames++; fpsClock += real;
  if (fpsClock >= 1) {
    fps = Math.round(frames / fpsClock);
    if (fps < 30 && pixelRatio > 1) { if (++slow >= 2) { pixelRatio = Math.max(1, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); resize(); slow = 0; } } else slow = 0;
    frames = 0; fpsClock = 0;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// for tests and for whoever ports this
window.__academy = { get cats() { return cats; }, get rooms() { return rooms; }, ui, get stats() { return stats; }, get rules() { return R; }, get fps() { return fps; },
  addStall, rmStall, addCat, rmCat, setStage, setMode, viewCat, viewHouse, selectCat };
