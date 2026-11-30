// V2 phones + fold (Phill 2026-11-30): the row under the academy — 🐱 opens floating face boxes of the other cats (fold: a row of every
// cat's face that scrolls sideways); tapping a face selects that cat and follows it; Follow / Reunite or mood / Expel sit in the row
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const fill = page => page.evaluate(() => { S.coins = 9999; while (S.slots.length < 4) S.slots.push({ cat: null });
  for (let i = 0; i < 4; i++) if (!S.slots[i].cat) { while (S.queue.length < 3) S.queue.push(newOffer()); accept(S.queue[0].id, i); } save(); lastKey = ''; render(); });
(async () => {
  for (const sz of ['phone', { width: 280, height: 653 }]) {
    const tag = typeof sz === 'string' ? sz : sz.width; console.log('== cat list', tag);
    const { browser, page, errors } = await open(sz); await setup(page); await fill(page); await page.waitForTimeout(500);
    const r = await page.evaluate(() => ({ row: !!document.querySelector('#catdetail .catrow .catsbtn'), strip: !!document.querySelector('#catdetail .contract'), n: (document.querySelector('.catsbtn b') || {}).textContent }));
    ok(r.row && !r.strip && r.n === '4', `the 🐱 button (count ${r.n}) replaces the contract strip`);
    await page.click('.catsbtn'); await page.waitForTimeout(300);
    const s = await page.evaluate(() => { const f = [...document.querySelectorAll('.catstack .catface')], y = document.querySelector('.yardwrap').getBoundingClientRect();
      return { n: f.length, sel: f.some(x => x.dataset.id === selCat), over: f.every(x => { const b = x.getBoundingClientRect(); return b.top >= y.top && b.bottom <= y.bottom + 30; }) }; });
    ok(s.n === 3 && !s.sel && s.over, `it opens ${s.n} floating faces (not the selected cat) over the academy`);
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    await page.screenshot({ path: `${OUT}/catlist-${tag}.png` });
    const id = await page.evaluate(() => document.querySelector('.catstack .catface').dataset.id);
    await page.click('.catstack .catface'); await page.waitForTimeout(300);
    const t = await page.evaluate(id => ({ sel: selCat === id, lock: camLock === id, closed: !document.querySelector('.catstack') }), id);
    ok(t.sel && t.lock && t.closed, 'tapping a face selects that cat, follows it and closes the list');
    await page.click('.catsbtn'); await page.waitForTimeout(200); await page.mouse.click(5, 5); await page.waitForTimeout(300);
    ok(await page.evaluate(() => !document.querySelector('.catstack')), 'a tap anywhere else closes it');
    ok(!errors.filter(x => !/404/.test(x)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  for (const sz of [{ width: 750, height: 730 }, { width: 653, height: 841 }]) {
    console.log('== fold row', sz.width + 'x' + sz.height);
    const { browser, page, errors } = await open(sz); await setup(page); await fill(page); await page.waitForTimeout(500);
    const r = await page.evaluate(() => ({ faces: document.querySelectorAll('.catrow.fold .catface').length, sel: !!document.querySelector('.catrow.fold .catface.sel'), btn: !!document.querySelector('.catsbtn'), scroll: getComputedStyle(document.querySelector('.catfaces')).overflowX }));
    ok(r.faces === 4 && r.sel && !r.btn && r.scroll === 'auto', 'the fold shows every cat\'s face in a row (selected one ringed), scrolling sideways');
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    await page.screenshot({ path: `${OUT}/catlist-fold-${sz.width}.png` });
    const id = await page.evaluate(() => [...document.querySelectorAll('.catrow.fold .catface')].find(f => !f.classList.contains('sel')).dataset.id);
    await page.click(`.catrow.fold .catface[data-id="${id}"]`); await page.waitForTimeout(300);
    ok(await page.evaluate(id => selCat === id, id), 'tapping a face selects that cat');
    ok(!errors.filter(x => !/404/.test(x)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
