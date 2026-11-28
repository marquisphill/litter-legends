// dirty litter: uses per stall, less confidence, smell complaints, Change litter; practice cats safe from the dog
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const size of ['desk', 'phone']) {
    console.log('== dirty litter at', size);
    const { browser, page, errors } = await open(size);
    await setup(page);
    // two visits make a stall dirty; the third gives less and says so
    const r = await page.evaluate(() => { const c = S.slots[0].cat, sl = S.slots[0]; sl.uses = 0; const out = [];
      for (let k = 0; k < 3; k++) { c.comfort = 20; const g = litterDone(c.id); out.push({ uses: sl.uses, real: g.real, dirty: g.dirty }); }
      lastKey = ''; render(); return { out, dirtyClass: document.querySelectorAll('.stall')[0].classList.contains('dirty'), stink: !!document.querySelectorAll('.stall')[0].querySelector('.stink'), pips: document.querySelectorAll('.stall')[0].querySelectorAll('.pip.on').length, dirtyN: dirtyStalls() }; });
    ok(!r.out[0].dirty && !r.out[1].dirty && r.out[2].dirty, `visits 1 and 2 on fresh litter, visit 3 on dirty litter: ${JSON.stringify(r.out)}`);
    ok(r.dirtyClass && r.stink && r.pips === 2 && r.dirtyN === 1, 'the stall shows it: two full dots and stink lines');
    const gains = await page.evaluate(() => { const c = S.slots[0].cat, sl = S.slots[0]; let fresh = 0, dirty = 0, minD = 99;
      for (let k = 0; k < 300; k++) { sl.uses = 0; c.comfort = 20; fresh += litterDone(c.id).real; sl.uses = 5; c.comfort = 20; const g = litterDone(c.id).real; dirty += g; minD = Math.min(minD, g); } return { fresh: fresh / 300, dirty: dirty / 300, minD }; });
    ok(gains.dirty < gains.fresh * .7 && gains.minD >= 1, `dirty litter gives less confidence (average ${gains.dirty.toFixed(2)} vs ${gains.fresh.toFixed(2)} fresh), never nothing`);
    await page.screenshot({ path: `${OUT}/litter-dirty-${size}.png` });
    // the pop-up says when the litter was dirty
    await page.evaluate(() => { window._f = []; const o = window.floatAt; window.floatAt = (el, t, g) => { _f.push(t); o(el, t, g); }; const w = walkers.get(S.slots[0].cat.id); S.slots[0].uses = 3; w.use = { dur: 1, bar: document.createElement('div') }; useDone(w); });
    ok(await page.evaluate(() => _f.some(t => /confidence · 💩 dirty litter/.test(t))), 'the pop-up says "dirty litter": ' + await page.evaluate(() => _f[0]));
    // smell complaints get likelier with more dirty stalls
    const sm = await page.evaluate(() => { const rate = n => { S.slots.forEach((s, i) => { s.uses = i < n ? 2 : 0; }); let k = 0; for (let j = 0; j < 2000; j++) if (newOffer().smell) k++; return k / 2000; }; return [0, 1, 2, 3].map(rate); });
    ok(sm[0] === 0 && sm[1] > .1 && sm[1] < .2 && sm[2] > sm[1] && sm[3] > sm[2], `share of new clients who smell it with 0/1/2/3 dirty stalls: ${sm.map(x => Math.round(x * 100) + '%').join(' / ')}`);
    // a new client who smelled it complains right away, and arrives upset
    await page.evaluate(() => { S.slots.forEach(s => { s.uses = 2; }); hushOff(); const o = newOffer(); o.smell = true; o.upset = true; S.queue[2] = o; lastKey = ''; render(); });
    await page.waitForTimeout(2000);
    const c = await page.evaluate(() => { const o = S.queue[2]; return { pill: $('phone').classList.contains('show') && $('phone').querySelector('.notetext').textContent, upset: o.upset, chat: (o.chat || []).map(m => m.text).join(' | '), pending: !!o.smell }; });
    ok(c.pill && /smell|litter|zoo/i.test(c.pill) && c.upset && !c.pending && c.chat.includes(c.pill), `they complain: "${c.pill}" (upset: ${c.upset})`);
    await page.screenshot({ path: `${OUT}/litter-smell-${size}.png` });
    // Change litter: off while everything is fresh, cleans every stall, costs 10
    if (size === 'phone') await page.evaluate(() => { $('side').dataset.tab = 'ups'; });
    const t0 = await page.evaluate(() => ({ badge: ($('b-litter').querySelector('.upbadge') || {}).textContent, dis: $('b-litter').disabled, coins: S.coins }));
    ok(t0.badge === '3' && !t0.dis, `the shop's Litter tile shows ${t0.badge} dirty stalls`);
    await page.click('#b-litter'); await page.waitForTimeout(300);
    const t1 = await page.evaluate(() => ({ uses: S.slots.map(s => s.uses), coins: S.coins, dis: $('b-litter').disabled, badge: !!$('b-litter').querySelector('.upbadge'), stink: document.querySelectorAll('.stall .stink').length, log: S.log[0] }));
    ok(t1.uses.every(u => u === 0) && t1.coins === t0.coins - 10 && t1.dis && !t1.badge && !t1.stink, `Change litter cleans every stall for 10 coins (${t0.coins} → ${t1.coins}); the tile is off until a cat uses one again`);
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // the dog never catches Corner or Panela
  {
    console.log('== practice cats are safe from the dog');
    const { browser, page, errors } = await open('desk');
    // a new game: just Corner and Panela, and the practice dog second in line
    const q = await page.evaluate(() => ({ dog: S.queue[1].dog, practice: S.slots.filter(s => s.cat && s.cat.tutorial).length }));
    ok(q.dog && q.practice === 2, 'new game: Corner and Panela are in, a dog waits second in line');
    const st0 = await page.evaluate(() => S.slots.map(s => s.cat && s.cat.stage));
    await page.evaluate(() => { S.slots.forEach(s => { if (s.cat) s.cat.stage = 3; }); S.slots.push({ cat: null }); lastKey = ''; render(); const o = acceptDog(S.queue[1].id); letDogIn(o); });
    for (let k = 0; k < 40 && await page.evaluate(() => dogs.length); k++) await page.waitForTimeout(250);
    const r1 = await page.evaluate(() => ({ dogs: dogs.length, stages: S.slots.map(s => s.cat && s.cat.stage), log: S.log[0] }));
    ok(!r1.dogs && r1.stages.slice(0, 2).every(x => x === 3), `with only the practice cats in, it catches no one and leaves: "${r1.log}"`);
    // with a client cat in too, it goes for the client cat only
    await page.evaluate(() => { S.queue.forEach(q => { delete q.dog; }); accept(S.queue[0].id); const c = S.slots.find(s => s.cat && !s.cat.tutorial).cat; c.stage = 4; DOG.scareMin = 3; DOG.scareMax = 3; const q = S.queue[0]; q.dog = true; lastKey = ''; render(); const o = acceptDog(q.id); letDogIn(o); });
    for (let k = 0; k < 80 && await page.evaluate(() => dogs.length); k++) await page.waitForTimeout(250);
    const r2 = await page.evaluate(() => ({ dogs: dogs.length, cats: S.slots.filter(s => s.cat).map(s => `${s.cat.name}${s.cat.tutorial ? '(practice)' : ''}:${s.cat.stage + 1}`) }));
    ok(!r2.dogs && r2.cats.filter(x => /practice/.test(x)).every(x => /:4$/.test(x)) && r2.cats.some(x => !/practice/.test(x) && /:3$/.test(x)), 'with a client cat in, only the client cat gets caught: ' + r2.cats.join(', '));
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
