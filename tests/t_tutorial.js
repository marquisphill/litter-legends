// tutorial: a practice run where cards pop up as things happen (some set up on cue), then first-time cards for new things later
const { open, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const SIZES = { phone: 'phone', fold: { width: 750, height: 730 }, cover: { width: 411, height: 860 }, slim: { width: 280, height: 653 }, desk: 'desk', big: 'big',
  book: { width: 1114, height: 720, hinge: { orientation: 'vertical', offset: 540, maskLength: 34 } }, tabletop: { width: 1104, height: 884, hinge: { orientation: 'horizontal', offset: 442, maskLength: 0 } } };
(async () => {
  const only = process.argv[2];
  for (const size of Object.keys(SIZES).filter(s => !only || s === only)) {
    console.log('== tutorial at', size);
    const { browser, page, errors } = await open(SIZES[size], { tutorial: true });
    const hinge = SIZES[size].hinge; let cdp = null;
    if (hinge) { cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setDeviceMetricsOverride', { width: SIZES[size].width, height: SIZES[size].height, deviceScaleFactor: 1, mobile: true, displayFeature: hinge }); await page.waitForTimeout(400); }
    const shoot = async path => { if (!cdp) return page.screenshot({ path }); const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); require('fs').writeFileSync(path, Buffer.from(r.data, 'base64')); };
    await page.evaluate(() => { TUTORIAL.gapSec = 999; }); // no set-up moments until the litter part is done
    const bad = [], shown = [], extra = [];
    // wait for a card; check it, screenshot it
    const card = async (key, ms = 8000) => {
      if (extra.includes(key)) return { key, title: '(came up on its own earlier)', text: '' }; // e.g. a random twin got there first
      for (let t = 0; t < ms; t += 200) {
        const c = await page.evaluate(() => { const el = $('tut'); if (!el || el.hidden || !tutCur) return null; const r = el.querySelector('.tutcard').getBoundingClientRect(), cd = el.querySelector('.tutcard');
          return { key: tutCur.key, at: tutCur.d.at || null, spot: !el.classList.contains('nospot'), title: cd.querySelector('.tuttitle').textContent, text: cd.querySelector('p').textContent,
            inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, fits: cd.scrollHeight <= cd.clientHeight + 1, rect: [r.left, r.top, r.right, r.bottom] }; });
        if (c && c.key !== key && await page.evaluate(() => !!document.querySelector('#tut .tutnext'))) { extra.push(c.key); await page.evaluate(() => document.querySelector('#tut .tutnext').click()); await page.waitForTimeout(300); continue; } // a first-time card that happened to come up (home practice, smell…)
        if (c && c.key === key) {
          await page.waitForTimeout(500);
          if (c.at && !(await page.evaluate(() => !$('tut').classList.contains('nospot')))) bad.push(`${key}: found nothing to point at (${c.at})`);
          if (!c.inside) bad.push(`${key}: off screen`); if (!c.fits) bad.push(`${key}: text doesn't fit`);
          if (/\{|\}/.test(c.text + c.title)) bad.push(`${key}: unfilled {placeholder}`);
          if (hinge) { const r = c.rect, h = hinge; if (h.orientation === 'vertical' ? r[0] < h.offset + h.maskLength && r[2] > h.offset : r[1] < h.offset + h.maskLength && r[3] > h.offset) bad.push(`${key}: across the hinge`); }
          if ((await audit(page)).some(x => /PAGE SCROLL/.test(x))) bad.push(`${key}: page scrolls`);
          await shoot(`${OUT}/tut-${size}-${String(shown.length + 1).padStart(2, '0')}-${key}.png`); shown.push(key); return c;
        }
        await page.waitForTimeout(200);
      }
      bad.push(`${key}: never showed (showing: ${await page.evaluate(() => tutCur && tutCur.key)})`); return null;
    };
    const tap = sel => page.evaluate(s => { const b = [...document.querySelectorAll(s)].find(e => e.getBoundingClientRect().width); if (b) b.click(); return !!b; }, sel);
    const next = () => tap('#tut .tutnext');
    // practice: welcome, then the player just plays
    let c = await card('hi');
    ok(c && c.at === 'advance', `a new game opens with "${c && c.title}", pointing at Advance`);
    const h0 = await page.evaluate(() => S.hour); await page.waitForTimeout(2300);
    ok(await page.evaluate(() => S.hour) === h0, 'the clock waits while a card is up');
    await next();
    ok(await page.evaluate(() => $('tut').hidden), 'after "Got it!" the player plays (no card)');
    await tap('#catdetail .actions .advance');
    c = await page.evaluate(() => tutCur && tutCur.key); await page.waitForTimeout(400);
    ok(!(await page.evaluate(() => !$('tut').hidden)), 'the result card waits while the cat reacts');
    c = await card((await page.evaluate(() => tutPending && tutPending.key)) || 'advNo'); await next();
    await card('pers'); await tap('#catdetail .ptags .tag'); await page.waitForTimeout(300);
    ok(await page.evaluate(() => !tutCur || tutCur.key !== 'pers'), 'tapping the highlighted thing moves the tutorial on too');
    // the litter, then dirty litter
    await page.evaluate(() => { tutLast = Date.now(); S.slots[0].uses = 1; });
    await card('litter'); await next();
    await page.evaluate(() => { tutLast = Date.now(); S.slots[0].uses = 2; lastKey = ''; render(); });
    await card('dirty'); await next();
    await page.evaluate(() => { TUTORIAL.gapSec = 1; });
    // set up on cue: an owner texts; tap it, the chat opens, the reply card explains
    c = await card('text');
    ok(c && await page.evaluate(() => $('phone').classList.contains('show') && !document.querySelector('#tut .tutnext')), 'an owner texts on cue; the card waits for the tap');
    await page.waitForTimeout(4500);
    ok(await page.evaluate(() => $('phone').classList.contains('show')), 'the message stays up while its card is showing');
    await tap('#phone .noteopen');
    await card('reply'); await next();
    await page.evaluate(() => { if (!$('chatsheet').hidden) closeChat(); lineChat = null; lastKey = ''; render(); }); await page.waitForTimeout(400);
    c = await card('french', 12000);
    ok(c && await page.evaluate(() => { const o = who(noteId()); return !!o && o.french; }), 'a French owner texts on cue, with its card');
    await next();
    c = await card('treat', 12000); await tap('#dt'); await page.waitForTimeout(800);
    ok(await page.evaluate(() => tutCur && tutCur.key === 'treat' && !!document.querySelector('#tut .tutafter') && !!document.querySelector('#tut .tutnext')), 'after the treat the card stays with a closing line and Got it');
    await next(); await page.waitForTimeout(300);
    ok(await page.evaluate(() => !tutCur || tutCur.key !== 'treat'), 'Got it closes the treat card');
    c = await card('mess', 12000);
    while (await tap('.pile')) await page.waitForTimeout(80);
    await page.waitForTimeout(400);
    ok(await page.evaluate(() => !S.event && tutCur && tutCur.key === 'mess' && !!document.querySelector('#tut .tutnext')), 'litter on the floor on cue; once it is all swept the card stays until Got it');
    await next(); await page.waitForTimeout(300);
    c = await card('lid', 12000); await tap('#catdetail .advance.lid'); await page.waitForTimeout(400);
    ok(await page.evaluate(() => !S.slots.some(s => s.cat && s.cat.blocked) && tutCur && tutCur.key === 'lid' && !!document.querySelector('#tut .tutnext')), 'lid down on cue; after Lift lid the card stays until Got it');
    await next(); await page.waitForTimeout(300);
    // first graduate → take a client → the client card
    await page.evaluate(() => { const i = S.slots.findIndex(s => s.cat && s.cat.name === 'Corner'); S.slots[i].cat.stage = 6; S.slots[i].cat.comfort = 100; CFG.maxOdds = 1; selCat = S.slots[i].cat.id; view = 'cat'; lastKey = ''; render(); if (stacked.matches) $('side').dataset.tab = 'cats'; });
    await tap('#catdetail .actions .advance');
    c = await card('grad', 15000);
    ok(c && /Corner/.test(c.text), `after the ceremony: "${c && c.title}" names Corner`); await next();
    c = await card('take'); await tap('#catdetail .doorstack .take:not([disabled]), #door .take:not([disabled])');
    c = await card('client'); await next();
    c = await card('shop', 12000); await next();
    await page.evaluate(() => { const i = S.slots.findIndex(s => s.cat && s.cat.name === 'Panela'); S.slots[i].cat.stage = 6; S.slots[i].cat.comfort = 100; selCat = S.slots[i].cat.id; view = 'cat'; lastKey = ''; render(); if (stacked.matches) $('side').dataset.tab = 'cats'; });
    await tap('#catdetail .actions .advance');
    c = await card('done', 18000); await next();
    ok(await page.evaluate(() => S.tut.practiceDone && !S.tut.off), 'practice over: both graduated and every set-up moment played');
    ok(await page.evaluate(() => { let d = 0; for (let k = 0; k < 400; k++) if (newOffer().dog) d++; return d > 0; }), 'dogs can show up now that practice is over');
    // after practice: first-time cards
    if (size === 'phone' || size === 'desk' || size === 'fold') {
      await page.evaluate(() => { const o = newOffer(); Object.assign(o, { dog: true, french: false }); letDogIn(o); });
      c = await card('dog'); ok(c && await page.evaluate(() => document.querySelectorAll('#tut .tutpics figure').length === 2 && !!document.querySelector('#tut .tutnext')), 'the first dog let in gets its card with two still pictures and Got it');
      await next(); await page.waitForTimeout(300);
      for (let k = 0; k < 3; k++) { await tap('.catchme.dogshoo'); await page.waitForTimeout(150); }
      await page.waitForTimeout(600); ok(await page.evaluate(() => !dogs.some(d => d.mode === 'chase') && (!tutCur || tutCur.key !== 'dog')), 'after Got it the dog plays out and Shoo ×3 kicks it out');
      await page.evaluate(() => { S.day = ESCAPE.fromDay; const w = [...walkers.values()].find(x => { const c = catOfW(x); return c && !c.tutorial && !x.mode; }); startEscape(w); });
      c = await card('escape'); await tap('.catchme:not(.shoo):not(.dogshoo)'); await page.waitForTimeout(500);
      ok(await page.evaluate(() => tutCur && tutCur.key === 'escape' && /Gotcha/.test(document.querySelector('#tut .tutafter').textContent)), 'the first escape gets its card; after Catch! it says Gotcha and waits for Got it'); await next(); await page.waitForTimeout(300);
      await page.evaluate(() => { const c = S.slots.map(s => s.cat).find(x => x && !x.tutorial); const o = newOffer(); Object.assign(o, { dog: false, french: false, pers: c.pers, color: c.color, stripe: c.stripe, name: c.name === 'Mochi' ? 'Tofu' : 'Mochi' }); S.queue.unshift(o); S.queue.pop(); lastKey = ''; render(); });
      c = await card('twins'); ok(!!c, `twins: "${c && c.title}"`); await next();
    }
    ok(!bad.length, `${shown.length} cards (+ first-time cards that came up on their own: ${extra.join(', ') || 'none'}), each points at its thing, stays on screen, fits, no page scroll` + (bad.length ? ': ' + bad.join('; ') : ''));
    if (size === 'desk') {
      await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(800);
      c = await card('hi'); await tap('#tut .tutskip'); await page.waitForTimeout(300);
      ok(await page.evaluate(() => S.tut.off && (!$('tut') || $('tut').hidden)), 'Skip tutorial turns the cards off');
      await page.reload(); await page.waitForTimeout(900);
      ok(await page.evaluate(() => !$('tut') || $('tut').hidden), 'and they stay off after a reload');
      await page.evaluate(() => { const s = JSON.parse(localStorage.getItem(KEY)); delete s.tut; localStorage.setItem(KEY, JSON.stringify(s)); }); await page.reload(); await page.waitForTimeout(900);
      ok(await page.evaluate(() => S.tut.off), 'a save from before the tutorial gets no tutorial');
      await page.click('.resetbtn'); await page.click('.resetbtn'); await page.waitForTimeout(900);
      ok(await page.evaluate(() => tutCur && tutCur.key === 'hi'), 'Reset game starts the tutorial again');
    }
    ok(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
    await browser.close();
  }
})();
