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
    // Take: the door opens (and no extra click)
    await page.evaluate(() => { S.slots.push({ cat: null }); S.queue.forEach(q => { q.dog = false; }); _sounds.length = 0; selClient = S.queue[0].id; if (stacked.matches) $('side').dataset.tab = 'door'; doorPage = true; lastKey = ''; render(); }); await page.waitForTimeout(300);
    const before = await page.evaluate(() => S.slots.filter(s => s.cat).length);
    await page.evaluate(() => { _sounds.length = 0; document.querySelector('button[data-act=accept]').click(); });
    const take = await page.evaluate(n => ({ s: _sounds.join(','), took: S.slots.filter(s => s.cat).length === n + 1 }), before);
    ok(take.took && take.s === 'door', `Take lets a cat in and plays the door: "${take.s}"`);
    // sweeping a litter pile on the floor: the broom (and no extra click)
    await page.evaluate(() => { S.event = { type: 'litter', spots: [{ x: 40, y: 40 }, { x: 60, y: 45 }] }; lastKey = ''; render(); }); await page.waitForTimeout(300);
    const sw = await page.evaluate(() => { _sounds.length = 0; const b = document.querySelector('button[data-act=sweep]'); if (!b) return 'no pile button'; b.click(); return _sounds.join(',') + (S.event && S.event.spots.length === 1 ? '' : ' (pile not swept)'); });
    ok(sw === 'sweep', `tapping a litter pile sweeps it with the broom sound: "${sw}"`);
    // Lift the lid: its own sound (and no extra click)
    await page.evaluate(() => { const c = S.slots[1].cat; c.blocked = true; selCat = c.id; view = 'cat'; $('side').dataset.tab = 'cats'; doorPage = false; lastKey = ''; render(); }); await page.waitForTimeout(300);
    const lid = await page.evaluate(() => { _sounds.length = 0; const b = document.querySelector('button[data-act=lid]'); if (!b) return 'no lid button'; b.click(); return _sounds.join(',') + (S.slots[1].cat.blocked ? ' (still blocked)' : ''); });
    ok(lid === 'lid', `Lift the lid plays the lid sound: "${lid}"`);
    // a new stall opens: only the toilet flush
    const st = await page.evaluate(() => { _sounds.length = 0; S.slots.push({ cat: null }); newStall(); return _sounds.join(','); });
    ok(st === 'flush', `a new stall opens with just the toilet flush: "${st}"`);
    const cat = await page.evaluate(() => { _sounds.length = 0; const w = [...walkers.values()][0]; w.el.click(); return _sounds.join(','); });
    ok(!/click/.test(cat), `tapping a cat on the floor: no click ("${cat}")`);
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
