// Browser check (3D, Phill 2026-12-05): the first dirty room opens that room's view with its Clean room button while the tip is up;
// closing the tip brings the map back in the wide view. Also: in the tutorial's phase 2 it waits for the kitten drop-off shot.
// Run with the repo served on :8765: node tests/b3d_dirtyview.js [WxH]
const { chromium } = require('playwright');
const URL = process.env.GAME_URL || 'http://localhost:8765/3d/index.html';
const size = process.argv[2] || '390x844';
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); c ? pass++ : fail++; };
(async () => {
  const [w, h] = size.split('x').map(Number);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await b.newPage({ viewport: { width: w, height: h }, hasTouch: w < 800, isMobile: w < 800 });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(URL); await page.waitForFunction(() => window.__g3d && typeof S !== 'undefined' && S && S.t3);
  await page.waitForFunction(() => t3Cur && t3Cur.key === 'hi', null, { timeout: 20000 }); await page.evaluate(() => t3Close());
  // phase 2: a practice cat reaches stage 4 → kittens (live shot) and the practice rooms get dirty
  await page.evaluate(() => { S.slots.find((s) => s.cat && s.cat.tutorial).cat.stage = 3; });
  await page.waitForFunction(() => t3Cur && t3Cur.key === 'kittens', null, { timeout: 15000 }).catch(() => {});
  ok(await page.evaluate(() => t3Cur && t3Cur.key === 'kittens' && (S.roomDirty || []).some(Boolean)), 'phase 2: kittens card first, rooms are dirty');
  await page.evaluate(() => t3Close()); await page.waitForTimeout(3000);
  ok(await page.evaluate(() => !t3Cur && !!window.__g3d.shot), 'the dirty card waits while the kitten shot runs');
  await page.waitForFunction(() => t3Cur && t3Cur.key === 'dirty', null, { timeout: 120000 }).catch(() => {});
  ok(await page.evaluate(() => t3Cur && t3Cur.key === 'dirty' && !window.__g3d.shot), 'after the shot: the Messy rooms card');
  await page.waitForTimeout(1200);
  const st = await page.evaluate(() => ({ mode: window.__g3d.view.mode, stage: window.__g3d.view.stage, dirty: S.roomDirty.findIndex(Boolean), btn: !!tutFind(T3_AT.clean) && tutFind(T3_AT.clean).classList.contains('inroom') }));
  ok(st.mode === 'room' && st.stage === st.dirty, `the view is inside the messy room (Room ${st.stage + 1})`);
  ok(st.btn, 'the card points at the room\'s Clean room button');
  await page.screenshot({ path: `/tmp/s/dirty-${size}.png` });
  await page.evaluate(() => tutFind(T3_AT.clean).click()); await page.waitForTimeout(3500);
  console.log('    ', await page.evaluate(() => JSON.stringify({ cur: t3Cur && t3Cur.key, mode: window.__g3d.view.mode, zoom: window.__g3d.yc.zoom, dirty: S.roomDirty })));
  ok(await page.evaluate(() => !(t3Cur && t3Cur.key === 'dirty') && window.__g3d.view.mode === 'map' && Math.abs(window.__g3d.yc.zoom - 1) < 0.05), 'cleaning closes the card; back to the map, wide view');
  console.log(`passed ${pass} failed ${fail}`); await b.close(); process.exit(fail ? 1 : 0);
})();
