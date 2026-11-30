// the three upgrades, Level 1 complete, old-save refunds, the litter-use bar
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const STALL_WAIT = 8200;
(async () => {
  for (const size of ['desk', 'big', 'phone']) {
    console.log('== shop and Level 1 at', size);
    const { browser, page, errors } = await open(size);
    if (size === 'phone') await page.evaluate(() => { $('side').dataset.tab = 'ups'; });
    const tiles = await page.evaluate(() => [...document.querySelectorAll('#ups .up')].map(b => ({ id: b.id, txt: b.textContent.replace(/\s+/g, ' ').trim(), dis: b.disabled })));
    ok(tiles.length === 3, 'three shop tiles: ' + tiles.map(t => t.txt).join(' | '));
    ok(tiles.map(t => t.id).join() === 'b-treats,b-bath,b-whisper', 'Treats, Stall, Whisper (no Change litter)');
    const W1 = await page.evaluate(() => UPS.find(u => u.id === 'whisper').cost[0]); ok(new RegExp('🪙' + W1 + '(?!\\d)').test(tiles[2].txt), 'Whisper costs ' + W1);
    ok(await page.evaluate(() => { const c = S.coins; S.slots[0].uses = 3; const r = !buy('litter') && !buy('flush') && S.coins === c && S.slots[0].uses === 3; S.slots[0].uses = 0; return r; }), 'buying the old Change litter or Auto-flush does nothing');
    // buy both stalls
    await page.evaluate(() => { S.coins = 2000; lastKey = ''; render(); });
    await page.click('#b-bath'); await page.waitForTimeout(400);
    await page.click('#b-bath'); await page.waitForTimeout(400);
    const st = await page.evaluate(() => ({ n: S.slots.length, owned: $('b-bath').classList.contains('owned'), dis: $('b-bath').disabled, coins: S.coins, again: buy('bath'), tiles: document.querySelectorAll('.stall').length }));
    ok(st.n === 4 && st.owned && st.dis && !st.again, `two stalls bought: ${st.n} stalls, tile shows ✓, no fifth (coins ${st.coins})`);
    ok(st.tiles === 4, `the floor draws ${st.tiles} stalls`);
    ok(await page.evaluate(() => !document.querySelector('.yardwrap.expanded') && getComputedStyle(document.documentElement).getPropertyValue('--F') === ''), 'no wing: the academy stays one floor');
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    await page.screenshot({ path: `${OUT}/ups-${size}.png` });
    // whisper: buy it and see the odds on the profile
    await page.evaluate(() => { $('side').dataset.tab = 'ups'; });
    await page.click('#b-whisper'); await page.waitForTimeout(300);
    await page.evaluate(() => { $('side').dataset.tab = 'cats'; selCat = S.slots[0].cat.id; lastKey = ''; render(); });
    await page.waitForTimeout(1300);
    const dc = await page.evaluate(() => $('dc') && $('dc').textContent);
    ok(/🔮 \d+%/.test(dc || ''), 'Whisper shows the percent on the profile: ' + dc);
    // reach 5 stars with 4 stalls: graduating the 5-star cat completes Level 1
    await page.evaluate(() => { S.rep = CFG.starAt[4] - 1; const c = S.slots[0].cat; c.stage = 6; c.comfort = 100; c.tutorial = false; c.fee = 100; c.due = S.day + 10; selCat = c.id; lastKey = ''; render(); Math.random = () => 0; });
    await page.evaluate(() => { const b = document.querySelector('.advance[data-act="adv"][data-i="0"]'); b.click(); });
    const seen = [];
    for (let k = 0; k < 80; k++) { await page.waitForTimeout(250); const t = await page.evaluate(() => [...document.querySelectorAll('.starup:not(.out)')].map(x => x.textContent.replace(/\s+/g, ' ').trim()).join('')); if (t && seen[seen.length - 1] !== t) { seen.push(t); if (/Level 1/.test(t)) break; } }
    console.log('   cards in order:', seen.map(t => t.slice(0, 40)).join(' → '));
    const lv = await page.evaluate(() => ({ l1: S.level1, alert: $('alerts').textContent, log: S.log.slice(0, 3).join(' / ') })); lv.card = seen;
    ok(lv.l1, 'Level 1 complete is recorded (day ' + lv.l1 + ')');
    ok(lv.card.some(t => /Level 1 complete/.test(t) && /bonus toilet, so 5 open/.test(t) && /3 locked/.test(t)), 'center card: ' + lv.card.join(' || '));
    ok(/Level 2/.test(lv.alert), 'the alert row says Level 2');
    await page.screenshot({ path: `${OUT}/level1-${size}.png` });
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // buying the 4th stall when you already have 5 stars also completes Level 1
  {
    console.log('== Level 1 by buying the last stall');
    const { browser, page, errors } = await open('desk');
    await page.evaluate(() => { S.rep = 20; S.coins = 1000; buy('bath'); lastKey = ''; render(); });
    ok(await page.evaluate(() => S.slots.length === 3 && !S.level1), '3 stalls and 5 stars: not yet');
    await page.evaluate(() => { $('side').dataset.tab = 'ups'; });
    await page.click('#b-bath'); await page.waitForTimeout(STALL_WAIT); // the Level 1 card waits for the new-stall card
    const r = await page.evaluate(() => ({ l1: !!S.level1, card: !!document.querySelector('.starup.levelup') }));
    ok(r.l1 && r.card, 'the 4th stall finishes Level 1 and shows the card');
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // a save from the wing version: refunds and only four stalls
  {
    console.log('== old save migration');
    const { browser, page, errors } = await open('desk');
    await page.evaluate(() => {
      const s = JSON.parse(JSON.stringify(S)); delete s.ups4; s.coins = 0;
      s.up = { bath: 4, litter: 2, whisper: 1, flush: 1 };
      const cat = (n) => ({ ...s.slots[0].cat, id: 'x' + n, name: 'Cat' + n, tutorial: false, due: s.day + 20 });
      s.slots = [{ cat: cat(1) }, { cat: null }, { cat: cat(2) }, { cat: null }, { cat: cat(3) }, { cat: cat(4) }];
      localStorage.setItem(KEY, JSON.stringify(s));
    });
    await page.goto((process.env.GAME_URL || 'http://localhost:8765/index.html')); await page.waitForTimeout(600);
    const m = await page.evaluate(() => ({ n: S.slots.length, names: S.slots.map(s => s.cat && s.cat.name), coins: S.coins, up: S.up, log: S.log[0] }));
    ok(m.n === 4 && m.names.filter(Boolean).length === 4, `4 stalls, every cat kept: ${m.names.join(', ')}`);
    ok(m.coins === 120 + 80 + 200 + 600 + 900, `refund ${m.coins} coins (flush 120 + litter 280 + stalls 5 and 6: 1500)`);
    ok(!('flush' in m.up) && !('litter' in m.up) && m.up.bath === 2 && m.up.whisper === 1, 'upgrades now ' + JSON.stringify(m.up));
    console.log('   log:', m.log);
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // the litter bar
  for (const size of ['desk', 'phone']) {
    console.log('== litter use at', size);
    const { browser, page, errors } = await open(size);
    await page.evaluate(() => { SIGNS.stallMin = 1; SIGNS.stallMax = 1; SIGNS.stallLinger = 0; });
    // make the linger long enough to see: a fixed 3 s visit
    await page.evaluate(() => { const r = window.rand; window.rand = (a, b) => (a === 1 && b === 2) ? 3 : r(a, b); });
    await page.evaluate(() => { for (const w of walkers.values()) { w.wait = 0; newTarget(w, w.slot); } });
    let bar = null;
    for (let k = 0; k < 40 && !bar; k++) { await page.waitForTimeout(250); bar = await page.evaluate(() => { const b = document.querySelector('.usebar'); if (!b) return null; const w = [...walkers.values()].find(x => x.use && x.use.bar === b); const r = b.getBoundingClientRect(), c = w.el.getBoundingClientRect(); return { id: w.id, above: r.bottom <= c.top + 6 && Math.abs((r.left + r.right) / 2 - (c.left + c.right) / 2) < 6, atStall: w.toStall !== undefined, dur: w.use.dur }; }); }
    ok(bar, 'a cat at its stall shows the bar' + (bar ? ` (${bar.dur.toFixed(1)} s)` : ''));
    ok(bar && bar.above, 'the bar sits over its head');
    await page.screenshot({ path: `${OUT}/litter-${size}.png` });
    await page.waitForTimeout(800);
    const fill = await page.evaluate(id => { const w = walkers.get(id); return w && w.use ? +w.use.bar.firstChild.style.transform.replace(/[^\d.]/g, '') : -1; }, bar.id);
    ok(fill > 0.1 && fill < 1, 'it fills as the cat stays: ' + fill);
    await page.evaluate(id => { selCat = id; $('side').dataset.tab = 'cats'; lastKey = ''; render(); window._floats = []; const o = window.floatAt; window.floatAt = (el, t, g) => { _floats.push(t); o(el, t, g); }; }, bar.id);
    let done = null;
    for (let k = 0; k < 30 && !done; k++) { await page.waitForTimeout(200); done = await page.evaluate(() => _floats.find(t => /confidence/.test(t))); }
    ok(done && /💪 \+\d+ confidence/.test(done), 'when it fills, the confidence gain pops up: ' + done);
    const ripe = await page.evaluate(() => !!document.querySelector('.advance.ripe'));
    ok(ripe, 'the selected cat\'s Advance button glows');
    ok(await page.evaluate(() => _sounds.includes('litterdone')), 'the litterdone sound slot is called (silent until the file exists)');
    // with the whisperer the percent shows
    await page.evaluate(() => { S.up.whisper = 1; S.whisperUntil = S.day + 20; _floats = []; for (const w of walkers.values()) { w.wait = 0; newTarget(w, w.slot); } });
    let pct = null;
    for (let k = 0; k < 60 && !pct; k++) { await page.waitForTimeout(200); pct = await page.evaluate(() => _floats.find(t => /%/.test(t))); }
    ok(pct && /confidence · 🔮 \d+%/.test(pct), 'with the Cat whisperer it adds the real odds: ' + pct);
    // a treat rush pulls a cat off the litter: the bar goes away with no result
    await page.evaluate(() => { _floats = []; for (const w of walkers.values()) { w.wait = 0; newTarget(w, w.slot); } });
    let id2 = null; for (let k = 0; k < 40 && !id2; k++) { await page.waitForTimeout(200); id2 = await page.evaluate(() => { const w = [...walkers.values()].find(x => x.use); return w && w.id; }); }
    await page.evaluate(id => { const w = walkers.get(id); w.mode = 'feast'; w.path = []; }, id2);
    await page.waitForTimeout(150);
    ok(await page.evaluate(id => !walkers.get(id).use && ![...document.querySelectorAll('.usebar')].some(b => !([...walkers.values()].some(w => w.use && w.use.bar === b))), id2), 'pulled away mid-visit: the bar is removed, no stray bars');
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // the shown gain is bent by personality; the real gain always lands
  {
    console.log('== litter gain by personality');
    const { browser, page, errors } = await open('desk');
    await setup(page);
    const r = await page.evaluate(() => { const c = S.slots[0].cat, out = {};
      for (const pers of Object.keys(PERS)) { c.pers = pers; let real = 0, shown = 0, minShown = 99, maxShown = 0, gained = 0;
        for (let k = 0; k < 400; k++) { c.comfort = 20; S.slots[0].uses = 0; const before = c.comfort, r = litterDone(c.id); gained += c.comfort - before; real += r.real; shown += r.shown; minShown = Math.min(minShown, r.shown); maxShown = Math.max(maxShown, r.shown); }
        out[pers] = { real: +(real / 400).toFixed(2), shown: +(shown / 400).toFixed(2), gained: +(gained / 400).toFixed(2), minShown, maxShown }; }
      return out; });
    console.log('   ', JSON.stringify(r));
    ok(Object.values(r).every(x => x.gained === x.real && x.minShown >= 1), 'every visit really adds the confidence it rolled, and the pop-up always shows a gain (at least +1)');
    ok(Math.abs(r.steady.shown - r.steady.real) < .01, `Steady shows the true gain (${r.steady.shown} vs ${r.steady.real})`);
    ok(r.diva.shown > r.diva.real * 1.5, `Diva looks like a big boost (${r.diva.shown} shown vs ${r.diva.real} real)`);
    ok(r.scaredy.shown < r.scaredy.real * .6, `Scaredy looks like a small boost (${r.scaredy.shown} shown vs ${r.scaredy.real} real)`);
    ok(r.gremlin.maxShown - r.gremlin.minShown >= 4, `Gremlin is all over the place (${r.gremlin.minShown} to ${r.gremlin.maxShown} shown, ${r.gremlin.real} real on average)`);
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
