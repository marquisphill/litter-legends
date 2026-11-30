const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const sz of ['phone', { width: 412, height: 915 }, { width: 344, height: 882 }, { width: 280, height: 653 }]) {
    const tag = typeof sz === 'string' ? sz : sz.width; console.log('== phone', tag);
    const { browser, page, errors } = await open(sz, { dsf: tag === 'phone' ? 2 : 1 });
    await setup(page);
    await page.evaluate(() => { $('side').dataset.tab = 'cats'; lastKey = ''; render(); });
    const pill = await page.evaluate(() => { const svg = document.querySelector('.stackmain .portrait .walker svg').getBoundingClientRect(); const hits = [...document.querySelectorAll('.stackmain .ptags > *')].filter(e => { const r = e.getBoundingClientRect(); return r.left < svg.right - 4 && r.right > svg.left + 4 && r.top < svg.bottom - 4 && r.bottom > svg.top + 4; }).map(e => e.textContent.trim());
      return { hits, n: document.querySelectorAll('.stackmain .ptags > *').length }; });
    ok(!pill.hits.length, `profile: cat on the left, ${pill.n} pills down the right, none over the cat ${pill.hits.join(',')}`);
    await page.screenshot({ path: `${OUT}/door-${tag}-profile.png` });
    await page.click('.tabs [data-t=door]'); await page.waitForTimeout(250);
    const d = await page.evaluate(() => ({ cards: document.querySelectorAll('.doorstack .door').length, q: S.queue.length, takes: document.querySelectorAll('.doorstack .take').length }));
    ok(d.cards === d.q && d.takes === d.q, `Door tab: all ${d.cards} waiting clients stacked, each with Take / 💬 / ✕`);
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    await page.screenshot({ path: `${OUT}/door-${tag}.png` });
    const id = await page.evaluate(() => S.queue[2].id); await page.click(`.doorstack .take[data-id="${id}"]`); await page.waitForTimeout(300);
    ok(await page.evaluate(id => S.slots.some(s => s.cat && s.cat.name) && !S.queue.some(q => q.id === id), id), 'Take on the third card checks that cat in');
    ok(!errors.filter(x => !/404/.test(x)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // the unfolded fold uses the phone layout now (Phill 2026-11-30): Contracts opens the door sheet
  for (const sz of [{ width: 750, height: 730 }, { width: 832, height: 650 }, { width: 884, height: 1104 }]) {
    console.log('== unfolded', sz.width + 'x' + sz.height);
    const { browser, page, errors } = await open(sz);
    await setup(page);
    await page.click('.tabs [data-t=door]'); await page.waitForTimeout(300);
    const pg = await page.evaluate(() => { const sh = document.querySelector('[data-p=door]'), r = sh.getBoundingClientRect(); return { cards: sh.querySelectorAll('.door').length, open: r.height > 60 && r.bottom <= innerHeight + 1 }; });
    ok(pg.cards === 3 && pg.open, 'Contracts opens the door sheet: 3 clients');
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    await page.screenshot({ path: `${OUT}/door-fold-${sz.width}.png` });
    ok(!errors.filter(x => !/404/.test(x)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
