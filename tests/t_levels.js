// Levels 2 to 5 (Phill, 2026-11-29): locked toilets, unlocking them all levels up, Level 5 shop (cheaper whisperer/stall, Sweep all twice)
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const clearCards = page => page.evaluate(() => { STARUP.length = 0; stallShow = 0; document.querySelectorAll('.starup,.stallup').forEach(e => e.remove()); lastKey = ''; render(); });
(async () => {
  // the rules, one level at a time
  {
    console.log('== level rules');
    const { browser, page, errors } = await open('desk');
    await setup(page);
    const r = await page.evaluate(() => { const o = { W1: UPS.find(u => u.id === 'whisper').cost[0], W5: LEVELS[5].prices.whisper }; S.coins = 99999; S.rep = 40;
      buy('bath'); o.l2 = [lvl(), S.slots.length, stallCap(), upPrice(UPS.find(u => u.id === 'bath')), upPrice(UPS.find(u => u.id === 'whisper')), upPrice(UPS.find(u => u.id === 'sweep'))];
      buy('bath'); buy('bath'); o.l2mid = lvl(); buy('bath'); o.l3 = [lvl(), S.slots.length, stallCap()];
      buy('bath'); buy('bath'); o.l4 = [lvl(), S.slots.length, stallCap()];
      buy('bath'); o.l5 = [lvl(), S.slots.length, stallCap(), ...UPS.map(u => upPrice(u))];
      const c = S.coins; buy('whisper'); o.whisper = c - S.coins; o.whisper2 = buy('whisper');
      o.sweepClean = buy('sweep');
      S.slots[0].uses = 9; S.slots[2].uses = 9; S.event = { type: 'litter', spots: [{ x: 30, y: 30 }, { x: 40, y: 40 }] };
      const c2 = S.coins; o.sweep1 = [buy('sweep'), c2 - S.coins, messy(), S.event, S.slots[0].uses, S.slots[2].uses];
      S.slots[1].uses = 9; o.sweep2 = buy('sweep'); S.slots[1].uses = 9; o.sweep3 = [buy('sweep'), upPrice(UPS.find(u => u.id === 'sweep'))];
      buy('bath'); o.end = [lvl(), S.slots.length, buy('bath')];
      o.cards = STARUP.map(x => x.level).join(); o.last = levelLine(STARUP[STARUP.length - 1]); return o; });
    ok(JSON.stringify(r.l2) === `[2,5,8,350,${r.W1},null]`, `Level 1 done: Level 2 with 5 open toilets, 8 in all, unlock 350, whisperer still ${r.W1}, no Sweep all: ` + r.l2);
    ok(r.l2mid === 2, 'still Level 2 with one toilet locked');
    ok(JSON.stringify(r.l3) === '[3,8,10]', 'all unlocked: Level 3 brings 2 locked toilets: ' + r.l3);
    ok(JSON.stringify(r.l4) === '[4,10,11]', 'Level 4 brings 1: ' + r.l4);
    ok(JSON.stringify(r.l5) === `[5,11,12,5,50,${r.W5},500]`, `Level 5: treats 5, stall 50, whisperer ${r.W5}, Sweep all 500: ` + r.l5);
    ok(r.whisper === r.W5 && !r.whisper2, `the whisperer costs ${r.W5} and is bought once`);
    ok(r.sweepClean === false, 'Sweep all does nothing when nothing is dirty');
    ok(r.sweep1[0] && r.sweep1[1] === 500 && !r.sweep1[2] && !r.sweep1[3] && r.sweep1[4] === 0 && r.sweep1[5] === 0, 'Sweep all cleans floor litter and every dirty toilet for 500');
    ok(r.sweep2 && !r.sweep3[0] && r.sweep3[1] === null, 'Sweep all works twice, then it is used up');
    ok(JSON.stringify(r.end) === '[6,12,false]', 'unlocking Level 5\'s toilet finishes the last level; no more stalls: ' + r.end);
    ok(r.last === 'Level 6 coming soon!', 'finishing Level 5: ' + r.last);
    ok(r.cards === '2,3,4,5,6', 'a card for each level: ' + r.cards);
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // an old save that already finished Level 1 moves on to Level 2
  {
    console.log('== old save with Level 1 done');
    const { browser, page, errors } = await open('desk');
    await setup(page);
    await page.evaluate(() => { S.slots.push({ cat: null }); S.rep = 40; S.level1 = 3; delete S.level; save(); });
    await page.reload(); await page.waitForTimeout(600);
    const r = await page.evaluate(() => [lvl(), S.slots.length, document.querySelectorAll('.stall.locked').length]);
    ok(JSON.stringify(r) === '[2,5,3]', 'loads into Level 2 with 5 open and 3 locked: ' + r);
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // on screen: the Level 1 card, the bonus toilet pops after it, locked toilets, the Level 5 shop
  const sizes = { phone: 'phone', fold_in: { width: 750, height: 730 }, cover: { width: 411, height: 860 }, cover280: { width: 280, height: 653 }, desk: 'desk', big: 'big' };
  for (const [nm, size] of Object.entries(sizes)) {
    console.log('== on screen at', nm);
    const { browser, page, errors } = await open(size);
    await setup(page, { third: true });
    await page.evaluate(() => { S.coins = 99999; S.rep = 40; lastKey = ''; render(); window._sounds = []; });
    await page.evaluate(() => { $('side').dataset.tab = 'ups'; });
    await page.click('#b-bath');
    let card = null; // the new-stall card comes first, then the Level 1 card
    for (let k = 0; k < 60 && !card; k++) { await page.waitForTimeout(250); card = await page.evaluate(() => { const c = document.querySelector('.starup:not(.out)'); return c && c.textContent.replace(/\s+/g, ' ').trim(); }); }
    ok(/Level 1 complete/.test(card || '') && /5 open/.test(card), 'card: ' + card);
    await page.screenshot({ path: `${OUT}/levels-card-${nm}.png` });
    for (let k = 0; k < 60 && await page.evaluate(() => !!document.querySelector('.starup')); k++) await page.waitForTimeout(250); // it closes on its own
    await page.waitForTimeout(1500);
    const bonus = await page.evaluate(() => { const c = document.querySelector('.stallup'); return c && c.textContent.replace(/\s+/g, ' ').trim(); });
    ok(/Bonus toilet/.test(bonus || ''), 'then the bonus toilet celebration: ' + bonus);
    await page.screenshot({ path: `${OUT}/levels-bonus-${nm}.png` });
    const st = await page.evaluate(() => ({ stalls: document.querySelectorAll('.stall').length, locked: document.querySelectorAll('.stall.locked').length, flush: _sounds.filter(s => s === 'flush').length, alert: $('alerts').textContent }));
    ok(st.stalls === 8 && st.locked === 3, `8 toilets on the floor, 3 locked (${st.stalls}/${st.locked})`);
    ok(st.flush >= 2, 'the bought stall and the bonus toilet each flush: ' + st.flush);
    ok(/Level 2/.test(st.alert), 'alert row: ' + st.alert);
    console.log('   audit L2:', (await audit(page)).filter(x => !/nav\.rail/.test(x)).join(' | ') || 'clean');
    await page.evaluate(() => { while (lvl() < 5) buy('bath'); S.slots[1].uses = 9; });
    await clearCards(page); await page.evaluate(() => { $('side').dataset.tab = 'ups'; }); await page.waitForTimeout(300);
    const tiles = await page.evaluate(() => [...document.querySelectorAll('#ups .up')].map(b => b.textContent.replace(/\s+/g, '') + (b.disabled ? '(off)' : '')).join(' '));
    ok(/Stall🪙50/.test(tiles) && new RegExp('Whisper🪙' + (await page.evaluate(() => LEVELS[5].prices.whisper)) + '(?!\\d)').test(tiles) && /Sweep🪙500/.test(tiles) && !/Sweep🪙500\(off\)/.test(tiles), 'Level 5 shop: ' + tiles);
    console.log('   audit L5 shop:', (await audit(page)).filter(x => !/nav\.rail/.test(x)).join(' | ') || 'clean');
    await page.screenshot({ path: `${OUT}/levels-shop5-${nm}.png` });
    await page.click('#b-sweep'); await page.waitForTimeout(300);
    ok(await page.evaluate(() => !messy() && _sounds.includes('sweepall')), 'tapping Sweep all cleans up and calls the (silent) sweepall slot');
    await page.evaluate(() => { $('side').dataset.tab = 'cats'; const y = yardWrap(); if (y) { y.scrollTop = 9999; } });
    await page.waitForTimeout(300);
    console.log('   audit L5:', (await audit(page)).filter(x => !/nav\.rail/.test(x)).join(' | ') || 'clean');
    await page.screenshot({ path: `${OUT}/levels-l5-${nm}.png` });
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
