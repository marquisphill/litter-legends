const { open, setup } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const size of ['phone', 'desk']) {
    console.log('== reset leftovers at', size);
    const { browser, page, errors } = await open(size);
    await setup(page, { third: true });
    await page.evaluate(() => { SIGNS.stallMin = 1; SIGNS.stallMax = 1; SIGNS.stallLinger = 30; for (const w of walkers.values()) { w.wait = 0; newTarget(w, w.slot); } });
    for (let k = 0; k < 40 && await page.evaluate(() => document.querySelectorAll('.usebar').length < 2); k++) await page.waitForTimeout(250);
    await page.evaluate(() => { const q = S.queue[0]; q.dog = true; const o = acceptDog(q.id); letDogIn(o); say(1, 'Hello there!', false, 'praise'); STARUP.push(3); });
    const before = await page.evaluate(() => ({ bars: document.querySelectorAll('.usebar').length, dogs: document.querySelectorAll('.walker.dog').length, tip: $('phone').classList.contains('show') }));
    ok(before.bars >= 2 && before.dogs === 1 && before.tip, `before: ${before.bars} litter bars, a dog, a speech bubble`);
    if (size === 'phone') await page.evaluate(() => { $('side').dataset.tab = 'ups'; });
    const btn = size === 'phone' ? '.resetlink' : '.resetbtn';
    await page.click(btn); await page.click(btn); await page.waitForTimeout(600);
    const after = await page.evaluate(() => ({ bars: document.querySelectorAll('.usebar').length, dogs: document.querySelectorAll('.walker.dog,.catchme.dogshoo').length + dogs.length, tip: $('phone').classList.contains('show'), talking: document.querySelectorAll('.client.talking,.client.hush').length, star: STARUP.length + document.querySelectorAll('.starup').length, cats: S.slots.filter(s => s.cat).length, day: S.day }));
    ok(after.day === 1 && after.cats === 2, 'the game restarted (day 1, Corner and Panela)');
    ok(!after.bars && !after.dogs && !after.tip && !after.talking && !after.star, 'nothing left floating: ' + JSON.stringify(after));
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
