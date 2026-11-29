// the treat-rush sound stops when you Shoo, or when you feed a cat that got into the circle
const { chromium } = require('playwright');
const { open, setup } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const CHROME = process.env.CHROME || (require('fs').existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
(async () => {
  // 1) the game calls stopSound('rush') at the right moments
  console.log('== rush sound stops on Shoo / feed');
  { const { browser, page, errors } = await open('desk');
    await page.evaluate(() => { window._stops = []; window.stopSound = n => _stops.push(n); });
    await setup(page, { third: true });
    await page.evaluate(() => { $('side').dataset.tab = 'cats'; S.treats = 10; lastKey = ''; render(); }); await page.waitForTimeout(500);
    await page.click('.treat'); await page.waitForTimeout(250);
    ok(await page.evaluate(() => !!feast && _sounds.includes('rush') && !_stops.length), 'a treat rush starts: the rush sound plays');
    await page.evaluate(() => document.querySelector('.shoo').click()); await page.waitForTimeout(200);
    ok(await page.evaluate(() => !feast && _stops.includes('rush')), 'Shoo! stops the rush sound');
    await page.evaluate(() => { for (const w of walkers.values()) if (w.mode === 'demand') feed(w.id); _stops.length = 0; });
    await page.waitForTimeout(2500);
    await page.evaluate(() => { const h = walkers.get(S.slots[0].cat.id); const o = [...walkers.values()].find(w => w !== h); o.x = h.x + 18; o.y = h.y; place(o); });
    await page.click('.treat'); let d = null;
    for (let k = 0; k < 30 && !d; k++) { await page.waitForTimeout(200); d = await page.evaluate(() => { const w = [...walkers.values()].find(w => w.mode === 'demand'); return w && w.id; }); }
    ok(!!d && await page.evaluate(() => !_stops.length), 'a cat reaches the circle and asks for a treat; the rush sound is still going');
    await page.click('.demand', { force: true }); await page.waitForTimeout(200);
    ok(await page.evaluate(() => _stops.includes('rush')), 'feeding it stops the rush sound');
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close(); }
  // 2) stopSound really silences a playing sound (real audio engine)
  { const browser = await chromium.launch({ executablePath: CHROME, args: ['--autoplay-policy=no-user-gesture-required'] });
    const page = await (await browser.newContext()).newPage();
    await page.goto((process.env.GAME_URL || 'http://localhost:8765/index.html'));
    await page.evaluate(() => { ESCAPE.idleSec = 1e9; startAudio(); });
    let ready = false; for (let k = 0; k < 60 && !ready; k++) { await page.waitForTimeout(250); ready = await page.evaluate(() => !!Audio_.buffers.rush); }
    await page.evaluate(() => playSound('rush')); await page.waitForTimeout(500);
    const a = await page.evaluate(() => { const l = Audio_.playing.rush || []; window._p = l[0]; if (_p) _p.src.addEventListener('ended', () => { _p.done = true; }); return l.length; });
    await page.evaluate(() => stopSound('rush')); await page.waitForTimeout(300);
    const b = await page.evaluate(() => ({ left: (Audio_.playing.rush || []).length, ended: !!_p.done, gain: _p.g.gain.value }));
    ok(ready && a === 1 && !b.left && b.ended && b.gain < .001, `real audio: the 6.4s rush sound was playing and stopSound ends it after 0.5s (ended: ${b.ended}, volume ${b.gain})`);
    await browser.close(); }
})();
