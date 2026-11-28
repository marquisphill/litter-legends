// tutorial cards that wait for an action (treat rush, escape, dog) stay up after the moment is over, with a closing line, until Got it.
// scenarios: act fast, act slow / let it end on its own, and two moments at once
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const SIZES = { phone: 'phone', fold: { width: 750, height: 730 }, desk: 'desk' };
(async () => {
  const only = process.argv[2];
  for (const size of Object.keys(SIZES).filter(s => !only || s === only)) {
    console.log('== waiting cards at', size);
    const { browser, page, errors } = await open(SIZES[size], { tutorial: true });
    await setup(page, { third: true });
    // every card already seen except the ones a scenario needs
    const unseen = keys => page.evaluate(k => { tutHide(); tutPending = null; S.tut = { seen: {}, practiceDone: true }; for (const c in TUTORIAL.cards) if (!k.includes(c)) S.tut.seen[c] = true; save(); }, keys);
    const cur = () => page.evaluate(() => { const el = $('tut'); if (!el || el.hidden || !tutCur) return null; const cd = el.querySelector('.tutcard'), r = cd.getBoundingClientRect();
      return { key: tutCur.key, after: (cd.querySelector('.tutafter') || {}).textContent || '', next: !!cd.querySelector('.tutnext'),
        inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, fits: cd.scrollHeight <= cd.clientHeight + 1 }; });
    const waitFor = async (f, ms = 15000) => { for (let t = 0; t < ms; t += 200) { const v = await f(); if (process.env.DBG) console.log(t, JSON.stringify(await page.evaluate(() => ({ cur: tutCur && tutCur.key, done: tutCur && tutCur.done, feast: !!feast, dem: [...walkers.values()].filter(w => w.mode === "demand").length, sulk: S.slots.map(s => s.cat && s.cat.sulkUntil), dogs: dogs.map(d => d.mode) })))); if (v) return v; await page.waitForTimeout(200); } return null; };
    const click = sel => page.evaluate(s => { const b = [...document.querySelectorAll(s)].find(e => e.getBoundingClientRect().width); if (b) b.click(); return !!b; }, sel);
    const gotIt = () => click('#tut .tutnext');
    const prep = () => page.evaluate(() => { if (stacked.matches) $('side').dataset.tab = 'cats'; S.treats = 10; S.coins = 200; for (const w of walkers.values()) { w.mode = null; } lastKey = ''; render(); });
    // the card after the moment: stays up, says how it went, fits, no page scroll
    const lingers = async (key, re, shot) => {
      const c = await waitFor(async () => { const x = await cur(); return x && x.key === key && x.next && x; }, 20000);
      if (!c) { ok(false, `${key}: no closing state (showing ${JSON.stringify(await cur())})`); return; }
      await page.waitForTimeout(3000);
      const c2 = await cur();
      const scroll = (await audit(page)).some(x => /PAGE SCROLL/.test(x));
      ok(c2 && c2.key === key && re.test(c2.after) && c2.inside && c2.fits && !scroll, `${key}: still up 3 s after it ended, waiting for Got it: "${c2 && c2.after}"` + (c2 && !c2.inside ? ' OFF SCREEN' : '') + (c2 && !c2.fits ? ' TEXT CUT' : '') + (scroll ? ' PAGE SCROLL' : ''));
      if (shot) await page.screenshot({ path: `${OUT}/tutwait-${size}-${shot}.png` });
      await gotIt(); await page.waitForTimeout(300);
    };
    const rushIt = async near => { await prep(); await page.evaluate(n => { const h = walkers.get(S.slots[0].cat.id); selCat = S.slots[0].cat.id; view = 'cat'; lastKey = ''; render();
      if (n) { const o = [...walkers.values()].find(w => w !== h); o.x = h.x + 14; o.y = h.y; place(o); } }, near); await page.waitForTimeout(300); await click('#dt'); };

    // 1) treat rush, acting fast: Shoo right away
    await unseen(['rush', 'sulk']);
    await rushIt(false);
    let c = await waitFor(async () => { const x = await cur(); return x && x.key === 'rush' && x; });
    ok(c && !c.next, 'treat rush: the card waits for Shoo (no Got it yet)');
    await page.waitForTimeout(400); await click('.catchme.shoo');
    await page.evaluate(() => { for (const w of walkers.values()) if (w.mode === 'demand') feed(w.id); });
    await lingers('rush', /Phew/, 'rush-fast');
    ok(await page.evaluate(() => !tutCur || tutCur.key !== 'rush'), 'Got it closes the rush card');

    // 2) treat rush, acting slow: a cat gets in, nobody feeds it, it sulks; the sulk card comes after Got it
    await page.waitForTimeout(1500);
    await unseen(['rush', 'sulk']);
    await page.evaluate(() => { TREAT_RUSH.demandSec = 2; });
    await rushIt(true);
    c = await waitFor(async () => { const x = await cur(); return x && x.key === 'rush' && x; });
    ok(!!c, 'second rush: the card shows; the player does nothing');
    await lingers('rush', /somebody didn't get a treat/, 'rush-slow');
    c = await waitFor(async () => { const x = await cur(); return x && x.key === 'sulk' && x; }, 4000);
    ok(!!c, 'the sulk card comes right after Got it, not on top of the rush card'); if (c) await gotIt();
    await page.evaluate(() => { TREAT_RUSH.demandSec = 10; });

    // 3) escape, caught
    await page.waitForTimeout(800);
    await unseen(['escape']); await prep();
    await page.evaluate(() => { const w = walkers.get(S.slots[1].cat.id); startEscape(w); window._esc = w.id; });
    c = await waitFor(async () => { const x = await cur(); return x && x.key === 'escape' && x; });
    ok(c && !c.next, 'escape: the card waits for Catch!');
    await page.waitForTimeout(500); await click('.catchme:not(.shoo):not(.dogshoo)');
    await lingers('escape', /Gotcha/, 'escape-caught');

    // 4) escape, too slow: the cat gets out on its own
    await page.waitForTimeout(800);
    await unseen(['escape']); await prep();
    await page.evaluate(() => { const w = walkers.get(S.slots[1].cat.id); startEscape(w); window._esc = w; });
    c = await waitFor(async () => { const x = await cur(); return x && x.key === 'escape' && x; });
    await page.waitForTimeout(800); await page.evaluate(() => escaped(_esc));
    await lingers('escape', /got away/, 'escape-gone');

    // 5) dog, shooed
    await page.waitForTimeout(800);
    await unseen(['dog']);
    await page.evaluate(() => { const o = newOffer(); Object.assign(o, { dog: true, french: false }); letDogIn(o); });
    c = await waitFor(async () => { const x = await cur(); return x && x.key === 'dog' && x; });
    ok(c && !c.next, 'dog: the card waits for Shoo');
    for (let k = 0; k < 3; k++) { await click('.catchme.dogshoo'); await page.waitForTimeout(150); }
    await lingers('dog', /Bye bye/, 'dog-shooed');

    // 6) dog, left on its own
    await page.waitForTimeout(800); await page.evaluate(() => { for (const d of [...dogs]) dogGone(d); });
    await unseen(['dog']);
    await page.evaluate(() => { const o = newOffer(); Object.assign(o, { dog: true, french: false }); letDogIn(o); });
    c = await waitFor(async () => { const x = await cur(); return x && x.key === 'dog' && x; });
    await page.waitForTimeout(800); await page.evaluate(() => { for (const d of dogs) dogLeave(d, false); });
    await lingers('dog', /got bored/, 'dog-left');

    // 7) two at once: a treat rush and a dog; the dog card waits until the rush card is acknowledged
    await page.waitForTimeout(800); await page.evaluate(() => { for (const d of [...dogs]) dogGone(d); });
    await unseen(['rush', 'dog']); await page.evaluate(() => { for (const s of S.slots) if (s.cat) s.cat.sulkUntil = 0; });
    await rushIt(false);
    c = await waitFor(async () => { const x = await cur(); return x && x.key === 'rush' && x; });
    await page.evaluate(() => { const o = newOffer(); Object.assign(o, { dog: true, french: false }); letDogIn(o); });
    await page.waitForTimeout(600);
    ok(c && (await cur() || {}).key === 'rush', 'a dog barges in during the rush: the rush card stays on top');
    await page.waitForTimeout(400); await click('.catchme.shoo');
    await page.evaluate(() => { for (const w of walkers.values()) if (w.mode === 'demand') feed(w.id); });
    await page.waitForTimeout(1200);
    c = await cur(); ok(c && c.key === 'rush' && c.next, 'after Shoo the rush card stays; the dog card does not push it away');
    await gotIt();
    c = await waitFor(async () => { const x = await cur(); return x && x.key === 'dog' && x; }, 4000);
    ok(!!c || await page.evaluate(() => !dogs.some(d => d.mode === 'chase')), 'Got it, then the dog card (if the dog is still chasing)');
    if (c) { for (let k = 0; k < 3; k++) { await click('.catchme.dogshoo'); await page.waitForTimeout(150); } await lingers('dog', /Bye bye|got bored/); }

    ok(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
    await browser.close();
  }
})();
