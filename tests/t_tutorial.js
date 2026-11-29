// tutorial T1–T5: basics with Corner and Panela, first client, the line outside, escapes + treat rush, French owners + twins; nothing before its stage; then first-time cards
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
    const bad = [], shown = [], extra = [];
    // wait for a card; check it, screenshot it
    const card = async (key, ms = 8000) => {
      if (extra.includes(key)) return { key, title: '(came up on its own earlier)', text: '' };
      for (let t = 0; t < ms; t += 200) {
        const c = await page.evaluate(() => { const el = $('tut'); if (!el || el.hidden || !tutCur) return null; const r = el.querySelector('.tutcard').getBoundingClientRect(), cd = el.querySelector('.tutcard');
          return { key: tutCur.key, at: tutCur.d.at || null, title: cd.querySelector('.tuttitle').textContent, text: cd.querySelector('p').textContent,
            inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, fits: cd.scrollHeight <= cd.clientHeight + 1, rect: [r.left, r.top, r.right, r.bottom] }; });
        if (c && c.key !== key && await page.evaluate(() => !!document.querySelector("#tut .tutnext"))) { if (process.env.DBG) console.log("extra", c.key, "waiting for", key, await page.evaluate(() => [S.tut.stage, S.day, S.tut.stageDay])); extra.push(c.key); await page.evaluate(() => document.querySelector('#tut .tutnext').click()); await page.waitForTimeout(300); continue; }
        if (c && c.key === key) {
          await page.waitForTimeout(500);
          if (c.at && !(await page.evaluate(() => !$('tut').classList.contains('nospot')))) bad.push(`${key}: found nothing to point at (${c.at})`);
          if (!c.inside) bad.push(`${key}: off screen`); if (!c.fits) bad.push(`${key}: text doesn't fit`);
          if (/\{|\}|\*\*/.test(c.text + c.title)) bad.push(`${key}: unfilled {placeholder} or **`);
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
    const days = async n => { await page.waitForTimeout(700); return page.evaluate(n => { for (const s of S.slots) if (s.cat && s.cat.due != null) s.cat.due += n; for (let k = 0; k < n; k++) nextDay(); lastKey = ''; render(); }, n); }; // deadlines move along so no client cat leaves mid-tutorial
    const stage = () => page.evaluate(() => S.tut.stage);
    const quiet = () => page.evaluate(() => !S.queue.some(o => o.french || o.dog || twinOf(o)) && !feast && !dogs.length && ![...walkers.values()].some(w => w.mode === 'escape'));
    await page.evaluate(() => { window._buzz = 0; new MutationObserver(() => { if ($('phone') && $('phone').classList.contains('show') && !S.tut.off && S.tut.stage <= 5) window._buzz++; }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] }); });
    await page.evaluate(() => { TUTORIAL.gapHours = 3; }); // a shorter breather between cards so the test runs faster (checked once below)
    // T1: basics only, nobody outside, no messages
    let r0, c = await card('hi');
    ok(c && c.at === 'advance', `T1 opens with "${c && c.title}", pointing at Advance`);
    const h0 = await page.evaluate(() => S.hour); await page.waitForTimeout(2300);
    ok(await page.evaluate(() => S.hour) === h0, 'the clock waits while a card is up');
    await next(); c = await card('treat'); await next(); c = await card('stars'); await next();
    ok(await page.evaluate(() => $('tut').hidden && S.queue.length === 0 && !document.querySelector('#clients .client')), 'T1 is three cards (Advance, treats, stars); nobody is waiting outside');
    await page.waitForTimeout(4000);
    ok(await page.evaluate(() => !$('phone').classList.contains('show') && S.tut.stage === 1), 'no owner messages during T1');
    ok(await page.evaluate(() => !S.tut.seen.nap), 'nothing about spamming unless the player spams');
    await page.evaluate(() => { const i = S.slots.findIndex(s => s.cat && s.cat.name === 'Panela'); S.slots[i].cat.comfort = 0; selCat = S.slots[i].cat.id; view = 'cat'; lastKey = ''; render(); if (stacked.matches) $('side').dataset.tab = 'cats';
      for (let k = 0; k < 5; k++) { const b = document.querySelector(`.advance[data-act="adv"][data-i="${i}"]`); if (b && !b.disabled) b.click(); } });
    c = await card('nap'); ok(c && /nap/i.test(c.title + c.text) && await page.evaluate(() => napping(S.slots.find(s => s.cat && s.cat.name === 'Panela').cat)), `spamming Advance on Panela: she naps, and the card says why ("${c && c.title}")`); await next();
    // T2: the first practice graduate brings the first client
    await page.evaluate(() => { const i = S.slots.findIndex(s => s.cat && s.cat.name === 'Corner'); S.slots[i].cat.stage = 6; S.slots[i].cat.comfort = 100; CFG.maxOdds = 1; selCat = S.slots[i].cat.id; view = 'cat'; lastKey = ''; render(); if (stacked.matches) $('side').dataset.tab = 'cats'; });
    await tap('#catdetail .actions .advance');
    c = await card('arrive', 15000);
    ok(c && await stage() === 2 && await page.evaluate(() => S.queue.length === 1), 'Corner graduates → T2: one client arrives, the card waits for Take or Cancel contract');
    await tap('#catdetail .doorstack .take:not([disabled]), #door .take:not([disabled])');
    await page.waitForTimeout(1200); ok(await page.evaluate(() => !tutCur), 'a breather before the next card');
    c = await card('chat');
    ok(c && await page.evaluate(() => S.queue.length === 0), `the cat comes in ("${c && c.title}"), and nobody new lines up yet`); await next();
    await page.evaluate(() => { S.treats = 5; const c = S.slots.map(s => s.cat).find(x => x && !x.tutorial); const i = S.slots.findIndex(s => s.cat === c); treat(i); if (typeof startFeast === 'function') startFeast(c.id); });
    ok(await quiet(), 'no treat rush, escape, dog, French owner or twin before their tutorial');
    // T3: a day later, another client; the line outside, expel
    await days(await page.evaluate(() => TUTORIAL.days[0])); c = await card('line', 8000);
    ok(c && await stage() === 3 && await page.evaluate(() => S.queue.length === 1), 'two days later → T3: another client comes; card about the line, haggling, advice, cancelling');
    await next(); c = await card('expel'); await next();
    ok(await quiet(), 'still no rush, escape, dog, French owner or twin in T3');
    // T4: escapes and treat rushes
    await days(await page.evaluate(() => TUTORIAL.days[1])); c = await card('rush', 8000);
    ok(c && await stage() === 4 && await page.evaluate(() => document.querySelectorAll('#tut .tutpics figure').length === 2), 'three days later → T4: treat rush card with still pictures');
    await next(); c = await card('escape', 8000); await tap('.catchme:not(.shoo):not(.dogshoo)'); await page.waitForTimeout(600);
    ok(c && await page.evaluate(() => tutCur && tutCur.key === 'escape' && /Gotcha/.test(document.querySelector('#tut .tutafter').textContent)), 'an escape is set up; Catch! → "Gotcha" until Got it'); await next();
    ok(await page.evaluate(() => !S.queue.some(o => o.french || twinOf(o))), 'no French owners or twins before T5');
    // T5: French owners and twins, then done
    await days(await page.evaluate(() => TUTORIAL.days[2])); c = await card('french', 10000);
    ok(c && await stage() === 5, 'three days later → T5: a French owner joins the line, with its card'); await next();
    c = await card('twins', 10000); ok(!!c, `a twin shows up: "${c && c.title}"`); await next();
    c = await card('done', 10000); await next();
    ok(await page.evaluate(() => S.tut.stage === 6 && !S.tut.off), 'tutorial done after T5');
    ok(await page.evaluate(() => window._buzz === 0), 'no client sent a message during the whole tutorial');
    r0 = await page.evaluate(() => { const kinds = {}, real = Math.random, orig = sayOwner; let n = 0;
      sayOwner = (o, l, b, k) => { kinds[k] = (kinds[k] || 0) + 1; return false; };
      tutLast = Date.now(); showTip(); const quiet = !Object.keys(kinds).length; tutLast = 0;
      for (let k = 0; k < 400; k++) showTip(); const calmNow = calm();
      S.tut.seen.dirty = S.tut.seen.mess = true; const after = calm(); sayOwner = orig; clearTimeout(tipTimer); scheduleTip();
      return { quiet, kinds, calmNow, after }; });
    ok(r0.quiet && r0.calmNow && !r0.kinds.complaint && Object.keys(r0.kinds).length && !r0.after, `right after the tutorial: no message for a bit after a card, then only nice ones (${JSON.stringify(r0.kinds)}); complaints start once the dirty litter and sweeping cards have shown`);
    r0 = await page.evaluate(() => { const caps = [lineCap()], d0 = S.day; for (let k = 0; k < 12; k++) { S.day++; caps.push(lineCap()); } S.day = d0;
      while (S.queue.length < 2) S.queue.push(newOffer()); S.queue.forEach(q => delete q.dog); const q0 = S.queue.length, i = S.slots.findIndex(s => !s.cat); if (i < 0) S.slots.push({ cat: null }); accept(S.queue[0].id); return { caps, q0, q1: S.queue.length }; });
    ok(r0.caps[0] === 2 && r0.caps[3] === 3 && r0.caps[12] === 6 && r0.q1 === r0.q0 - 1, `the line starts small and grows (max by day: ${r0.caps.join(',')}); a client you take isn't replaced right away`);
    ok(await page.evaluate(() => { let d = 0; for (let k = 0; k < 400; k++) if (newOffer().dog) d++; return d > 0 || S.slots.some(s => s.cat && s.cat.tutorial); }), 'dogs can show up now (once Panela is done too)');
    if (size === 'phone' || size === 'desk' || size === 'fold') {
      await page.evaluate(() => { for (const s of S.slots) if (s.cat && s.cat.tutorial) s.cat = null; const o = newOffer(); Object.assign(o, { dog: true, french: false }); letDogIn(o); });
      c = await card('dog'); ok(c && await page.evaluate(() => document.querySelectorAll('#tut .tutpics figure').length === 2), 'after the tutorial the first dog gets its card with still pictures'); await next();
    }
    ok(!bad.length, `${shown.length} cards (+ first-time cards that came up on their own: ${extra.join(', ') || 'none'}), each points at its thing, stays on screen, fits, no page scroll` + (bad.length ? ': ' + bad.join('; ') : ''));
    if (size === 'desk') {
      await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(800);
      c = await card('hi'); await tap('#tut .tutskip'); await page.waitForTimeout(300);
      ok(await page.evaluate(() => S.tut.off && (!$('tut') || $('tut').hidden) && S.queue.length === 0), 'Skip tutorial turns the cards off; nobody is outside yet');
      r0 = await page.evaluate(() => { const q = []; for (let k = 0; k < 4; k++) { nextDay(); q.push(S.queue.length); } return q; });
      ok(r0.join() === '0,1,1,2', `then a client comes every 2 days (line by day: ${r0.join(', ')})`);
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
