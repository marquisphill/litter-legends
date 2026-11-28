// the owner's escape, treat-rush and star sounds: each moment plays its slot, and every listed sound file loads and decodes
const { open, setup } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const opts of [{}, { reduce: true }]) {
    console.log('== new sounds', JSON.stringify(opts));
    const { browser, page, errors } = await open('desk', { escapes: true, ...opts });
    await setup(page);
    // every file in SOUNDS is served and decodes
    const files = await page.evaluate(async () => { const ctx = new AudioContext(), out = [];
      for (const [n, s] of Object.entries(SOUNDS)) { try { const r = await fetch(s.file); const b = await r.arrayBuffer(); await ctx.decodeAudioData(b); out.push([n, r.status, 'ok']); } catch (e) { out.push([n, 0, String(e)]); } }
      return out; });
    const bad = files.filter(f => f[1] !== 200 || f[2] !== 'ok');
    ok(!bad.length, `all ${files.length} sound files load and decode${bad.length ? ': ' + JSON.stringify(bad) : ''}`);
    // sneak → caught
    await page.evaluate(() => { _sounds.length = 0; lastActive = Date.now() - 11000; nextEscape = 0; });
    let w = null; for (let k = 0; k < 20 && !w; k++) { await page.waitForTimeout(200); w = await page.evaluate(() => { const w = [...walkers.values()].find(w => w.mode === 'escape'); return w && w.id; }); }
    await page.evaluate(() => { nextEscape = Date.now() + 1e9; });
    ok(w && await page.evaluate(() => _sounds.includes('sneak')), 'a cat sneaks off with a Catch! sign: plays "sneak"');
    await page.click('.catchme', { force: true });
    ok(await page.evaluate(() => _sounds.includes('caught')), 'tapping Catch!: plays "caught"');
    // sneak → gets out
    await page.evaluate(() => { _sounds.length = 0; startEscape(walkers.get(S.slots[1].cat.id)); escaped(walkers.get(S.slots[1].cat.id)); });
    await page.waitForTimeout(200);
    const s = await page.evaluate(() => _sounds.join(','));
    ok(/escaped/.test(s) && !/caught/.test(s), `a cat makes it out the door: plays "escaped" (${s})`);
    // star
    await page.evaluate(() => { _sounds.length = 0; STARUP.push(2); starUp(); });
    ok(await page.evaluate(() => _sounds.includes('star')), 'the academy earns a star: plays "star"');
    // treat rush
    await page.evaluate(() => { ESCAPE.idleSec = 1e9; }); await setup(page, { third: true });
    await page.evaluate(() => { $('side').dataset.tab = 'cats'; S.treats = 10; lastKey = ''; render(); }); await page.waitForTimeout(500);
    await page.evaluate(() => { _sounds.length = 0; }); await page.click('.treat'); await page.waitForTimeout(400);
    const f = await page.evaluate(() => ({ feast: !!feast, s: _sounds.join(',') }));
    ok(f.feast && /\btreat\b/.test(f.s) && /\brush\b/.test(f.s), `a treat starts a treat rush: plays "treat" and "rush" (${f.s})`);
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
