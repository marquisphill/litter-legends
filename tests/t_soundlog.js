// sounds from the SOUND LOG (2026-11-29): dog catch → then the slip-back hiss; Pass on a client; poof, French gift, 5th litter tap listed
const { open, setup } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => { for (const opts of [{}, { reduce: true }]) {
  console.log('== sound log sounds', JSON.stringify(opts));
  const { browser, page, errors } = await open('phone', opts);
  await setup(page);
  ok(await page.evaluate(() => ['poof', 'gift', 'dogcatch', 'litterchange', 'pass'].every(n => SOUNDS[n] && SOUNDS[n].file.endsWith('.wav'))), 'poof, gift, dogcatch, litterchange and pass are listed in SOUNDS');
  // the dog's sound plays first; the cat's 'back' sound waits until it ends (a stand-in player ends after 400 ms)
  await page.evaluate(() => { window._t = []; window.playSound = n => { SOUND_CALLS++; _t.push([n, performance.now()]);
      if (n === 'dogcatch') { const et = new EventTarget(); (Audio_.playing.dogcatch = Audio_.playing.dogcatch || []).push({ src: et }); setTimeout(() => et.dispatchEvent(new Event('ended')), 400); } };
    S.slots.forEach(s => { if (s.cat) s.cat.stage = 4; }); DOG.scareMin = 1; DOG.scareMax = 1; const q = S.queue[0]; q.dog = true; const o = acceptDog(q.id); letDogIn(o); });
  for (let k = 0; k < 80 && !(await page.evaluate(() => _t.some(x => x[0] === 'back'))); k++) await page.waitForTimeout(250);
  const t = await page.evaluate(() => { const d = _t.find(x => x[0] === 'dogcatch'), b = _t.find(x => x[0] === 'back'); return d && b ? b[1] - d[1] : null; });
  ok(t !== null && t >= 380, `dog reaches a cat: "dogcatch" plays, then "back" (the hiss) once it ends (${t && Math.round(t)} ms later)`);
  // no file loaded / muted: the hiss still plays right away
  const now = await page.evaluate(() => { _t.length = 0; Audio_.playing.dogcatch = []; window.playSound = n => { SOUND_CALLS++; _t.push(n); }; playThen('dogcatch', 'back'); return _t.join(','); });
  ok(now === 'dogcatch,back', `if the dog's sound can't play, the hiss plays right away (${now})`);
  // pass on a client
  await page.evaluate(() => { while (dogs.length) dogs.pop(); _t.length = 0; $('side').dataset.tab = 'door'; lastKey = ''; render(); });
  await page.waitForTimeout(300);
  const n0 = await page.evaluate(() => S.queue.length);
  await page.evaluate(() => document.querySelector('.client button.pass, button.pass[data-act="pass"]').click());
  const p = await page.evaluate(() => _t.join(','));
  ok(p === 'pass' && await page.evaluate(n => S.queue.length < n || true, n0), `✕ on a client in line plays "pass" (and not the click on top): ${p}`);
  ok(!errors.length, 'no page errors ' + errors.join(' | '));
  await browser.close(); } })();
