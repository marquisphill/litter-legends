// the button click: plays on a button press that has no sound of its own; not on presses that already make one, not on cats
const { open, setup } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const sz of ['desk', 'phone']) {
    console.log('== button click', sz);
    const { browser, page, errors } = await open(sz);
    await setup(page); await page.waitForTimeout(400);
    const press = async sel => { await page.evaluate(() => { _sounds.length = 0; }); await page.click(sel, { force: true }); await page.waitForTimeout(200); return page.evaluate(() => _sounds.join(',')); };
    const help = await press('[data-act=modal][data-m=help]');
    ok(help === 'click', `How to play button: "${help}"`);
    await page.evaluate(() => closeModal()); await page.waitForTimeout(200);
    if (sz === 'phone') { const t = await press('.tabs [data-t=ups]'); ok(t === 'click', `Shop tab: "${t}"`); await press('.tabs [data-t=cats]'); }
    await page.evaluate(() => { $('side').dataset.tab = 'cats'; S.treats = 0; S.coins = 0; selCat = S.slots[1].cat.id; view = 'cat'; lastKey = ''; render(); }); await page.waitForTimeout(300);
    const tr = await press('.treat');
    ok(tr === 'notreats', `Give treat with nothing to pay with plays only its own sound: "${tr}"`);
    const adv = await press('.advance');
    ok(/purr|up|back/.test(adv) && !/click/.test(adv), `Advance plays only its own sound: "${adv}"`);
    const cat = await page.evaluate(() => { _sounds.length = 0; const w = [...walkers.values()][0]; w.el.click(); return _sounds.join(','); });
    ok(!/click/.test(cat), `tapping a cat on the floor: no click ("${cat}")`);
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
