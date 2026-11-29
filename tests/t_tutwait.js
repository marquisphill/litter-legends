// tutorial cards freeze the game (music keeps playing); treat rush and dog cards explain with still pictures, then the action plays after Got it;
// cards that wait for an action (escape) stay up after it with a closing line until Got it. Scenarios: act fast, wait, tap the highlighted thing, two at once
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const SIZES = { phone: 'phone', fold: { width: 750, height: 730 }, desk: 'desk', slim: { width: 280, height: 653 } };
(async () => {
  const only = process.argv[2];
  for (const size of Object.keys(SIZES).filter(s => !only || s === only)) {
    console.log('== freezing cards at', size);
    const { browser, page, errors } = await open(SIZES[size], { tutorial: true });
    await setup(page, { third: true });
    const unseen = keys => page.evaluate(k => { tutHide(); tutPending = null; S.tut = { seen: {}, practiceDone: true, stage: 6 }; for (const c in TUTORIAL.cards) if (!k.includes(c)) S.tut.seen[c] = true; save(); }, keys);
    const cur = () => page.evaluate(() => { const el = $('tut'); if (!el || el.hidden || !tutCur) return null; const cd = el.querySelector('.tutcard'), r = cd.getBoundingClientRect();
      return { key: tutCur.key, pics: cd.querySelectorAll('.tutpics figure').length, after: (cd.querySelector('.tutafter') || {}).textContent || '', next: !!cd.querySelector('.tutnext'),
        inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, fits: cd.scrollHeight <= cd.clientHeight + 1 }; });
    const waitFor = async (f, ms = 15000) => { for (let t = 0; t < ms; t += 100) { const v = await f(); if (v) return v; await page.waitForTimeout(100); } return null; };
    const card = key => waitFor(async () => { const x = await cur(); return x && x.key === key && x; });
    const click = sel => page.evaluate(s => { const b = [...document.querySelectorAll(s)].find(e => e.getBoundingClientRect().width); if (b) b.click(); return !!b; }, sel);
    const gotIt = () => click('#tut .tutnext');
    const where = () => page.evaluate(() => JSON.stringify([...walkers.values()].map(w => [w.x.toFixed(2), w.y.toFixed(2)]).concat(dogs.map(d => [d.x.toFixed(2), d.y.toFixed(2)]))));
    const frozen = async ms => { const a = await where(); await page.waitForTimeout(ms); return a === await where(); };
    const prep = () => page.evaluate(() => { if (stacked.matches) $('side').dataset.tab = 'cats'; S.treats = 10; S.coins = 200; for (const s of S.slots) if (s.cat) s.cat.sulkUntil = 0; for (const w of walkers.values()) w.mode = null; lastKey = ''; render(); });
    const rushIt = async () => { await prep(); await page.evaluate(() => { selCat = S.slots[0].cat.id; view = 'cat'; lastKey = ''; render(); }); await page.waitForTimeout(300); await click('#dt'); };
    const fits = c => !!(c && c.inside && c.fits);
    const noScroll = async () => !(await audit(page)).some(x => /PAGE SCROLL/.test(x));

    // 1) treat rush: a still-picture card, everything holds still, the action plays after Got it
    await unseen(['rush', 'sulk']);
    await rushIt();
    let c = await card('rush');
    ok(c && c.pics === 2 && c.next && fits(c) && await noScroll(), `treat rush: card with ${c && c.pics} still pictures and Got it, fits on screen`);
    await page.waitForTimeout(300);
    const t0 = await page.evaluate(() => feast && feast.t0);
    ok(await frozen(1500), 'while it is up nothing on the floor moves (runners stop where they are)');
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.treatzone')).animationPlayState.includes('paused')), 'the circle and the cats\' little animations pause too');
    await page.screenshot({ path: `${OUT}/tutwait-${size}-rush.png` });
    await gotIt(); await page.waitForTimeout(100);
    ok(await page.evaluate(t => !!feast && feast.t0 > t, t0), 'after Got it the rush timer picks up where it left off (pushed back by the card time)');
    ok(!(await frozen(600)), 'and the cats run again');
    await click('.catchme.shoo'); await page.evaluate(() => { for (const w of walkers.values()) if (w.mode === 'demand') feed(w.id); });
    ok(await page.evaluate(() => !feast), 'the player can Shoo now');
    await page.waitForTimeout(1500);

    // 2) treat rush, tapping the highlighted Shoo! instead of Got it: the card closes and the cats get shooed
    await unseen(['rush']);
    await rushIt(); c = await card('rush');
    await page.waitForTimeout(300); await click('.catchme.shoo'); await page.waitForTimeout(300);
    ok(await page.evaluate(() => (!tutCur || tutCur.key !== 'rush') && !feast), 'tapping the highlighted Shoo! closes the card and shoos');
    await page.evaluate(() => { for (const w of walkers.values()) if (w.mode === 'demand') feed(w.id); }); await page.waitForTimeout(1500);

    // 3) escape: the card waits for Catch! while the cat holds still; caught → closing line → Got it
    await unseen(['escape']); await prep();
    await page.evaluate(() => { const w = walkers.get(S.slots[1].cat.id); startEscape(w); });
    c = await card('escape');
    ok(c && !c.next && await frozen(2500) && await page.evaluate(() => [...walkers.values()].some(w => w.mode === 'escape')), 'escape: the card waits for Catch! and the cat can\'t slip out while it is up');
    await click('.catchme:not(.shoo):not(.dogshoo)'); await page.waitForTimeout(2000);
    const c2 = await cur();
    ok(c2 && c2.key === 'escape' && /Gotcha/.test(c2.after) && c2.next && fits(c2), `after Catch! the card stays: "${c2 && c2.after}"`);
    await page.screenshot({ path: `${OUT}/tutwait-${size}-escape.png` });
    await gotIt(); await page.waitForTimeout(300);

    // 4) dog: still pictures, the dog holds still, then plays out after Got it
    await unseen(['dog']);
    await page.evaluate(() => { const o = newOffer(); Object.assign(o, { dog: true, french: false }); letDogIn(o); });
    c = await card('dog');
    ok(c && c.pics === 2 && c.next && fits(c) && await noScroll(), 'dog: card with 2 still pictures and Got it, fits on screen');
    await page.waitForTimeout(300); ok(await frozen(1500), 'the dog and the cats hold still while it is up');
    await page.screenshot({ path: `${OUT}/tutwait-${size}-dog.png` });
    await gotIt(); await page.waitForTimeout(200);
    ok(!(await frozen(800)), 'after Got it the chase plays');
    for (let k = 0; k < 3; k++) { await click('.catchme.dogshoo'); await page.waitForTimeout(150); }
    ok(await page.evaluate(() => !dogs.some(d => d.mode === 'chase')), 'Shoo ×3 kicks it out');
    await page.waitForTimeout(800); await page.evaluate(() => { for (const d of [...dogs]) dogGone(d); });

    // 5) two at once: a dog barges in while the rush card is up; the dog card comes after Got it
    await unseen(['rush', 'dog']);
    await rushIt(); c = await card('rush');
    await page.evaluate(() => { const o = newOffer(); Object.assign(o, { dog: true, french: false }); letDogIn(o); }); await page.waitForTimeout(600);
    ok(c && (await cur() || {}).key === 'rush', 'a dog barges in during the rush card: the rush card stays');
    await gotIt();
    c = await card('dog'); ok(!!c, 'Got it, then the dog card (game frozen again)'); if (c) await gotIt();

    ok(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
    await browser.close();
  }
})();
