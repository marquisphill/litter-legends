// the star sound silences the main theme until it ends, then the theme comes back (real audio engine, no sound recorder)
const { chromium } = require('playwright');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const CHROME = process.env.CHROME || (require('fs').existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
(async () => {
  console.log('== star hushes the music');
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto((process.env.GAME_URL || 'http://localhost:8765/index.html')); await page.evaluate(() => localStorage.clear()); await page.goto((process.env.GAME_URL || 'http://localhost:8765/index.html'));
  await page.evaluate(() => { ESCAPE.idleSec = 1e9; startAudio(); });
  let ready = false; for (let k = 0; k < 60 && !ready; k++) { await page.waitForTimeout(250); ready = await page.evaluate(() => !!Audio_.music && !!Audio_.buffers.star && !!Audio_.buffers.gift); }
  ok(ready, 'music is playing and the star sound is loaded');
  const gain = () => page.evaluate(() => Audio_.musicGain.gain.value);
  const g0 = await gain();
  await page.evaluate(() => { STARUP.push(2); starUp(); });
  await page.waitForTimeout(600);
  const g1 = await gain();
  ok(g0 > 0.1 && g1 < 0.01, `star shows: music volume ${g0.toFixed(2)} → ${g1.toFixed(3)}`);
  await page.waitForTimeout(7000);
  const g2 = await gain();
  ok(g2 < 0.01, `still silent 7.6s in (the star sound runs 9.6s): ${g2.toFixed(3)}`);
  await page.waitForTimeout(3000);
  const g3 = await gain();
  ok(Math.abs(g3 - g0) < 0.02 && await page.evaluate(() => Audio_.hush === 0), `after the star sound ends the music is back: ${g3.toFixed(2)}`);
  // other sound effects are turned down while the star plays, then back up
  const bus = () => page.evaluate(() => +Audio_.sfxBus.gain.value.toFixed(3));
  const b0 = await bus(); await page.evaluate(() => playSound('star')); await page.waitForTimeout(600);
  const b1 = await bus(); await page.evaluate(() => playSound('treat')); await page.waitForTimeout(9500); await page.evaluate(() => playSound('treat')); await page.waitForTimeout(400); const b2 = await bus(); const dk = await page.evaluate(() => Audio_.duck); // (the bus only updates while something plays through it)
  const want = await page.evaluate(() => SFX_DUCK);
  ok(b0 === 1 && Math.abs(b1 - want) < .01 && b2 === 1, `other sound effects during the star: volume ×${b0} → ×${b1} (SFX_DUCK ${want}) → ×${b2} after (duck ${dk})`);
  // the escape-out-the-door sound hushes it too (3.5s)
  await page.evaluate(() => playSound('escaped')); await page.waitForTimeout(600);
  const e1 = await gain(); await page.waitForTimeout(3400); const e2 = await gain();
  ok(e1 < 0.01 && Math.abs(e2 - g0) < 0.02, `a cat escapes out the door: music ${e1.toFixed(3)} while it plays, back to ${e2.toFixed(2)} after`);
  // the twins-reunited medley hushes it too (10.9s)
  await page.evaluate(() => playSound('reunite')); await page.waitForTimeout(600);
  const r1 = await gain(); await page.waitForTimeout(9000); const r2 = await gain(); await page.waitForTimeout(2000); const r3 = await gain();
  ok(r1 < 0.01 && r2 < 0.01 && Math.abs(r3 - g0) < 0.02, `twins reunited: music ${r1.toFixed(3)} / ${r2.toFixed(3)} while the medley plays, back to ${r3.toFixed(2)} after`);
  // the star gets a playback tone boost (peaking mid + high shelf); other sounds don't
  const eq = await page.evaluate(() => { const ctx = Audio_.ctx, orig = ctx.createBiquadFilter.bind(ctx), made = []; ctx.createBiquadFilter = () => { const f = orig(); made.push(f); return f; };
    playSound('treat'); const n0 = made.length; playSound('star'); stopSound('star'); ctx.createBiquadFilter = orig;
    return { n0, f: made.map(f => [f.type, Math.round(f.frequency.value), +f.gain.value.toFixed(1)]) }; });
  ok(eq.n0 === 0 && JSON.stringify(eq.f) === JSON.stringify([['peaking', 2500, 2], ['highshelf', 6000, 3]]), `star tone boost at playback: ${JSON.stringify(eq.f)} (treat: ${eq.n0} filters)`);
  await page.waitForTimeout(300);
  // the graduation sound hushes it too (~3.2s)
  await page.evaluate(() => playSound('graduate')); await page.waitForTimeout(600);
  const gr1 = await gain(); await page.waitForTimeout(3600); const gr2 = await gain();
  ok(gr1 < 0.01 && Math.abs(gr2 - g0) < 0.02, `a cat graduates: music ${gr1.toFixed(3)} while it plays, back to ${gr2.toFixed(2)} after`);
  // the French grand gift song hushes it too (7.8s; Phill 2026-11-29)
  await page.evaluate(() => playSound('gift')); await page.waitForTimeout(600);
  const fg1 = await gain(); await page.waitForTimeout(6500); const fg2 = await gain(); await page.waitForTimeout(1600); const fg3 = await gain();
  ok(fg1 < 0.01 && fg2 < 0.01 && Math.abs(fg3 - g0) < 0.02, `French gift song: music ${fg1.toFixed(3)} / ${fg2.toFixed(3)} while it plays, back to ${fg3.toFixed(2)} after`);
  // other sounds don't touch the music
  await page.evaluate(() => playSound('treat')); await page.waitForTimeout(300);
  ok(Math.abs((await gain()) - g0) < 0.02, 'a treat sound leaves the music alone');
  ok(!errors.length, 'no page errors ' + errors.join(' | '));
  await browser.close();
})();
