// owner texts: the phone buzz ('talk') plays only when the owner is upset (a complaint); every other text plays 'happytext' (silent slot for now)
const { open, setup } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const sz of ['desk', 'phone']) {
    console.log('== text sounds', sz);
    const { browser, page, errors } = await open(sz);
    await setup(page); await page.waitForTimeout(400);
    const text = (kind, inLine) => page.evaluate(([kind, inLine]) => { hushOff(); _sounds.length = 0; const o = inLine ? S.queue[0] : S.slots[1].cat; sayOwner(o, 'hello', true, kind); return _sounds.join(','); }, [kind, inLine]);
    for (const inLine of [true, false]) {
      const w = inLine ? 'in line' : 'in a stall';
      const c = await text('complaint', inLine); ok(c === 'talk', `upset owner ${w}: buzz ("${c}")`);
      for (const k of ['praise', 'advice', 'gift', 'golden', 'twin', 'back', 'reply']) { const s = await text(k, inLine); ok(s === 'happytext', `${k} text ${w}: happy sound, no buzz ("${s}")`); }
    }
    // the random texts pick the sound by their kind too
    const r = await page.evaluate(() => { const out = []; const orig = Math.random; for (let i = 0; i < 40; i++) { hushOff(); _sounds.length = 0; const n = S.slots[1].cat.chat ? S.slots[1].cat.chat.length : 0; showTip(); const o = [...S.slots.map(s => s.cat), ...S.queue].find(c => c && c.chat && c.chat.length && $('phone').classList.contains('show') && c.chat[c.chat.length - 1].text === $('phone').querySelector('.notetext').textContent); if (o && _sounds.length) { const m = o.chat[o.chat.length - 1]; out.push([m.kind || (m.twin ? 'twin' : m.golden ? 'golden' : m.gift ? 'gift' : '?'), _sounds.join(',')]); } } return out; });
    const bad = r.filter(([k, s]) => (k === 'complaint') !== (s === 'talk') || (k !== 'complaint' && s !== 'happytext'));
    ok(r.length > 10 && !bad.length, `${r.length} random texts: buzz only on complaints (${r.filter(x => x[0] === 'complaint').length} complaints) ${JSON.stringify(bad)}`);
    const v = await page.evaluate(() => [SOUNDS.talk.vol, SOUNDS.star.vol, SOUNDS.happytext.vol]);
    ok(v[0] === 0.2 && v[1] === 0.8 && v[2] === 0.6, `volumes: buzz ${v[0]}, star ${v[1]}, happy chime ${v[2]}`);
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
