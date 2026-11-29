// dirty litter: uses per stall, less confidence, smell lowers the price (only effect), tap 5 times to clean; practice cats safe from the dog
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
    const sm = await page.evaluate(() => { const rate = n => { S.slots.forEach((s, i) => { s.uses = i < n ? 2 : 0; }); let k = 0; for (let j = 0; j < 2000; j++) if (newOffer().smelled) k++; return k / 2000; }; return [0, 1, 2, 3].map(rate); });
    ok(sm[0] === 0 && sm[1] > .1 && sm[1] < .2 && sm[2] > sm[1] && sm[3] > sm[2], `share of new clients who smell it with 0/1/2/3 dirty stalls: ${sm.map(x => Math.round(x * 100) + '%').join(' / ')}`);
    // the lower price is the only effect: no complaint, not upset, mood unchanged
    await page.evaluate(() => { S.slots.forEach(s => { s.uses = 2; }); hushOff(); let o; do o = newOffer(); while (!o.smelled || o.dog || o.greet); S.queue[2] = o; lastKey = ''; render(); });
    await page.waitForTimeout(2000);
    const c = await page.evaluate(() => { const o = S.queue[2]; return { pill: $('phone').classList.contains('show'), upset: !!o.upset, mood: o.mood || 0, chat: (o.chat || []).length }; });
    ok(!c.pill && !c.upset && c.mood === 0 && !c.chat, `a client who smells it doesn't complain or arrive upset (notification ${c.pill}, upset ${c.upset}, mood ${c.mood}, messages ${c.chat})`);
    // a client who smells it lowers their price
    const fee = await page.evaluate(() => { const avg = d => { S.slots.forEach(s => { s.uses = d ? 2 : 0; }); let t = 0, m = 0; for (let j = 0; j < 3000; j++) { const o = newOffer(); if (!o.dog && (!d || o.smelled)) { t += o.fee; m++; } } return [t / m, m]; };
      const [clean] = avg(false), [smelly, m] = avg(true); return { clean, smelly, m, cut: LITTER.smellFeeCut }; });
    ok(fee.m > 50 && fee.smelly < fee.clean * .9 && fee.smelly > fee.clean * .75, `clients who smell it ask less: ${Math.round(fee.smelly)} vs ${Math.round(fee.clean)} coins on average (cut ${Math.round(fee.cut * 100)}%)`);
    // cleaning: no shop tile; tap a dirty litter 5 times, free
    if (size === 'phone') await page.evaluate(() => { $('side').dataset.tab = 'ups'; });
    const t0 = await page.evaluate(() => { S.slots.forEach((s, i) => { s.uses = i === 1 ? 0 : 2; s.scrub = 0; }); hushOff(); lastKey = ''; render(); return { tile: !!$('b-litter'), btns: document.querySelectorAll('.scrub').length, coins: S.coins, label: (document.querySelector('.stall .scrub') || {}).textContent }; });
    if (size === 'phone') await page.evaluate(() => { $('side').dataset.tab = 'cats'; });
    ok(!t0.tile && t0.btns === 2 && /🧽\s*5/.test(t0.label), `no Change litter in the shop; each dirty stall has a sponge showing "${t0.label}" (${t0.btns} sponges for 2 dirty stalls)`);
    await page.screenshot({ path: `${OUT}/litter-sponge-${size}.png` });
    const taps = [];
    for (let k = 0; k < 5; k++) { await page.click('.stall:nth-child(1) .scrub', { force: true }); await page.waitForTimeout(120);
      taps.push(await page.evaluate(() => ({ uses: S.slots[0].uses, left: (document.querySelector('.stall:nth-child(1) .scrub b') || {}).textContent || '-' }))); }
    const t1 = await page.evaluate(() => ({ coins: S.coins, stink0: !!document.querySelectorAll('.stall')[0].querySelector('.stink'), dirty2: S.slots[2].uses, sponges: document.querySelectorAll('.scrub').length, snd: _sounds.filter(x => /litter(scrub|change)/.test(x)), log: S.log[0] }));
    ok(taps.slice(0, 4).every(t => t.uses === 2) && taps.map(t => t.left).slice(0, 4).join() === '4,3,2,1', `taps 1–4 count down: ${taps.map(t => t.left).join(' → ')}`);
    ok(taps[4].uses === 0 && !t1.stink0 && t1.dirty2 === 2 && t1.sponges === 1 && t1.coins === t0.coins, `the 5th tap cleans only that stall, free (coins ${t0.coins} → ${t1.coins}): "${t1.log}"`);
    ok(t1.snd.join() === 'litterscrub,litterscrub,litterscrub,litterscrub,litterscrub,litterchange', 'every tap scoops; the 5th also calls litterchange: ' + t1.snd.join(', '));
    ok(await page.evaluate(() => scrubLitter(1) === -1), 'tapping a fresh stall does nothing');
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // a messy academy (dirty stall or litter to sweep) makes a failed Advance 40% likelier to slip a stage
  {
    console.log('== slip-back chance and mess');
    const { browser, page, errors } = await open('desk');
    await setup(page);
    const r = await page.evaluate(() => { const rate = mess => { S.slots.forEach(s => { s.uses = mess === 'dirty' ? 2 : 0; }); S.event = mess === 'floor' ? { type: 'litter', spots: [{ x: 30, y: 40 }] } : null;
        const i = S.slots.findIndex(s => s.cat && !s.cat.tutorial), c = S.slots[i].cat; let back = 0, fails = 0;
        for (let k = 0; k < 4000; k++) { c.stage = 3; c.comfort = 0; c.blocked = false; c.napUntil = 0; SPAM_LOG.clear(); const o = advance(i); if (o === 'stay' || o === 'back') { fails++; if (o === 'back') back++; } }
        return [slipChance(), back / fails, fails]; };
      return { clean: rate('clean'), dirty: rate('dirty'), floor: rate('floor') }; });
    ok(Math.abs(r.clean[0] - .35) < 1e-9 && Math.abs(r.dirty[0] - .49) < 1e-9 && Math.abs(r.floor[0] - .49) < 1e-9, `slip chance: clean ${r.clean[0]}, dirty stall ${r.dirty[0].toFixed(2)}, litter on the floor ${r.floor[0].toFixed(2)}`);
    ok(r.clean[2] > 500 && Math.abs(r.clean[1] - .35) < .05 && Math.abs(r.dirty[1] - .49) < .05 && Math.abs(r.floor[1] - .49) < .05, `measured on failed Advances: ${[r.clean, r.dirty, r.floor].map(x => Math.round(x[1] * 100) + '%').join(' / ')} (fails ${r.clean[2]})`);
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // the dog never catches Corner or Panela
  {
    console.log('== practice cats are safe from the dog');
    const { browser, page, errors } = await open('desk');
    // a new game: just Corner and Panela, and no dogs in line during practice (Phill: dogs come after practice)
    const q = await page.evaluate(() => { let d = 0; for (let k = 0; k < 500; k++) if (newOffer().dog) d++; return { dog: S.queue.some(o => o.dog) || d > 0, practice: S.slots.filter(s => s.cat && s.cat.tutorial).length }; });
    ok(!q.dog && q.practice === 2, 'new game: Corner and Panela are in, and no dog comes while they are');
    await page.evaluate(() => { while (S.queue.length < 2) S.queue.push(newOffer()); const o = newOffer(); o.dog = true; S.queue[1] = o; }); // a new game's street starts empty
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
