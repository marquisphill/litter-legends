// the Cat whisperer lasts UPS.whisper.days (20) game days (Phill, 2026-11-29), shows the days left on the shop tile, then can be bought again
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const [nm, size] of Object.entries({ phone: 'phone', cover280: { width: 280, height: 653 }, fold_in: { width: 750, height: 730 }, desk: 'desk' })) {
    console.log('== whisperer at', nm);
    const { browser, page, errors } = await open(size);
    await setup(page);
    await page.evaluate(() => { S.coins = 5000; lastKey = ''; render(); $('side').dataset.tab = 'ups'; });
    await page.click('#b-whisper'); await page.waitForTimeout(300);
    const a = await page.evaluate(() => ({ on: whisperOn(), left: whisperLeft(), tile: $('b-whisper').textContent.replace(/\s+/g, ''), dis: $('b-whisper').disabled, again: buy('whisper') }));
    ok(a.on && a.left === 20 && /20days/.test(a.tile) && a.dis && !a.again, `bought: on, tile says ${a.tile}, can't buy twice`);
    console.log('   audit:', (await audit(page)).filter(x => !/nav\.rail/.test(x)).join(' | ') || 'clean');
    await page.screenshot({ path: `${OUT}/whisper-${nm}.png` });
    await page.evaluate(() => { $('side').dataset.tab = 'cats'; }); await page.waitForTimeout(1300);
    const dc = await page.evaluate(() => ($('dc') || {}).textContent || '');
    ok(/🔮 \d+% · ⏳ 20 days/.test(dc), 'the profile shows the odds and the countdown: ' + dc);
    console.log('   audit profile:', (await audit(page)).filter(x => !/nav\.rail/.test(x)).join(' | ') || 'clean');
    await page.screenshot({ path: `${OUT}/whisper-profile-${nm}.png` });
    await page.evaluate(() => { S.whisperUntil = S.day + 1; lastKey = ''; render(); }); await page.waitForTimeout(1300);
    ok(/⏳ 1 day$/.test(await page.evaluate(() => $('dc').textContent)), 'last day: ⏳ 1 day');
    await page.evaluate(() => { S.whisperUntil = S.day + 20; $('side').dataset.tab = 'ups'; lastKey = ''; render(); });
    await page.evaluate(() => { for (let k = 0; k < 19; k++) nextDay(); lastKey = ''; render(); });
    const b = await page.evaluate(() => ({ dc: ($('dc') || {}).textContent || '', on: whisperOn(), tile: $('b-whisper').textContent.replace(/\s+/g, '') }));
    ok(b.on && /1day$/.test(b.tile), '19 days later: still on, ' + b.tile);
    await page.evaluate(() => { nextDay(); lastKey = ''; render(); $('side').dataset.tab = 'cats'; });
    await page.waitForTimeout(1300);
    const c = await page.evaluate(() => ({ on: whisperOn(), tile: $('b-whisper').textContent.replace(/\s+/g, ''), dis: $('b-whisper').disabled, dc: ($('dc') || {}).textContent || '', log: S.log.slice(0, 4).join(' / ') }));
    ok(!c.on && new RegExp('🪙' + (await page.evaluate(() => UPS.find(u => u.id === 'whisper').cost[0])) + '(?!\\d)').test(c.tile) && !c.dis, 'day 20: worn off, for sale again: ' + c.tile);
    ok(!/🔮/.test(c.dc), 'the profile no longer shows the odds');
    ok(/wore off/.test(c.log), 'the log says it wore off');
    ok(await page.evaluate(() => { S.level = 5; return upPrice(UPS.find(u => u.id === 'whisper')) === LEVELS[5].prices.whisper && buy('whisper') && whisperLeft() === 5; }), 'Level 5: Level 5 price, lasts 5 days');
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  {
    console.log('== old save with the whisperer');
    const { browser, page, errors } = await open('desk');
    await page.evaluate(() => { S.up.whisper = 1; delete S.whisperUntil; save(); });
    await page.reload(); await page.waitForTimeout(500);
    ok(await page.evaluate(() => whisperOn() && whisperLeft() === 20), 'gets 20 days from loading');
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
