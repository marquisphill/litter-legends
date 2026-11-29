// while the Cat whisperer is on, the main theme crossfades to Phill's whisper version, which plays in sync the whole time (real audio engine)
const { chromium } = require('playwright');
const fs = require('fs');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const CHROME = process.env.CHROME || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
(async () => {
  console.log('== whisper music');
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const real = fs.existsSync('music/main_theme_whisper.wav');
  if (!real) await page.route('**/music/main_theme_whisper.wav', r => r.fulfill({ path: 'music/main_theme.wav', contentType: 'audio/wav' })); // stand-in until the file is in
  await page.addInitScript(() => { window._mstarts = []; const st = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when) { if (this.buffer && this.buffer.duration > 20) _mstarts.push(when); return st.apply(this, arguments); }; });
  await page.goto((process.env.GAME_URL || 'http://localhost:8765/index.html')); await page.evaluate(() => localStorage.clear()); await page.goto((process.env.GAME_URL || 'http://localhost:8765/index.html'));
  await page.evaluate(() => { ESCAPE.idleSec = 1e9; startAudio(); });
  let ready = false; for (let k = 0; k < 60 && !ready; k++) { await page.waitForTimeout(250); ready = await page.evaluate(() => !!Audio_.music); }
  const g = () => page.evaluate(() => ({ w: Audio_.whisperGain && Audio_.whisperGain.gain.value, m: Audio_.mainGain.gain.value }));
  const st = await page.evaluate(() => _mstarts);
  ok(real, `whisper file in the game (${real ? 'music/main_theme_whisper.wav' : 'missing: test used the main theme as a stand-in'})`);
  ok(st.length >= 2 && st.length % 2 === 0 && st.every((t, i) => i % 2 === 0 || t === st[i - 1]), `each main-theme copy has a whisper copy starting on the same instant (${st.length} copies)`);
  let v = await g(); ok(v.w === 0 && v.m === 1, `whisperer off: whisper muted (${v.w}), main at full (${v.m})`);
  await page.evaluate(() => { S.whisperUntil = S.day + 20; });
  await page.waitForTimeout(1200); const mid = await g();
  ok(mid.w > 0.05 && mid.w < 0.95 && Math.abs(mid.w + mid.m - 1) < .05, `whisperer bought: crossfading (whisper ${mid.w.toFixed(2)}, main ${mid.m.toFixed(2)})`);
  await page.waitForTimeout(1500); v = await g();
  ok(v.w === 1 && v.m === 0, `after ${await page.evaluate(() => WHISPER_MUSIC.fadeIn)} s the whisper version has replaced the main one (whisper ${v.w}, main ${v.m})`);
  await page.evaluate(() => { S.whisperUntil = S.day; });
  await page.waitForTimeout(1600); v = await g();
  ok(v.w === 0 && v.m === 1, `whisperer runs out: back to the main theme (whisper ${v.w}, main ${v.m})`);
  await page.evaluate(() => { S.whisperUntil = S.day + 5; playSound('star'); });
  await page.waitForTimeout(800);
  const hushed = await page.evaluate(() => Audio_.musicGain.gain.value);
  ok(hushed < 0.01, `the star sound still silences the music during the whisper version (${hushed.toFixed(3)})`);
  ok(!errors.length, 'no page errors ' + errors.join(' | '));
  await browser.close();
})();
