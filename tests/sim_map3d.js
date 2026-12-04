/* 3D: the game on the new academy map (Phill 2026-12-04: "Yes, swap it in"). No browser: runs the real walkway, hop and door code
   from 3d/js/game3d.js (pulled out by text) on the real map (map3d.js) and checks that every place the game puts a cat, kitten,
   giant or client is where it should be.  node tests/sim_map3d.js */
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'map3d-'));
fs.cpSync(path.join(ROOT, '3d/js'), path.join(TMP, 'js'), { recursive: true });
fs.writeFileSync(path.join(TMP, 'js/package.json'), '{"type":"module"}');
const deep = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : deep()), apply: () => deep(), set: () => true });
globalThis.document = { fonts: null, createElement: () => ({ getContext: () => deep(), width: 0, height: 0, style: {} }), getElementById: () => null, querySelector: () => null };
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.CLT_MAP = 'new';

(async () => {
  const Yard = await import(path.join(TMP, 'js/yard3d.js')), M = await import(path.join(TMP, 'js/map3d.js'));
  const src = fs.readFileSync(path.join(ROOT, '3d/js/game3d.js'), 'utf8'), cfg = fs.readFileSync(path.join(ROOT, '3d/js/config.js'), 'utf8');
  const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('missing ' + a); return src.slice(i, j); };
  const grab = (name) => cfg.match(new RegExp('const ' + name + '=\\{[^;]*\\};'))[0];
  const code = ["const LINE = '#3c2448';", grab('STALL_USE'), grab('QUEUE'), src.match(/const damp = .*\n/)[0], src.match(/const angleTo = .*\n/)[0],
    cut("/* ================= the yard's cobbled path", 'const WALK = 1.25;'), cut('const WALK = 1.25;', '// each rushing cat'),
    'return { PLEN, HOUSE_S, pathXZ, wayStep, wayJump, stepPath, lineSpotAt, lineDir, DOOR_WALK, doorWalk, ARCH_P, QUEUE, STALL_USE };'].join('\n');
  const env = { agents: new Map(), walkers: new Map() };
  const G = new Function('Yard', 'Map3D', 'agents', 'dogAgents', 'attAgents', 'giantA', 'walkers', 'S', 'catOfW', 'fin', code)(
    Yard, M, env.agents, new Map(), new Map(), null, env.walkers, { rooms: [1, 1, 1, 1, 1, 1, 1] }, (w) => w.cat, (v) => typeof v === 'number' && Number.isFinite(v));
  const { PLEN, HOUSE_S, pathXZ, wayStep, wayJump, stepPath, lineSpotAt, lineDir, DOOR_WALK, doorWalk, ARCH_P, QUEUE, STALL_USE } = G;
  let ok = 0, bad = 0; const check = (c, m) => { if (c) { ok++; console.log('  ✓', m); } else { bad++; console.log('  FAIL', m); } };
  const onStones = (x, z, m = 0.1) => M.pathF(x, z) < -m;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  console.log('## the walkway');
  { let off = 0; for (let k = 0; k <= 4000; k++) for (const o of [-1, -0.5, 0, 0.5, 1]) { const [x, z] = pathXZ(k / 4000, o); if (!onStones(x, z, 0.2)) off++; }
    check(off === 0, `every walkway point is on the cobbles, edge to edge (${off} off; 20,000 points)`);
    check(HOUSE_S.slice(1).every((s) => s >= 0 && s <= 1), 'every house door meets the walkway: ' + HOUSE_S.slice(1).map((s) => (s * PLEN).toFixed(1)).join(', ')); }

  console.log('## doors: each cat walks up its house\'s own spur');
  for (let n = 1; n <= 7; n++) {
    let offS = 0, worst = 0; const [hx, hz] = pathXZ(HOUSE_S[n], 1);
    for (let e = 0; e <= 0.999; e += 0.01) { const [x, z] = doorWalk(n, hx, hz, e); const d = Math.hypot(x - M.doorPoint(n, 0).x, z - M.doorPoint(n, 0).z); const inHouse = M.inPlinth(M.HOUSES[n - 1], x, z, 0); if (d > 0.5 && !inHouse && !onStones(x, z, 0)) { offS++; if (process.env.DBG) console.log('    off', n, e.toFixed(2), x.toFixed(2), z.toFixed(2), 'pathF', M.pathF(x, z).toFixed(2), 'door d', d.toFixed(2), 'inStep', M.HOUSES.some((h) => M.inStep(h, x, z))); } }
    const end = doorWalk(n, hx, hz, 1), inn = M.doorPoint(n, -0.75);
    check(offS === 0 && Math.hypot(end[0] - inn.x, end[1] - inn.z) < 1e-6, `house ${n}: walkway → spur (${DOOR_WALK[n].L.toFixed(1)} long) → in through the door, on the stones all the way to the doorway (${offS} off)`);
  }

  console.log('## lines at the doors');
  const spots = []; // [house, kind, x, z]
  for (let n = 1; n <= 7; n++) {
    for (let k = 0; k < 6; k++) { const sp = lineSpotAt(n, lineDir(n), QUEUE.front + k * STALL_USE.lineGap, 0.85), p = pathXZ(sp.s, sp.o); spots.push([n, 'line', k, p]); }
    for (let k = 0; k < 4; k++) { const sp = lineSpotAt(n, -lineDir(n), QUEUE.front + k * STALL_USE.lineGap, 0.85), p = pathXZ(sp.s, sp.o); spots.push([n, 'linger', k, p]); }
  }
  for (let k = 0; k < 4; k++) spots.push([8, 'arch', k, pathXZ(k ? 1 - k * STALL_USE.lineGap / PLEN : 1, k ? -0.4 : 0)]);
  check(spots.every((q) => onStones(q[3][0], q[3][1], 0.15)), `all ${spots.length} line, linger and exit spots are on the cobbles`);
  let clash = []; for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
    const a = spots[i], b = spots[j]; if (a[0] === b[0]) continue;
    if (dist(a[3], b[3]) < 0.5) clash.push(`${a[0]}${a[1]}${a[2]}~${b[0]}${b[1]}${b[2]} ${dist(a[3], b[3]).toFixed(2)}`); }
  check(clash.length === 0, `no house's line (6 cats) or lingerers (4) stand on another's spots (${clash.join('; ') || 'none'})`);
  { const near = []; for (const q of spots) for (let n = 1; n <= 7; n++) { if (n === q[0] || (q[1] === 'linger' && n === q[0])) continue; const [hx, hz] = pathXZ(HOUSE_S[n], 1); if (dist(q[3], [hx, hz]) < 0.6) near.push(`${q[0]}${q[1]}${q[2]} at door ${n}`); }
    check(near.length === 0, `no line blocks another house's door (${near.join('; ') || 'none'})`); }

  console.log('## getting about: the short way, hopping lanes on the shared stretches');
  { let r = 3; const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647); Math.random = rand;
    let worstRatio = 0, maxHops = 0, fails = 0, total = 0;
    for (let t = 0; t < 400; t++) {
      const a = { s: rand(), o: rand() * 1.6 - 0.8, uid: 1, solid: true }, ts = rand(); let hops = 0, walked = 0;
      const [sx, sz] = pathXZ(a.s, a.o), [tx, tz] = pathXZ(ts, 0);
      let px = sx, pz = sz;
      for (let f = 0; f < 30 * 400; f++) {
        const w0 = wayStep(a.s, ts); if (w0.jump != null) hops++;
        stepPath(a, ts, 0, 1.25, 1 / 30);
        const [x, z] = pathXZ(a.s, a.o); if (w0.jump == null) walked += Math.hypot(x - px, z - pz); px = x; pz = z;
        if (Math.abs(a.s - ts) * PLEN < 0.05) break;
      }
      total++; if (Math.abs(a.s - ts) * PLEN >= 0.05) fails++;
      maxHops = Math.max(maxHops, hops); worstRatio = Math.max(worstRatio, walked / Math.max(1, Math.hypot(tx - sx, tz - sz)));
    }
    check(fails === 0, `${total} random trips all arrive (${fails} didn't)`);
    check(maxHops <= 2, `never hops back and forth: at most ${maxHops} hops a trip`);
    const [ax, az] = pathXZ(10 / PLEN, 0), b = wayStep(10 / PLEN, 85 / PLEN);
    check(b.s != null && b.s * PLEN < 3, `from the east side to house 7 it goes the back way past house 6 (heads for ${(b.s * PLEN).toFixed(1)}), not round the front`);
    const c = wayStep(28 / PLEN, 45 / PLEN); check(c.jump != null, 'on the entry\'s way-out lane, a cat bound for house 3 hops to the way-in lane');
    void ax; void az; }

  console.log('## the exit, the main gate, the kitten pen');
  { const end = pathXZ(1, 0), xg = M.GATES_AT.exit;
    check(Math.hypot(ARCH_P.x - xg.x, ARCH_P.z - xg.z) < 1.3 && Math.hypot(end[0] - xg.x, end[1] - xg.z) < 1, `cats leave by the exit gate: the walkway ends ${Math.hypot(end[0] - xg.x, end[1] - xg.z).toFixed(2)} inside it, they step out to ${Math.hypot(ARCH_P.x - xg.x, ARCH_P.z - xg.z).toFixed(2)} outside`);
    const din = M.WAY.K.inA / M.WAY.M, dp = pathXZ(din, 0), mg = M.GATES_AT.main;
    check(Math.hypot(dp[0] - mg.x, dp[1] - mg.z) < 1.8, `dogs come in by the main gate (start ${Math.hypot(dp[0] - mg.x, dp[1] - mg.z).toFixed(2)} inside it)`);
    const gateIn = M.gateSpot('main', -1.2), penIn = M.gateSpot('pen', -1.3), pg = M.GATES_AT.pen;
    const pts = [{ x: gateIn.x, z: gateIn.z }, ...M.route(gateIn.x, gateIn.z, penIn.x, penIn.z).pts];
    let offK = 0, wall = 0; for (let i = 1; i < pts.length; i++) for (let u = 0; u <= 1; u += 0.05) {
      const x = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * u, z = pts[i - 1].z + (pts[i].z - pts[i - 1].z) * u;
      const inside = M.inPen(x, z, 0), nearGate = Math.hypot(x - pg.x, z - pg.z) < 1.4;
      if (!inside && !nearGate && !onStones(x, z, 0)) offK++;
      if (!nearGate && Math.abs(M.inPen(x, z, 0.15) - M.inPen(x, z, -0.15))) wall++; }
    check(offK === 0 && wall === 0 && M.inPen(penIn.x, penIn.z, 0.5), `a dropped kitten walks from the main gate up the cobbles and in through the pen gate (${pts.length} turns; ${offK} off the stones, ${wall} through the pen fence)`);
    let r = 5; const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647); let inP = 0;
    const P = M.PEN_AT; for (let i = 0; i < 300; i++) { const x = P.x + (rand() * 2 - 1) * P.ax, z = P.z + (rand() * 2 - 1) * P.az; if (M.inPen(x, z, 0.7)) inP++; }
    check(inP > 100, `kittens wander inside the pen (${inP} of 300 tries land well inside)`); }

  console.log('## giants and clients');
  { let worst = 0, inHouse = 0;
    for (let n = 1; n <= 7; n++) { const gi = M.gateSpot('main', -1.2), d = M.doorPoint(n, 1.3), pts = [{ x: gi.x, z: gi.z }, ...M.route(gi.x, gi.z, d.x, d.z).pts];
      for (let i = 1; i < pts.length; i++) for (let u = 0; u <= 1; u += 0.1) { const x = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * u, z = pts[i - 1].z + (pts[i].z - pts[i - 1].z) * u;
        if (M.HOUSES.some((h) => M.inPlinth(h, x, z, 0))) inHouse++; if (M.inPen(x, z, 0)) inHouse++; } }
    check(inHouse === 0, `a giant walks the cobbles from the main gate to any house's doorstep, never through a house or the pen (${inHouse} bad points)`);
    const mg = M.GATES_AT.main, cl = []; for (let k = 0; k < 6; k++) { const x = mg.x + M.MAP.gate.half + 2.4 + k * 1.35; cl.push([x, M.fenceZ(x, 1) + 1.55]); }
    const out = { x: Math.sin(mg.yaw), z: Math.cos(mg.yaw) }, fr = M.gateSpot('main', 2.1), far = [fr.x + out.z * 12, fr.z - out.x * 12];
    let minD = 9; for (const c of cl) for (let u = 0; u <= 1; u += 0.01) minD = Math.min(minD, dist(c, [fr.x + (far[0] - fr.x) * u, fr.z + (far[1] - fr.z) * u]));
    check(minD > 0.6, `the kitten drop-off person walks the street behind the client line, never through it (closest ${minD.toFixed(2)})`);
    check(cl.every((c) => M.fenceZ(c[0], 1) < c[1] - 1), 'the client line stands outside the front fence'); }

  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`passed ${ok}, failed ${bad}`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
