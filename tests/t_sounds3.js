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
  ok(s === 'shoo', `👋 Shoo! plays "shoo" (no click on top): ${s}`);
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
  ok(!errors.length, 'no page errors ' + errors.join(' | '));
  await browser.close(); } })();
