// phones: cats stacked as cards beside the profile; Day-100 Rush; fonts
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const sz of (process.argv[2] ? process.argv[2].split(',').map(x => /x/.test(x) ? { width: +x.split('x')[0], height: +x.split('x')[1] } : x) : ['phone', { width: 412, height: 915 }, { width: 344, height: 882 }, { width: 280, height: 653 }])) {
    const tag = typeof sz === 'string' ? sz : sz.width; console.log('== cat stack', tag);
    const { browser, page, errors } = await open(sz, { dsf: tag === 'phone' ? 2 : 1 });
    await setup(page, { third: true });
    await page.evaluate(() => { $('side').dataset.tab = 'cats'; const o = S.slots[1].cat; sayOwner(o, 'Hello?', false, 'reply'); o.chat.push({ from: 'owner', text: 'Hello?' }); lastKey = ''; render(); });
    await page.waitForTimeout(300);
    const a = await page.evaluate(() => { const r = document.querySelector('.rail').getBoundingClientRect(), p = document.querySelector('.stackmain .portrait'), pr = p && p.getBoundingClientRect();
      return { cards: document.querySelectorAll('.stackcard:not(.free)').length, cats: S.slots.filter(s => s.cat).length, free: !!document.querySelector('.stackcard.free'), sel: document.querySelector('.stackcard.sel') && document.querySelector('.stackcard.sel').dataset.id === selCat,
        dot: !!document.querySelector('.stackcard .udot'), profile: !!pr, side: pr && r.right <= pr.left, railFits: document.querySelector('.rail').scrollHeight <= document.querySelector('.rail').clientHeight + 1, portrait: pr && Math.round(pr.width) + 'x' + Math.round(pr.height) }; });
    ok(a.cards === a.cats && a.profile && a.side && a.sel, `Cats tab: ${a.cards} cat cards stacked down the left, the selected cat's profile beside it (${a.portrait})${a.free ? ', free-stall card' : ''}`);
    ok(a.dot && a.railFits, `unread dot on the card that has a text; all cards fit without scrolling: ${a.railFits}`);
    console.log('   audit:', (await audit(page)).filter(x => !/Chat1|"💬 Chat\d/.test(x)).join(' | ') || 'clean');
    await page.screenshot({ path: `${OUT}/stack-${tag}.png` });
    const id = await page.evaluate(() => [...document.querySelectorAll('.stackcard:not(.free)')].find(c => !c.classList.contains('sel')).dataset.id);
    await page.click(`.stackcard[data-id="${id}"]`); await page.waitForTimeout(1500);
    const b = await page.evaluate(id => { const w = walkers.get(id), r = w.el.getBoundingClientRect(), y = yardWrap().getBoundingClientRect();
      return { sel: selCat === id && document.querySelector('.stackcard.sel').dataset.id === id, lock: camLock === id, name: document.querySelector('.pname').textContent, vis: r.left >= y.left - 2 && r.right <= y.right + 2 && r.top >= y.top - 2 && r.bottom <= y.bottom + 2 }; }, id);
    ok(b.sel && b.lock && b.vis, `tapping another card switches the profile to ${b.name.trim()} and the camera locks on it`);
    await page.screenshot({ path: `${OUT}/stack-${tag}-switch.png` });
    ok(!errors.filter(x => !/404/.test(x)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
