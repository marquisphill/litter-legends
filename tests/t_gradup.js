// graduation phases: 1 = in the profile and on the floor; 2 = a second graduate soon after (own sound); 3 = a third soon after: full-screen Friends Forever card
const { open, setup, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const SIZES = [['phone', 'phone'], ['zfold7-inner', { width: 750, height: 730 }], ['zfold7-cover', { width: 411, height: 860 }], ['fold1-cover', { width: 280, height: 653 }], ['desk', 'desk'], ['big', 'big'],
  ['fold-book', { width: 884, height: 1104 }, { orientation: 'vertical', offset: 442, maskLength: 0 }], ['fold-tabletop', { width: 1104, height: 884 }, { orientation: 'horizontal', offset: 442, maskLength: 0 }]];
const pick = process.argv[2] ? process.argv[2].split(',') : null;
// graduate the cat in slot i (sets it ready, presses Advance)
const grad = (page, i) => page.evaluate(i => { const c = S.slots[i].cat; c.stage = 6; c.comfort = 100; c.fee = 100; c.due = S.day + 10; selCat = c.id; $('side').dataset.tab = 'cats'; lastKey = ''; render(); Math.random = () => 0; _sounds.length = 0;
  document.querySelector(`.advance[data-act="adv"][data-i="${i}"]`).click(); return c.name; }, i);
const info = page => page.evaluate(() => { const b = document.querySelector('.gradup'), se = document.scrollingElement;
  const kids = b ? [...b.querySelectorAll('.gradcat,.gradtitle,.gradnames,.celebx')].map(e => e.getBoundingClientRect()) : [];
  const m = b && b.querySelector('.gradmain').getBoundingClientRect();
  return { on: !!b, cats: b ? b.querySelectorAll('.gradcat svg').length : 0, txt: b && b.textContent.replace(/\s+/g, ' ').trim(), snd: _sounds.join(),
    inside: kids.every(k => k.left >= 0 && k.top >= 0 && k.right <= innerWidth && k.bottom <= innerHeight), scroll: se.scrollHeight > innerHeight + 1 || se.scrollWidth > innerWidth + 1,
    cx: m && m.left + m.width / 2, cy: m && m.top + m.height / 2, rays: !!document.querySelector('.portrait .rays, #fx .rays') }; });
(async () => {
  for (const [tag, size, hinge] of SIZES.filter(s => !pick || pick.includes(s[0]))) {
    console.log('== graduation phases at', tag);
    const { browser, page, errors } = await open(size);
    let cdp = null;
    if (hinge) { cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: true, displayFeature: hinge }); await page.waitForTimeout(300); }
    await setup(page, { third: true });
    await page.evaluate(() => { SOUNDS.graduate2 = SOUNDS.graduate; SOUNDS.graduate3 = SOUNDS.graduate; }); // pretend Phill's files are in
    const names = [];
    names.push(await grad(page, 0)); await page.waitForTimeout(600);
    let r = await info(page);
    ok(!r.on && r.rays && r.snd === 'graduate', `phase 1: in the profile and on the floor, rays, no full screen (${r.snd})`);
    if (tag === 'phone') await page.screenshot({ path: `${OUT}/gradphase1-${tag}.png` });
    await page.waitForTimeout(4600);
    names.push(await grad(page, 1)); await page.waitForTimeout(600);
    r = await info(page);
    ok(!r.on && r.snd === 'graduate2', `phase 2 (second graduate within the window): own sound, still no full screen (${r.snd})`);
    await page.waitForTimeout(4600);
    names.push(await grad(page, 2)); await page.waitForTimeout(1500);
    r = await info(page);
    ok(r.on && r.cats === 3 && /Friends Forever/.test(r.txt) && names.every(n => r.txt.includes(n)), `phase 3: full-screen card with all three cats: ${r.txt}`);
    ok(r.snd === 'graduate3' && await page.evaluate(() => busyMoment()), 'phase 3 sound; client texts hold off');
    ok(r.inside && !r.scroll, 'nothing cut off, no page scroll');
    if (hinge) { const shot = await cdp.send('Page.captureScreenshot'); require('fs').writeFileSync(`${OUT}/gradtrio-${tag}.png`, Buffer.from(shot.data, 'base64'));
      ok(hinge.orientation === 'vertical' ? r.cx < hinge.offset : r.cy < hinge.offset, 'card sits on one screen, off the hinge'); }
    else await page.screenshot({ path: `${OUT}/gradtrio-${tag}.png` });
    if (tag === 'phone') {
      for (let k = 0; k < 3; k++) await page.mouse.click(195, 420);
      await page.waitForTimeout(300);
      ok(await page.evaluate(() => !!document.querySelector('.gradup:not(.out)')), 'tap runway: the first taps do nothing');
      await page.mouse.click(195, 420); await page.waitForTimeout(500);
      ok(await page.evaluate(() => !document.querySelector('.gradup')), 'then a tap closes it');
    } else {
      await page.waitForTimeout(5000);
      ok(await page.evaluate(() => !document.querySelector('.gradup')), 'it closes on its own as the sparkle flies');
    }
    await page.waitForTimeout(5500);
    ok(await page.evaluate(() => S.grads.length === 3 && !celebrating.size), 'all three graduations counted and finished');
    if (tag === 'phone') {
      // too far apart: back to phase 1
      await page.evaluate(() => { gradChain = [{ c: { name: 'x' }, t: gameHours() - GRAD_COMBO.withinHours - 1, practice: false }]; const c = newCat(STARTERS[0], false); c.tutorial = false; S.slots[0].cat = c; });
      await grad(page, 0); await page.waitForTimeout(400);
      ok(await page.evaluate(() => S.slots[0].cat.gradPhase === 1 && _sounds[0] === 'graduate'), 'a graduate more than a game day after the last one is phase 1 again');
      await page.waitForTimeout(5000);
      // without Phill's files, phases 2 and 3 play the regular sound
      await page.evaluate(() => { delete SOUNDS.graduate2; delete SOUNDS.graduate3; gradChain = [{ c: { name: 'x' }, t: gameHours(), practice: false }]; const c = newCat(STARTERS[0], false); S.slots[1].cat = c; });
      await grad(page, 1); await page.waitForTimeout(400);
      ok(await page.evaluate(() => S.slots[1].cat.gradPhase === 2 && _sounds[0] === 'graduate'), 'no phase 2 file yet: the regular graduation sound plays');
    }
    ok(!errors.length, 'no errors ' + errors.join(' | '));
    await browser.close();
  }
  // Corner & Panela back to back: phase 2, never phase 3
  {
    console.log('== practice cats');
    const { browser, page, errors } = await open('phone');
    await page.evaluate(() => { SOUNDS.graduate2 = SOUNDS.graduate; SOUNDS.graduate3 = SOUNDS.graduate; gradChain = [{ c: { name: 'x', tutorial: true }, t: gameHours(), practice: true }]; });
    await grad(page, 0); await page.waitForTimeout(600);
    ok(await page.evaluate(() => _sounds[0] === 'graduate2'), 'Corner after Panela: phase 2 sound');
    await page.waitForTimeout(5000);
    const ph = await page.evaluate(() => { gradChain.push({ c: { name: 'y' }, t: gameHours(), practice: false }); return gradPhase({ name: 'z', tutorial: false }).ph; });
    ok(ph === 2, 'a practice cat in the last three keeps it at phase 2 (no Friends Forever)');
    ok(!errors.length, 'no errors ' + errors.join(' | '));
    await browser.close();
  }
})();
