// V2 demo layout (phones): the Cats button opens a sheet listing every cat; tapping one selects it, closes the sheet and locks the camera on it
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const sz of (process.argv[2] ? process.argv[2].split(',').map(x => /x/.test(x) ? { width: +x.split('x')[0], height: +x.split('x')[1] } : x) : ['phone', { width: 412, height: 915 }, { width: 344, height: 882 }, { width: 280, height: 653 }])) {
    const tag = typeof sz === 'string' ? sz : sz.width; console.log('== cats sheet', tag);
    const { browser, page, errors } = await open(sz, { dsf: tag === 'phone' ? 2 : 1 });
    await setup(page, { third: true });
    await page.evaluate(() => { $('side').dataset.tab = 'cats'; const o = S.slots[1].cat; sayOwner(o, 'Hello?', false, 'reply'); o.chat.push({ from: 'owner', text: 'Hello?' }); lastKey = ''; render(); });
    await page.waitForTimeout(300);
    const c0 = await page.evaluate(() => { const ct = document.querySelector('#catdetail .catrow'), p = document.querySelector('#catdetail .portrait'); return { strip: !!ct && !document.querySelector('#catdetail .contract'), profile: !!p }; });
    ok(c0.strip && c0.profile, 'the cat row (🐱 + buttons) sits over the selected cat\'s card, no contract strip (Phill 2026-11-30)');
    await page.click('.tabs [data-t=catlist]'); await page.waitForTimeout(400);
    const a = await page.evaluate(() => { const sh = document.querySelector('[data-p=catlist]'), r = sh.getBoundingClientRect();
      return { open: getComputedStyle(sh).display !== 'none' && r.height > 60, cards: sh.querySelectorAll('.stackcard').length, cats: S.slots.filter(s => s.cat).length,
        sel: (sh.querySelector('.stackcard.sel') || {}).dataset?.id === selCat, dot: !!sh.querySelector('.stackcard .udot'), fits: r.top >= 0 && r.bottom <= innerHeight + 1 }; });
    ok(a.open && a.cards === a.cats && a.sel && a.fits, `Cats opens a sheet with all ${a.cards} cats, the selected one marked`);
    ok(a.dot, 'unread dot on the cat whose owner texted');
    await page.screenshot({ path: `${OUT}/stack-${tag}.png` });
    const id = await page.evaluate(() => [...document.querySelectorAll('[data-p=catlist] .stackcard')].find(c => !c.classList.contains('sel')).dataset.id);
    await page.click(`[data-p=catlist] .stackcard[data-id="${id}"]`); await page.waitForTimeout(1500);
    const b = await page.evaluate(id => { const w = walkers.get(id), r = w.el.getBoundingClientRect(), y = yardWrap().getBoundingClientRect();
      return { sel: selCat === id, closed: $('side').dataset.tab === 'cats', lock: camLock === id, name: document.querySelector('.pname').textContent, vis: r.left >= y.left - 2 && r.right <= y.right + 2 && r.top >= y.top - 2 && r.bottom <= y.bottom + 2 }; }, id);
    ok(b.sel && b.closed && b.lock && b.vis, `tapping a cat selects ${b.name.trim()}, closes the sheet and the camera locks on it`);
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    await page.screenshot({ path: `${OUT}/stack-${tag}-switch.png` });
    ok(!errors.filter(x => !/404/.test(x)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
