// dogs in cat costumes: in line, the chase, stage losses, running out, Shoo x3
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
async function withDog(page, o = {}) {
  await page.evaluate((o) => {
    fresh(); S.day = 9; S.coins = 300; S.tutGrads = 2; S.tutorialReward = true; S.up.bath = 2;
    S.slots = [{ cat: null }, { cat: null }, { cat: null }, { cat: null }];
    S.queue = [newOffer(), newOffer(), newOffer()];
    for (let k = 0; k < 3; k++) { const q = S.queue[0]; accept(q.id); }
    S.slots.forEach((s, i) => { if (s.cat) { s.cat.stage = 3 + (i % 2); s.cat.comfort = 40; } });
    S.queue.forEach(q => { delete q.dog; }); const d = S.queue[1]; d.dog = true; d.name = 'Biscuit'; d.pers = 'steady';
    if (o.need) { DOG.scareMin = o.need; DOG.scareMax = o.need; }
    save(); lastKey = ''; selClient = d.id; render();
  }, o);
  await page.waitForTimeout(500);
}
(async () => {
  for (const size of ['desk', 'phone', 'big']) {
    console.log('== dog at', size);
    const { browser, page, errors } = await open(size);
    await withDog(page, { need: 2 });
    // in line: drawn as a dog in costume (subtle), on the street and the door card
    const line = await page.evaluate(() => { const b = $('clients').children[1], isDog = h => h.includes('M-9.6 -41.5') || h.includes('rigc dog'); /* V1 drawing or V2's dog rig */ return { dogEars: isDog(b.innerHTML), nose: b.innerHTML.includes('rx="2.7" ry="1.8"') || b.innerHTML.includes('rigc dog'), name: S.queue[1].name, others: [0, 2].map(k => isDog($('clients').children[k].innerHTML)) }; });
    ok(line.dogEars && line.nose && !line.others.some(Boolean), 'the dog waits in line in its costume (floppy ears, dog nose); the others are cats');
    const s0 = await page.evaluate(() => ({ stages: S.slots.map(s => s.cat && s.cat.stage), slots: S.slots.filter(s => s.cat).length }));
    await page.evaluate(() => { if (demoL() || stacked.matches) $('side').dataset.tab = 'door'; lastKey = ''; render(); });
    await page.waitForTimeout(300);
    const clip = await page.evaluate(() => { const r = $('clients').children[1].getBoundingClientRect(); return { x: Math.max(0, r.left - 20), y: Math.max(0, r.top - 10), width: r.width + 40, height: r.height + 20 }; });
    await page.screenshot({ path: `${OUT}/dog-line-${size}.png`, clip });
    await page.evaluate(() => { const b = [...document.querySelectorAll('[data-act="accept"]')].find(x => x.dataset.id === S.queue[1].id && x.getBoundingClientRect().width > 0); b.click(); });
    await page.waitForTimeout(400);
    const a = await page.evaluate(() => ({ dogs: dogs.length, inQueue: S.queue.some(q => q.dog && q.name === 'Biscuit'), slots: S.slots.filter(s => s.cat).length, btn: !!document.querySelector('.catchme.dogshoo'), txt: (document.querySelector('.catchme.dogshoo') || {}).textContent, log: S.log[0] }));
    ok(a.dogs === 1 && !a.inQueue && a.slots === s0.slots, `taking it lets the dog loose (no stall used, owner gone): ${a.log}`);
    ok(a.btn && /Shoo!\s*3/.test(a.txt), 'a Shoo! sign with 3 taps to go: ' + a.txt);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${OUT}/dog-chase-${size}.png` });
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    // it catches 2 cats and runs out
    let r = null;
    for (let k = 0; k < 120; k++) { await page.waitForTimeout(250); r = await page.evaluate(() => ({ n: dogs.length, mode: dogs[0] && dogs[0].mode, scared: dogs[0] ? dogs[0].scared : null })); if (!r.n) break; }
    const s1 = await page.evaluate(() => S.slots.map(s => s.cat && s.cat.stage));
    const lost = s0.stages.map((v, i) => v == null ? 0 : v - s1[i]);
    ok(!r.n, 'the dog ran out the door on its own');
    ok(lost.filter(x => x === 2).length === 2 && lost.every(x => x === 0 || x === 2), `two cats lost 2 stages each: ${JSON.stringify(s0.stages)} → ${JSON.stringify(s1)}`);
    ok(await page.evaluate(() => S.log.some(l => /ran out the door after catching 2 cats/.test(l))), 'the log says it ran out after catching 2');
    ok(await page.evaluate(() => !document.querySelector('.walker.dog,.catchme.dogshoo')), 'nothing left behind');
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // Shoo x3
  {
    console.log('== shoo the dog');
    const { browser, page, errors } = await open('desk');
    await withDog(page, { need: 3 });
    await page.evaluate(() => { DOG.speed = .05; DOG.giveUpSec = 999; }); // slow it down so it can't catch anyone first
    const s0 = await page.evaluate(() => S.slots.map(s => s.cat && s.cat.stage));
    await page.evaluate(() => { const b = [...document.querySelectorAll('[data-act="accept"]')].find(x => x.dataset.id === S.queue[1].id); b.click(); });
    await page.waitForTimeout(900);
    await page.click('.catchme.dogshoo', { force: true }); await page.waitForTimeout(250);
    const t1 = await page.evaluate(() => ({ txt: document.querySelector('.catchme.dogshoo').textContent, mode: dogs[0].mode }));
    ok(/Shoo!\s*2/.test(t1.txt) && t1.mode === 'chase', 'one tap: still here, 2 to go');
    await page.click('.walker.dog', { force: true }); await page.waitForTimeout(250); // tapping the dog itself counts too
    const t2 = await page.evaluate(() => ({ txt: document.querySelector('.catchme.dogshoo').textContent, mode: dogs[0].mode }));
    ok(/Shoo!\s*1/.test(t2.txt) && t2.mode === 'chase', 'tapping the dog counts too: 1 to go');
    await page.click('.catchme.dogshoo', { force: true }); await page.waitForTimeout(300);
    const t3 = await page.evaluate(() => ({ mode: dogs[0] && dogs[0].mode, btn: !!document.querySelector('.catchme.dogshoo'), log: S.log[0] }));
    ok(t3.mode === 'leave' && !t3.btn, 'third tap: it runs out: ' + t3.log);
    await page.evaluate(() => { DOG.runSpeed = 3; });
    for (let k = 0; k < 80 && await page.evaluate(() => dogs.length); k++) await page.waitForTimeout(250);
    ok(await page.evaluate(() => !dogs.length), 'and it is gone');
    const s1 = await page.evaluate(() => S.slots.map(s => s.cat && s.cat.stage));
    ok(JSON.stringify(s0) === JSON.stringify(s1), 'nobody was caught: ' + JSON.stringify(s1));
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // only one cat: catches it and leaves; a cat on stage 1 can't drop lower; reduced motion
  {
    console.log('== one cat on stage 1, reduced motion');
    const { browser, page, errors } = await open('desk', { reduce: true });
    await page.evaluate(() => {
      fresh(); S.day = 9; S.tutGrads = 2; S.tutorialReward = true; S.slots = [{ cat: null }, { cat: null }, { cat: null }];
      S.queue = [newOffer(), newOffer(), newOffer()]; S.queue.forEach(q => { delete q.dog; }); accept(S.queue[0].id); S.slots[0].cat.stage = 0; S.queue[0].dog = true; save(); lastKey = ''; render();
    });
    await page.waitForTimeout(300);
    await page.evaluate(() => { const b = [...document.querySelectorAll('[data-act="accept"]')].find(x => x.dataset.id === S.queue[0].id); b.click(); });
    for (let k = 0; k < 40 && await page.evaluate(() => dogs.length); k++) await page.waitForTimeout(250);
    const r = await page.evaluate(() => ({ n: dogs.length, st: S.slots[0].cat.stage, log: S.log.slice(0, 3).join(' / ') }));
    ok(!r.n && r.st === 0, 'with one cat it catches it (already on stage 1, stays there) and leaves: ' + r.log);
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // dogs show up in line now and then, never as twins, not before DOG.fromDay
  {
    console.log('== how often dogs show up');
    const { browser, page, errors } = await open('desk');
    const n = await page.evaluate(() => { const first = S.queue.map(q => !!q.dog); S.tutDog = true; S.slots.forEach(s => { if (s.cat) s.cat.tutorial = false; }); S.day = 20; let d = 0, tw = 0; for (let k = 0; k < 2000; k++) { const o = newOffer(); if (o.dog) { d++; if (twinOf(o)) tw++; } } return { d, tw, first }; });
    ok(n.d > 120 && n.d < 290 && !n.tw, `about ${(n.d / 20).toFixed(1)}% of new clients have a dog (DOG.chance ${0.1 * 100}%), never a twin`);
    ok(!n.first.some(Boolean), 'a new game: Corner and Panela are in, and no dog is in line (dogs come after practice) ' + JSON.stringify(n.first));
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
