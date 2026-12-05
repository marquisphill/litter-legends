// Browser check (3D, Phill 2026-12-05): on a computer, See all floats every cat's face beside the game with a tracker line to each cat.
// Run with the repo served on :8765: node tests/b3d_seefloat.js [WxH]
const { chromium } = require('playwright');
const URL = process.env.GAME_URL || 'http://localhost:8765/3d/index.html';
const size = process.argv[2] || '2536x947';
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); c ? pass++ : fail++; };
(async () => {
  const [w, h] = size.split('x').map(Number);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await b.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(URL); await page.waitForFunction(() => window.__g3d && typeof S !== 'undefined' && S && S.t3);
  await page.evaluate(() => {
    t3Skip(); if (t3Cur) t3Close();
    S.rooms = S.rooms.map(() => 3); fitRooms();
    const names = ['Mango', 'Olive', 'Kiki', 'Pepper', 'Eclair', 'Shadow', 'Sardine', 'Camembert', 'Mochi', 'Biscuit', 'Princess', 'Luna', 'Tofu'];
    for (const n of names) { const i = S.slots.findIndex((s) => !s.cat); if (i < 0) break; const c = newCat({ name: n, char: castFor('steady'), pers: 'steady' }, true); c.stage = Math.floor(Math.random() * 6); S.slots[i].cat = c; }
    lastKey = ''; render();
  });
  await page.waitForTimeout(4000);
  const n = await page.evaluate(() => S.slots.filter((s) => s.cat).length);
  ok(n > 10, n + ' cats in the academy');
  await page.click('.catface.seeall');
  await page.waitForTimeout(2500);
  ok(await page.evaluate(() => !document.getElementById('listpop') && !!document.getElementById('seefloat')), 'See all: faces float, no pop-up');
  ok(await page.evaluate(() => document.querySelectorAll('#seefloat .catface[data-id]').length) === n, 'every cat has a face');
  const r = await page.evaluate(() => { const f = document.getElementById('seefloat').getBoundingClientRect(), y = document.querySelector('.yardwrap').getBoundingClientRect(); return { fl: f.left, yr: y.right, fr: f.right, w: innerWidth, inside: document.getElementById('seefloat').classList.contains('inside') }; });
  ok(r.inside || (r.fl >= r.yr && r.fr <= r.w), 'the faces sit ' + (r.inside ? 'inside the academy\'s right edge (no room beside it)' : 'in the grass right of the game'));
  const lines = await page.evaluate(() => window.__g3dTrack.lines().length);
  const vis = await page.evaluate(() => { const g = document.querySelector('#seefloat .sfgrid').getBoundingClientRect(); return [...document.querySelectorAll('#seefloat .catface[data-id]')].filter((f) => { const r = f.getBoundingClientRect(), y = (r.top + r.bottom) / 2; return y >= g.top && y <= g.bottom; }).length; });
  ok(lines >= vis - 3, 'tracker lines: ' + lines + ' for ' + vis + ' faces in view (cats right under their face or out of the window get none)');
  await page.screenshot({ path: `/tmp/s/seefloat-${size}.png` });
  await page.click('#seefloat .catface[data-id]'); await page.waitForTimeout(3000);
  ok(await page.evaluate(() => !!document.getElementById('seefloat') && window.__g3dTrack.lines().length > 0), 'tapping a face picks the cat; faces and lines stay while following');
  await page.screenshot({ path: `/tmp/s/seefloat-follow-${size}.png` });
  await page.click('#seefloat .sfclose'); await page.waitForTimeout(800);
  ok(await page.evaluate(() => !document.getElementById('seefloat') && window.__g3dTrack.lines().length === 0), '✕ closes the faces and the lines');
  console.log(`passed ${pass} failed ${fail}`); await b.close(); process.exit(fail ? 1 : 0);
})();
