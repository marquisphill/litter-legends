// SOUND LOG 2026-11-30: Shoo! (treat rush), Twins spotted (Reunite appears), You send a chat reply; a deadline pickup plays the phone vibrate
const { open, setup } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => { for (const size of ['phone', 'desk']) {
  console.log('== sound log sounds 3 (' + size + ')');
  const { browser, page, errors } = await open(size);
  await setup(page, { third: true });
  ok(await page.evaluate(() => ['shoo', 'twins', 'chatsend'].every(n => SOUNDS[n] && SOUNDS[n].file.endsWith('.wav'))), 'shoo, twins and chatsend are listed in SOUNDS');
  const files = await page.evaluate(async () => { const ctx = new AudioContext(), out = [];
    for (const n of ['shoo', 'twins', 'chatsend']) { try { const r = await fetch(SOUNDS[n].file); await ctx.decodeAudioData(await r.arrayBuffer()); out.push(r.status); } catch (e) { out.push(String(e)); } } return out; });
  ok(files.every(f => f === 200), 'the three new files load and decode ' + JSON.stringify(files));
  // Shoo! in a treat rush
  await page.evaluate(() => { S.treats = 10; startFeast(S.slots[0].cat.id); _sounds.length = 0; }); await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('.catchme.shoo').click()); await page.waitForTimeout(150);
  let s = await page.evaluate(() => _sounds.join(','));
  ok(s.split(',').includes('shoo') && !s.includes('click'), `👋 Shoo! plays "shoo" (no click on top): ${s}`); // a cat may reach the circle first (purr)
  // send a chat reply
  await page.evaluate(() => { _sounds.length = 0; sendReply(S.slots[0].cat.id, 'mid'); });
  s = await page.evaluate(() => _sounds.join(','));
  ok(s.split(',')[0] === 'chatsend', `sending a chat reply plays "chatsend" first: ${s}`);
  await page.waitForTimeout(2500);
  // twins spotted: Reunite appears when the second owner's twin talk is seen
  await page.evaluate(() => { const ca = S.slots[0].cat, t = S.queue.find(q => q.name === 'Tofu'); ca.twinHeard = true; t.twinHeard = false; lineChat = null; view = 'cat'; lastKey = ''; render(); _sounds.length = 0; });
  ok(await page.evaluate(() => !_sounds.includes('twins')), 'one owner heard: no twins sound yet');
  await page.evaluate(() => { const t = S.queue.find(q => q.name === 'Tofu'); lineChat = t.id; lastKey = ''; render(); });
  s = await page.evaluate(() => _sounds.join(','));
  ok(/\btwins\b/.test(s) && await page.evaluate(() => canReunite(S.slots[0].cat)), `opening the second owner's chat: Reunite appears and "twins" plays (${s})`);
  await page.evaluate(() => { _sounds.length = 0; lastKey = ''; render(); });
  ok(await page.evaluate(() => !_sounds.includes('twins')), 'it plays once, not on every redraw');
  // deadline missed: the owner takes the cat, phone vibrate
  await page.evaluate(() => { lineChat = null; S.lastTip = 0; const c = S.slots[1].cat; c.due = S.day - 1; _sounds.length = 0; nextDay(); render(); });
  await page.waitForTimeout(600);
  s = await page.evaluate(() => _sounds.join(','));
  ok(/\btalk\b/.test(s) && !/happytext/.test(s), `an owner picks up an unfinished cat: phone vibrate ("talk") plays (${s})`);
  // even while the tutorial holds the text
  await page.evaluate(() => { S.tut.stage = 3; const c = S.slots.find(x => x.cat && !x.cat.tutorial).cat; c.due = S.day - 1; _sounds.length = 0; nextDay(); render(); });
  await page.waitForTimeout(600);
  s = await page.evaluate(() => _sounds.join(','));
  ok(/\btalk\b/.test(s), `during the tutorial (no text shown) the vibrate still plays (${s})`);
  // a new day: a cat's days turn red → "deadline"; litter tracked across the floor → "littertrack"
  await page.evaluate(() => { S.tut.stage = 6; const c = S.slots.find(x => x.cat && !x.cat.tutorial).cat; c.due = S.day + 6; S.event = null; S.nextEvt = S.day + 1; CFG.lidChance = 0; _sounds.length = 0;
    S.hour = 23; tick = CFG.secPerHour - 1; });
  await page.waitForTimeout(1300);
  s = await page.evaluate(() => _sounds.join(','));
  ok(/\bnewday[23]?\b/.test(s), `the day begins: a new-day sound plays (${s})`);
  ok(/\bdeadline\b/.test(s), `a cat drops to 5 days left at the new day: "deadline" plays (${s})`);
  ok(/\blittertrack\b/.test(s) && await page.evaluate(() => S.event && S.event.type === 'litter'), `litter gets tracked across the floor: "littertrack" plays (${s})`);
  await page.evaluate(() => { _sounds.length = 0; S.nextEvt = S.day + 99; S.hour = 23; tick = CFG.secPerHour - 1; });
  await page.waitForTimeout(1300);
  s = await page.evaluate(() => _sounds.join(','));
  ok(!/deadline|littertrack/.test(s), `next day (already red, litter still there): neither plays again (${s})`);
  // three mornings in a row: first, second, third new-day sounds in turn
  const seq = await page.evaluate(() => { const out = []; for (let k = 0; k < 4; k++) { _sounds.length = 0; const w = dayMarks(); nextDay(); daySounds(w); out.push(_sounds.find(n => /^newday/.test(n))); } return out; });
  ok(new Set(seq.slice(0, 3)).size === 3 && seq[3] === seq[0], 'three mornings play the three new-day sounds in turn, then start over: ' + seq.join(','));
  // reset: the final tap plays "reset"
  await page.evaluate(() => { _sounds.length = 0; resetArm = Date.now() + 5000; const t = document.createElement('button'); t.dataset.act = 'reset'; document.body.appendChild(t); t.click(); t.remove(); });
  s = await page.evaluate(() => _sounds.join(','));
  ok(s === 'reset', `the final Reset tap plays "reset" (no click on top): ${s}`);
  // the theme stops right away and starts over from the top when the reset sound ends (real audio engine)
  const m = await page.evaluate(async () => { startAudio(); for (let k = 0; k < 60 && !Audio_.music; k++) await new Promise(r => setTimeout(r, 250));
    if (!Audio_.music) return { started: false }; const old = Audio_.music, et = new EventTarget(); restartMusic(et);
    const stopped = !Audio_.music && old.srcs.size >= 0; et.dispatchEvent(new Event('ended'));
    return { started: true, stopped, again: !!Audio_.music && Audio_.music !== old, fresh: Audio_.music && Audio_.music.srcs.size > 0 }; });
  ok(m.started && m.stopped && m.again && m.fresh, 'Reset: the theme stops at once and a fresh copy starts when the reset sound ends ' + JSON.stringify(m));
  ok(!errors.length, 'no page errors ' + errors.join(' | '));
  await browser.close(); } })();
