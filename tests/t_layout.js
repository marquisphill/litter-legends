// layout sweep: every panel state at every size, with the overlap audit
const { open, audit, setup, OUT } = require('./lib');
(async () => {
  const sizes = process.argv[2] ? process.argv[2].split(',').map(x => /^\d+x\d+$/.test(x) ? { width: +x.split('x')[0], height: +x.split('x')[1] } : x) : ['desk', 'big', 'phone', { width: 1024, height: 700 }, { width: 360, height: 740 }, { width: 656, height: 740 }, { width: 630, height: 700 }];
  for (const size of sizes) {
    const tag = typeof size === 'string' ? size : size.width + 'x' + size.height;
    const { browser, page, errors } = await open(size);
    const report = {};
    const shot = async (name, sel) => { await page.waitForTimeout(250); report[name] = await audit(page); await page.screenshot({ path: `${OUT}/${tag}-${name}.png` }); };
    await shot('fresh');
    await setup(page, { longName: true, repeat: true, vet: true });
    if (tag === 'phone' || /^(360|656|630)x/.test(tag)) await page.evaluate(() => { $('side').dataset.tab = 'cats'; });
    await shot('profile');
    // the treat button in each price state
    await page.evaluate(() => { S.treats = 12; live(); }); await shot('treat-free');
    await page.evaluate(() => { S.treats = 0; S.coins = 2; live(); }); await shot('treat-out');
    await page.evaluate(() => { S.coins = 260; live(); });
    // owner chat of an academy cat
    await page.evaluate(() => { showView('chat', false); }); await shot('catchat');
    // a client in line: just the chat
    await page.evaluate(() => { const id = S.queue[1].id; selClient = id; lineChat = id; render(); }); await shot('linechat');
    await page.evaluate(() => { lineChat = null; view = 'cat'; render(); });
    // shop
    if (tag === 'phone' || /^(360|656|630)x/.test(tag)) { await page.evaluate(() => { $('side').dataset.tab = 'ups'; }); await shot('shop'); await page.evaluate(() => { $('side').dataset.tab = 'door'; }); await shot('door'); await page.evaluate(() => { $('side').dataset.tab = 'cats'; }); }
    // a phone notification on top of an alert
    await page.evaluate(() => { S.event = { type: 'litter', spots: [{ x: 30, y: 40 }] }; levelUntil = Date.now() + 5000; lastKey = ''; render(); const c = S.slots[1].cat; phoneNote(c, 'Is it supposed to smell like this in here? Honestly this is a long complaint message.', false, 'complaint'); });
    await shot('note');
    // street bubble with a reunite button
    await page.evaluate(() => { $('phone').classList.remove('show'); S.event = null; levelUntil = 0; lastKey = ''; render(); const o = S.queue[0]; say(0, TWIN.lines[1].replaceAll('{name}', o.name), false, 'twin'); });
    await shot('twinbubble');
    // the catsay bubble with the reunite button present
    await page.evaluate(() => { const c = S.slots[0].cat; catSay = { id: c.id, text: "I'll go when I'm good and ready.", until: Date.now() + 5000 }; lastKey = ''; render(); });
    await shot('catsay');
    console.log('==', tag, errors.length ? errors : 'no errors');
    for (const [k, v] of Object.entries(report)) if (v.length) console.log('  ', k, '\n     ' + v.join('\n     '));
    await browser.close();
  }
})();
