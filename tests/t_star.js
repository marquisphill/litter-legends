const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const sz of ['desk', 'phone']) {
    console.log('== star + reset', sz);
    const { browser, page, errors } = await open(sz, { dsf: sz === 'phone' ? 2 : 1 });
    await setup(page);
    // a graduation that earns star 2 (starAt: 1, 3, ...): rep 2 → 3
    await page.evaluate(() => { S.rep = 2; CFG.maxOdds = 1; const c = S.slots[1].cat; c.stage = 6; c.comfort = 100; selCat = c.id; view = 'cat'; $('side').dataset.tab = 'cats'; lastKey = ''; render(); });
    await page.click('.advance');
    let shown = false; for (let k = 0; k < 30 && !shown; k++) { await page.waitForTimeout(200); shown = await page.evaluate(() => !!document.querySelector('.starup')); }
    await page.waitForTimeout(1300);
    const s = await page.evaluate(() => ({ title: (document.querySelector('.startitle') || {}).textContent, sub: (document.querySelector('.starsub') || {}).textContent, filled: document.querySelectorAll('.starrow i.on,.starrow i.new').length, hud: $('stars').textContent }));
    ok(shown && /2-star academy/.test(s.title) && s.filled === 2, `after the graduation: "${s.title}" with ${s.filled} of 5 stars lit, "${s.sub}"; HUD ${s.hud}`);
    await page.screenshot({ path: `${OUT}/star-${sz}.png` });
    await page.waitForTimeout(3500);
    ok(await page.evaluate(() => !document.querySelector('.starup')), 'it clears by itself');
    // five stars: Litter Legend
    await page.evaluate(() => { STARUP.push(5); starUp(); }); await page.waitForTimeout(1200);
    ok(await page.evaluate(() => /Litter Legend/.test(document.querySelector('.startitle').textContent)), 'at five stars it says 🏆 Litter Legend!');
    await page.screenshot({ path: `${OUT}/star5-${sz}.png` });
    await page.evaluate(() => { window._hit = 0; document.addEventListener('click', e => { if (e.target.closest('[data-act]')) _hit++; }, true); });
    for (const [x, y] of [[20, 20], [200, 300], [100, 700]]) await page.mouse.click(Math.min(x, sz === 'phone' ? 380 : x), y);
    await page.click('.starup'); await page.tap?.('.starup').catch(() => {}); await page.waitForTimeout(600);
    ok(await page.evaluate(() => !!document.querySelector('.starup:not(.out)') && !_hit), 'taps anywhere do nothing: the card stays and nothing under it is pressed');
    await page.waitForTimeout(4000);
    ok(await page.evaluate(() => !document.querySelector('.starup')), 'then it closes on its own');
    // reset: asks twice
    if (sz === 'phone') await page.click('.tabs [data-t=ups]');
    const sel = sz === 'phone' ? '.resetlink' : '.hudrow .resetbtn';
    const vis = await page.evaluate(sel => { const b = document.querySelector(sel); const r = b.getBoundingClientRect(); return r.width > 0 && getComputedStyle(b).display !== 'none'; }, sel);
    ok(vis, `reset button visible (${sz === 'phone' ? 'bottom of the Shop tab' : 'with the icon buttons'})`);
    const day0 = await page.evaluate(() => { S.day = 42; return S.day; });
    await page.click(sel); await page.waitForTimeout(150);
    const armed = await page.evaluate(sel => ({ txt: document.querySelector(sel).textContent, day: S.day }), sel);
    ok(armed.day === 42 && /Sure|Tap again/.test(armed.txt), `first tap only asks: "${armed.txt}"`);
    await page.screenshot({ path: `${OUT}/reset-${sz}.png` });
    await page.waitForTimeout(3300);
    ok(await page.evaluate(sel => S.day === 42 && !/Sure|Tap again/.test(document.querySelector(sel).textContent), sel), 'if you wait, it calms down and nothing happens');
    await page.click(sel); await page.waitForTimeout(120); await page.click(sel); await page.waitForTimeout(400);
    ok(await page.evaluate(() => S.day === 1 && S.slots.length === 2), 'two taps in a row reset the game');
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    ok(!errors.filter(x => !/404/.test(x)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
