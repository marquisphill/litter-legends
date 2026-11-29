// home practice for clients in line; treat rush (shoo, feed, sulk)
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  { console.log('== home practice (clients in line)');
    const { browser, page, errors } = await open('desk');
    await setup(page);
    const r = await page.evaluate(async () => { const o = S.queue[1]; o.french = false; o.mood = 0; o.warmed = false; o.advised = false; o.bragged = false; S.rep = 6;
      const before = { fee: o.fee, days: o.days }; const rnd = Math.random; Math.random = () => .01;
      const say = f => (o.chat = o.chat || []).push({ from: 'owner', text: 'x', fit: f, mid: 'share' }); say('E'); const a = reply(o.id, 'warm'), b = reply(o.id, 'take'); say('B'); const c = reply(o.id, 'brag'); Math.random = rnd;
      return { fee: o.fee === before.fee, days: o.days === before.days, ch: [a.ch, b.ch, c.ch].join(','), lines: [a.line, b.line], mood: o.mood, hs: headStart(o) }; });
    ok(r.fee && r.days && r.ch === 'prep,prep,prep', `warm / advice / brag with someone in line: no money or days (${r.ch}); owner says "${r.lines[0]}"`);
    ok(r.hs.p > 0, `their mood is +${r.mood}: the cat will arrive ${r.hs.stages} stage(s) ahead with +${r.hs.comfort} confidence`);
    await page.evaluate(() => { selClient = S.queue[1].id; lineChat = S.queue[1].id; lastKey = ''; render(); });
    await page.waitForTimeout(250);
    const chip = await page.evaluate(() => (document.querySelector('#chatsheet .chathead small, .solochat .chathead small') || {}).textContent);
    ok(/🏋️/.test(chip), `chat header shows the practice meter: "${(chip || '').replace(/\s+/g, ' ').trim()}"`);
    await page.screenshot({ path: `${OUT}/prep-chat.png` });
    // a happy client's cat checks in ahead; the money/time rewards still work for owners in the academy
    const k = await page.evaluate(() => { const o = S.queue[1]; o.mood = 5; const id = o.id, i = accept(id); const c = S.slots[i].cat; return { stage: c.stage, comfort: c.comfort, base: CFG.startComfort }; });
    ok(k.stage === 2 && k.comfort === k.base + 40, `mood +5 → checks in on stage ${k.stage + 1} with ${k.comfort} confidence`);
    const e = await page.evaluate(() => { const c = S.slots[1].cat; c.warmed = false; c.french = false; c.upset = false; c.chat.push({ from: 'owner', text: 'x', fit: 'E', mid: 'share' }); const d = c.due; const rnd = Math.random; Math.random = () => .01; const r = reply(c.id, 'warm'); Math.random = rnd; return { ch: r.ch, more: c.due > d }; });
    ok(e.ch === 'days' && e.more, 'an owner whose cat is already enrolled still gives extra days');
    ok(!errors.filter(x => !/404/.test(x)).length, 'no page errors ' + errors.join(' | '));
    await browser.close(); }
  for (const sz of ['desk', 'phone']) {
    console.log('== treat rush', sz);
    const { browser, page, errors } = await open(sz, { dsf: sz === 'phone' ? 2 : 1 });
    await setup(page, { third: true });
    await page.evaluate(() => { $('side').dataset.tab = 'cats'; S.treats = 10; S.coins = 50; lastKey = ''; render(); });
    // 1) shoo in time
    await page.click('.treat'); await page.waitForTimeout(sz === 'phone' ? 700 : 250);
    const a = await page.evaluate(() => ({ zone: !!document.querySelector('.treatzone'), shoo: !!document.querySelector('.shoo'), runners: [...walkers.values()].filter(w => w.mode === 'feast').length }));
    ok(a.zone && a.shoo && a.runners >= 1, `a treat: circle around the cat, ${a.runners} cat(s) come running, 👋 Shoo! shows`);
    await page.evaluate(() => { const s = document.querySelector('.shoo'); if (s) s.click(); }); await page.waitForTimeout(300); // right away: a nearby runner can reach the circle fast
    const b = await page.evaluate(() => ({ zone: !!document.querySelector('.treatzone'), runners: [...walkers.values()].filter(w => w.mode === 'feast').length }));
    ok(!b.zone && b.runners === 0, 'Shoo sends the runners off and the circle goes away');
    await page.evaluate(() => { for (const w of walkers.values()) if (w.mode === 'demand') feed(w.id); });
    // 2) one makes it in: feed it
    await page.waitForTimeout(2500);
    await page.evaluate(() => { const h = walkers.get(S.slots[0].cat.id); const o = [...walkers.values()].find(w => w !== h); o.x = h.x + 18; o.y = h.y; place(o); });
    await page.click('.treat'); let d = null;
    for (let k = 0; k < 30 && !d; k++) { await page.waitForTimeout(200); d = await page.evaluate(() => { const w = [...walkers.values()].find(w => w.mode === 'demand'); return w && w.id; }); }
    ok(!!d && await page.evaluate(() => !!document.querySelector('.demand')), 'a cat that reaches the circle demands a treat (🐟 Treat? with a 10-second bar)');
    await page.screenshot({ path: `${OUT}/rush-${sz}-2.png` });
    const t0 = await page.evaluate(() => S.treats);
    await page.waitForTimeout(sz === 'phone' ? 600 : 0);
    const flag = await page.evaluate(id => { const c = document.querySelector(`.stackcard[data-id="${id}"]`); return !c || c.classList.contains('want'); }, d);
    ok(flag, 'its card in the phone stack is flagged 🐟 (desktop: no stack)');
    await page.click(`.demand[data-id="${d}"]`, { force: true }); await page.waitForTimeout(200);
    const fed = await page.evaluate((id) => ({ mode: walkers.get(id).mode, treats: S.treats, bubble: !!document.querySelector(`.demand[data-id="${id}"]`) }), d);
    ok(!fed.mode && fed.treats === t0 - 1 && !fed.bubble, 'tapping it gives the treat: the cat is happy, one treat used');
    // 3) ignore it: it sulks after 10 seconds
    await page.evaluate(() => { if (feast) endFeast(); });
    await page.waitForTimeout(2500);
    await page.evaluate(() => { TREAT_RUSH.demandSec = 2; const h = walkers.get(S.slots[0].cat.id); const o = [...walkers.values()].find(w => w !== h && w.id !== S.slots[0].cat.id); o.x = h.x + 18; o.y = h.y; place(o); window._o = o.id; const c = S.slots.find(s => s.cat && s.cat.id === o.id).cat; c.stage = 3; window._st = 3; });
    await page.click('.treat'); let sulk = null;
    for (let k = 0; k < 40 && !sulk; k++) { await page.waitForTimeout(200); sulk = await page.evaluate(() => { const c = S.slots.map(s => s.cat).find(c => c && c.id === _o); return c && c.sulkUntil > S.day ? { stage: c.stage, mult: grow(c) } : null; }); }
    const g = await page.evaluate(() => { const c = S.slots.map(s => s.cat).find(c => c && c.id === _o); const was = c.sulkUntil; c.sulkUntil = 0; const n = grow(c); c.sulkUntil = was; return n; });
    ok(sulk && sulk.stage === 2 && Math.abs(sulk.mult / g - .6) < .01, `no treat in time: it slips back a stage (to ${sulk && sulk.stage + 1}) and learns ×${sulk && (sulk.mult / g).toFixed(1)} for a few days`);
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    ok(!errors.filter(x => !/404/.test(x)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
