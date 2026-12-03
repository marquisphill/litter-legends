/* 3D tracker lines (Phill 2026-12-03): with the more-cats faces open on a slab phone and the camera in View mode, a line runs from
   each face to its cat. No browser here: pulls placeTrackers / clipEnd out of 3d/js/game3d.js by text and runs them on a fake
   screen (a 390x844 phone, the academy window at y 80..560, the faces down the right edge).  node tests/sim_track3d.js */
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../3d/js/game3d.js'), 'utf8');
const i = src.indexOf('/* Tracker lines'), j = src.indexOf('window.__g3dTrack', i);
if (i < 0 || j < 0) throw new Error('tracker block not found');
let ok = 0, bad = 0; const check = (c, m) => { if (c) { ok++; console.log('  ✓', m); } else { bad++; console.log('  FAIL', m); } };

// a tiny DOM: just enough for the block
class El { constructor(tag) { this.tag = tag; this.kids = []; this.attrs = {}; this.style = {}; this.dataset = {}; this.parent = null; const cl = new Set(); this.classList = { toggle: (c, on) => { (on === undefined ? !cl.has(c) : on) ? cl.add(c) : cl.delete(c); }, contains: (c) => cl.has(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k]; }
  appendChild(e) { e.parent = this; this.kids.push(e); return e; } remove() { if (this.parent) this.parent.kids = this.parent.kids.filter((k) => k !== this); } }
const rect = (l, t, w, h) => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h });
function run(opts) {
  const faces = opts.faces.map(([id, y]) => { const f = new El('button'); f.dataset.id = id; f.getBoundingClientRect = () => rect(320, y, 54, 54); return f; });
  const stack = opts.stack === false ? null : { getBoundingClientRect: () => rect(320, 100, 54, opts.stackH || 440), querySelectorAll: () => faces };
  const body = new El('body');
  const side = { dataset: { tab: opts.tab || 'cats' } }, chat = { hidden: !opts.chat };
  const document = { body, createElementNS: (ns, t) => new El(t), querySelector: (q) => (q === 'body > .catstack' ? stack : null), getElementById: (id) => (id === 'side' ? side : id === 'chatsheet' ? chat : null) };
  const wrap = { getBoundingClientRect: () => rect(0, 80, 390, 480) };
  // agents: id -> { rig.root.position {x,y,z}, visible, inside, house }; "world" units map straight to screen px here
  const agents = new Map(opts.cats.map(([id, x, y, vis = true, inside = false, house = 0]) => [id, { inside, house, rig: { root: { visible: vis, position: { x, y: 0, z: y }, scale: { x: 1 } } } }]));
  class V3 { constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
  const screenOf = (v) => ({ x: v.x, y: v.z, z: opts.behind ? 2 : 0.5 });
  const Yard = { doorPoint: (n) => ({ x: 100 + n * 10, z: 150 }) };
  const view = { mode: opts.mode || 'map' };
  const f = new Function('document', 'THREE', 'wrap', 'agents', 'screenOf', 'Yard', 'K', 'view', 'closeId', 'camLock', 'giantMode', 'cr', 'foldQ', 'state',
    'let viewCam = state.viewCam;\n' + src.slice(i, j) + '\nplaceTrackers(); return { svg: trackSvg, lines: trackLines, viewCam };');
  const out = f(document, { Vector3: V3 }, wrap, agents, screenOf, Yard, 1, view, opts.close || null, opts.lock || null, !!opts.giant, {}, { matches: !!opts.fold }, { viewCam: opts.viewCam !== false });
  const shown = [...out.lines].filter(([, t]) => t.g.style.display !== 'none').map(([id, t]) => ({ id, x1: +t.line.attrs.x1, y1: +t.line.attrs.y1, x2: +t.line.attrs.x2, y2: +t.line.attrs.y2, inroom: t.g.classList.contains('inroom'), off: t.g.classList.contains('offmap'), arrow: t.arrow.attrs.points }));
  return { shown, svgOn: out.svg.style.display !== 'none', viewCam: out.viewCam };
}
const base = { faces: [['a', 110], ['b', 180], ['c', 250]], cats: [['a', 100, 300], ['b', 200, 400], ['c', 60, 500]] };

console.log('View mode, faces open:');
let r = run(base);
check(r.svgOn && r.shown.length === 3, 'one line per face (3)');
const la = r.shown.find((l) => l.id === 'a');
check(la && Math.abs(la.x2 - 100) < 0.1 && Math.abs(la.y2 - 300) < 0.1, 'line a ends on cat a (100, 300)');
check(la && la.x1 >= 319 && la.x1 <= 321 && la.y1 > 110 && la.y1 < 164, 'line a starts at the left edge of face a');
console.log('Cat moves:');
base.cats[0][1] = 150; base.cats[0][2] = 350; r = run(base);
check(r.shown.find((l) => l.id === 'a').x2 === 150, 'line a follows cat a to its new spot');
console.log('When the lines go away:');
check(!run({ ...base, stack: false }).svgOn, 'faces closed: no lines');
check(!run({ ...base, viewCam: false }).svgOn, 'not in View mode (Kitten pen / giants / close-up pressed): no lines');
let rl = run({ ...base, lock: 'b' }); check(!rl.svgOn && rl.viewCam === false, 'Follow locks a cat: no lines, View mode ends');
check(!run({ ...base, close: 'a' }).svgOn, 'close-up on a cat: no lines');
check(!run({ ...base, mode: 'room' }).svgOn, 'a room is open: no lines');
check(!run({ ...base, fold: true }).svgOn, 'fold / desktop layout: no lines');
check(!run({ ...base, chat: true }).svgOn, 'chat open: no lines');
check(!run({ ...base, tab: 'ups' }).svgOn, 'shop sheet open: no lines');
console.log('Special cases:');
r = run({ faces: [['a', 110]], cats: [['a', 0, 0, false, true, 4]] });
check(r.shown[0] && r.shown[0].inroom && r.shown[0].x2 === 140 && r.shown[0].y2 === 150, 'cat inside house 4: dashed line to its door');
check(!run({ faces: [['a', 110]], cats: [['a', 0, 0, false, false, 0]] }).svgOn, 'cat hidden and not in a house (going out the gate): no line');
r = run({ faces: [['a', 110]], cats: [['a', -200, 300]] });
const lo = r.shown[0]; check(lo && lo.off && Math.abs(lo.x2 - 4) < 0.5 && lo.arrow, 'cat off the left edge: line stops at the edge with an arrowhead');
r = run({ faces: [['a', 110]], cats: [['a', 100, 900]] });
check(r.shown[0] && r.shown[0].off && Math.abs(r.shown[0].y2 - 556) < 0.5, 'cat below the academy window: line stops at its bottom edge');
check(!run({ ...base, behind: true }).svgOn, 'cat behind the camera: no line');
check(run({ faces: [['a', 110], ['b', 700]], cats: [['a', 100, 300], ['b', 100, 300]] }).shown.length === 1, 'face scrolled out of the column: no line');
console.log(bad ? `\n${bad} FAILED, ${ok} passed` : `\nall ${ok} passed`);
process.exit(bad ? 1 : 0);
