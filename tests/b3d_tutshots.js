// Browser check (3D, Phill 2026-12-05): the not-yet card on the first failed Advance, the live tutorial shots
// (first drop-off, first client, first escape), and the attendant profile. Run with the repo served on :8765.
const { chromium } = require('playwright');
const URL = process.env.GAME_URL || 'http://localhost:8765/3d/index.html';
const OUT = process.env.SHOTS || '/tmp/s';
let pass = 0, fail = 0;
const closeAll = async (page) => { for (let k = 0; k < 8 && await page.evaluate(() => !!t3Cur); k++) { console.log('    (closing the ' + await page.evaluate(() => t3Cur.key) + ' card first)'); await page.evaluate(() => t3Close()); await page.waitForTimeout(2300); } };
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); c ? pass++ : fail++; };
const size = process.argv[2] || '390x844';
(async () => {
  const [w, h] = size.split('x').map(Number);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await b.newPage({ viewport: { width: w, height: h }, hasTouch: w < 800, isMobile: w < 800 });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.addInitScript(() => { if (!sessionStorage.getItem('x')) { localStorage.clear(); sessionStorage.setItem('x', 1); } });
  await page.goto(URL); await page.waitForFunction(() => window.__g3d && typeof S !== 'undefined' && S && S.t3);
  const snap = (n) => page.screenshot({ path: `${OUT}/${size}-${n}.png` });
  // 1. the hi card, then a failed Advance on a practice cat
  await page.waitForFunction(() => t3Cur && t3Cur.key === 'hi', null, { timeout: 20000 });
  await page.evaluate(() => t3Close());
  await page.evaluate(() => { const r = Math.random; Math.random = () => 0.999; document.querySelector('#catdetail .actions .advance').click(); Math.random = r; });
  await page.waitForFunction(() => t3Cur && (t3Cur.key === 'notyet' || t3Cur.key === 'treat'), null, { timeout: 15000 }).catch(() => {});
  ok(await page.evaluate(() => t3Cur && t3Cur.key) === 'notyet', 'first failed Advance with a practice cat: the Not yet card');
  await snap('1-notyet');
  await page.evaluate(() => t3Close());
  // 2. a practice cat reaches stage 4: the drop-off person sets off, the game doesn't pause, the camera follows
  await page.evaluate(() => { const c = S.slots.find((s) => s.cat && s.cat.tutorial).cat; c.stage = 3; });
  await page.waitForFunction(() => t3Cur && t3Cur.key === 'kittens', null, { timeout: 15000 }).catch(() => {});
  ok(await page.evaluate(() => t3Cur && t3Cur.key) === 'kittens', 'drop-off: the kittens card shows as the person sets off');
  ok(await page.evaluate(() => !tutPause()), 'drop-off: the game is not paused');
  ok(await page.evaluate(() => window.__g3d.shot && window.__g3d.shot.kind === 'drop'), 'drop-off: the camera shot is on');
  await page.waitForTimeout(1500); await snap('2a-dropper-close');
  await page.waitForFunction(() => window.__g3d.shot && window.__g3d.shot.phase === 'kitten', null, { timeout: 90000 }).catch(() => {});
  ok(await page.evaluate(() => window.__g3d.shot && window.__g3d.shot.phase === 'kitten'), 'drop-off: the camera moves on to the kitten');
  await page.waitForTimeout(1000); const z0 = await page.evaluate(() => window.__g3d.yc.zoom);
  await page.waitForTimeout(3000); await snap('2b-kitten-zoomout');
  const z1 = await page.evaluate(() => window.__g3d.yc.zoom);
  ok(z1 > z0, `drop-off: zooming out as the kitten walks (${z0.toFixed(2)} → ${z1.toFixed(2)})`);
  await page.waitForFunction(() => !window.__g3d.shot, null, { timeout: 90000 }).catch(() => {});
  ok(await page.evaluate(() => !window.__g3d.shot && window.__g3d.view.mode === 'map'), 'drop-off: the shot ends once the kitten is in the pen');
  await page.waitForTimeout(3000); await snap('2c-main-view');
  ok(await page.evaluate(() => Math.abs(window.__g3d.yc.zoom - 1) < 0.05), 'drop-off: back to the main view');
  if (await page.evaluate(() => t3Cur && t3Cur.key === 'kittens')) await page.evaluate(() => t3Close());
  // 3. the first client
  await closeAll(page);
  await page.evaluate(() => { S.t3.ph = 2; t3Kept(); });
  for (let k = 0; k < 4; k++) { // a card that was already due (a practice cat looking ready) can come first
    await page.waitForFunction(() => t3Cur, null, { timeout: 8000 }).catch(() => {});
    if (await page.evaluate(() => !t3Cur || t3Cur.key === 'client')) break; console.log('    (closing the ' + await page.evaluate(() => t3Cur.key) + ' card first)'); await page.evaluate(() => t3Close());
  }
  ok(await page.evaluate(() => t3Cur && t3Cur.key) === 'client', 'first client: the client card');
  ok(await page.evaluate(() => !tutPause() && window.__g3d.shot && window.__g3d.shot.kind === 'client'), 'first client: no pause, camera on the client');
  await page.waitForTimeout(2500); await snap('3-client-close');
  await page.evaluate(() => t3Close()); await page.waitForTimeout(500);
  ok(await page.evaluate(() => !window.__g3d.shot), 'first client: closing the card hands the camera back');
  // 4. the first escape
  await page.waitForTimeout(2500);
  await closeAll(page);
  await page.evaluate(() => { const w = [...walkers.values()].find((x) => catOfW(x) && !x.mode); startEscape(w); });
  await page.waitForFunction(() => t3Cur && t3Cur.key === 'escape', null, { timeout: 15000 }).catch(() => {});
  ok(await page.evaluate(() => t3Cur && t3Cur.key) === 'escape', 'first escape: the escape card');
  ok(await page.evaluate(() => !tutPause() && window.__g3d.shot && window.__g3d.shot.kind === 'escape'), 'first escape: no pause, camera following the cat');
  await page.waitForTimeout(2000); await snap('4-escape-follow');
  await page.evaluate(() => { const c = document.querySelector('#cats .catchme[data-act=catch]'); if (c) c.click(); });
  await page.waitForTimeout(800);
  ok(await page.evaluate(() => !t3Cur && !window.__g3d.shot), 'first escape: Catch! closes the card and hands the camera back');
  // 5. an attendant: Keep, then the profile
  await page.evaluate(() => { const i = S.slots.findIndex((s) => !s.cat); const c = newCat({ name: 'Mochi', char: 'mochi', pers: 'steady' }, true); Object.assign(c, { orphan: true, coat: 'Teal', orphanAsk: true, stage: 6 }); S.slots[i >= 0 ? i : 0].cat = c; selCat = c.id; lastKey = ''; render(); });
  await page.waitForTimeout(600);
  if (await page.evaluate(() => !!t3Cur)) await page.evaluate(() => t3Close());
  await page.evaluate(() => document.querySelector('#catdetail .attkeep').click());
  await page.waitForTimeout(800);
  if (await page.evaluate(() => !!t3Cur)) await page.evaluate(() => t3Close());
  ok(await page.evaluate(() => !!document.querySelector('#catdetail .attcard') && !document.querySelector('#catdetail .attcard .advance, #catdetail .attcard .pips, #catdetail .attcard #dt')), 'Keep: the card turns into the attendant profile, no Advance / treat / progress');
  await page.evaluate(() => { const a = S.attendants[0]; a.helped = 3; a.cleaned = 5; lastKey = ''; render(); });
  await page.evaluate(() => { selAtt = null; lastKey = ''; render(); });
  await page.evaluate(() => document.querySelector('.attfloat .attbtn').click());
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => !document.getElementById('listpop') && window.__g3d.attLock === S.attendants[0].id), 'square tap: camera close-up, no pop-up list');
  const txt = await page.evaluate(() => (document.querySelector('#catdetail .attstats') || {}).textContent || '');
  ok(/3\s*cats helped/.test(txt) && /5\s*rooms cleaned/.test(txt), 'attendant stats in the panel: ' + txt.replace(/\s+/g, ' '));
  await page.waitForTimeout(2500); await snap('5-attendant');
  console.log(`passed ${pass} failed ${fail}`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
