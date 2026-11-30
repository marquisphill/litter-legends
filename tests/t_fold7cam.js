const { open, setup, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => { for (const sz of [{ width: 750, height: 730 }, { width: 832, height: 650 }]) {
  console.log('== Z Fold 7 camera', JSON.stringify(sz));
  const { browser, page, errors } = await open(sz);
  await setup(page);
  await page.evaluate(() => showView('chat', false)); await page.waitForTimeout(300);
  const inl = await page.evaluate(() => { const p = document.querySelector('.catpane').getBoundingClientRect(); return { sheet: !$('chatsheet').hidden, right: p.left > innerWidth * .4, tall: p.height > innerHeight * .85 }; });
  ok(inl.sheet, 'chat opens as a sheet (the fold uses the phone layout, Phill 2026-11-30)');
  await page.evaluate(() => { const o = S.slots.find(s => s.cat && !s.cat.tutorial).cat; lineChat = null; selCat = o.id; }); await page.click('#chatsheet button.chatav').catch(() => page.click('button.chatav')); await page.waitForTimeout(1800);
  const a = await page.evaluate(() => { const w = walkers.get(camLock), r = w.el.getBoundingClientRect(), y = yardWrap().getBoundingClientRect(); return { lock: !!camLock, z: cam.z, vis: r.left >= y.left - 2 && r.right <= y.right + 2 && r.top >= y.top - 2 && r.bottom <= y.bottom + 2, tag: !$('camtag').hidden, tagIn: (() => { const t = $('camtag').getBoundingClientRect(); return t.left >= y.left && t.top >= y.top && t.right <= y.right; })() }; });
  ok(a.lock && a.z === 1 && a.vis && a.tag && a.tagIn, 'tapping the cat in the chat locks on: the swipeable academy pans to it, 🎯 tag pinned in view');
  await page.screenshot({ path: `${OUT}/zfold7-cam-${sz.width}.png` });
  ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
  await browser.close(); } })();
