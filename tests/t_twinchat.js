// Reunite is gated on chat: it appears only after the player has seen BOTH twin owners bring up the lost twin
// (a notification alone doesn't count; opening that owner's chat, or asking "About", does)
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const state = page => page.evaluate(() => { const ca = S.slots[0].cat, t = S.queue.find(q => q.name === 'Tofu');
  return { a: !!ca.twinHeard, t: !!t.twinHeard, can: canReunite(ca) && canReunite(t), btn: document.querySelectorAll('.reunitebtn,.acceptgift.reunite,.tiphaggle.reunite').length,
    hearts: document.querySelectorAll('.walker.twin').length,
    glowA: walkers.get(ca.id).el.classList.contains('twinglow'), glowT: !!document.querySelector('.client.twinglow .glow') }; });
// start from twins nobody has talked about yet, every chat closed
const quiet = page => page.evaluate(() => { const ca = S.slots[0].cat, t = S.queue[0];
  ca.twinHeard = false; t.twinHeard = false; t.chat = []; ca.chat = ca.chat.filter(m => !m.twin);
  lineChat = null; view = 'cat'; selCat = ca.id; save(); lastKey = ''; render(); });
const twinSays = (page, name) => page.evaluate(n => { const o = clientCats().find(x => x.name === n), [line, tr] = twinLine(o);
  if (sayOwner(o, line, true, 'twin')) o.chat.push({ from: 'owner', text: line, tr, twin: true }); save(); lastKey = ''; render(); }, name);
(async () => {
  for (const size of ['desk', 'phone', { width: 750, height: 730 }]) {
    const tag = typeof size === 'string' ? size : 'fold'; console.log(`== twin chat gate (${tag})`);
    const { browser, page, errors } = await open(size);
    await setup(page); await quiet(page); await page.waitForTimeout(200);
    let s = await state(page);
    ok(!s.a && !s.t && !s.can && !s.btn && !s.hearts, 'no twin talk yet: no Reunite anywhere ' + JSON.stringify(s));
    // both owners text about the lost twin, but the player only sees the notifications
    await twinSays(page, 'Mochi'); await page.waitForTimeout(400); await twinSays(page, 'Tofu'); await page.waitForTimeout(400);
    s = await state(page);
    ok(!s.glowA && !s.glowT, 'no glow from notifications alone');
    ok(!s.a && !s.t && !s.can && !s.btn, 'notifications alone do not unlock Reunite ' + JSON.stringify(s));
    // open Mochi's owner chat
    await page.evaluate(() => { lineChat = null; selCat = S.slots[0].cat.id; showView('chat'); lastKey = ''; render(); }); await page.waitForTimeout(400);
    s = await state(page);
    ok(s.glowA && !s.glowT, "Mochi glows once you've seen the owner mention the twin; Tofu doesn't yet");
    ok(s.a && !s.t && !s.can && !s.btn, "seeing one owner's twin talk is not enough " + JSON.stringify(s));
    await page.screenshot({ path: `${OUT}/twinchat-${tag}-one.png` });
    // open Tofu's owner chat (in line)
    await page.evaluate(() => { view = 'cat'; const t = S.queue.find(q => q.name === 'Tofu'); lineChat = t.id; selClient = t.id; lastKey = ''; render(); }); await page.waitForTimeout(400);
    s = await state(page);
    ok(s.glowA && s.glowT, 'both twins glow (floor cat and the cat in line)');
    ok(s.a && s.t && s.can && s.btn > 0, 'after seeing both owners talk about it, Reunite appears ' + JSON.stringify(s));
    await page.screenshot({ path: `${OUT}/twinchat-${tag}-both.png` });
    await page.evaluate(() => { lineChat = null; view = 'cat'; lastKey = ''; render(); }); await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/twinchat-${tag}-glow.png` });
    const a = await audit(page); ok(!a.scroll, 'no page scroll');
    // the "About" path: asking the owner about their cat counts too
    await quiet(page);
    const viaAbout = await page.evaluate(() => { const ca = S.slots[0].cat, t = S.queue.find(q => q.name === 'Tofu');
      lineChat = null; view = 'cat'; lastKey = ''; render(); const r1 = reply(ca.id, 'about'), r2 = reply(t.id, 'about');
      return { r: !!(r1 && r1.twin && r2 && r2.twin), can: canReunite(ca) }; });
    ok(viaAbout.r && viaAbout.can, 'asking both owners "About" (they answer about the twin) unlocks it ' + JSON.stringify(viaAbout));
    ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
