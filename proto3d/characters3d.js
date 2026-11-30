// Chat le Tub: the 3D characters (prototype, not part of the game).
// Every character is built from simple shapes on the same skeleton (torso, legs,
// arms, a bead tail, neck + head), so cat3d.js can animate them all the same way.
// Same size for all; build, fur and face differ, after the 2D looks on /cast.html
// and /archetypes.html. V2 colors: pastel blues and whites, deep yellow accents,
// plum outlines.
import * as THREE from './vendor/three.module.min.js';

export const CAT_SCALE = 0.48;

const INK = '#3c2448';      // plum outline (V2 --ink)
const GOLD = '#f2b400';     // deep yellow accent
const GOLD2 = '#ffd23f';
const PINK = '#f0849a';

// id -> look. `build` picks the builder; the rest are colors.
export const CHARACTERS = {
  // Steady (Mochi, Luna): medium build, neat tabby marks, calm round eyes, honest.
  steady: { label: 'Steady', build: 'steady', fur: '#cfe3f3', belly: '#f7fbff', dark: '#6b93c4', line: INK, extra: 'goldscarf', stripes: true },
  // Diva (Princess): slim under long fluffy fur, neck ruff, plume tail, lashes, chin up, crown + pearls.
  diva: { label: 'Diva', build: 'diva', fur: '#eef3fb', belly: '#ffffff', dark: '#b7c7e6', line: INK },
  // Scaredy (Biscuit): skinny, short smooth fur, big ears, huge ringed eyes, worried brows, tail tucked.
  scaredy: { label: 'Scaredy', build: 'scaredy', fur: '#c7d6f1', belly: '#e9f0fb', dark: '#8ea4d2', line: INK },
  // Gremlin (Gizmo): chunky, scruffy tufts, notched and bent ears, mismatched eyes, snaggletooth, kinked tail.
  gremlin: { label: 'Gremlin', build: 'gremlin', fur: '#b8c2da', belly: '#f6f1e6', dark: '#6f7b9c', line: INK },
  // The dog in a cat costume: curly coat, floppy ears under the costume ears, wide black nose, tongue out.
  dog: { label: 'Dog', build: 'dog', fur: '#fbf6ec', belly: '#fffdf8', dark: '#e6d4b8', line: INK, costume: '#bcd2ef', costumeIn: '#f6b7c5' },
  // The first test's three color sets (Steady build). Only reachable with ?skin=leek|luna|mochi.
  leek:  { label: 'Leek',  build: 'steady', fur: '#c8cde6', belly: '#eef0fa', dark: '#3d4396', line: '#262a63', extra: null, hidden: true },
  luna:  { label: 'Luna',  build: 'steady', fur: '#c3b0ea', belly: '#f3edfc', dark: '#6b55b0', line: '#3a2a6e', extra: 'collar', hidden: true },
  mochi: { label: 'Mochi', build: 'steady', fur: '#cfe7ec', belly: '#f3fbfc', dark: '#2f7f86', line: '#1f4b5a', extra: 'scarf', hidden: true },
};

const UP = new THREE.Vector3(0, 1, 0);
const v3 = (a) => new THREE.Vector3(...a);

export function buildCharacter(id, kit) {
  const S = { id, ...(CHARACTERS[id] || CHARACTERS.steady) };
  const r = BUILDERS[S.build](kit, S);
  mergeStatic(r.root);
  return r;
}

// Phones draw faster with fewer, bigger meshes: inside each moving group, every
// part that shares a material (fill or outline) is baked into one mesh. The
// moving groups (legs, arms, tail beads, neck, ears, eyes...) stay separate.
function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const groups = [];
  root.traverse((o) => { if (o.isGroup || o === root) groups.push(o); });
  const inv = new THREE.Matrix4(), m4 = new THREE.Matrix4();
  for (const g of groups) {
    const meshes = [];
    const walk = (o) => {
      for (const c of [...o.children]) {
        if (c.isGroup) { if (o !== g) g.attach(c); continue; }
        if (c.isMesh) { meshes.push(c); walk(c); }
      }
    };
    walk(g);
    if (meshes.length < 2) continue;
    inv.copy(g.matrixWorld).invert();
    const buckets = new Map();
    for (const m of meshes) {
      if (!buckets.has(m.material)) buckets.set(m.material, []);
      buckets.get(m.material).push({ geo: m.geometry, mat: m4.clone().multiplyMatrices(inv, m.matrixWorld) });
    }
    for (const m of meshes) if (m.parent === g) g.remove(m);
    for (const [mat, list] of buckets) {
      const merged = new THREE.Mesh(mergeGeos(list), mat);
      g.add(merged);
    }
  }
}
function mergeGeos(list) {
  let nv = 0, ni = 0;
  const geos = list.map(({ geo, mat }) => {
    const g = geo.clone().applyMatrix4(mat);
    nv += g.attributes.position.count;
    ni += g.index ? g.index.count : g.attributes.position.count;
    return g;
  });
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let vo = 0, io = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[io++] = a[i] + vo; }
    else for (let i = 0; i < n; i++) idx[io++] = i + vo;
    vo += n;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

// ---------- shared pieces ----------

// A cone pointing from `at` along `dir` (a tuft, a spike of fur, a crown point).
function spike(k, parent, at, dir, r, h, color, line, lw) {
  const m = k.part(parent, k.G.cone(r, h, 8), color, { line, lw });
  const d = v3(dir).normalize();
  m.quaternion.setFromUnitVectors(UP, d);
  m.position.set(at[0] + d.x * h * 0.42, at[1] + d.y * h * 0.42, at[2] + d.z * h * 0.42);
  return m;
}
// A point on an ellipsoid's surface (center c, radii rr) in direction d.
function onSurface(c, rr, d) {
  const n = v3(d).normalize();
  return [c[0] + n.x * rr[0], c[1] + n.y * rr[1], c[2] + n.z * rr[2]];
}

// The skeleton every character shares. Options change the build.
function skeleton(k, S, o = {}) {
  const { part, group, G } = k;
  const L = S.line;
  const root = new THREE.Group();
  const body = group(root);
  body.scale.setScalar(CAT_SCALE);
  const r = {
    root, body, id: S.id, look: S,
    // per-character pose numbers read by the animation loop
    anim: { chin: 0, tailX: -0.75, tailY: 0, tailSeg: 0.12, earX: 0, wag: 1, ...o.anim },
  };

  // torso (+ a lighter chest)
  r.torso = part(body, G.sph(0.36), S.fur, { pos: [0, 0.62, 0], scale: o.torsoS || [1, 1.15, 0.95], line: L });
  if (o.chest !== false) part(r.torso, G.sph(0.27, 16, 12), S.belly, { pos: [0, -0.03, 0.2], scale: [1, 1.05, 0.55] });

  // legs (pivot at the hip; the paw always ends on the floor)
  const legR = o.legR || 0.1, legLen = o.legLen ?? 0.16, hipX = o.hipX || 0.15;
  r.legs = [-1, 1].map((sx) => {
    const hip = group(body, [hipX * sx, 0.36, 0]);
    part(hip, G.cap(legR, legLen), S.fur, { pos: [0, -0.34 + legLen / 2 + legR, 0], line: L });
    part(hip, G.sph(legR * 1.2, 14, 10), o.paw || S.belly, { pos: [0, -0.29, 0.05], scale: [1, 0.65, 1.25], line: L });
    return hip;
  });
  // arms (pivot at the shoulder)
  const armR = o.armR || 0.075, shX = o.shX || 0.28;
  r.arms = [-1, 1].map((sx) => {
    const sh = group(body, [shX * sx, 0.82, 0.04], [0, 0, 0.18 * sx]);
    part(sh, G.cap(armR, 0.15), S.fur, { pos: [0, -0.13, 0], line: L });
    part(sh, G.sph(armR * 1.2, 12, 10), o.paw || S.belly, { pos: [0, -0.25, 0.01], line: L });
    return sh;
  });

  // tail: a chain of beads; each bead may carry a fixed kink (kx, kz)
  r.tail = [];
  let parent = group(body, [0, 0.42, -0.3]);
  r.tailBase = parent;
  const radii = o.tailR || [0.07, 0.09, 0.115, 0.135, 0.14, 0.12, 0.075];
  const kinks = o.tailKink || [];
  radii.forEach((rad, i) => {
    const seg = group(parent, [0, i === 0 ? 0 : (o.tailStep || 0.13), 0]);
    const color = o.tailColor ? o.tailColor(i, radii.length) : (i < 3 ? S.fur : S.dark);
    part(seg, G.sph(rad, 12, 10), color, { pos: [0, 0.07, 0], scale: o.beadS || [1, 1.5, 0.8], line: L });
    const kk = kinks[i] || [0, 0];
    seg.userData.kx = kk[0]; seg.userData.kz = kk[1];
    r.tail.push(seg);
    parent = seg;
  });
  if (o.tailTip !== false) part(r.tail[r.tail.length - 1], G.cone(0.06, 0.16, 8), S.dark, { pos: [0, 0.2, 0], line: L });

  // head
  const neck = group(body, [0, 0.98, 0.02]);
  r.neck = neck;
  r.headS = o.headS || [1.12, 0.9, 0.95];
  r.head = part(neck, G.sph(0.5, 24, 16), S.fur, { pos: [0, 0.32, 0], scale: r.headS, line: L });
  r.headR = [0.5 * r.headS[0], 0.5 * r.headS[1], 0.5 * r.headS[2]];
  return r;
}

// Ear base groups remember their resting tilt so twitches add to it.
function earBase(k, r, sx, pos, rz, rx = 0) {
  const base = k.group(r.neck, pos, [rx, 0, rz]);
  base.userData.rz = rz;
  base.userData.rx = rx;
  return base;
}

function roundEyes(k, r, o = {}) {
  const L = r.look.line;
  r.eyes = [-1, 1].map((sx) => {
    const eg = k.group(r.neck, [(o.x || 0.18) * sx, o.y || 0.3, o.z || 0.43], [0, 0.36 * sx, 0]);
    const s = o.size || 1;
    k.part(eg, k.G.sph(0.1 * s, 16, 12), o.color || L, { scale: [0.85, 1.15, 0.5], basic: true });
    k.part(eg, k.G.sph(0.032 * s, 8, 6), '#ffffff', { pos: [0.025 * sx * s, 0.05 * s, 0.05], basic: true });
    k.part(eg, k.G.sph(0.016 * s, 6, 5), '#ffffff', { pos: [-0.03 * sx * s, -0.04 * s, 0.05], basic: true });
    return eg;
  });
}
function nose(k, r, y = 0.2, z = 0.47, color, sc = [1.3, 0.8, 0.8], size = 0.045) {
  k.part(r.neck, k.G.sph(size, 10, 8), color || r.look.line, { pos: [0, y, z], scale: sc, basic: true });
}
// "w" mouth (smile) or an upside-down arc (frown)
function mouthW(k, r, y = 0.14, z = 0.455, w = 0.048) {
  for (const sx of [-1, 1]) {
    k.part(r.neck, new THREE.TorusGeometry(w, 0.011, 6, 12, Math.PI), r.look.line, { pos: [w * sx, y, z], rot: [0, 0, Math.PI], basic: true });
  }
}
function blush(k, r, color = PINK, y = 0.15) {
  for (const sx of [-1, 1]) {
    k.part(r.neck, k.G.sph(0.06, 10, 8), color, { pos: [0.33 * sx, y, 0.37], rot: [0, 0.6 * sx, 0], scale: [1, 0.55, 0.3], basic: true });
  }
}
// a short brow line over an eye; tilt > 0 lifts the inner end (worried), < 0 drops it (cross)
function brows(k, r, x, y, z, tilt, len = 0.12) {
  for (const sx of [-1, 1]) {
    k.part(r.neck, k.G.cap(0.016, len), r.look.line, { pos: [x * sx, y, z], rot: [0, 0.3 * sx, Math.PI / 2 - tilt * sx], basic: true });
  }
}
function cheekFluff(k, r, sets, color) {
  for (const sx of [-1, 1]) {
    for (const [y, a, s, x = 0.52] of sets) {
      k.part(r.neck, k.G.cone(0.12 * s, 0.24 * s, 10), color || r.look.fur, { pos: [x * sx, y, 0.04], rot: [0, 0, -sx * (Math.PI / 2 + a)], line: r.look.line });
    }
  }
}

// ---------- the builders ----------
const BUILDERS = {
  // Steady: the first test's cat (Mochi's build), with tabby marks and a gold scarf.
  steady(k, S) {
    const { part, G } = k;
    const L = S.line;
    const r = skeleton(k, S);
    for (const [x, y] of [[-0.09, 0.05], [0.09, 0.05], [0, -0.06]]) {
      part(r.torso, G.cone(0.035, 0.08, 6), S.dark, { pos: [x, y, 0.35], rot: [Math.PI, 0, 0], basic: true });
    }
    cheekFluff(k, r, [[0.2, 0.35, 1], [0.08, 0.8, 0.8]]);
    // ears with tufts like antlers (Mochi, Luna, Leek)
    r.ears = [-1, 1].map((sx) => {
      const base = earBase(k, r, sx, [0.3 * sx, 0.64, -0.03], -0.28 * sx);
      part(base, G.cone(0.17, 0.52, 14), S.fur, { pos: [0, 0.24, 0], line: L });
      part(base, G.cone(0.1, 0.34, 12), S.belly, { pos: [0, 0.18, 0.07], scale: [1, 1, 0.5] });
      const tip = k.group(base, [0, 0.47, 0]);
      part(tip, G.cap(0.022, 0.2), S.dark, { pos: [0, 0.1, 0], line: L, lw: 0.0012 });
      for (const t of [-1, 1]) part(tip, G.cap(0.018, 0.12), S.dark, { pos: [0.05 * t, 0.17, 0], rot: [0, 0, -0.75 * t], line: L, lw: 0.0012 });
      return base;
    });
    roundEyes(k, r);
    nose(k, r);
    mouthW(k, r);
    blush(k, r);
    if (S.stripes) {
      // tabby: three short marks on the forehead and three bands across the back
      for (const [x, h, a] of [[-0.1, 0.12, 0.25], [0, 0.15, 0], [0.1, 0.12, -0.25]]) {
        part(r.neck, G.cap(0.022, h), S.dark, { pos: [x, 0.66, 0.31], rot: [-0.75, 0, a], scale: [1, 1, 0.6], basic: true });
      }
      for (const y of [0.12, -0.04, -0.2]) {
        const A = 1.9;
        const g = k.group(r.torso, [0, y, 0], [0, A / 2 + Math.PI / 2, 0]);
        part(g, new THREE.TorusGeometry(0.352, 0.026, 6, 18, A), S.dark, { rot: [Math.PI / 2, 0, 0], basic: true });
      }
    }
    if (S.extra === 'goldscarf' || S.extra === 'scarf') {
      const c = S.extra === 'goldscarf' ? GOLD : S.dark;
      part(r.neck, new THREE.TorusGeometry(0.25, 0.045, 8, 24), c, { pos: [0, -0.02, 0], rot: [Math.PI / 2 - 0.1, 0, 0], line: L, lw: 0.0017 });
      part(r.neck, G.cone(0.14, 0.22, 3), c, { pos: [0.06, -0.14, 0.24], rot: [Math.PI, 0, 0.3], scale: [1, 1, 0.4], line: L, lw: 0.0017 });
      if (S.extra === 'scarf') part(r.neck, G.cone(0.025, 0.07, 8), S.dark, { pos: [0, 0.62, 0.38], rot: [-0.4, 0, 0], basic: true });
    }
    if (S.extra === 'collar') {
      part(r.neck, new THREE.TorusGeometry(0.26, 0.035, 8, 24), S.line, { pos: [0, -0.02, 0], rot: [Math.PI / 2 - 0.1, 0, 0] });
      part(r.neck, G.sph(0.055, 10, 8), GOLD, { pos: [0, -0.07, 0.27], scale: [1, 1.2, 0.5], line: L, lw: 0.0017 });
    }
    return r;
  },

  // Diva: slim body inside long fur, big neck ruff, plume tail, sleepy lashed eyes, chin up, crown and pearls.
  diva(k, S) {
    const { part, G } = k;
    const L = S.line;
    const r = skeleton(k, S, {
      torsoS: [0.86, 1.12, 0.86], legR: 0.085, armR: 0.068, shX: 0.26, hipX: 0.14,
      tailR: [0.08, 0.11, 0.14, 0.17, 0.19, 0.18, 0.13], tailStep: 0.14, beadS: [1.1, 1.45, 0.9],
      tailColor: (i) => (i < 4 ? S.fur : S.dark),
      anim: { chin: -0.17, tailX: -0.55, tailSeg: 0.2, wag: 0.8 },
    });
    // long fur: two skirts of soft points around the torso
    const tc = [0, 0, 0], tr = [0.36, 0.36, 0.36];
    for (const [yy, n, rr, hh] of [[-0.25, 9, 0.12, 0.2], [-0.55, 10, 0.13, 0.22]]) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + yy;
        const d = [Math.sin(a), yy, Math.cos(a)];
        spike(k, r.torso, onSurface(tc, tr, d), [d[0], yy - 0.35, d[2]], rr, hh, S.fur, L);
      }
    }
    // neck ruff
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      spike(k, r.neck, [Math.sin(a) * 0.22, -0.02, Math.cos(a) * 0.2 + 0.02], [Math.sin(a), -0.35, Math.cos(a)], 0.1, 0.24, S.belly, L);
    }
    cheekFluff(k, r, [[0.24, 0.3, 1.05], [0.1, 0.7, 0.95], [-0.02, 1.1, 0.75, 0.46]]);
    // fluffy crown of fur between the ears
    for (const [x, a] of [[-0.12, 0.35], [0.02, 0], [0.14, -0.3]]) spike(k, r.neck, [x, 0.72, 0.12], [-a, 1, 0.25], 0.07, 0.16, S.fur, L);
    // plume tail: tufts along the outer beads
    r.tail.forEach((seg, i) => {
      if (i < 2) return;
      for (const sx of [-1, 1]) spike(k, seg, [0.1 * sx, 0.08, 0], [sx, 0.5, 0], 0.07, 0.15, i < 4 ? S.fur : S.dark, L);
    });
    // triangle ears
    r.ears = [-1, 1].map((sx) => {
      const base = earBase(k, r, sx, [0.31 * sx, 0.62, -0.04], -0.32 * sx);
      part(base, G.cone(0.15, 0.36, 14), S.fur, { pos: [0, 0.17, 0], line: L });
      part(base, G.cone(0.085, 0.22, 12), '#dccdf0', { pos: [0, 0.13, 0.065], scale: [1, 1, 0.5] });
      return base;
    });
    // sleepy, lashed eyes: half-closed lid, a lash line and two lashes at the outer corner
    r.eyes = [-1, 1].map((sx) => {
      const eg = k.group(r.neck, [0.19 * sx, 0.29, 0.43], [0, 0.36 * sx, 0]);
      part(eg, G.sph(0.09, 16, 12), L, { pos: [0, -0.02, 0], scale: [1, 0.7, 0.5], basic: true });
      part(eg, G.sph(0.022, 8, 6), '#ffffff', { pos: [0.025 * sx, -0.01, 0.045], basic: true });
      part(eg, G.cap(0.016, 0.15), L, { pos: [0, 0.035, 0.03], rot: [0, 0, Math.PI / 2 - 0.05 * sx], basic: true });
      for (const [dy, a] of [[0.05, 0.5], [0.0, 0.95]]) {
        part(eg, G.cap(0.011, 0.055), L, { pos: [0.1 * sx, dy + 0.02, 0.025], rot: [0, 0, -sx * a], basic: true });
      }
      return eg;
    });
    nose(k, r, 0.19, 0.47, null, [1.2, 0.75, 0.8], 0.04);
    mouthW(k, r, 0.135, 0.455, 0.038);
    blush(k, r, '#f6b7c5');
    // gold crown with pearl tips and a blue gem
    const crown = k.group(r.neck, [0.04, 0.8, 0.02], [-0.1, 0, -0.12]);
    part(crown, new THREE.CylinderGeometry(0.16, 0.18, 0.08, 18), GOLD, { line: L, lw: 0.0017 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      part(crown, G.cone(0.045, 0.13, 8), GOLD2, { pos: [Math.sin(a) * 0.15, 0.1, Math.cos(a) * 0.15], line: L, lw: 0.0015 });
      part(crown, G.sph(0.025, 8, 6), '#ffffff', { pos: [Math.sin(a) * 0.15, 0.18, Math.cos(a) * 0.15], line: L, lw: 0.0015 });
    }
    part(crown, G.sph(0.035, 10, 8), '#8fb8e6', { pos: [0, 0, 0.18], scale: [1, 1, 0.5], basic: true });
    // pearl necklace across the ruff, with a heart of pearls
    for (let i = 0; i < 9; i++) {
      const a = -1.6 + (i / 8) * 3.2;
      part(r.neck, G.sph(0.042, 10, 8), '#ffffff', { pos: [Math.sin(a) * 0.29, -0.06 - Math.cos(a) * 0.04, Math.cos(a) * 0.27 + 0.02], line: L, lw: 0.0015 });
    }
    for (const [x, y] of [[-0.035, -0.13], [0.035, -0.13], [0, -0.18]]) part(r.neck, G.sph(0.034, 8, 6), '#ffffff', { pos: [x, y, 0.33], line: L, lw: 0.0015 });
    return r;
  },

  // Scaredy: skinny, smooth short fur, big round ears held low, huge ringed eyes, worried brows, small frown, tail tucked.
  scaredy(k, S) {
    const { part, G } = k;
    const L = S.line;
    const r = skeleton(k, S, {
      torsoS: [0.82, 1.12, 0.8], chest: false, legR: 0.08, armR: 0.062, shX: 0.24, hipX: 0.13,
      headS: [1.16, 0.96, 1.0],
      tailR: [0.06, 0.065, 0.068, 0.07, 0.068, 0.065, 0.06], tailStep: 0.12, beadS: [1, 1.6, 1],
      tailColor: (i, n) => (i < n - 2 ? S.fur : S.dark), tailTip: false,
      // tail drops behind and curls around the feet
      tailKink: [[0, 0], [0.2, 0], [0.45, 0], [0.5, 0], [0.5, 0], [0.45, 0], [0.4, 0]],
      anim: { tailX: -2.75, tailY: 0.9, tailSeg: 0, earX: -0.25, wag: 0.6 },
    });
    // big rounded ears, pointing out to the sides
    r.ears = [-1, 1].map((sx) => {
      const base = earBase(k, r, sx, [0.34 * sx, 0.6, -0.05], -0.6 * sx);
      part(base, G.cone(0.21, 0.46, 16), S.fur, { pos: [0, 0.2, 0], scale: [1, 1, 0.55], line: L });
      part(base, G.sph(0.06, 10, 8), S.fur, { pos: [0, 0.4, 0], scale: [1, 0.8, 0.6], line: L });
      part(base, G.cone(0.13, 0.32, 14), '#e4ddf5', { pos: [0, 0.16, 0.06], scale: [1, 1, 0.3] });
      return base;
    });
    // huge eyes: white with a plum ring, small pupils looking up a little
    r.eyes = [-1, 1].map((sx) => {
      const eg = k.group(r.neck, [0.2 * sx, 0.32, 0.425], [0, 0.4 * sx, 0]);
      part(eg, G.sph(0.135, 18, 12), '#ffffff', { scale: [1, 1.05, 0.42], line: L, lw: 0.0034 });
      part(eg, G.sph(0.06, 12, 10), '#3d4396', { pos: [0, 0.015, 0.045], scale: [1, 1, 0.5], basic: true });
      part(eg, G.sph(0.02, 6, 5), '#ffffff', { pos: [0.02 * sx, 0.04, 0.07], basic: true });
      return eg;
    });
    brows(k, r, 0.2, 0.5, 0.43, 0.45, 0.1);
    nose(k, r, 0.17, 0.48, null, [1.1, 0.8, 0.8], 0.035);
    // small worried frown
    part(r.neck, new THREE.TorusGeometry(0.04, 0.011, 6, 12, Math.PI), L, { pos: [0, 0.08, 0.465], basic: true });
    // whiskers
    for (const sx of [-1, 1]) {
      for (const a of [0.12, -0.05, -0.2]) {
        part(r.neck, G.cap(0.006, 0.26), L, { pos: [0.5 * sx, 0.15 + a * 0.3, 0.3], rot: [0, 0, sx * (Math.PI / 2 + a)], basic: true });
      }
    }
    return r;
  },

  // Gremlin: chunky, scruffy, one notched ear and one bent ear, odd eyes, cross brows, snaggletooth, kinked tail.
  gremlin(k, S) {
    const { part, G } = k;
    const L = S.line;
    const r = skeleton(k, S, {
      torsoS: [1.2, 1.06, 1.1], legR: 0.12, hipX: 0.18, armR: 0.09, shX: 0.33,
      headS: [1.2, 0.88, 0.98],
      tailR: [0.08, 0.1, 0.115, 0.12, 0.115, 0.11, 0.09], tailStep: 0.13,
      tailKink: [[0, 0], [0, 0.15], [0.1, 0.75], [0, -0.95], [0.1, 0.8], [0, -0.5], [0, 0.2]],
      anim: { tailX: -0.6, tailSeg: 0.05, wag: 1.2 },
    });
    // scruffy coat: tufts on the head, cheeks, back and a cream chest ruff
    for (const [x, z, dx] of [[-0.15, 0.1, -0.6], [-0.03, 0.18, -0.15], [0.09, 0.14, 0.3], [0.2, 0.05, 0.75]]) {
      spike(k, r.neck, [x, 0.7, z], [dx, 1, 0.2], 0.075, 0.2, S.fur, L);
    }
    cheekFluff(k, r, [[0.26, 0.2, 0.95, 0.56], [0.14, 0.65, 1.05, 0.58], [0.02, 1.1, 0.8, 0.52]]);
    // jagged bottom edge of the cream bib
    for (const [x, a] of [[-0.15, 0.5], [-0.05, 0.15], [0.05, -0.15], [0.15, -0.5]]) {
      spike(k, r.torso, [x, -0.2, 0.31], [a, -1, 0.35], 0.055, 0.13, S.belly);
    }
    for (const [a, y] of [[2.3, 0.2], [3.0, 0.3], [3.7, 0.15], [1.7, -0.1], [4.5, -0.05]]) {
      const d = [Math.sin(a), y, Math.cos(a)];
      spike(k, r.torso, onSurface([0, 0, 0], [0.36, 0.36, 0.36], d), [d[0], d[1] + 0.5, d[2]], 0.07, 0.17, S.fur, L);
    }
    r.tail.forEach((seg, i) => { if (i === 4 || i === 6) spike(k, seg, [0.08, 0.1, 0], [1, 0.4, 0], 0.06, 0.14, S.dark, L); });
    // ears: left one notched (two points), right one bent forward at the tip
    r.ears = [-1, 1].map((sx) => {
      const base = earBase(k, r, sx, [0.33 * sx, 0.6, -0.03], -0.36 * sx);
      if (sx < 0) {
        part(base, G.cone(0.17, 0.3, 14), S.fur, { pos: [0, 0.13, 0], line: L });
        part(base, G.cone(0.08, 0.2, 10), S.fur, { pos: [-0.07, 0.32, 0], rot: [0, 0, 0.18], line: L });
        part(base, G.cone(0.07, 0.17, 10), S.fur, { pos: [0.07, 0.3, 0], rot: [0, 0, -0.2], line: L });
        part(base, G.cone(0.1, 0.22, 12), S.belly, { pos: [0, 0.12, 0.07], scale: [1, 1, 0.5] });
      } else {
        part(base, G.cone(0.17, 0.26, 14), S.fur, { pos: [0, 0.12, 0], line: L });
        part(base, G.cone(0.1, 0.2, 12), S.belly, { pos: [0, 0.1, 0.07], scale: [1, 1, 0.5] });
        const tip = k.group(base, [0, 0.22, 0.02], [0.95, 0, 0]);
        part(tip, G.cone(0.095, 0.2, 12), S.fur, { pos: [0, 0.09, 0], line: L });
      }
      return base;
    });
    // mismatched eyes: a big gold one and a smaller blue one
    r.eyes = [-1, 1].map((sx) => {
      const big = sx < 0;
      const s = big ? 1.12 : 0.85;
      const eg = k.group(r.neck, [0.2 * sx, big ? 0.3 : 0.29, 0.43], [0, 0.36 * sx, 0]);
      part(eg, G.sph(0.09 * s, 16, 12), big ? GOLD2 : '#9cc4ee', { scale: [1, 1, 0.45], line: L, lw: 0.003 });
      part(eg, G.sph(0.045 * s, 10, 8), L, { pos: [0, 0, 0.035], scale: [0.8, 1.2, 0.5], basic: true });
      part(eg, G.sph(0.018, 6, 5), '#ffffff', { pos: [0.025 * sx, 0.03, 0.05], basic: true });
      return eg;
    });
    brows(k, r, 0.19, 0.44, 0.405, -0.45, 0.13);
    nose(k, r, 0.19, 0.475, null, [1.35, 0.8, 0.8], 0.045);
    // grumpy flat mouth and one snaggletooth
    part(r.neck, G.cap(0.011, 0.12), L, { pos: [0, 0.12, 0.465], rot: [0, 0, Math.PI / 2], basic: true });
    part(r.neck, G.cone(0.022, 0.06, 8), '#ffffff', { pos: [0.045, 0.095, 0.47], rot: [Math.PI, 0, 0], line: L, lw: 0.0015 });
    return r;
  },

  // The dog in a cat costume: curly coat, muzzle, floppy ears under a headband with cat ears,
  // wide black nose, tongue out, round glasses (like Phill's 2D dog), pompom tail.
  dog(k, S) {
    const { part, G } = k;
    const L = S.line;
    const r = skeleton(k, S, {
      torsoS: [1.05, 1.1, 1.0], legR: 0.105, hipX: 0.16, armR: 0.08,
      headS: [1.08, 0.92, 0.95],
      tailR: [0.05, 0.055, 0.06], tailStep: 0.1, tailColor: () => S.fur, tailTip: false,
      anim: { tailX: -0.5, tailSeg: 0.1, wag: 2.1 },
    });
    // curls all over the coat
    for (const [a, y] of [[0.5, 0.35], [-0.5, 0.35], [1.4, 0.05], [-1.4, 0.05], [2.2, 0.3], [-2.2, 0.3], [3.14, 0.0], [1.0, -0.4], [-1.0, -0.4], [2.6, -0.45], [-2.6, -0.45]]) {
      part(r.torso, G.sph(0.12, 12, 10), S.fur, { pos: onSurface([0, 0, 0], [0.33, 0.33, 0.33], [Math.sin(a), y, Math.cos(a)]), line: L });
    }
    for (const leg of [...r.legs, ...r.arms]) part(leg, G.sph(0.1, 10, 8), S.fur, { pos: [0, -0.06, 0], line: L });
    // pompom tail
    part(r.tail[r.tail.length - 1], G.sph(0.15, 14, 10), S.fur, { pos: [0, 0.16, 0], line: L });
    for (const [x, y, z] of [[0.09, 0.22, 0.03], [-0.09, 0.2, -0.03], [0, 0.29, 0]]) part(r.tail[r.tail.length - 1], G.sph(0.08, 10, 8), S.fur, { pos: [x, y, z], line: L });
    // curly topknot and cheeks
    for (const [x, y, z, s] of [[-0.2, 0.68, 0.12, 1], [0, 0.74, 0.16, 1.1], [0.2, 0.68, 0.12, 1], [-0.1, 0.72, -0.08, 0.9], [0.11, 0.72, -0.08, 0.9]]) {
      part(r.neck, G.sph(0.12 * s, 12, 10), S.fur, { pos: [x, y, z], line: L });
    }
    for (const sx of [-1, 1]) part(r.neck, G.sph(0.13, 12, 10), S.fur, { pos: [0.43 * sx, 0.14, 0.2], line: L });
    // floppy ears (they swing as the dog moves)
    r.flops = [-1, 1].map((sx) => {
      const g = k.group(r.neck, [0.5 * sx, 0.5, 0.08], [0, 0, 0.12 * sx]);
      part(g, G.sph(0.17, 14, 10), S.dark, { pos: [0, -0.24, 0], scale: [0.72, 1.45, 0.45], line: L });
      for (const [y, s] of [[-0.1, 0.09], [-0.27, 0.1], [-0.42, 0.085]]) part(g, G.sph(s, 10, 8), S.dark, { pos: [0.02 * sx, y, 0.04], line: L });
      g.userData.sx = sx;
      return g;
    });
    // muzzle, open mouth, tongue, wide black nose
    part(r.neck, G.sph(0.22, 16, 12), S.belly, { pos: [0, 0.15, 0.36], scale: [1.15, 0.78, 0.85], line: L });
    part(r.neck, G.sph(0.075, 10, 8), L, { pos: [0, 0.06, 0.52], scale: [1.4, 0.75, 0.4], basic: true });
    r.tongue = k.group(r.neck, [0.02, 0.06, 0.53], [0.25, 0, 0]);
    part(r.tongue, G.sph(0.07, 12, 10), PINK, { pos: [0, -0.06, 0], scale: [0.9, 1.25, 0.38], line: L, lw: 0.0017 });
    part(r.tongue, G.cap(0.007, 0.06), '#c95a72', { pos: [0, -0.05, 0.028], basic: true });
    part(r.neck, G.sph(0.075, 12, 10), '#24182c', { pos: [0, 0.23, 0.55], scale: [1.75, 1, 0.9], line: L, lw: 0.0015 });
    part(r.neck, G.sph(0.022, 6, 5), '#ffffff', { pos: [-0.05, 0.26, 0.61], scale: [1.4, 0.8, 0.6], basic: true });
    roundEyes(k, r, { x: 0.19, y: 0.38, z: 0.42, size: 0.75 });
    // round glasses
    for (const sx of [-1, 1]) {
      part(r.neck, new THREE.TorusGeometry(0.105, 0.016, 6, 22), L, { pos: [0.19 * sx, 0.38, 0.47], rot: [0, 0.36 * sx, 0], basic: true });
    }
    part(r.neck, G.cap(0.014, 0.06), L, { pos: [0, 0.4, 0.5], rot: [0, 0, Math.PI / 2], basic: true });
    blush(k, r, PINK, 0.2);
    // the costume: a headband over the curls with pastel cat ears
    part(r.head, new THREE.TorusGeometry(0.53, 0.04, 8, 30, Math.PI), '#5a3d6b', { pos: [0, 0, -0.05], rot: [-0.25, 0, 0], line: L, lw: 0.0015 });
    r.ears = [-1, 1].map((sx) => {
      const base = earBase(k, r, sx, [0.29 * sx, 0.73, -0.06], -0.32 * sx);
      part(base, G.cone(0.15, 0.34, 4), S.costume, { pos: [0, 0.16, 0], rot: [0, Math.PI / 4, 0], scale: [1, 1, 0.55], line: L });
      part(base, G.cone(0.085, 0.2, 4), S.costumeIn, { pos: [0, 0.13, 0.045], rot: [0, Math.PI / 4, 0], scale: [1, 1, 0.3] });
      return base;
    });
    return r;
  },
};
