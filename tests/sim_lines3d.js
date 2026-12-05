/* 3D lines at the room doors (Phill 2026-12-03: "wait their turn like civilized cats"; only Gremlins may try to skip the line).
   No browser: runs the real path, solid-body and line code from 3d/js/game3d.js (pulled out by text) on the real map (map3d.js),
   with a small copy of render.js's stall rules (approach -> arriveStall -> lineTick) driving the cats.  node tests/sim_lines3d.js */
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lines3d-'));
fs.cpSync(path.join(ROOT, '3d/js'), path.join(TMP, 'js'), { recursive: true });
fs.writeFileSync(path.join(TMP, 'js/package.json'), '{"type":"module"}');
const deep = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
globalThis.document = { fonts: null, createElement: () => ({ getContext: () => deep(), width: 0, height: 0, style: {} }), getElementById: () => null, querySelector: () => null };
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.CLT_MAP = 'new'; // the new map (map3d.js), as the game

(async () => {
  const Yard = await import(path.join(TMP, 'js/yard3d.js')), Map3D = await import(path.join(TMP, 'js/map3d.js'));
  const src = fs.readFileSync(path.join(ROOT, '3d/js/game3d.js'), 'utf8'), cfg = fs.readFileSync(path.join(ROOT, '3d/js/config.js'), 'utf8');
  const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('missing ' + a); return src.slice(i, j); };
  const grab = (name) => { const m = cfg.match(new RegExp('const ' + name + '=\\{[^;]*\\};')); return m[0]; };
  const code = ["const LINE = '#3c2448';", grab('STALL_USE'), grab('QUEUE'), // LINE: game3d.js's own outline colour, so a clash with it shows up here
    src.match(/const damp = .*\n/)[0], src.match(/const angleTo = .*\n/)[0],
    cut("/* ================= the yard's cobbled path", 'const WALK = 1.25;'),
    cut('const WALK = 1.25;', '// each rushing cat'),
    'return { PLEN, HOUSE_S, pathXZ, stepPath, planLines, lineDir, SOLID, QUEUE, STALL_USE, angleTo, damp };'].join('\n');
  const env = { agents: new Map(), dogAgents: new Map(), attAgents: new Map(), giantA: null, walkers: new Map(), S: { rooms: [1, 1, 1, 1, 1, 1, 1] } };
  const G = new Function('Yard', 'Map3D', 'agents', 'dogAgents', 'attAgents', 'giantA', 'walkers', 'S', 'catOfW', 'fin', code)(
    Yard, Map3D, env.agents, env.dogAgents, env.attAgents, null, env.walkers, env.S, (w) => w.cat, (v) => typeof v === 'number' && Number.isFinite(v));
  const { PLEN, HOUSE_S, pathXZ, stepPath, planLines, SOLID, QUEUE, STALL_USE, angleTo, damp } = G;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  let ok = 0, bad = 0; const check = (c, m) => { if (c) { ok++; console.log('  ✓', m); } else { bad++; console.log('  FAIL', m); } };

  // ---- one run: N cats, stalls per room, how long ----
  function run({ n = 8, stage = 1, stalls = 1, secs = 240, gremlins = 0, seed = 1, spread = false }) { seed += +(process.env.SEED || 0);
    let r = seed; const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647); Math.random = rand;
    env.walkers.clear(); env.agents.clear(); env.S.rooms = [stalls, stalls, stalls, stalls, stalls, stalls, stalls];
    const stats = { turns: [], cuts: 0, caught: 0, tries: 0, cutByNon: 0, minD: 9, maxWait: 0, stuck: 0, faceBad: 0, faceN: 0, orderBad: 0, orderN: 0, spaceBad: 0, squeeze: 0 };
    for (let i = 0; i < n; i++) {
      const pers = i < gremlins ? 'gremlin' : 'steady', st = spread ? i % 7 : stage;
      const cat = { id: 'c' + i, stage: st, pers };
      const w = { id: cat.id, cat, el: { isConnected: true, style: {} }, toStall: false, queued: null, qT: 0, onBox: false, approach: 0, wait: rand() * 6, cutTry: false, nap: false, mode: null, blocked: false, sentAt: 0 };
      env.walkers.set(w.id, w);
      env.agents.set(w.id, { w, s: rand(), o: rand() * 1.6 - 0.8, seen: true, uid: i + 1, solid: true, inH: 0, yaw: 0, pace: 0.8 + rand() * 0.4, lane: rand() * 0.6 - 0.3 });
    }
    const roomFull = (w) => { let used = 0; for (const o of env.walkers.values()) if (o !== w && o.onBox && o.cat.stage === w.cat.stage) used++; return used >= env.S.rooms[w.cat.stage]; };
    const lineLen = (st, me) => [...env.walkers.values()].filter((o) => o !== me && o.queued === st).length;
    const lineSpot = (w) => [...env.walkers.values()].filter((o) => o !== w && o.queued === w.queued && o.qT < w.qT).length;
    let now = 0; const dt = 1 / 30;
    const hop = (w) => { w.onBox = true; w.wait = 5 + rand() * 3; w.toStall = false; stats.turns.push({ id: w.id, qT: w.qJoin, t: now }); w.qJoin = null; };
    for (let f = 0; f < secs / dt; f++) {
      now += dt;
      // ---- V2 rules (copy of render.js: frame / arriveStall / lineTick) ----
      for (const w of env.walkers.values()) {
        const a = env.agents.get(w.id);
        if (w.queued != null) { if (lineSpot(w) === 0 && !roomFull(w)) { w.queued = null; hop(w); } continue; }
        if (w.approach) { if (a.role !== 'approach' || a.lineArrived || now - w.approach > QUEUE.approachSec) {
            if (now - w.approach > QUEUE.approachSec) { stats.stuck++; if (process.env.DBG) console.log('    stuck', w.id, a.role, (a.s*PLEN).toFixed(2), a.o.toFixed(2), a.spot && (a.spot.s*PLEN).toFixed(2), a.spot && a.spot.o, 'stuckT', (a.stuckT||0).toFixed(2)); for (const b of env.agents.values()) if (Math.abs(b.s - a.s) * PLEN < 3) console.log('       ', b.w.id, b.role, b.w.onBox ? 'box' : '', 's', (b.s*PLEN).toFixed(2), 'o', b.o.toFixed(2), 'inH', b.inH.toFixed(2), 'ts', (b.ts*PLEN).toFixed(2), 'dodge', (b.dodge||0).toFixed(2), 'oMin', b.oMin); }
            w.approach = 0; const st = w.cat.stage, ahead = lineLen(st, w), cutting = w.cutTry && ahead > 0; w.cutTry = false;
            if (roomFull(w) || ahead > 0) { const fq = Math.min(...[...env.walkers.values()].filter((o) => o.queued === st).map((o) => o.qT), Infinity);
              w.queued = st; w.qT = now; w.qJoin = now;
              if (cutting) { stats.tries++; if (w.cat.pers !== 'gremlin') stats.cutByNon++; if (rand() < QUEUE.cutWin) { w.qT = fq - 1; stats.cuts++; } else stats.caught++; } }
            else hop(w);
          } continue; }
        if (w.wait > 0) { w.wait -= dt; continue; }
        if (w.onBox) { w.onBox = false; a.inH = 1; w.wait = 2 + rand() * 4; w.goal = rand(); continue; } // done: comes back out and wanders
        if (!w.toStall) { w.toStall = true; w.sentAt = now; w.cutTry = w.cat.pers === 'gremlin' && rand() < QUEUE.cutChance; w.v2 = 1 + rand() * 4; continue; } // heads for its room
        if ((w.v2 -= dt) <= 0) w.approach = now; // V2's own walk to the stall is done
      }
      // ---- 3D (copy of updateAgents' line part) ----
      planLines(now);
      for (const w of env.walkers.values()) {
        const a = env.agents.get(w.id), house = clamp(w.cat.stage + 1, 1, 7);
        const atDoor = !!(w.onBox || w.queued != null || w.toStall), wantIn = !!w.onBox;
        a.oMin = a.role === 'line' || a.lineArrived ? Math.min(SOLID.doorSide, a.spot ? a.spot.o - 0.1 : 1, a.o) : null;
        const lineUp = a.spot && (a.role === 'line' || a.role === 'approach');
        let ts, to;
        if (atDoor && lineUp) { ts = a.spot.s; to = a.spot.o; } else if (atDoor) { ts = HOUSE_S[house]; to = 1; } else { ts = w.goal == null ? a.s : w.goal; to = a.lane; }
        const [x0, z0] = pathXZ(a.s, a.o); let moving = false;
        if (a.inH > 0 && !wantIn) a.inH = Math.max(0, a.inH - dt / 1.9);
        else if (wantIn && (Math.abs(a.s - ts) * PLEN < 0.12 || (a.stuckT > SOLID.stuck && Math.abs(a.s - ts) * PLEN < 0.7))) a.inH = Math.min(1, a.inH + dt / 1.9);
        else moving = stepPath(a, ts, to, 1.25, dt);
        a.lineArrived = a.role === 'approach' && !!a.spot && (Math.abs(a.s - ts) * PLEN < (a.spot.door ? 0.3 : 0.4) || ((a.stuckT || 0) > 1 && Math.abs(a.s - ts) * PLEN < 1));
        a.solid = a.inH <= 0; a.solidT = a.solid ? (a.solidT || 0) + dt : 0;
        const [x1, z1] = pathXZ(a.s, a.o), dx = x1 - x0, dz = z1 - z0;
        const holdFront = a.faceTo && a.inH <= 0 && atDoor && lineUp && (a.role === 'line' || a.lineArrived || Math.abs(a.s - ts) * PLEN < 0.9);
        if (holdFront) a.yaw += angleTo(a.yaw, Math.atan2(a.faceTo[0] - x1, a.faceTo[1] - z1)) * (1 - Math.exp(-6 * dt));
        else if (moving && Math.hypot(dx, dz) > 1e-4) a.yaw += angleTo(a.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-10 * dt));
        a.x = x1; a.z = z1; a.ts = ts;
        if (w.toStall || w.queued != null) stats.maxWait = Math.max(stats.maxWait, now - w.sentAt);
      }
      // ---- checks each frame ----
      const sol = [...env.agents.values()].filter((a) => a.solidT > 0.5); // a cat just out of a house door is pushed clear first (as in the game)
      for (let i = 0; i < sol.length; i++) for (let j = i + 1; j < sol.length; j++) { const d = Math.hypot(sol[i].x - sol[j].x, sol[i].z - sol[j].z); if (d < 0.4) stats.squeeze += dt; if (d < stats.minD) { stats.minD = d; stats.minWho = [sol[i], sol[j]].map((a) => `${a.w.id}:${a.role}${a.w.onBox ? '/box' : ''} s=${(a.s * PLEN).toFixed(2)} o=${a.o.toFixed(2)} inH=${a.inH.toFixed(2)} ts=${(a.ts * PLEN).toFixed(2)}`).join(' | ') + ' t=' + now.toFixed(1); } }
      if (f % 15 === 0) for (let st = 0; st < 7; st++) {
        const line = [...env.walkers.values()].filter((w) => w.queued === st).map((w) => env.agents.get(w.id)).filter((a) => a.spot && Math.abs(a.s - a.ts) * PLEN < 0.2 && a.inH <= 0);
        line.sort((p, q) => p.w.qT - q.w.qT);
        const dir = G.lineDir(st + 1);
        for (let k = 1; k < line.length; k++) { stats.orderN++; if ((line[k].s - line[k - 1].s) * dir <= 0 && line[k].spot.o > 0.5 && line[k - 1].spot.o > 0.5) stats.orderBad++;
          if (Math.hypot(line[k].x - line[k - 1].x, line[k].z - line[k - 1].z) < 0.45) stats.spaceBad++; }
        for (const a of line) { if (!a.faceTo) continue; stats.faceN++; const want = Math.atan2(a.faceTo[0] - a.x, a.faceTo[1] - a.z); if (Math.abs(angleTo(a.yaw, want)) > 0.6) stats.faceBad++; }
      }
    }
    return stats;
  }

  console.log('## 8 cats, one room with 1 stall (house 2), 4 minutes');
  let s = run({ n: 8, stage: 1, stalls: 1, secs: 240, seed: 7 });
  let fifo = 0, fifoN = 0; const q = s.turns.filter((t) => t.qT != null);
  for (let i = 1; i < q.length; i++) { fifoN++; if (q[i].qT < q[i - 1].qT) fifo++; }
  check(s.turns.length > 20, `cats keep getting their turn (${s.turns.length} stall turns)`);
  check(fifo === 0, `first come, first served: ${fifoN} line turns in the order the cats joined (out of order: ${fifo})`);
  check(s.orderBad === 0, `single file: settled line cats stand one behind the other in line order (${s.orderN} checks, wrong: ${s.orderBad})`);
  check(s.spaceBad === 0, `spaced: neighbours in line never closer than 0.45 yard units (${s.spaceBad} too close)`);
  check(s.faceBad / Math.max(1, s.faceN) < 0.05, `facing the front: ${s.faceN - s.faceBad} of ${s.faceN} settled checks within 35°`);
  check(s.stuck === 0, `nobody stuck on the way to the line (fallback timeouts: ${s.stuck}); longest wait ${s.maxWait.toFixed(0)} s`);
  check(s.squeeze < 1, `solid: closest two cats ${s.minD.toFixed(2)} (0.50 = touching); closer than 0.40 for ${s.squeeze.toFixed(2)} s in all`); if (process.env.DBG) console.log('    ', s.minWho);
  check(s.tries === 0, `no Gremlins, no cutting tries (${s.tries})`);

  console.log('## the same with 3 Gremlins among 8 cats');
  s = run({ n: 8, stage: 1, stalls: 1, secs: 600, gremlins: 3, seed: 11 });
  check(s.tries > 0 && s.cutByNon === 0, `only Gremlins try to cut (${s.tries} tries, ${s.cutByNon} by others): ${s.cuts} got in front, ${s.caught} sent to the back`);
  check(s.stuck === 0, `nobody stuck (fallback timeouts: ${s.stuck})`);
  check(s.squeeze < 1, `solid: closest two cats ${s.minD.toFixed(2)}; closer than 0.40 for ${s.squeeze.toFixed(2)} s in all`);
  check(s.orderBad === 0 && s.spaceBad === 0, `lines stay single file and spaced after cuts (${s.orderN} checks)`);

  console.log('## two stalls at house 6 (its door is on the short stretch walked both ways), 10 cats');
  s = run({ n: 10, stage: 5, stalls: 2, secs: 300, seed: 3 });
  fifo = 0; fifoN = 0; const q2 = s.turns.filter((t) => t.qT != null);
  for (let i = 1; i < q2.length; i++) { fifoN++; if (q2[i].qT < q2[i - 1].qT) fifo++; }
  check(fifo === 0 && s.orderBad === 0, `in order and single file (${fifoN} line turns, ${s.orderN} checks)`);
  check(s.stuck === 0 && s.squeeze < 1, `nobody stuck, solid (closest ${s.minD.toFixed(2)}; pairs closer than 0.40 for ${s.squeeze.toFixed(2)} s of 300)`); if (process.env.DBG) console.log('    ', s.minWho, s.stuck);

  console.log('## every other house, 6 cats each (house 1: by the main gate; house 7: the line runs the other way)');
  for (const st of [0, 2, 3, 4, 6]) { s = run({ n: 6, stage: st, stalls: 1, secs: 240, seed: 5 + st });
    check(s.stuck === 0 && s.orderBad === 0 && s.spaceBad === 0 && s.squeeze < 1, `house ${st + 1}: ${s.turns.length} turns, nobody stuck, single file, closest ${s.minD.toFixed(2)}`); }

  console.log('## 14 cats spread over all seven rooms');
  s = run({ n: 14, spread: true, stalls: 1, secs: 300, gremlins: 4, seed: 19 });
  check(s.stuck === 0 && s.squeeze < 1 && s.orderBad === 0, `${s.turns.length} turns, nobody stuck, single file, closest ${s.minD.toFixed(2)}`);

  // Phill 2026-12-05: "when there are a lot of cats... make sure the cats form long lines so they can stay single file"
  const spotGap = () => { const sa = [...env.agents.values()].filter((a) => a.spot && !a.spot.door && !a.spot.cut), sp = sa.map((a) => pathXZ(a.spot.s, a.spot.o)); spotGap.sa = sa; let m = 9;
    for (let i = 0; i < sp.length; i++) for (let j = i + 1; j < sp.length; j++) { const d = Math.hypot(sp[i][0] - sp[j][0], sp[i][1] - sp[j][1]); if (d < m) { m = d; if (process.env.DBG) spotGap.who = [i, j, sp[i], sp[j]]; } } return [m, sp.length]; };
  for (const [n, st, label] of [[30, 0, 'house 1 (by the main gate)'], [30, 2, 'house 3'], [30, 5, 'house 6']]) {
    console.log(`## a busy academy: ${n} cats waiting for ${label}, 1 stall`);
    s = run({ n, stage: st, stalls: 1, secs: 240, seed: 23 + st }); const [g, cnt] = spotGap(); if (process.env.DBG && spotGap.who) { const [i, j] = spotGap.who; console.log('   ', [i, j].map((k) => [spotGap.sa[k].role, spotGap.sa[k].house, spotGap.sa[k].spot.s.toFixed(4), spotGap.sa[k].spot.o.toFixed(2)])); }
    check(g > STALL_USE.lineGap * 0.9, `every planned spot (${cnt}) at least ${(STALL_USE.lineGap * 0.9).toFixed(2)} from every other: closest ${g.toFixed(2)}`);
    check(s.stuck === 0 && s.spaceBad === 0 && s.squeeze < 15, `stuck ${s.stuck}, too close in line ${s.spaceBad}/${s.orderN}, order ${s.orderBad}; closest cats ${s.minD.toFixed(2)} (closer than 0.40 for ${s.squeeze.toFixed(2)} s)`);
  }
  console.log('## a busy academy: 42 cats over all seven rooms');
  s = run({ n: 42, spread: true, stalls: 1, secs: 240, seed: 31 }); { const [g, cnt] = spotGap();
    check(g > STALL_USE.lineGap * 0.9, `lines and lingering cats never share a stretch: ${cnt} spots, closest ${g.toFixed(2)}`);
    check(s.stuck === 0 && s.squeeze < 3, `nobody stuck, closest cats ${s.minD.toFixed(2)} (closer than 0.40 for ${s.squeeze.toFixed(2)} s)`); }

  console.log('## ready cats lingering at the next door, and stall cats at the same door');
  { env.walkers.clear(); env.agents.clear(); env.S.rooms = [1, 1, 1, 1, 1, 1, 1];
    const mk = (i, stage, o) => { const w = Object.assign({ id: 'L' + i, cat: { id: 'L' + i, stage, pers: 'steady' }, el: { isConnected: true, style: {} } }, o); env.walkers.set(w.id, w);
      env.agents.set(w.id, { w, s: Math.random(), o: 0, seen: true }); return env.agents.get(w.id); };
    const L = [0, 1, 2, 3].map((i) => mk(i, 1, { toNext: true })), Q = [4, 5].map((i) => mk(i, 2, { queued: 2, qT: i }));
    L[2].lingerT = 1; L[0].lingerT = 2; planLines(0);
    const door = HOUSE_S[3] * PLEN, dl = G.lineDir(3), side = (a) => Math.sign(a.spot.s * PLEN - door);
    check(L.every((a) => side(a) === -dl) && Q.every((a) => side(a) === dl), 'lingering ready cats stand on the other side of the door from the stall line');
    const ls = L.map((a) => Math.abs(a.spot.s * PLEN - door)).sort((x, y) => x - y);
    check(ls.every((d, k) => !k || d - ls[k - 1] > 0.5), 'lingering cats single file, spaced (along the middle of the path; 0.6 on their own lane) ' + ls.map((d) => d.toFixed(2)).join(', '));
    check(Math.abs(L[2].spot.s * PLEN - door) < Math.abs(L[0].spot.s * PLEN - door), 'the first one there stands nearest the door');
    const g = mk(9, 2, { toStall: true, cutTry: true }); planLines(0);
    check(g.spot.cut && Math.abs(g.spot.s - Q[0].spot.s) < 1e-9 && g.spot.o < 0.2, 'a Gremlin trying to cut heads for the inner lane beside the first in line'); }

  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`passed ${ok}, failed ${bad}`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
