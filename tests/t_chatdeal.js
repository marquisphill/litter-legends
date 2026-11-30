// a client still outside: Take and Cancel contract from their chat
const { open, audit, setup, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const size of ['desk', 'phone', { width: 750, height: 730 }, { width: 280, height: 653 }]) {
    console.log('== chat deal at', JSON.stringify(size));
    const { browser, page, errors } = await open(size);
    await setup(page); // two cats in, one free stall
    const openLine = async k => { await page.evaluate(k => { const o = S.queue[k]; lineChat = o.id; selClient = o.id; $('side').dataset.tab = 'cats'; lastKey = ''; render(); }, k); await page.waitForTimeout(400); };
    await openLine(1);
    const vis = sel => page.evaluate(sel => [...document.querySelectorAll(sel)].filter(b => b.getBoundingClientRect().width > 0 && b.closest('.phoneframe')).map(b => b.textContent.trim()), sel);
    let t = await vis('.chatdeal .take'), p = await vis('.chatdeal .pass');
    ok(t.length === 1 && p.length === 1, `in their chat: "${t[0]}" and "${p[0]}"`);
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    await page.screenshot({ path: `${OUT}/chatdeal-${typeof size === 'string' ? size : size.width}.png` });
    const id = await page.evaluate(() => S.queue[1].id);
    await page.evaluate(() => [...document.querySelectorAll('.chatdeal .take')].find(b => b.getBoundingClientRect().width > 0).click());
    await page.waitForTimeout(600);
    const a = await page.evaluate(id => { const c = S.slots.map(s => s.cat).find(x => x && x.id !== id && x.name); const en = S.slots.map(s => s.cat).filter(Boolean); return { n: en.length, inQueue: S.queue.some(q => q.id === id), view, sel: selCat, line: lineChat, chatFor: (document.querySelector('.phoneframe .chatwho b') || {}).textContent, deal: !!document.querySelector('.phoneframe .chatdeal'), sheet: !$('chatsheet').hidden, phone: stacked.matches }; }, id);
    await page.waitForTimeout(400); const cl = await page.evaluate(() => ({ view, line: lineChat, sheet: !$('chatsheet').hidden }));
    ok(a.n === 3 && !a.inQueue && cl.view === 'cat' && !cl.line && !cl.sheet && a.sel !== null, `Take: the cat checks in and the chat closes (view ${cl.view}, sheet open ${cl.sheet})`);
    // academy now full: no Take, still Cancel contract
    await page.evaluate(() => { if (stacked.matches || demoL()) closeChat(); }); await page.waitForTimeout(300);
    await openLine(0);
    t = await vis('.chatdeal .take'); p = await vis('.chatdeal .pass');
    ok(!t.length && p.length === 1, 'academy full: no Take button, Cancel contract is still there');
    const id0 = await page.evaluate(() => S.queue[0].id);
    await page.evaluate(() => [...document.querySelectorAll('.chatdeal .pass')].find(b => b.getBoundingClientRect().width > 0).click());
    await page.waitForTimeout(500);
    const c = await page.evaluate(id0 => ({ gone: !S.queue.some(q => q.id === id0), line: lineChat, q: S.queue.length, sheet: !$('chatsheet').hidden }), id0);
    ok(c.gone && !c.line && c.q === 3 && !c.sheet, 'Cancel contract: that client leaves the line (someone new arrives) and the chat closes');
    // an enrolled cat's chat has neither
    await page.evaluate(() => { selCat = S.slots[0].cat.id; lineChat = null; lastKey = ''; render(); showView('chat', false); }); await page.waitForTimeout(400);
    ok(!(await page.evaluate(() => !!document.querySelector('.phoneframe .chatdeal'))), 'an enrolled cat\'s chat has no Take / Cancel contract');
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
