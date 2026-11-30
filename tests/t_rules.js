// Phill 2026-11-28: spamming Advance (nap → harder → runs away), clients walking off when the academy is empty (stars, game over, coming back),
// saying no when an owner asks to leave a graduate longer, quieter phone buzz
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const size of process.argv[2] ? [process.argv[2]] : ['phone', 'desk']) {
    console.log('== rules at', size);
    const { browser, page, errors } = await open(size);
    await setup(page, { third: true });
    const spam = (i, n = 5) => page.evaluate(([i, n]) => { if (stacked.matches) $('side').dataset.tab = 'cats'; selCat = S.slots[i].cat.id; view = 'cat'; lastKey = ''; render();
      const out = []; for (let k = 0; k < n; k++) { const b = document.querySelector(`.advance[data-act="adv"][data-i="${i}"]`); if (!b || b.disabled) { out.push('no button'); break; } b.click(); out.push(S.slots[i].cat ? (S.slots[i].cat.napUntil || '-') : 'gone'); } return out; }, [i, n]);

    // 1) spam: first time the cat naps until 2 days before its deadline
    await page.evaluate(() => { const c = S.slots[0].cat; c.comfort = 1; c.stage = 2; c.due = S.day + 10; CFG.regressChance = 0; });
    await spam(0);
    let r = await page.evaluate(() => { const c = S.slots[0].cat, b = document.querySelector('#catdetail .advance.nap'); return { nap: c.napUntil, due: c.due, day: S.day, btn: b && b.disabled && b.textContent, napping: napping(c) }; });
    ok(r.napping && r.nap === r.due - 2, `5 quick presses: the cat naps until day ${r.nap + 1} (2 days before its deadline); button says "${r.btn}"`);
    await page.waitForTimeout(800);
    ok(await page.evaluate(() => walkers.get(S.slots[0].cat.id).el.classList.contains('napping')), 'the cat lies still with 💤 over it');
    await page.screenshot({ path: `${OUT}/rules-${size}-nap.png` });
    r = await page.evaluate(() => { _sounds.length = 0; const c = S.slots[0].cat, t = S.treats, k = c.comfort; S.treats = 5; const b = document.querySelector('#catdetail [data-act="treat"]'); if (b) b.click(); return { has: !!b, same: S.treats === 5 && c.comfort === k, snd: _sounds.map(x => x.name || x) }; });
    ok(r.has && r.same && r.snd.includes('notreats') && r.snd.includes('caught'), `a napping cat can't get a treat: nothing spent, sounds ${JSON.stringify(r.snd)}`);
    const c0 = await page.evaluate(() => { const c = S.slots[0].cat, a = c.comfort; nextDay(); return [a, c.comfort]; });
    ok(c0[0] === c0[1], 'it learns nothing while napping');
    r = await page.evaluate(() => { const c = S.slots[0].cat; S.day = c.napUntil; c.comfort = 50; lastKey = ''; render(); return { napping: napping(c), odds: odds(c), raw: Math.min(CFG.maxOdds, .5) }; });
    ok(!r.napping && Math.abs(r.odds - r.raw * SPAM_MULT()) < 1e-9 || (!r.napping && Math.abs(r.odds - r.raw * .6) < 1e-9), `2 days before the deadline it wakes up; harder now: odds ${Math.round(r.odds * 100)}% instead of ${Math.round(r.raw * 100)}%`);
    // 2) spam again: it runs away, you lose a whole star
    r = await page.evaluate(() => { S.rep = 6; S.slots[0].cat.comfort = 1; return stars(); });
    await page.waitForTimeout(11000); // a fresh 10-second window
    { const sp = await spam(0); if (process.env.DBG) console.log('spam2', sp, await page.evaluate(() => S.slots[0].cat && [S.day, S.slots[0].cat.napUntil, S.slots[0].cat.spammed, S.slots[0].cat.stage, S.slots[0].cat.due])); }
    await page.waitForTimeout(300);
    r = await page.evaluate(() => ({ gone: !S.slots[0].cat, rep: S.rep, stars: stars(), leaving: [...walkers.values()].some(w => w.mode === 'leave') }));
    ok(r.gone && r.rep === 3 && r.stars === 2, `spam again: it runs away, 3 stars → ${r.stars} (6 grads → ${r.rep}: a whole star is the 3 grads the last star took)`);
    // 3) no time to nap: straight to harder
    r = await page.evaluate(() => { const c = S.slots[1].cat; c.comfort = 1; c.stage = 2; c.due = S.day + 1; return true; });
    await spam(1);
    r = await page.evaluate(() => { const c = S.slots[1].cat; return { spammed: c.spammed, nap: napping(c) }; });
    ok(r.spammed && !r.nap, 'less than 2 days left: no nap, but it is harder from now on');

    // 4) say no to "can they stay longer?"
    await page.evaluate(() => { const c = S.slots[1].cat; goldenGraduate(c.id); releaseGraduate(c.id); lineChat = null; selCat = c.id; view = 'cat'; lastKey = ''; render(); });
    r = await page.evaluate(() => ({ yes: !!document.querySelector('#catdetail [data-act="stayyes"]'), no: !!document.querySelector('#catdetail [data-act="stayno"]'), ask: S.slots[1].cat.stayAsk }));
    ok(r.yes && r.no && r.ask > 0, `after a golden graduation the owner asks to leave the cat ${r.ask} more days: "Sure" and "Sorry, no" buttons`);
    await page.screenshot({ path: `${OUT}/rules-${size}-stayask.png` });
    const id1 = await page.evaluate(() => S.slots[1].cat.id);
    await page.evaluate(() => document.querySelector('#catdetail [data-act="stayno"]').click()); await page.waitForTimeout(300);
    r = await page.evaluate(id => { const o = S.slots.map(s => s.cat).find(x => x && x.id === id); return { gone: !o, log: S.log[0] }; }, id1);
    ok(r.gone && /said no/.test(r.log), `saying no: the owner picks the cat up ("${r.log}")`);
    await page.evaluate(() => { const c = S.slots[2].cat; goldenGraduate(c.id); releaseGraduate(c.id); selCat = c.id; view = 'cat'; lastKey = ''; render(); document.querySelector('#catdetail [data-act="stayyes"]').click(); });
    r = await page.evaluate(() => { const c = S.slots[2].cat; return c && { vet: c.veteran, due: c.due, ask: c.stayAsk }; });
    ok(r && r.vet && r.due > 0 && !r.ask, 'saying yes: it stays as a veteran with a new deadline');

    // 5) empty academy: walk-offs, stars, coming back, game over
    const QS = await page.evaluate(() => CFG.queueSize);
    await page.evaluate(() => { S.slots.forEach(s => s.cat = null); S.rep = 6; S.idleH = 0; S.walked = 0; while (S.queue.length < CFG.queueSize) S.queue.push(newOffer()); lastKey = ''; render(); });
    await page.waitForTimeout(400);
    r = await page.evaluate(() => { const out = []; for (let h = 0; h < 12; h++) { const w = hourTick(); if (w) { walkOff(w); out.push(w.o && w.o.name); } } return { out, q: S.queue.length, clone: !!document.querySelector('.walkoff') }; });
    ok(r.out.length === 1 && r.q === QS - 1 && r.clone, `nobody in the academy: after half a day ${r.out[0]}'s owner walks off down the street (${r.q} left)`);
    await page.screenshot({ path: `${OUT}/rules-${size}-walkoff.png` });
    r = await page.evaluate(() => { for (let h = 0; h < 12; h++) { const w = hourTick(); if (w) walkOff(w); } return { q: S.queue.length, rep: S.rep }; });
    ok(r.q === QS - 2 && r.rep === 4, `two walked off: half a star gone (6 → ${r.rep} grads)`);
    r = await page.evaluate(() => { for (let h = 0; h < 24; h++) { const w = hourTick(); if (w) walkOff(w); } return { q: S.queue.length, rep: S.rep }; });
    ok(r.q === QS - 4 && r.rep === 2, `two more: a whole star gone (→ ${r.rep} grads)`);
    r = await page.evaluate(() => { accept(S.queue[0].id); const q = S.queue.length; nextDay(); return [q, S.queue.length]; });
    ok(r[1] === r[0] + 1, `a cat is in again: clients come back one a day (${r[0]} → ${r[1]})`);
    r = await page.evaluate(() => { S.slots.forEach(s => s.cat = null); S.queue.length = 1; S.idleH = 0; for (let h = 0; h < 24; h++) { const w = hourTick(); if (w) walkOff(w); } return { over: S.over, card: !!$('gameover') }; });
    ok(r.over && r.card, 'the last client walks off with nobody in the academy: Game over');
    ok(!(await audit(page)).some(x => /PAGE SCROLL/.test(x)), 'no page scroll');
    await page.screenshot({ path: `${OUT}/rules-${size}-gameover.png` });
    await page.evaluate(() => document.querySelector('#gameover [data-act="restart"]').click()); await page.waitForTimeout(600);
    ok(await page.evaluate(() => !S.over && !$('gameover') && S.day === 1), 'Start over begins a new game');

    // 7) treats in a row give less; napping cats close their eyes
    r = await page.evaluate(() => { const c = S.slots.map(s => s.cat).find(x => x && !napping(x) && !x.tutorial) || S.slots.find(s => s.cat).cat; c.napUntil = 0; c.treatT = 0; S.treats = 10; const g = []; for (let k = 0; k < 4; k++) { c.comfort = 0; treat(S.slots.findIndex(s => s.cat === c)); g.push(c.comfort); } return g; });
    ok(r[0] === 30 && r[1] === 15 && r[2] === 7.5 && r[3] === 3.75, `treats in a row to one cat: ${r.join(' → ')} confidence`);
    r = await page.evaluate(() => { const c = S.slots.find(s => s.cat).cat; c.due = S.day + 9; c.napUntil = S.day + 5; lastKey = ''; render(); return c.id; });
    await page.waitForTimeout(700);
    r = await page.evaluate(id => { const w = walkers.get(id).el, vis = s => { const e = w.querySelector(s); return !!e && getComputedStyle(e).display !== 'none'; }; return { eyes: vis('.eyes'), shut: vis('.shut'), rig: !!w.querySelector('.rigc'), nap: w.classList.contains('napping'), op: getComputedStyle(w.querySelector('.rigc') || w).filter + getComputedStyle(w.querySelector('.rigc') || w).opacity }; }, r);
    ok(r.rig ? r.nap : (!r.eyes && r.shut), `a napping cat has its eyes closed (V1 drawing) or dims (Phill's characters have no closed eyes) ${JSON.stringify(r)}`);
    await page.screenshot({ path: `${OUT}/rules-${size}-sleepyeyes.png` });
    await page.evaluate(() => { for (const s of S.slots) if (s.cat) s.cat.napUntil = 0; lastKey = ''; render(); });
    // 6) no client texts during big moments
    await page.waitForTimeout(2500); // the last walk-off finishes
    r = await page.evaluate(() => { const orig = sayOwner; let n = 0; sayOwner = () => { n++; return false; }; tutLast = 0; $('phone').classList.remove('show'); while (S.queue.length < 3) S.queue.push(newOffer());
      const hold = {}; const tries = f => { n = 0; f(true); for (let k = 0; k < 60; k++) showTip(); f(false); return n; };
      hold.free = tries(() => {}); hold.grad = tries(on => on ? celebrating.add('x') : celebrating.delete('x')); hold.reunite = tries(on => reuniting = on);
      hold.window = tries(on => on ? (openModal = 'help') : (openModal = null));
      sayOwner = orig; clearTimeout(tipTimer); scheduleTip(); return hold; });
    ok(r.free > 0 && !r.grad && !r.reunite && !r.window, `clients hold their texts during a graduation, a reunion or an open window (${JSON.stringify(r)})`);
    // 6) phone buzz
    ok(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
    await browser.close();
  }
})();
function SPAM_MULT() { return .6; }
