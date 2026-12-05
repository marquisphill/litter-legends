// Browser check (3D, Phill 2026-12-05): when the cat or attendant the camera is on is gone, the camera goes back to the wide view.
// Run with the repo served on :8765: node tests/b3d_widelock.js
const { chromium } = require('playwright');
const URL = process.env.GAME_URL || 'http://localhost:8765/3d/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); c ? pass++ : fail++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(URL); await page.waitForFunction(() => window.__g3d && typeof S !== 'undefined' && S && S.t3);
  await page.evaluate(() => { t3Skip(); if (t3Cur) t3Close(); });
  const zoom = () => page.evaluate(() => window.__g3d.yc.zoom);
  const cats = await page.evaluate(() => S.slots.filter((s) => s.cat).map((s) => s.cat.id));
  // Follow a cat, then let go on purpose: the camera stays where it is
  await page.evaluate((id) => setCamLock(id), cats[0]); await page.waitForTimeout(5000);
  const zf = await zoom(); await page.evaluate(() => setCamLock(null)); await page.waitForTimeout(2500);
  ok(Math.abs(await zoom() - zf) < 0.05, 'letting go of Follow keeps the camera where it is');
  // Follow a cat, then it leaves: wide view
  await page.evaluate((id) => setCamLock(id), cats[0]); await page.waitForTimeout(4000);
  ok(await zoom() < 0.8, 'following: zoomed in (' + (await zoom()).toFixed(2) + ')');
  await page.evaluate((id) => { const sl = S.slots.find((s) => s.cat && s.cat.id === id); sl.cat = null; lastKey = ''; render(); }, cats[0]);
  await page.waitForTimeout(4000);
  ok(Math.abs(await zoom() - 1) < 0.05 && await page.evaluate(() => window.__g3dTrack.viewCam), 'the followed cat leaves: back to the wide view (' + (await zoom()).toFixed(2) + ')');
  // profile close-up on the other cat, then it graduates
  await page.evaluate((id) => { selCat = id; lastKey = ''; render(); document.querySelector('.portrait').click(); }, cats[1]); await page.waitForTimeout(4000);
  ok(await zoom() < 0.8, 'close-up: zoomed in');
  await page.evaluate((id) => { S.slots.find((s) => s.cat && s.cat.id === id).cat.graduating = true; lastKey = ''; render(); }, cats[1]);
  await page.waitForTimeout(4000);
  ok(Math.abs(await zoom() - 1) < 0.05, 'the close-up cat graduates: back to the wide view (' + (await zoom()).toFixed(2) + ')');
  console.log(`passed ${pass} failed ${fail}`); await b.close(); process.exit(fail ? 1 : 0);
})();
