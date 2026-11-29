// graduation fills the screen: the celebrating cat big in the middle (same tap runway and ✕ as the star card), then the sprite flies to the 🎓 stat
const { open, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const SIZES = [['phone', 'phone'], ['zfold7-inner', { width: 750, height: 730 }], ['zfold7-cover', { width: 411, height: 860 }], ['fold1-cover', { width: 280, height: 653 }], ['desk', 'desk'], ['big', 'big'],
  ['fold-book', { width: 884, height: 1104 }, { orientation: 'vertical', offset: 442, maskLength: 0 }], ['fold-tabletop', { width: 1104, height: 884 }, { orientation: 'horizontal', offset: 442, maskLength: 0 }]];
const pick = process.argv[2] ? process.argv[2].split(',') : null;
const grad = page => page.evaluate(() => { const c = S.slots[0].cat; c.stage = 6; c.comfort = 100; c.tutorial = false; c.fee = 100; c.due = S.day + 10; selCat = c.id; $('side').dataset.tab = 'cats'; lastKey = ''; render(); Math.random = () => 0; _sounds.length = 0;
  document.querySelector('.advance[data-act="adv"][data-i="0"]').click(); return c.name; });
(async () => {
  for (const [tag, size, hinge] of SIZES.filter(s => !pick || pick.includes(s[0]))) {
    console.log('== graduation at', tag);
    const { browser, page, errors } = await open(size);
    let cdp = null;
    if (hinge) { cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: true, displayFeature: hinge }); await page.waitForTimeout(300); }
    const g0 = await page.evaluate(() => S.grads.length);
    const name = await grad(page);
    await page.waitForTimeout(900);
    const r = await page.evaluate(() => { const b = document.querySelector('.gradup'), se = document.scrollingElement;
      const kids = b ? [...b.querySelectorAll('.gradcat,.gradtitle,.celebx')].map(e => e.getBoundingClientRect()) : [];
      const c = b && b.querySelector('.gradcat').getBoundingClientRect();
      return { on: !!b, txt: b && b.querySelector('.gradtitle').textContent, cat: !!(b && b.querySelector('.gradcat.celebrate svg')), snd: _sounds.join(), busy: busyMoment(),
        inside: kids.every(k => k.left >= 0 && k.top >= 0 && k.right <= innerWidth && k.bottom <= innerHeight), scroll: se.scrollHeight > innerHeight + 1 || se.scrollWidth > innerWidth + 1,
        cx: c && c.left + c.width / 2, cy: c && c.top + c.height / 2, catW: c && Math.round(c.width), profRays: !!document.querySelector('.portrait .rays'), floorRays: !!document.querySelector('#fx .rays') }; });
    ok(r.on && r.cat && r.txt.includes(name), `full-screen card with the celebrating cat (${r.catW}px wide): ${r.txt}`);
    ok(/graduate/.test(r.snd) && r.busy, 'graduation sound plays; client texts hold off (' + r.snd + ')');
    ok(r.inside && !r.scroll, 'nothing cut off, no page scroll');
    ok(!r.profRays && !r.floorRays, 'no rays in the profile or on the floor anymore');
    if (hinge) { const shot = await cdp.send('Page.captureScreenshot'); require('fs').writeFileSync(`${OUT}/gradup-${tag}.png`, Buffer.from(shot.data, 'base64'));
      ok(hinge.orientation === 'vertical' ? r.cx < hinge.offset : r.cy < hinge.offset, 'card sits on one screen, off the hinge'); }
    else await page.screenshot({ path: `${OUT}/gradup-${tag}.png` });
    await page.waitForTimeout(1600);
    ok(await page.evaluate(() => !document.querySelector('.gradup')), 'it hands off to the 🎓 stat (card gone as the sprite flies)');
    await page.waitForTimeout(2600);
    ok(await page.evaluate(g0 => S.grads.length === g0 + 1 && !celebrating.size, g0), 'graduation counted and finished');
    if (tag === 'phone') {
      // tap runway: 3 taps do nothing, the 4th (after 1 s) closes it; the ceremony still finishes
      await page.evaluate(() => { S.slots[0].cat = S.slots[0].cat || newCat(STARTERS[0], true); }); 
      const has = await page.evaluate(() => !!S.slots[1].cat); if (has) await page.evaluate(() => { S.slots[0].cat = S.slots[1].cat; S.slots[1].cat = null; });
      await grad(page); await page.waitForTimeout(400);
      for (let k = 0; k < 3; k++) await page.mouse.click(195, 420);
      await page.waitForTimeout(700);
      ok(await page.evaluate(() => !!document.querySelector('.gradup:not(.out)')), 'the first 3 taps do nothing');
      await page.mouse.click(195, 420); await page.waitForTimeout(500);
      ok(await page.evaluate(() => !document.querySelector('.gradup')), 'the next tap closes it');
      await page.waitForTimeout(4000);
      ok(await page.evaluate(() => !celebrating.size && S.grads.length >= 2), 'the graduation still finishes and counts');
    }
    ok(!errors.length, 'no errors ' + errors.join(' | '));
    await browser.close();
  }
})();
