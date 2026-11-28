// tutorial: cards on a new game, highlight the right things on every layout, Advance step, practice cards, skip, old saves
const { open, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const SIZES = { desk: 'desk', big: 'big', phone: 'phone', fold: { width: 750, height: 730 }, cover: { width: 411, height: 860 }, slim: { width: 280, height: 653 }, foldport: { width: 820, height: 1180 },
  book: { width: 1114, height: 720, hinge: { orientation: 'vertical', offset: 540, maskLength: 34 } }, tabletop: { width: 1104, height: 884, hinge: { orientation: 'horizontal', offset: 442, maskLength: 0 } } };
const card = page => page.evaluate(() => { const el = $('tut'), c = el && el.querySelector('.tutcard'); if (!el || el.hidden) return null;
  const r = c.getBoundingClientRect(), s = el.querySelector('.tutspot').getBoundingClientRect();
  return { key: tutCur && tutCur.key, step: S.tut.step, title: c.querySelector('.tuttitle').textContent, at: tutCur && tutCur.d.at || null, spot: !el.classList.contains('nospot'),
    inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, overSpot: !el.classList.contains('nospot') && r.left < s.right - 4 && r.right > s.left + 4 && r.top < s.bottom - 4 && r.bottom > s.top + 4,
    fits: c.scrollHeight <= c.clientHeight + 1, hour: S.hour }; });
(async () => {
  const only = process.argv[2];
  for (const size of Object.keys(SIZES).filter(s => !only || s === only)) {
    console.log('== tutorial at', size);
    const { browser, page, errors } = await open(SIZES[size], { tutorial: true });
    const hinge = SIZES[size].hinge; let cdp = null;
    if (hinge) { cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setDeviceMetricsOverride', { width: SIZES[size].width, height: SIZES[size].height, deviceScaleFactor: 1, mobile: true, displayFeature: hinge }); await page.waitForTimeout(400); await page.evaluate(() => tutShow('step')); }
    const shoot = async path => { if (!cdp) return page.screenshot({ path }); const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); require('fs').writeFileSync(path, Buffer.from(r.data, 'base64')); };
    await page.evaluate(() => { CFG.secPerHour = 1; });
    let c = await card(page);
    ok(c && c.key === 'step' && c.step === 0 && !c.spot, `a new game opens with the welcome card: "${c && c.title}"`);
    const h0 = await page.evaluate(() => S.hour); await page.waitForTimeout(2600);
    ok(await page.evaluate(() => S.hour) === h0, 'the clock waits while a card is up');
    let n = 0, bad = [];
    while (n++ < 20) {
      c = await card(page); if (!c) break;
      if (c.at && !c.spot) bad.push(`card ${c.step + 1} found nothing to point at (${c.at})`);
      if (!c.inside) bad.push(`card ${c.step + 1} goes off screen`);
      if (!c.fits) bad.push(`card ${c.step + 1} text doesn't fit`);
      if (c.overSpot && !['portrait', 'stall', 'shop'].includes(c.at)) bad.push(`card ${c.step + 1} covers what it points at (${c.at})`);
      const a = await audit(page); if (a.some(x => /PAGE SCROLL/.test(x))) bad.push(`card ${c.step + 1}: page scrolls`);
      await shoot(`${OUT}/tut-${size}-${String(c.step + 1).padStart(2, '0')}.png`);
      if (hinge) { const x = await page.evaluate(h => { const r = document.querySelector('.tutcard').getBoundingClientRect(); return h.orientation === 'vertical' ? r.left < h.offset + h.maskLength && r.right > h.offset : r.top < h.offset + h.maskLength && r.bottom > h.offset; }, hinge); if (x) bad.push(`card ${c.step + 1} sits across the hinge`); }
      const wait = await page.evaluate(() => !!tutCur.d.wait);
      if (wait) {
        const r = await page.evaluate(() => { const b = tutFind(TUT_AT.advance); return !!b && !document.querySelector('#tut .tutnext'); });
        ok(r, 'the Advance card has no Next button and points at Advance');
        await page.click('#catdetail .actions .advance'); await page.waitForTimeout(400);
        ok(!(await card(page)), 'the card steps aside while the cat reacts');
        await page.waitForTimeout(2000);
        const rc = await card(page); ok(rc && /worked|Not ready/.test(rc.title), `pressing Advance moves on to the result: "${rc && rc.title}"`);
        continue;
      }
      await page.click('#tut .tutnext'); await page.waitForTimeout(900);
    }
    ok(!bad.length, 'every card points at its thing, stays on screen, fits, no page scroll' + (bad.length ? ': ' + bad.join('; ') : ''));
    ok(await page.evaluate(() => S.tut.step === TUTORIAL.steps.length && !S.tut.done && $('tut').hidden), `all ${await page.evaluate(() => TUTORIAL.steps.length)} cards shown, then practice`);
    if (size === 'desk' || size === 'phone' || size === 'fold') {
      // a dirty litter during practice gets its card, pointing at the sponge
      await page.evaluate(() => { S.slots[0].uses = 2; lastKey = ''; render(); });
      await page.waitForTimeout(900); c = await card(page);
      ok(c && c.key === 'dirty' && c.spot, `dirty litter card points at the sponge: "${c && c.title}"`);
      await page.screenshot({ path: `${OUT}/tut-${size}-dirty.png` });
      await page.click('#tut .tutnext'); await page.waitForTimeout(300);
      // first graduate
      await page.evaluate(() => { const i = S.slots.findIndex(s => s.cat && s.cat.name === 'Corner'); S.slots[i].cat.stage = 6; S.slots[i].cat.comfort = 100; CFG.maxOdds = 1; selCat = S.slots[i].cat.id; lastKey = ''; render(); });
      if (size === 'phone') await page.evaluate(() => { $('side').dataset.tab = 'cats'; });
      await page.click('#catdetail .actions .advance');
      await page.waitForTimeout(9000); c = await card(page);
      ok(c && c.key === 'grad' && /Corner made it/.test(await page.evaluate(() => document.querySelector('.tutcard p').textContent)), `after the ceremony: "${c && c.title}" names Corner`);
      await page.screenshot({ path: `${OUT}/tut-${size}-grad.png` });
      await page.click('#tut .tutnext'); await page.waitForTimeout(300);
      await page.evaluate(() => { const i = S.slots.findIndex(s => s.cat && s.cat.name === 'Panela'); S.slots[i].cat.stage = 6; S.slots[i].cat.comfort = 100; selCat = S.slots[i].cat.id; lastKey = ''; render(); });
      await page.click('#catdetail .actions .advance');
      await page.waitForTimeout(12000); c = await card(page);
      ok(c && c.key === 'done' && !(await page.evaluate(() => !!document.querySelector('#tut .tutskip'))), `both graduated: "${c && c.title}" (no Skip on the last card)`);
      await page.screenshot({ path: `${OUT}/tut-${size}-done.png` });
      await page.click('#tut .tutnext'); await page.waitForTimeout(300);
      ok(await page.evaluate(() => S.tut.done && $('tut').hidden && JSON.parse(localStorage.getItem(KEY)).tut.done), 'tutorial over and saved as done');
    }
    if (size === 'desk') {
      // skip from any card; reset brings it back; an old save never gets it
      await page.evaluate(() => { localStorage.clear(); }); await page.reload(); await page.waitForTimeout(700);
      await page.click('#tut .tutnext'); await page.waitForTimeout(200); await page.click('#tut .tutnext'); await page.waitForTimeout(200);
      await page.reload(); await page.waitForTimeout(700); c = await card(page);
      ok(c && c.step === 2, 'a reload picks up at the same card');
      await page.click('#tut .tutskip'); await page.waitForTimeout(300);
      ok(await page.evaluate(() => S.tut.done && $('tut').hidden), 'Skip tutorial ends it');
      await page.reload(); await page.waitForTimeout(700);
      ok(!(await card(page)), 'and it stays skipped after a reload');
      const h = await page.evaluate(() => S.hour); await page.waitForTimeout(2300);
      ok(await page.evaluate(() => S.hour) !== h, 'the clock runs again');
      await page.evaluate(() => { const s = JSON.parse(localStorage.getItem(KEY)); delete s.tut; localStorage.setItem(KEY, JSON.stringify(s)); }); await page.reload(); await page.waitForTimeout(700);
      ok(!(await card(page)) && await page.evaluate(() => S.tut.done), 'a save from before the tutorial gets no tutorial');
      await page.click('.resetbtn'); await page.click('.resetbtn'); await page.waitForTimeout(700); c = await card(page);
      ok(c && c.step === 0, 'Reset game starts the tutorial again');
    }
    ok(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
    await browser.close();
  }
})();
