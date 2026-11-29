// taking clients keeps you on the door screen so you can take several in a row
const { open, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const size of ['phone', { width: 750, height: 730 }, 'desk', { width: 411, height: 860 }]) {
    console.log('== take several at', JSON.stringify(size));
    const { browser, page, errors } = await open(size);
    await page.evaluate(() => { fresh(); S.day = 6; S.tutGrads = 2; S.tutorialReward = true; S.slots = [{ cat: null }, { cat: null }, { cat: null }, { cat: null }]; S.queue.forEach(q => { delete q.dog; }); selClient = S.queue[0].id; save(); lastKey = ''; render(); });
    // open the door screen the way a player would
    const how = await page.evaluate(() => stacked.matches || demoL() ? 'tab' : squareQ.matches ? 'page' : 'card');
    if (how === 'tab') await page.click('.tabs [data-t="door"]');
    if (how === 'page') await page.click('#door [data-act]');
    await page.waitForTimeout(400);
    const where = () => page.evaluate(() => ({ tab: $('side').dataset.tab, page: doorPage, takes: [...document.querySelectorAll('[data-act="accept"]')].filter(b => b.getBoundingClientRect().width > 0 && !b.disabled).length, cats: S.slots.filter(s => s.cat).length }));
    const w0 = await where();
    ok(w0.takes >= 1, `door screen open (${how}): ${w0.takes} Take button(s)`);
    for (let n = 1; n <= 3; n++) {
      await page.evaluate(() => { [...document.querySelectorAll('[data-act="accept"]')].find(b => b.getBoundingClientRect().width > 0 && !b.disabled).click(); });
      await page.waitForTimeout(500);
      const w = await where();
      ok(w.cats === n && (how !== 'tab' || w.tab === 'door') && (how !== 'page' || w.page) && w.takes >= 1, `took #${n}: still on the door screen (tab ${w.tab}, door page ${w.page}), ${w.takes} more Take button(s), ${w.cats} cats in`);
    }
    await page.screenshot({ path: `${OUT}/take-${typeof size === 'string' ? size : size.width}.png` });
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
