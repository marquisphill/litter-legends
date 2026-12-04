// =====================================================================
// Chat le Tub 3D: the NEW academy map (Phill 2026-12-03, from his mock new-map-mock.png).
// A rounded fence with the main gate at the front left and the exit at the back. A winding cobblestone path
// loops round a fenced kitten pen in the middle; houses 1-7 stand along it, each with its line on the path by its door.
// Phill: "Do not render any new shapes ... Only render new things you absolutely need like the kitten pen fence and gate."
// So the houses, fence, gates, lanterns, trees, bushes, rocks and the pen's toys are the old yard's shapes (exported by
// yard3d.js). New here: the cobblestone path (3D stones laid lane by lane along the curves, rounded joins, raised curbs),
// the lamp posts (an old gate post with an old lantern on top) and the pen's fence (the old fence, bent round the pen).
// Shown by the sandbox page map.html (js/mapsandbox.js). The game still uses the old map until this is ported into it.
// Units are the old yard's (a house is 2.6 wide); game3d.js's characters live in a group scaled by Y.YARD_CAT.
// =====================================================================
import * as THREE from './vendor/three.module.min.js';
import * as Y from './yard3d.js?v=202612040535';

const { PAL, GEO, frame, add, bake } = Y;
const scene = Y.yardScene;
const HOUSE = Y.HOUSE;

// ---------- layout (numbers read off Phill's mock, then spaced so nothing overlaps; see README "New map") ----------
export const MAP = {
  fence: { A: 15, B: 14.6, cz: -0.6, n: 3.2 }, // a rounded rectangle (superellipse |x/A|^n + |(z-cz)/B|^n = 1)
  gate: { x: -5.2, half: 1.95 },  // the main gate on the front fence (the old main gate)
  exit: { x: 1.3, half: 1.25 },   // the exit on the back fence (the old arrow-board gate, wide enough for the path)
  pen: { x: -0.4, z: 1.45, ax: 6.0, az: 4.05, gateHalf: 0.85 }, // the kitten pen: an oval fence, its gate at the front
  houses: [ // door: the middle of the doorway on the ground; yaw: which way the door faces (0 = the front)
    { n: 1, style: 'pitch',  door: [-7.6, 10.6], yaw: 0.55 },
    { n: 2, style: 'barrel', door: [10.6, 7.6], yaw: -0.55 },
    { n: 3, style: 'pitch',  door: [-10.65, 3.3], yaw: 0.9 },
    { n: 4, style: 'ears',   door: [9.65, -3.1], yaw: -0.9, w: 3.0 },
    { n: 5, style: 'pitch',  door: [-9.9, -4.9], yaw: 0.85 },
    { n: 6, style: 'barrel', door: [6.6, -8.4], yaw: -0.7 },
    { n: 7, style: 'pitch',  door: [-5.6, -12.15], yaw: 0.2 },
  ],
  // the path, as strands through these points (smooth curves); spurs to the doors are added from the houses below
  strands: [
    { id: 'entry', half: 0.9, pts: [[-5.2, 16.6], [-5.2, 13.9], [-4.8, 11.6], [-3.3, 9.3], [-1.1, 8.2]] },
    { id: 'east', half: 0.9, pts: [[-1.1, 8.2], [1.6, 8.05], [4.4, 7.8], [6.9, 7.2], [8.8, 4.9], [9.4, 1.6], [8.7, -1.4], [7.3, -3.6], [6.3, -5.0], [5.7, -5.8]] },
    { id: 'loop', half: 0.9, pts: [[-1.1, 8.2], [-3.6, 7.8], [-6.6, 6.6], [-8.0, 4.7], [-8.3, 1.6], [-8.3, -1.3], [-7.9, -3.4], [-6.3, -4.15], [-2.0, -4.15], [1.8, -4.15], [4.4, -4.4], [5.7, -5.8],
      [4.7, -7.05], [2.4, -7.3], [-1.5, -7.3], [-4.8, -7.3], [-6.8, -7.9], [-7.15, -9.4], [-5.8, -10.35], [-3.0, -10.4], [-0.4, -10.6], [1.0, -11.6], [1.3, -13.8], [1.3, -17.4]] },
    { id: 'pen', half: 0.7, pts: [[-1.05, 8.1], [-0.75, 6.8], [-0.6, 5.3]] },
  ],
  spurHalf: 0.8,
  // each house's spur joins this strand, and its line runs from the door along the spur, then along that strand toward `to`
  doors: { 1: { join: 'entry', to: 'end' }, 2: { join: 'east', to: 'start' }, 3: { join: 'loop', to: 'end' }, 4: { join: 'east', to: 'end' },
    5: { join: 'loop', to: 'end' }, 6: { join: 'loop', to: 'end' }, 7: { join: 'loop', to: 'end' } },
  lamps: [[-1.4, -8.85], [0.4, -5.73], [-6.2, 4.2], [7.35, 2.4], [6.2, -2.0], [3.9, 9.6], [-2.6, 11.8]],
  pen_toys: { tunnel: [-3.4, 0.7, 0.45], bridge: [-2.0, 3.6, 0.18], cube: [2.6, 2.6, 0.3],
    bushes: [[-4.4, -0.9, 0.85], [3.9, -0.4, 0.9], [-1.5, -1.5, 0.8], [1.2, 0.6, 0.7], [4.2, 3.2, 0.75], [-4.6, 3.3, 0.75]],
    rocks: [[0.6, -1.7, 0.3], [1.1, -1.3, 0.22], [-2.8, 2.4, 0.26]] },
  bushes: [[-3.0, 12.2, 1.1], [0.6, 12.6, 1.05], [7.2, 11.0, 1.1], [-11.6, 6.8, 1.0], [11.8, 2.0, 1.0], [-11.8, -1.5, 0.95], [10.8, -7.6, 1.0],
    [-2.2, -12.6, 1.0], [3.8, -12.6, 0.95], [-9.8, -10.6, 1.0], [3.0, 11.0, 0.9], [-10.4, 9.8, 0.9]],
  rocks: [[12.6, 10.0, 0.6], [11.9, 10.7, 0.4], [-12.8, 3.1, 0.45], [-12.4, 2.4, 0.3], [12.8, -4.2, 0.5], [-3.4, 16.4, 0.35],
    [9.0, 13.4, 0.5], [-13.4, -6.4, 0.5], [6.4, -13.9, 0.4], [-9.6, 14.4, 0.4]],
  trees: [[-15.9, 9.6, 1.15], [-17.0, 1.5, 1.1], [-16.4, -7.5, 1.2], [-11.2, -15.4, 1.1], [-4.0, -17.3, 1.0], [6.4, -17.0, 1.15], [13.2, -14.0, 1.2],
    [17.0, -5.5, 1.05], [17.2, 3.5, 1.1], [15.6, 11.8, 1.15], [8.2, 17.2, 1.0], [-12.0, 16.4, 1.05], [-19.8, -2.0, 0.9], [20.0, 9.0, 0.95], [1.6, 19.8, 0.9]],
  gateStones: [[-5.5, 17.4, 1.2], [-4.95, 18.5, 1.1], [-5.45, 19.6, 1.05], [-5.0, 20.7, 0.95]],
  exitStones: [[1.0, -18.2, 1.1], [1.55, -19.3, 1.0], [1.05, -20.4, 0.95]],
};

// heights: the grout between the stones, the stone tops (cats stand on these) and the curbs
export const GROUT_Y = 0.02, STONE_TOP = 0.075, CURB = { w: 0.27, h: 0.14 };

// ---------- the fence outline ----------
const F_ = MAP.fence;
function fenceP(t) {
  const c = Math.cos(t), s = Math.sin(t), e = 2 / F_.n;
  return [F_.A * Math.sign(c) * Math.abs(c) ** e, F_.cz + F_.B * Math.sign(s) * Math.abs(s) ** e];
}
// z of the fence at x, front (+1) or back (-1)
export function fenceZ(x, side) { return F_.cz + side * F_.B * Math.max(0, 1 - Math.abs(x / F_.A) ** F_.n) ** (1 / F_.n); }
// "inside" measure: < 1 inside the fence
const fenceK = (x, z) => Math.abs(x / F_.A) ** F_.n + Math.abs((z - F_.cz) / F_.B) ** F_.n;

// ---------- houses ----------
export const HOUSES = MAP.houses.map((h) => {
  const s = Math.sin(h.yaw), c = Math.cos(h.yaw), W = h.w || HOUSE.W;
  return { ...h, W, x: h.door[0] - s * HOUSE.D / 2, z: h.door[1] - c * HOUSE.D / 2, s, c };
});
const houseOf = (n) => HOUSES[n - 1];
// house-local coordinates of a point (lz > 0 toward the door)
function houseLocal(h, x, z) { const dx = x - h.x, dz = z - h.z; return [h.c * dx - h.s * dz, h.s * dx + h.c * dz]; }
function inPlinth(h, x, z, m = 0) { const [lx, lz] = houseLocal(h, x, z); return Math.abs(lx) <= (h.W + 0.26) / 2 + m && Math.abs(lz) <= (HOUSE.D + 0.26) / 2 + m; }
function inStep(h, x, z, m = 0) { const [lx, lz] = houseLocal(h, x, z); return Math.abs(lx) <= 0.71 + m && lz >= HOUSE.D / 2 - m && lz <= HOUSE.D / 2 + 0.5 + m; }
// a point in front of house n's door, `out` units from the doorway (the old map's doorPoint)
export function doorPoint(n, out = 0.9, side = 0) {
  const h = houseOf(n), k = HOUSE.D / 2 + 0.05 + out;
  return new THREE.Vector3(h.x + h.s * k + h.c * side, 0, h.z + h.c * k - h.s * side);
}

// ---------- the path's strands: smooth curves, sampled every SAMPLE units ----------
const SAMPLE = 0.05;
const curveOf = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
function sampleStrand(st) {
  const curve = curveOf(st.pts), L = curve.getLength(), n = Math.max(2, Math.ceil(L / SAMPLE));
  const P = curve.getSpacedPoints(n), xs = new Float32Array(n + 1), zs = new Float32Array(n + 1), tx = new Float32Array(n + 1), tz = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) { xs[i] = P[i].x; zs[i] = P[i].z; }
  for (let i = 0; i <= n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n, i + 1), dx = xs[b] - xs[a], dz = zs[b] - zs[a], d = Math.hypot(dx, dz) || 1;
    tx[i] = dx / d; tz[i] = dz / d;
  }
  return { ...st, L, n, xs, zs, tx, tz, ds: L / n };
}
const STRANDS = MAP.strands.map(sampleStrand);
const byId = (id) => STRANDS.find((s) => s.id === id);
// nearest point of a strand to (x, z): { i, d, s (arc length) }
function nearestOn(st, x, z) {
  let bi = 0, bd = Infinity;
  for (let i = 0; i <= st.n; i++) { const d = (st.xs[i] - x) ** 2 + (st.zs[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  return { i: bi, d: Math.sqrt(bd), s: bi * st.ds };
}
// spurs: from the doorstep out to the strand the house's line joins
for (const h of HOUSES) {
  const D = MAP.doors[h.n], st = byId(D.join);
  const end = [h.door[0] + h.s * 0.25, h.door[1] + h.c * 0.25];                 // on the doorstep
  const out = [h.door[0] + h.s * 1.1, h.door[1] + h.c * 1.1];                   // straight out from the door first
  const j = nearestOn(st, h.door[0] + h.s * 1.9, h.door[1] + h.c * 1.9), J = [st.xs[j.i], st.zs[j.i]];
  const pts = Math.hypot(J[0] - out[0], J[1] - out[1]) < 0.6 ? [end, J] : [end, out, J];
  const sp = sampleStrand({ id: 'door' + h.n, half: MAP.spurHalf, pts, house: h.n });
  sp.joinS = j.s; STRANDS.push(sp);
}

// ---------- the walk area as a distance field: f < 0 on the cobbles, 0..CURB.w on the curb ----------
// Each strand's distance minus its half width; where strands meet, a smooth minimum rounds the corners (like the mock's joins).
const GRID = { x0: -18, z0: -21, h: 0.06 };
GRID.nx = Math.ceil(36 / GRID.h) + 1; GRID.nz = Math.ceil(42 / GRID.h) + 1;
const NCELL = GRID.nx * GRID.nz, FAR = 9;
const perD = STRANDS.map(() => null);
const field = new Float32Array(NCELL).fill(FAR);
const BR = 2.4; // how far from a strand's centerline its distance is worked out
STRANDS.forEach((st, si) => {
  const d = new Float32Array(NCELL).fill(FAR), R = st.half + BR, rc = Math.ceil(R / GRID.h);
  for (let k = 0; k <= st.n; k++) {
    const sx = st.xs[k], sz = st.zs[k], ci = Math.round((sx - GRID.x0) / GRID.h), cj = Math.round((sz - GRID.z0) / GRID.h);
    for (let j = Math.max(0, cj - rc); j <= Math.min(GRID.nz - 1, cj + rc); j++) {
      const z = GRID.z0 + j * GRID.h, dz2 = (z - sz) ** 2, row = j * GRID.nx;
      for (let i = Math.max(0, ci - rc); i <= Math.min(GRID.nx - 1, ci + rc); i++) {
        const x = GRID.x0 + i * GRID.h, v = Math.sqrt((x - sx) ** 2 + dz2);
        if (v < d[row + i]) d[row + i] = v;
      }
    }
  }
  perD[si] = d;
  for (let c = 0; c < NCELL; c++) { const v = d[c] - st.half; if (v < field[c]) field[c] = v; }
});
// joins: wherever a strand's end lies on another strand
const JOINS = [];
STRANDS.forEach((a, ai) => {
  for (const e of [0, a.n]) {
    const ex = a.xs[e], ez = a.zs[e];
    STRANDS.forEach((b, bi) => {
      if (bi === ai) return;
      const nb = nearestOn(b, ex, ez);
      if (nb.d < b.half + 0.3 && !JOINS.some((J) => ((J.a === ai && J.b === bi) || (J.a === bi && J.b === ai)) && Math.hypot(J.x - ex, J.z - ez) < 0.5)) JOINS.push({ a: ai, b: bi, x: ex, z: ez });
    });
  }
});
const JOIN_K = 1.1, JOIN_R = 3.2; // how round the joins are, and how far from the join the rounding reaches (Claude's picks)
for (const J of JOINS) {
  const A = perD[J.a], B = perD[J.b], ha = STRANDS[J.a].half, hb = STRANDS[J.b].half, rc = Math.ceil(JOIN_R / GRID.h);
  const ci = Math.round((J.x - GRID.x0) / GRID.h), cj = Math.round((J.z - GRID.z0) / GRID.h);
  for (let j = Math.max(0, cj - rc); j <= Math.min(GRID.nz - 1, cj + rc); j++) for (let i = Math.max(0, ci - rc); i <= Math.min(GRID.nx - 1, ci + rc); i++) {
    const r = Math.hypot(i - ci, j - cj) * GRID.h; if (r >= JOIN_R) continue;
    const w = 1 - r / JOIN_R, k = JOIN_K * w * w * (3 - 2 * w), c = j * GRID.nx + i;
    const fa = A[c] - ha, fb = B[c] - hb, hh = Math.max(k - Math.abs(fa - fb), 0) / k;
    const sm = Math.min(fa, fb) - hh * hh * k / 4;
    if (sm < field[c]) field[c] = sm;
  }
}
// the pen's inside and the houses are not path (the pen spur stops at the pen gate; spurs stop at the doorsteps)
const PEN = MAP.pen;
const inPen = (x, z, m = 0) => ((x - PEN.x) / (PEN.ax - m)) ** 2 + ((z - PEN.z) / (PEN.az - m)) ** 2 < 1;
function sampleGrid(arr, x, z) {
  const fx = (x - GRID.x0) / GRID.h, fz = (z - GRID.z0) / GRID.h;
  const i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= GRID.nx - 1 || j >= GRID.nz - 1) return FAR;
  const u = fx - i, v = fz - j, c = j * GRID.nx + i;
  return (arr[c] * (1 - u) + arr[c + 1] * u) * (1 - v) + (arr[c + GRID.nx] * (1 - u) + arr[c + GRID.nx + 1] * u) * v;
}
// the walk area: < 0 on the stones, 0..CURB.w on the curb, more on the grass
export function pathF(x, z) {
  if (inPen(x, z, -0.02)) return FAR;
  return sampleGrid(field, x, z);
}
const blockedForPath = (x, z) => inPen(x, z, -0.02) || HOUSES.some((h) => inPlinth(h, x, z) || inStep(h, x, z));

// ---------- the grout: a flat lavender layer under the stones (a mask texture over the path) ----------
function buildGrout() {
  const W = 1024, H = Math.round(W * (GRID.nz / GRID.nx)), sx = (GRID.nx - 1) * GRID.h / W, sz = (GRID.nz - 1) * GRID.h / H;
  const tex = Y.canvasTex(W, H, (x) => {
    const img = x.createImageData(W, H), d = img.data, r = Y.rand(3);
    const g0 = { r: 0xb9 / 255, g: 0xa4 / 255, b: 0xc9 / 255 }, g1 = { r: 0xad / 255, g: 0x97 / 255, b: 0xbf / 255 }; // sRGB bytes (THREE.Color would hand back linear values)
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const wx = GRID.x0 + (px + 0.5) * sx, wz = GRID.z0 + (py + 0.5) * sz;
      if (pathF(wx, wz) > 0.06) continue;
      const k = r() * 0.5, o = (py * W + px) * 4;
      d[o] = (g0.r + (g1.r - g0.r) * k) * 255; d[o + 1] = (g0.g + (g1.g - g0.g) * k) * 255; d[o + 2] = (g0.b + (g1.b - g0.b) * k) * 255; d[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(W * sx, H * sz);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(GRID.x0 + W * sx / 2, GROUT_Y, GRID.z0 + H * sz / 2);
  // canvas row 0 is the picture's top edge (v = 1), which the plane, laid flat, puts at -z: row 0 = z0
  m.receiveShadow = true; m.name = 'grout';
  scene.add(m);
}

// ---------- the cobblestones: rounded 3D stones, laid lane by lane along each strand, then gaps filled ----------
// A stone is a little pillow (a lathe), stretched to its length and width; ~2,500 of them in one instanced mesh.
const STONE = { len: 0.29, gap: 0.045, laneW: 0.29, h: 0.05, edge: 0.03 }; // sizes in yard units (Claude's picks, matched to the mock's stones)
const TONES = ['#e3d6ec', '#ddcfe8', '#d5c5e2', '#e9ddf0', '#dccbe6', '#e6d9ee'];
const stones = []; // { x, z, a (angle of its length), L, W }
const SH = 0.5, sHash = new Map(); // a spatial hash of the stones laid so far
const hkey = (i, j) => i * 100003 + j;
function circlesOf(st) { // a stone as two circles along its length
  const r = st.W / 2, off = Math.max(0, st.L - st.W) / 2, cx = Math.sin(st.a) * off, cz = Math.cos(st.a) * off;
  return [[st.x + cx, st.z + cz, r], [st.x - cx, st.z - cz, r]];
}
function fits(st, k = 0.92) {
  const cs = circlesOf(st), i0 = Math.floor(st.x / SH), j0 = Math.floor(st.z / SH);
  for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
    const list = sHash.get(hkey(i, j)); if (!list) continue;
    for (const o of list) for (const [ax, az, ar] of cs) for (const [bx, bz, br] of o.cs) if ((ax - bx) ** 2 + (az - bz) ** 2 < ((ar + br) * k) ** 2) return false;
  }
  return true;
}
function lay(st) {
  st.cs = circlesOf(st); stones.push(st);
  const key = hkey(Math.floor(st.x / SH), Math.floor(st.z / SH));
  if (!sHash.has(key)) sHash.set(key, []);
  sHash.get(key).push(st);
}
function inside(st, m = 0.015) { // the whole stone on the cobbles (not on the curb, not in a house or the pen)
  for (const [x, z, r] of st.cs || circlesOf(st)) { if (pathF(x, z) > -(r + m)) return false; if (blockedForPath(x, z)) return false; }
  return true;
}
function layStones() {
  const r = Y.rand(21);
  // strands in order: the long ones first, so their rows run unbroken through the joins and the short ones give way
  const order = STRANDS.map((s, i) => i).sort((a, b) => (STRANDS[a].house ? 1 : 0) - (STRANDS[b].house ? 1 : 0) || STRANDS[b].L - STRANDS[a].L);
  for (const si of order) {
    const st = STRANDS[si], usable = 2 * st.half - 2 * STONE.edge, nL = Math.max(2, Math.round(usable / STONE.laneW)), lw = usable / nL;
    const nx = (i) => st.tz[i], nz = (i) => -st.tx[i]; // the left-hand normal of the strand at sample i
    for (let l = 0; l < nL; l++) {
      const o = -usable / 2 + lw * (l + 0.5);
      // this lane's own curve (the strand offset sideways by o) and how far along it each sample is
      const lx = new Float32Array(st.n + 1), lz = new Float32Array(st.n + 1), ls = new Float32Array(st.n + 1);
      for (let i = 0; i <= st.n; i++) { lx[i] = st.xs[i] + nx(i) * o; lz[i] = st.zs[i] + nz(i) * o; if (i) ls[i] = ls[i - 1] + Math.hypot(lx[i] - lx[i - 1], lz[i] - lz[i - 1]); }
      const pitch = STONE.len + STONE.gap;
      let s = (l % 2) * pitch * 0.5 + r() * 0.06, i = 0;
      while (s < ls[st.n]) {
        while (i < st.n && ls[i + 1] < s) i++;
        if (i >= st.n) break;
        const u = (s - ls[i]) / Math.max(1e-6, ls[i + 1] - ls[i]);
        const x = lx[i] + (lx[i + 1] - lx[i]) * u, z = lz[i] + (lz[i + 1] - lz[i]) * u;
        const L = STONE.len * (0.86 + r() * 0.2), W = (lw - STONE.gap) * (0.88 + r() * 0.14);
        const a = Math.atan2(lx[i + 1] - lx[i], lz[i + 1] - lz[i]) + (r() - 0.5) * 0.16;
        // skip where the lane folds over itself (inside a tight bend) or leaves the cobbles
        const own = sampleGrid(perD[si], x, z);
        const stn = { x, z, a, L, W };
        if (own > Math.abs(o) - 0.08 && inside(stn) && fits(stn)) lay(stn);
        s += L + STONE.gap + (r() - 0.5) * 0.03;
      }
    }
  }
  // fill what the lanes left open (the joins, the spur ends) with smaller stones turned along the nearest strand
  const cand = [];
  for (let x = GRID.x0; x < GRID.x0 + 36; x += 0.11) for (let z = GRID.z0; z < GRID.z0 + 42; z += 0.11) {
    const jx = x + (r() - 0.5) * 0.1, jz = z + (r() - 0.5) * 0.1;
    if (pathF(jx, jz) < -0.1) cand.push([jx, jz, r()]);
  }
  cand.sort((p, q) => p[2] - q[2]);
  for (const [x, z] of cand) {
    let best = -1, bd = Infinity;
    STRANDS.forEach((st, si) => { const d = sampleGrid(perD[si], x, z) - st.half; if (d < bd) { bd = d; best = si; } });
    const st = STRANDS[best], nb = nearestOn(st, x, z), a0 = Math.atan2(st.tx[nb.i], st.tz[nb.i]);
    for (const L of [0.28, 0.24, 0.2, 0.16]) {
      const stn = { x, z, a: a0 + (r() - 0.5) * 0.5, L, W: L * (0.82 + r() * 0.12) };
      if (inside(stn) && fits(stn, 0.94)) { lay(stn); break; }
    }
  }
}
function stoneGeometry() {
  const prof = [[1, 0], [1, 0.2], [0.985, 0.5], [0.9, 0.78], [0.72, 0.93], [0.45, 0.985], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(prof, 12);
  g.computeVertexNormals();
  return g;
}
function buildStones() {
  layStones();
  const mesh = new THREE.InstancedMesh(stoneGeometry(), new THREE.MeshLambertMaterial({ color: '#ffffff' }), stones.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  const r = Y.rand(8);
  stones.forEach((st, k) => {
    q.setFromAxisAngle(up, st.a);
    p.set(st.x, GROUT_Y - 0.004, st.z);
    s.set(st.W / 2, STONE.h * (0.85 + r() * 0.3), st.L / 2); // the lathe's z is the stone's length (turned by a)
    m.compose(p, q, s); mesh.setMatrixAt(k, m);
    col.set(TONES[(r() * TONES.length) | 0]).multiplyScalar(0.97 + r() * 0.06);
    mesh.setColorAt(k, col);
  });
  mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true; mesh.castShadow = false; mesh.name = 'cobbles';
  mesh.computeBoundingSphere();
  scene.add(mesh);
  return mesh;
}

// ---------- the curbs: a rounded rim swept along the path's edges (contours of the walk area) ----------
const LEVEL = CURB.w / 2;
function contours(level) {
  const { nx, nz, h, x0, z0 } = GRID, F = field;
  const val = (i, j) => { const x = x0 + i * h, z = z0 + j * h; return inPen(x, z, -0.02) ? FAR : F[j * nx + i]; };
  const V = new Float32Array(NCELL); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) V[j * nx + i] = val(i, j);
  const pt = new Map(), nb = new Map();
  const eH = (i, j) => 2 * (j * nx + i), eV = (i, j) => 2 * (j * nx + i) + 1;
  const point = (id) => {
    if (pt.has(id)) return pt.get(id);
    const c = id >> 1, i = c % nx, j = (c / nx) | 0, a = V[c], b = id & 1 ? V[c + nx] : V[c + 1], t = (level - a) / (b - a);
    const p = id & 1 ? [x0 + i * h, z0 + (j + t) * h] : [x0 + (i + t) * h, z0 + j * h];
    pt.set(id, p); return p;
  };
  const link = (a, b) => { if (!nb.has(a)) nb.set(a, []); if (!nb.has(b)) nb.set(b, []); nb.get(a).push(b); nb.get(b).push(a); };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = j * nx + i, v0 = V[c], v1 = V[c + 1], v2 = V[c + nx + 1], v3 = V[c + nx];
    const k = (v0 < level ? 1 : 0) | (v1 < level ? 2 : 0) | (v2 < level ? 4 : 0) | (v3 < level ? 8 : 0);
    if (k === 0 || k === 15) continue;
    const B = eH(i, j), R = eV(i + 1, j), T = eH(i, j + 1), L = eV(i, j);
    const segs = { 1: [[L, B]], 2: [[B, R]], 3: [[L, R]], 4: [[R, T]], 6: [[B, T]], 7: [[L, T]], 8: [[T, L]], 9: [[T, B]], 11: [[T, R]], 12: [[R, L]], 13: [[R, B]], 14: [[B, L]] };
    let list = segs[k];
    if (k === 5 || k === 10) { const mid = (v0 + v1 + v2 + v3) / 4 < level; list = k === 5 ? (mid ? [[L, T], [R, B]] : [[L, B], [R, T]]) : (mid ? [[B, L], [T, R]] : [[B, R], [T, L]]); }
    for (const [a, b] of list) { point(a); point(b); link(a, b); }
  }
  // walk the links into polylines
  const used = new Set(), lines = [];
  for (const start of nb.keys()) {
    if (used.has(start)) continue;
    // start an open line at an end if there is one
    let s0 = start; const seen = new Set([s0]);
    while (nb.get(s0).length === 1 ? false : true) { const nx2 = nb.get(s0).find((q) => !seen.has(q)); if (nx2 === undefined) break; s0 = nx2; seen.add(s0); if (nb.get(s0).length === 1) break; }
    const line = [s0]; used.add(s0);
    let cur = s0;
    for (;;) { const nx2 = nb.get(cur).find((q) => !used.has(q)); if (nx2 === undefined) break; line.push(nx2); used.add(nx2); cur = nx2; }
    const closed = nb.get(cur).includes(s0) && line.length > 2;
    lines.push({ pts: line.map((id) => pt.get(id)), closed });
  }
  return lines;
}
// even spacing, then a little smoothing
function tidy(line, step = 0.09) {
  const P = line.closed ? [...line.pts, line.pts[0]] : line.pts, out = [P[0]];
  let carry = 0;
  for (let i = 1; i < P.length; i++) {
    const [ax, az] = P[i - 1], [bx, bz] = P[i], L = Math.hypot(bx - ax, bz - az);
    let t = step - carry;
    while (t <= L) { out.push([ax + (bx - ax) * t / L, az + (bz - az) * t / L]); t += step; }
    carry = L - (t - step);
  }
  if (!line.closed) out.push(P[P.length - 1]);
  for (let pass = 0; pass < 3; pass++) {
    const n = out.length, cp = out.map((p) => p.slice());
    for (let i = 0; i < n; i++) {
      if (!line.closed && (i === 0 || i === n - 1)) continue;
      const a = cp[(i - 1 + n) % n], b = cp[(i + 1) % n];
      out[i][0] = (a[0] + 2 * cp[i][0] + b[0]) / 4; out[i][1] = (a[1] + 2 * cp[i][1] + b[1]) / 4;
    }
  }
  return { pts: out, closed: line.closed };
}
// cut the curb where it runs into a house or under a doorstep (the path meets the door)
function cutLines(lines) {
  const out = [];
  for (const L of lines) {
    const ok = L.pts.map(([x, z]) => !HOUSES.some((h) => inPlinth(h, x, z, 0.02) || inStep(h, x, z, 0.08)));
    if (ok.every(Boolean)) { out.push(L); continue; }
    // rotate a closed loop so it starts on a cut point, then split
    let pts = L.pts, flags = ok;
    if (L.closed) { const k = ok.indexOf(false); pts = [...pts.slice(k), ...pts.slice(0, k)]; flags = [...ok.slice(k), ...ok.slice(0, k)]; }
    let cur = [];
    pts.forEach((p, i) => { if (flags[i]) cur.push(p); else { if (cur.length > 2) out.push({ pts: cur, closed: false }); cur = []; } });
    if (cur.length > 2) out.push({ pts: cur, closed: false });
  }
  return out;
}
const gradF = (x, z) => { const e = 0.04; return [pathF(x + e, z) - pathF(x - e, z), pathF(x, z + e) - pathF(x, z - e)]; };
function buildCurbs() {
  const lines = cutLines(contours(LEVEL).map((l) => tidy(l)).filter((l) => l.pts.length > 4));
  const w = CURB.w / 2, H = CURB.h;
  // the rim's cross-section (across, up), outward is +; rounded top
  const prof = [[-w, 0], [-w, H * 0.6], [-w * 0.86, H * 0.86], [-w * 0.5, H], [w * 0.5, H], [w * 0.86, H * 0.86], [w, H * 0.6], [w, 0]];
  const pn = prof.map((p, k) => { // smooth normals of the cross-section
    const a = prof[Math.max(0, k - 1)], b = prof[Math.min(prof.length - 1, k + 1)], tx = b[0] - a[0], ty = b[1] - a[1], d = Math.hypot(tx, ty);
    return [-ty / d, tx / d]; // the profile runs inner side → top → outer side, so this points out of it
  });
  const cTop = new THREE.Color('#f5ebf5'), cSide = new THREE.Color(PAL.curb), cLow = new THREE.Color('#d8c3df');
  const colOf = (k) => (k === 0 || k === prof.length - 1 ? cLow : k >= 2 && k <= 5 ? cTop : cSide);
  const pos = [], nor = [], colr = [], idx = [];
  for (const L of lines) {
    const P = L.pts, n = P.length, base = pos.length / 3;
    const N = P.map(([x, z]) => { const [gx, gz] = gradF(x, z), d = Math.hypot(gx, gz) || 1; return [gx / d, gz / d]; });
    for (let i = 0; i < n; i++) {
      const [x, z] = P[i], [ox, oz] = N[i];
      prof.forEach(([u, y], k) => {
        pos.push(x + ox * u, y, z + oz * u);
        nor.push(ox * pn[k][0], pn[k][1], oz * pn[k][0]);
        const c = colOf(k); colr.push(c.r, c.g, c.b);
      });
    }
    const m = prof.length, segs = L.closed ? n : n - 1;
    // wind the triangles so their fronts face the way the normals point (a contour can run either way round): test the top
    const A = base + 3, B = base + m + 3, A1 = base + 4, va = (j) => [pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]];
    const [ax, ay, az] = va(A), [bx, by, bz] = va(B), [cx, cy, cz] = va(A1);
    const flip = ((bz - az) * (cx - ax) - (bx - ax) * (cz - az)) < 0; // y of (B - A) × (A1 - A)
    for (let i = 0; i < segs; i++) {
      const a = base + i * m, b = base + ((i + 1) % n) * m;
      for (let k = 0; k < m - 1; k++) {
        if (flip) idx.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k);
        else idx.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
      }
    }
    if (!L.closed) for (const [i, dir] of [[0, -1], [n - 1, 1]]) { // flat end caps where the curb stops at a doorstep
      const [x, z] = P[i], [ox, oz] = N[i], tx = -oz * dir, tz = ox * dir; // along the line, outward from the end
      const cb = pos.length / 3;
      prof.forEach(([u, y]) => { pos.push(x + ox * u, y, z + oz * u); nor.push(tx, 0, tz); const c = cSide; colr.push(c.r, c.g, c.b); });
      // fan, wound to face along (tx, tz)
      const [px0, , pz0] = [pos[cb * 3], 0, pos[cb * 3 + 2]], u1 = [pos[(cb + 1) * 3] - px0, pos[(cb + 1) * 3 + 1], pos[(cb + 1) * 3 + 2] - pz0], u2 = [pos[(cb + 2) * 3] - px0, pos[(cb + 2) * 3 + 1], pos[(cb + 2) * 3 + 2] - pz0];
      const nxC = u1[1] * u2[2] - u1[2] * u2[1], nzC = u1[0] * u2[1] - u1[1] * u2[0], rev = nxC * tx + nzC * tz < 0;
      for (let k = 1; k < m - 1; k++) { if (rev) idx.push(cb, cb + k + 1, cb + k); else idx.push(cb, cb + k, cb + k + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'curbs';
  scene.add(mesh);
  return lines;
}

// ---------- fence, gates, pen fence ----------
const GATE_POS = {};
function frontPoint(x, side) { // a point of the fence and its direction (left to right as seen from the front)
  const z = fenceZ(x, side), e = 0.01, z2 = fenceZ(x + e, side), d = Math.hypot(e, z2 - z);
  return { x, z, tx: e / d, tz: (z2 - z) / d };
}
function buildFence() {
  const g = MAP.gate, x = MAP.exit;
  const G = frontPoint(g.x, 1), X = frontPoint(x.x, -1);
  GATE_POS.main = { x: g.x, z: G.z, yaw: Math.atan2(-G.tz, G.tx) };
  GATE_POS.exit = { x: x.x, z: X.z, yaw: Math.atan2(-X.tz, X.tx) };
  // the outline, as a fine polygon, then cut where the gates stand and laid as fence spans of about 1.6
  const N = 2400, P = [];
  for (let k = 0; k < N; k++) P.push(fenceP((k / N) * Math.PI * 2));
  const arc = [0]; for (let k = 1; k <= N; k++) arc.push(arc[k - 1] + Math.hypot(P[k % N][0] - P[k - 1][0], P[k % N][1] - P[k - 1][1]));
  const total = arc[N];
  const at = (s) => { s = ((s % total) + total) % total; let k = 0; while (arc[k + 1] < s) k++; const u = (s - arc[k]) / (arc[k + 1] - arc[k]), a = P[k], b = P[(k + 1) % N]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
  const sOf = (px, pz) => { let bk = 0, bd = Infinity; P.forEach(([x2, z2], k) => { const d = (x2 - px) ** 2 + (z2 - pz) ** 2; if (d < bd) { bd = d; bk = k; } }); return arc[bk]; };
  const gaps = [[sOf(G.x, G.z), g.half + 0.75], [sOf(X.x, X.z), x.half + 0.2]].sort((a, b) => a[0] - b[0]);
  const runs = [[gaps[0][0] + gaps[0][1], gaps[1][0] - gaps[1][1]], [gaps[1][0] + gaps[1][1], gaps[0][0] - gaps[0][1] + total]];
  bake('fence', (F) => {
    for (const [s0, s1] of runs) {
      const n = Math.max(1, Math.round((s1 - s0) / 1.6));
      for (let k = 0; k < n; k++) Y.fenceRun(F, at(s0 + ((s1 - s0) * k) / n), at(s0 + ((s1 - s0) * (k + 1)) / n), { post0: k > 0, post1: k < n - 1 });
    }
    // stepping stones out from the gate and the exit (the old map's stones)
    for (const [sx, sz, k] of [...MAP.gateStones, ...MAP.exitStones]) add(F, GEO.cyl8, PAL.stone, { p: [sx, 0.04, sz], s: [0.62 * k, 0.08, 0.45 * k] });
  });
  Y.buildMainGate(GATE_POS.main.x, GATE_POS.main.z, GATE_POS.main.yaw, g.half);
  Y.smallGateAt('exitGate', 'Exit', false, GATE_POS.exit.x, GATE_POS.exit.z, x.half, GATE_POS.exit.yaw);
}
function buildPen() {
  const gx = PEN.x, gz = PEN.z + PEN.az, gh = PEN.gateHalf;
  GATE_POS.pen = { x: gx, z: gz, yaw: 0 };
  const N = 1200, P = [];
  for (let k = 0; k <= N; k++) { const t = Math.PI / 2 + (k / N) * Math.PI * 2; P.push([PEN.x + PEN.ax * Math.cos(t), PEN.z + PEN.az * Math.sin(t)]); }
  const arc = [0]; for (let k = 1; k <= N; k++) arc.push(arc[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
  const total = arc[N], at = (s) => { let k = 0; while (k < N - 1 && arc[k + 1] < s) k++; const u = (s - arc[k]) / (arc[k + 1] - arc[k]); return [P[k][0] + (P[k + 1][0] - P[k][0]) * u, P[k][1] + (P[k + 1][1] - P[k][1]) * u]; };
  const s0 = gh + 0.2, s1 = total - gh - 0.2, n = Math.round((s1 - s0) / 1.35);
  bake('penFence', (F) => {
    for (let k = 0; k < n; k++) Y.fenceRun(F, at(s0 + ((s1 - s0) * k) / n), at(s0 + ((s1 - s0) * (k + 1)) / n), { post0: k > 0, post1: k < n - 1 });
  });
  Y.smallGateAt('penGate', 'Kitten pen', true, gx, gz, gh, 0);
  // the pen's toys, bushes and rocks (the old lawn's)
  const T = MAP.pen_toys;
  bake('penToys', (F) => {
    Y.tunnel(F, ...T.tunnel); OBST.push([T.tunnel[0], T.tunnel[1], 0.95]);
    Y.bridge(F, ...T.bridge); OBST.push([T.bridge[0], T.bridge[1], 1.0]);
    Y.cube(F, ...T.cube); OBST.push([T.cube[0], T.cube[1], 0.75]);
    for (const [x, z, k] of T.bushes) { Y.bush(F, x, z, k); OBST.push([x, z, 0.55 * k + 0.1]); }
    T.rocks.forEach(([x, z, k], i) => { Y.rock(F, x, z, k, i); OBST.push([x, z, k + 0.12]); });
  });
}
export const OBST = []; // circles walkers keep out of: [x, z, r]

// ---------- houses, lamps, scenery ----------
export const houseGroups = [];
function buildHouses() {
  for (const h of HOUSES) {
    const g = bake('house' + h.n, (F) => Y.buildHouse(F, h.n, h.style, h.w), { x: h.x, z: h.z, yaw: h.yaw });
    g.userData = { kind: 'house', n: h.n, bounce: -1 };
    Y.houses.push(g); houseGroups.push(g); // the old yard's list, so its animation bounces them when tapped
  }
}
function buildLamps() { // an old gate post with an old lantern on top
  bake('lamps', (F) => {
    for (const [x, z] of MAP.lamps) {
      const L = frame(F, x, 0, z, 0);
      add(L, GEO.box, PAL.base, { p: [0, 0.08, 0], s: [0.56, 0.16, 0.56] });
      add(L, GEO.box, PAL.fence, { p: [0, 0.7, 0], s: [0.34, 1.2, 0.34] });
      add(L, GEO.box, PAL.fenceDark, { p: [0, 1.33, 0], s: [0.44, 0.1, 0.44] });
      Y.lantern(L, 0, 1.58, 0, 0.8);
      OBST.push([x, z, 0.4]);
    }
  });
}
function buildScenery() {
  bake('scenery', (F) => {
    for (const [x, z, k] of MAP.bushes) { Y.bush(F, x, z, k); OBST.push([x, z, 0.55 * k + 0.1]); }
    MAP.rocks.forEach(([x, z, k], i) => { Y.rock(F, x, z, k, i); OBST.push([x, z, k + 0.12]); });
    const r = Y.rand(5);
    for (let i = 0; i < 200; i++) { // grass tufts on the open lawn
      const x = (r() - 0.5) * 34, z = -18 + r() * 38;
      if (pathF(x, z) < 0.5 || HOUSES.some((h) => inPlinth(h, x, z, 0.4)) || Math.abs(fenceK(x, z) - 1) < 0.04) continue;
      Y.tuft(F, x, z, r);
    }
    MAP.trees.forEach(([x, z, k], i) => Y.tree(F, x, z, k, i));
  });
}

// ---------- how high the ground is (walkers stand on this) ----------
export function groundY(x, z) {
  let y = 0;
  const f = pathF(x, z);
  if (f < 0) y = STONE_TOP;
  else if (f < CURB.w) { const u = Math.abs(f - CURB.w / 2) / (CURB.w / 2); y = CURB.h * (u < 0.5 ? 1 : 1 - (u - 0.5) * 0.8); }
  for (const h of HOUSES) {
    if (inPlinth(h, x, z)) y = Math.max(y, HOUSE.plinth);
    else if (inStep(h, x, z)) y = Math.max(y, 0.14);
  }
  for (const [sx, sz, k] of [...MAP.gateStones, ...MAP.exitStones]) { const ex = (x - sx) / (0.62 * k), ez = (z - sz) / (0.45 * k); if (ex * ex + ez * ez <= 1) y = Math.max(y, 0.08); }
  return y;
}

// ---------- routes along the path (a graph of the strands' points, every ~0.25) ----------
const NODES = [], EDGES = [];
function buildGraph() {
  const step = 0.25;
  STRANDS.forEach((st, si) => {
    const k = Math.max(1, Math.round(st.L / step)), ids = [];
    for (let i = 0; i <= k; i++) { const j = Math.round((i / k) * st.n); ids.push(NODES.length); NODES.push({ x: st.xs[j], z: st.zs[j], si, j }); }
    st.nodes = ids;
    for (let i = 0; i < k; i++) EDGES.push([ids[i], ids[i + 1]]);
  });
  // joins: each strand's ends link to the nearest node of any strand they touch
  STRANDS.forEach((st) => {
    for (const end of [st.nodes[0], st.nodes[st.nodes.length - 1]]) {
      const e = NODES[end];
      STRANDS.forEach((o) => {
        if (o === st) return;
        let best = -1, bd = Infinity;
        for (const id of o.nodes) { const d = Math.hypot(NODES[id].x - e.x, NODES[id].z - e.z); if (d < bd) { bd = d; best = id; } }
        if (bd < 0.9) EDGES.push([end, best]);
      });
    }
  });
  NODES.forEach((n) => (n.adj = []));
  for (const [a, b] of EDGES) { const d = Math.hypot(NODES[a].x - NODES[b].x, NODES[a].z - NODES[b].z); NODES[a].adj.push([b, d]); NODES[b].adj.push([a, d]); }
}
function nearestNode(x, z) { let b = 0, bd = Infinity; NODES.forEach((n, i) => { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); return b; }
// the way along the path from one place to another: a list of points (the start's own point first is left out)
export function route(fx, fz, tx, tz) {
  const a = nearestNode(fx, fz), b = nearestNode(tx, tz), dist = new Float64Array(NODES.length).fill(Infinity), prev = new Int32Array(NODES.length).fill(-1), done = new Uint8Array(NODES.length);
  dist[a] = 0;
  for (;;) { // plain Dijkstra (a few hundred nodes)
    let u = -1, ud = Infinity;
    for (let i = 0; i < NODES.length; i++) if (!done[i] && dist[i] < ud) { ud = dist[i]; u = i; }
    if (u < 0 || u === b) break;
    done[u] = 1;
    for (const [v, w] of NODES[u].adj) if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; }
  }
  const out = [];
  for (let u = b; u >= 0; u = prev[u]) out.push(new THREE.Vector3(NODES[u].x, 0, NODES[u].z));
  out.reverse();
  out.push(new THREE.Vector3(tx, 0, tz));
  return { pts: out, len: dist[b] };
}
export function pathLength(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += pts[i].distanceTo(pts[i - 1]); return L; }

// ---------- lines: the k-th cat waiting at house n (0 = next to the door), along its spur and then its strand ----------
const lineCache = new Map();
function linePath(n) {
  if (lineCache.has(n)) return lineCache.get(n);
  const sp = byId('door' + n), D = MAP.doors[n], st = byId(D.join), pts = [];
  for (let i = 0; i <= sp.n; i++) pts.push([sp.xs[i], sp.zs[i]]);
  const j = nearestOn(st, sp.xs[sp.n], sp.zs[sp.n]).i;
  if (D.to === 'end') for (let i = j; i <= st.n; i++) pts.push([st.xs[i], st.zs[i]]);
  else for (let i = j; i >= 0; i--) pts.push([st.xs[i], st.zs[i]]);
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = { pts, s }; lineCache.set(n, L); return L;
}
export const LINE_GAP = 0.62, LINE_FIRST = 0.55; // spacing of waiting cats, and the first one's distance from the doorstep (the old map's)
export function queueSpot(n, k) {
  const L = linePath(n), want = LINE_FIRST + LINE_GAP * k;
  let i = 1; while (i < L.s.length - 1 && L.s[i] < want) i++;
  const u = Math.min(1, (want - L.s[i - 1]) / Math.max(1e-6, L.s[i] - L.s[i - 1])), [ax, az] = L.pts[i - 1], [bx, bz] = L.pts[i];
  const x = ax + (bx - ax) * u, z = az + (bz - az) * u, d = Math.hypot(bx - ax, bz - az) || 1, side = (k % 2 ? 0.14 : -0.14);
  // faces toward the door: the way back along the line
  return { x: x + ((bz - az) / d) * side, z: z - ((bx - ax) / d) * side, yaw: Math.atan2(ax - bx, az - bz) };
}

// ---------- start-up ----------
Y.buildGround();
buildGrout();
const STONE_MESH = buildStones();
const CURB_LINES = buildCurbs();
buildFence();
buildPen();
buildHouses();
buildLamps();
buildScenery();
buildGraph();

export const GATES_AT = GATE_POS; // main, exit, pen: { x, z, yaw }
export const PEN_AT = PEN;
export { STRANDS, JOINS, NODES, stones, CURB_LINES, STONE_MESH, inPen, fenceK, inPlinth, inStep, houseOf };
// the place just inside / outside a gate (yard units)
export function gateSpot(name, out) {
  const g = GATE_POS[name], s = Math.sin(g.yaw), c = Math.cos(g.yaw); // the gate's +z (its front)
  const k = name === 'exit' ? -out : out; // the exit's front faces into the yard
  return new THREE.Vector3(g.x + s * k, 0, g.z + c * k);
}

// ---------- the game's walkway (game3d.js): one long lane through the whole path, so the game's s/o walking model works here ----------
// game3d.js moves its cats along one line s (0..1) and across it o (-1..1, + = the houses' side). This map's path branches, so the
// walkway is laid as one chain that walks every branch: from just past house 6 on the back loop, back to the east join, up the east
// side, out along the entry's east lane, round a U-turn just inside the main gate, back down its west lane, round the west side and
// the back loop to the exit. Two "portals" let a walker skip what the chain walks twice: the east side's end and the west side's
// start meet at the front join (the entry trip is skipped), and the first stretch past house 6 is the same stones walked both ways.
// Every point of the walkway, for any o, stays on the cobbles (its width at each point comes from the stones on either side).
// Numbers are Claude's picks: lane offset on the entry, how far inside the gate it turns, the edge margin (a cat's body radius).
export const WAY = (() => {
  const STEP = 0.05, LO = 0.38, MARGIN = 0.25, WMAX = 0.95, HAIR = { entry: 1.8, loop: 1.8, pull: 1.6 };
  const E = byId('entry'), EA = byId('east'), LP = byId('loop');
  const at = (st, i) => [st.xs[i], st.zs[i]];
  const iJ2 = nearestOn(LP, EA.xs[EA.n], EA.zs[EA.n]).i;
  const sp6 = byId('door6'), j6 = nearestOn(LP, sp6.xs[sp6.n], sp6.zs[sp6.n]).i;
  const iStub = Math.min(LP.n, j6 + Math.round(1.6 / LP.ds));
  const gIn = gateSpot('main', -1.15), iU = nearestOn(E, gIn.x, gIn.z).i;
  const ramp = (d, L) => { const u = Math.min(1, Math.max(0, d / L)); return u * u * (3 - 2 * u); };
  const P = [], mark = {};
  const put = (x, z) => P.push([x, z]);
  // 1. the stub: the back loop from past house 6 back to the east join
  for (let i = iStub; i > iJ2; i--) put(...at(LP, i));
  mark.j2a = P.length;
  // 2. the east side, from the back join up to the front join
  for (let i = EA.n; i >= 0; i--) put(...at(EA, i));
  mark.j1a = P.length - 1;
  // 3. out along the entry's east lane (its +side going out), the offset easing in from the join
  const iB = E.n - Math.round(HAIR.entry / E.ds), iL = Math.round(HAIR.loop / LP.ds);
  for (let i = E.n - 1; i >= iU; i--) { if (i === iB) mark.outA = P.length; const d = (E.n - i) * E.ds, k = LO * ramp(d, 1.6); put(E.xs[i] - E.tz[i] * k, E.zs[i] + E.tx[i] * k); }
  mark.outB = P.length - 1;
  // 4. the U-turn, bulging toward the gate
  { const cx = E.xs[iU], cz = E.zs[iU], nx = -E.tz[iU], nz = E.tx[iU], tx = E.tx[iU], tz = E.tz[iU];
    for (let k = 1; k < 16; k++) { const th = (k / 16) * Math.PI; put(cx + LO * (Math.cos(th) * nx - Math.sin(th) * tx), cz + LO * (Math.cos(th) * nz - Math.sin(th) * tz)); } }
  // 5. back along its west lane, then a round turn (through the front join's open stones) into the west side
  mark.inA = P.length;
  for (let i = iU; i <= iB; i++) { const d = (E.n - i) * E.ds, k = LO * ramp(d, 1.6); put(E.xs[i] + E.tz[i] * k, E.zs[i] - E.tx[i] * k); }
  mark.inB = P.length - 1;
  { const [ax, az] = P[P.length - 1], bx = LP.xs[iL], bz = LP.zs[iL], g = Math.hypot(bx - ax, bz - az) * HAIR.pull;
    const t0x = E.tx[iB] * g, t0z = E.tz[iB] * g, t1x = LP.tx[iL] * g, t1z = LP.tz[iL] * g;
    for (let k = 1; k < 40; k++) { const u = k / 40, h00 = 2 * u ** 3 - 3 * u * u + 1, h10 = u ** 3 - 2 * u * u + u, h01 = -2 * u ** 3 + 3 * u * u, h11 = u ** 3 - u * u;
      put(h00 * ax + h10 * t0x + h01 * bx + h11 * t1x, h00 * az + h10 * t0z + h01 * bz + h11 * t1z); } }
  // 6. round the west side and the back loop to just inside the exit
  const xIn = gateSpot('exit', -0.55), iX = nearestOn(LP, xIn.x, xIn.z).i;
  mark.j1b = P.length;
  for (let i = iL; i <= iX; i++) put(...at(LP, i));
  // resample evenly, then round the corners (the joins, the U-turn) by smoothing near them only
  const raw = [0]; for (let i = 1; i < P.length; i++) raw.push(raw[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = raw[raw.length - 1], M = Math.ceil(L / STEP), X = new Float64Array(M + 1), Z = new Float64Array(M + 1), R = new Float64Array(M + 1);
  for (let k = 0, j = 0; k <= M; k++) {
    const s = (k / M) * L; while (j < raw.length - 2 && raw[j + 1] < s) j++;
    const u = (s - raw[j]) / Math.max(1e-9, raw[j + 1] - raw[j]); X[k] = P[j][0] + (P[j + 1][0] - P[j][0]) * u; Z[k] = P[j][1] + (P[j + 1][1] - P[j][1]) * u;
    R[k] = raw[j] + (raw[j + 1] - raw[j]) * u;
  }
  const kOf = (pi) => Math.round((raw[Math.min(pi, raw.length - 1)] / L) * M);
  const K = { j2a: kOf(mark.j2a), j1a: kOf(mark.j1a), j1b: kOf(mark.j1b), outA: kOf(mark.outA), outB: kOf(mark.outB), inA: kOf(mark.inA), inB: kOf(mark.inB) };
  const corners = [[K.j2a, 26, 90], [K.j1a, 26, 90], [K.j1b, 12, 30]]; // the joins: [sample, reach, passes] (the U-turn is already round)
  for (const [c, r, n] of corners) for (let pass = 0; pass < n; pass++) for (let k = Math.max(1, c - r); k <= Math.min(M - 1, c + r); k++) { X[k] = (X[k - 1] + 2 * X[k] + X[k + 1]) / 4; Z[k] = (Z[k - 1] + 2 * Z[k] + Z[k + 1]) / 4; }
  // tangents, normals (+ = right of the way it runs: N = (tz, -tx))
  const TX = new Float64Array(M + 1), TZ = new Float64Array(M + 1);
  for (let k = 0; k <= M; k++) { const a = Math.max(0, k - 1), b = Math.min(M, k + 1), dx = X[b] - X[a], dz = Z[b] - Z[a], d = Math.hypot(dx, dz) || 1; TX[k] = dx / d; TZ[k] = dz / d; }
  // how far it can reach to each side and stay on the stones (MARGIN in from the curb)
  const reach = (k, sgn) => { const nx = TZ[k] * sgn, nz = -TX[k] * sgn; let d = 0; while (d < WMAX && pathF(X[k] + nx * (d + 0.02), Z[k] + nz * (d + 0.02)) < -MARGIN) d += 0.02; return d; };
  let WP = new Float64Array(M + 1), WM = new Float64Array(M + 1);
  for (let k = 0; k <= M; k++) { WP[k] = reach(k, 1); WM[k] = reach(k, -1); }
  // never so wide that the inside of a bend folds over itself
  for (let k = 0; k <= M; k++) {
    for (const h of [1, 3, 6]) { // the bend measured over a few spans, the sharpest counts
      const a = Math.max(0, k - h), b = Math.min(M, k + h), ta = Math.atan2(TX[a], TZ[a]), tb = Math.atan2(TX[b], TZ[b]);
      let dth = tb - ta; while (dth > Math.PI) dth -= 2 * Math.PI; while (dth < -Math.PI) dth += 2 * Math.PI;
      const kap = Math.abs(dth) / Math.max(1e-6, (b - a) * (L / M));
      if (kap < 1e-3) continue;
      const lim = 0.7 / kap, cr = TX[a] * TZ[b] - TZ[a] * TX[b]; // cr > 0: turns toward -N
      if (cr > 0) WM[k] = Math.min(WM[k], lim); else WP[k] = Math.min(WP[k], lim);
    }
  }
  // ease the widths so they change gently (a short running minimum, then a blur)
  const ease = (W) => {
    const m = new Float64Array(M + 1), r = 6;
    for (let k = 0; k <= M; k++) { let v = Infinity; for (let j = Math.max(0, k - r); j <= Math.min(M, k + r); j++) v = Math.min(v, W[j] + Math.abs(j - k) * STEP * 0.6); m[k] = v; }
    return m;
  };
  WP = ease(WP); WM = ease(WM);
  // where each house's door spur meets the walkway: the nearest point with the door on its + side
  const houseS = [0];
  for (let n = 1; n <= 7; n++) {
    const sp = byId('door' + n), jx = sp.xs[sp.n], jz = sp.zs[sp.n], d = doorPoint(n, 0);
    let best = -1, bd = Infinity;
    for (let k = 0; k <= M; k++) {
      const dd = Math.hypot(X[k] - jx, Z[k] - jz); if (dd > 1.3 || dd >= bd) continue;
      if (TZ[k] * (d.x - X[k]) - TX[k] * (d.z - Z[k]) <= 0) continue;
      best = k; bd = dd;
    }
    houseS[n] = best / M;
  }
  // the portals: [a0, a1] ↔ [b0, b1] in s (rev: the b side runs the other way)
  const kNear = (x, z, k0, k1) => { let b = k0, bd = Infinity; for (let k = k0; k <= k1; k++) { const d = (X[k] - x) ** 2 + (Z[k] - z) ** 2; if (d < bd) { bd = d; b = k; } } return b; };
  // the entry's two lanes (side by side: either one's inner half covers the other), and the stretch past house 6 (walked both ways)
  const stubEnd = K.j2a, tailA = kNear(X[stubEnd], Z[stubEnd], K.j1b, M), tailB = kNear(X[0], Z[0], K.j1b, M);
  const portals = [{ a0: K.outA / M, a1: K.outB / M, b0: K.inA / M, b1: K.inB / M, rev: true }, { a0: 0, a1: stubEnd / M, b0: tailA / M, b1: tailB / M, rev: true }];
  return { L, M, X, Z, TX, TZ, WP, WM, houseS, portals, K };
})();
// a point of the walkway: s 0..1 along, o -1..1 across (+ = right of the way it runs)
export function wayXZ(s, o) {
  const W = WAY, f = Math.min(1, Math.max(0, s)) * W.M, i = Math.min(W.M - 1, Math.floor(f)), u = f - i, oc = Math.min(1, Math.max(-1, o));
  const x = W.X[i] + (W.X[i + 1] - W.X[i]) * u, z = W.Z[i] + (W.Z[i + 1] - W.Z[i]) * u;
  let nx = W.TZ[i] + (W.TZ[i + 1] - W.TZ[i]) * u, nz = -(W.TX[i] + (W.TX[i + 1] - W.TX[i]) * u); const d = Math.hypot(nx, nz) || 1; nx /= d; nz /= d;
  const w = oc >= 0 ? W.WP[i] + (W.WP[i + 1] - W.WP[i]) * u : W.WM[i] + (W.WM[i + 1] - W.WM[i]) * u;
  return [x + nx * oc * w, z + nz * oc * w];
}
// the walkway point nearest (x, z) between s0 and s1: { s, o }
export function wayNearest(x, z, s0 = 0, s1 = 1) {
  const W = WAY, k0 = Math.max(0, Math.floor(s0 * W.M)), k1 = Math.min(W.M, Math.ceil(s1 * W.M));
  let b = k0, bd = Infinity; for (let k = k0; k <= k1; k++) { const d = (W.X[k] - x) ** 2 + (W.Z[k] - z) ** 2; if (d < bd) { bd = d; b = k; } }
  const nx = W.TZ[b], nz = -W.TX[b], off = (x - W.X[b]) * nx + (z - W.Z[b]) * nz, w = off >= 0 ? W.WP[b] : W.WM[b];
  return { s: b / W.M, o: w > 1e-3 ? Math.max(-1, Math.min(1, off / w)) : 0 };
}

// ---------- the game (index.html) plays on this map: yard3d.js hands its places, ground, size and views over to it ----------
// views: the sandbox's whole-map view, Kitten pen and Check for giants (numbers Claude's, as on the sandbox page)
export const VIEWS = {
  pen: (a = Y.yardCamera.aspect) => ({ target: new THREE.Vector3(PEN.x, 0, PEN.z + 3.2), yaw: 0, pitch: 0.7, dist: Math.max(19, (PEN.ax + 1.6) / (Math.tan(THREE.MathUtils.degToRad(22.5)) * a)), fov: 45 }), // far enough back that the whole pen fits across the screen
  giants: (a = Y.yardCamera.aspect) => ({ target: new THREE.Vector3(GATE_POS.main.x * 0.5, 2.2, 22), yaw: Math.PI, pitch: 0.12, dist: 30, fov: a < 0.8 ? 80 : 56 }),
};
// the game's whole-yard view on this map (the sandbox's shot editor reads it too, so its shots match the game's camera)
export const GAME_CAM = {
  view: { target: new THREE.Vector3(0, 0, -0.9), pitch: 0.92, tallDz: 2.4 }, // tallDz: on tall screens aim 2.4 nearer the front, so the client line clears the camera buttons (Claude's pick)
  fit: { w: 15.4, wTall: 15.8, d: 14.4, dTall: 17, x: 15, z0: -16, z1: 14 }, // half width (wide / tall screens), half depth (dTall: tall screens, the street included; Claude's pick), how far the view may pan
};
if (Y.useMap && globalThis.CLT_GAME) Y.useMap({
  doorPoint, groundY, houseOf, OBST, views: VIEWS,
  view: GAME_CAM.view, fit: GAME_CAM.fit,
  sun: { pos: new THREE.Vector3(-12, 22, 11), target: new THREE.Vector3(0, 0, -0.6), box: { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 70 } },
});

// ---------- checks (the sandbox prints these with ?check=1) ----------
export function checks() {
  const issues = [], info = {};
  info.stones = stones.length; info.curbLines = CURB_LINES.length; info.joins = JOINS.length;
  info.strands = STRANDS.map((s) => s.id + ' ' + s.L.toFixed(1));
  // houses: no path or curb on a house's footprint except its own doorstep spur; houses don't overlap each other or the fence
  for (const h of HOUSES) {
    let bad = 0;
    for (let lx = -(h.W + 0.26) / 2; lx <= (h.W + 0.26) / 2; lx += 0.1) for (let lz = -(HOUSE.D + 0.26) / 2; lz <= (HOUSE.D + 0.26) / 2; lz += 0.1) {
      const x = h.x + h.c * lx + h.s * lz, z = h.z - h.s * lx + h.c * lz;
      if (Math.abs(lx) < 1.1 && lz > HOUSE.D / 2 - 0.9) continue; // the spur comes up to the door (its round end tucks under the doorstep)
      if (pathF(x, z) < CURB.w) bad++;
      if (fenceK(x, z) > 0.985) { issues.push(`house ${h.n} touches the fence`); lx = 99; break; }
      if (inPen(x, z, -0.4)) { issues.push(`house ${h.n} touches the pen`); lx = 99; break; }
      for (const o of HOUSES) if (o !== h && inPlinth(o, x, z, 0.2)) { issues.push(`house ${h.n} touches house ${o.n}`); lx = 99; break; }
    }
    if (bad) issues.push(`house ${h.n}: ${bad} path cells under it`);
  }
  // the fence and the pen fence never cross the path except at their gates
  for (let k = 0; k < 2000; k++) {
    const [x, z] = fenceP((k / 2000) * Math.PI * 2);
    const nearGate = Math.hypot(x - GATE_POS.main.x, z - GATE_POS.main.z) < MAP.gate.half + 0.9 || Math.hypot(x - GATE_POS.exit.x, z - GATE_POS.exit.z) < MAP.exit.half + 0.5;
    if (!nearGate && sampleGrid(field, x, z) < CURB.w + 0.15) { issues.push(`fence crosses the path at ${x.toFixed(1)},${z.toFixed(1)}`); break; }
  }
  for (let k = 0; k < 1000; k++) {
    const t = (k / 1000) * Math.PI * 2, x = PEN.x + PEN.ax * Math.cos(t), z = PEN.z + PEN.az * Math.sin(t);
    if (Math.hypot(x - GATE_POS.pen.x, z - GATE_POS.pen.z) < PEN.gateHalf + 0.5) continue;
    if (sampleGrid(field, x, z) < CURB.w + 0.1) { issues.push(`pen fence crosses the path at ${x.toFixed(1)},${z.toFixed(1)}`); break; }
  }
  // lamps, bushes, rocks off the path
  for (const [x, z, r] of OBST) if (pathF(x, z) < CURB.w + r * 0.6 && !inPen(x, z)) issues.push(`obstacle on the path at ${x.toFixed(1)},${z.toFixed(1)}`);
  // every door reachable from the main gate, and the exit too; every line spot on the cobbles
  const gIn = gateSpot('main', -1.2), routes = {};
  for (let n = 1; n <= 7; n++) {
    const d = doorPoint(n, 0.3), R = route(gIn.x, gIn.z, d.x, d.z);
    routes[n] = +R.len.toFixed(1);
    if (!isFinite(R.len)) issues.push(`house ${n} can't be reached`);
    for (const p of R.pts) if (pathF(p.x, p.z) > -0.3) { issues.push(`route to house ${n} leaves the cobbles at ${p.x.toFixed(1)},${p.z.toFixed(1)}`); break; }
    for (let k = 0; k < 6; k++) { const q = queueSpot(n, k); if (pathF(q.x, q.z) > -0.35) { issues.push(`house ${n} line spot ${k} off the cobbles`); break; } }
  }
  const ex = gateSpot('exit', -1.2), RX = route(gIn.x, gIn.z, ex.x, ex.z); routes.exit = +RX.len.toFixed(1);
  if (!isFinite(RX.len)) issues.push(`exit can't be reached`);
  const pg = gateSpot('pen', 0.8), RP = route(gIn.x, gIn.z, pg.x, pg.z); routes.pen = +RP.len.toFixed(1);
  info.routes = routes;
  // stones: none overlapping, none off the cobbles
  let over = 0;
  for (const s of stones) { for (const [x, z] of s.cs) if (pathF(x, z) > 0) over++; }
  if (over) issues.push(`${over} stone parts off the cobbles`);
  // line spots of different houses don't collide
  for (let a = 1; a <= 7; a++) for (let b = a + 1; b <= 7; b++) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const p = queueSpot(a, i), q = queueSpot(b, j);
    if (Math.hypot(p.x - q.x, p.z - q.z) < 0.5) { issues.push(`lines of houses ${a} and ${b} meet (spots ${i}, ${j})`); i = j = 9; }
  }
  return { issues, info };
}
