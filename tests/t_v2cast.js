// Only Phill's V2 characters (Phill 2026-11-30): every cat (client cats, repeats past one-of-each, French cats, Corner and Panela)
// and every client (more than three in line, French owners) is drawn from his art; no V1 drawing anywhere. A repeated character
// gets its own name and is never taken for a twin. Old saves without characters get one on load (twins share theirs).
const { open, setup, OUT } = require('./lib');
let fails = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  FAIL ') + m); if (!c) fails++; };
// V1 cat = <g stroke-width=".9"> drawing; V1 person = <rect ... rx="10"> shirt
const v1 = page => page.evaluate(() => {
  const cats = [...document.querySelectorAll('g[stroke-width=".9"]')].filter(g => g.getBoundingClientRect().width > 0).length;
  const people = [...document.querySelectorAll('svg rect[rx="10"]')].filter(r => r.getBoundingClientRect().width > 0).length;
  return { cats, people, rig: document.querySelectorAll('.rigc').length };
});
(async () => {
  for (const [name, size] of Object.entries({ phone: { width: 390, height: 844 }, desk: { width: 1366, height: 768 } })) {
    console.log(name);
    const { browser, page, errors } = await open(size);
    let r = await page.evaluate(() => S.slots.filter(s => s.cat).map(s => s.cat.name + ':' + s.cat.char));
    ok(r.length === 2 && r.every(x => !/undefined|null/.test(x)), `Corner and Panela use Phill's characters (${r.join(', ')})`);
    await setup(page, { third: true });
    // fill the line with 6 clients, French ones included, and 5 more cats inside so characters repeat
    const info = await page.evaluate(() => {
      S.slots.forEach(s => { if (s.cat && !s.cat.tutorial) s.cat = null; }); // only cats the game itself makes (setup's fixtures are hand-built)
      S.queue = []; for (let i = 0; i < 6; i++) { let o = newOffer(); while (o.dog) o = newOffer(); if (i === 1) o.french = true; S.queue.push(o); }
      while (S.slots.length < 8) S.slots.push({ cat: null });
      for (let i = 0; i < 5; i++) { let o = newOffer(); while (o.dog) o = newOffer(); S.queue.push(o); accept(o.id); }
      lastKey = ''; render();
      const cats = S.queue.concat(S.slots.map(s => s.cat).filter(Boolean)).filter(o => !o.dog);
      return { miss: JSON.stringify(cats.filter(o => !o.char).map(o => [o.name, o.pers, o.french, o.tutorial, o.stage])), noChar: cats.filter(o => !o.char).length, noWho: S.queue.filter(o => !o.who).length, n: cats.length,
        falseTwins: cats.filter(o => !o.tutorial && twinOf(o) && twinOf(o).char !== o.char).length,
        dupNames: cats.length - new Set(cats.map(o => o.name)).size,
        castName: cats.filter(o => Object.values(CAST).some(c => c.name === o.name) && CAST[o.char].name !== o.name).length };
    });
    ok(!info.noChar && !info.noWho, `${info.n} cats all have a character, every client is one of Phill's (${info.noChar} / ${info.noWho} missing ${info.miss})`);
    ok(!info.castName, 'a character\'s name is never worn by a different character');
    ok(!info.falseTwins, 'no twins across different characters');
    await page.waitForTimeout(800);
    r = await v1(page);
    ok(!r.cats && !r.people && r.rig > 5, `no V1 drawings on screen (cats ${r.cats}, people ${r.people}; ${r.rig} rigs)`);
    await page.screenshot({ path: `${OUT}/v2cast-${name}.png` });
    for (const t of ['door', 'catlist']) {
      const has = await page.evaluate(t => { const b = document.querySelector(`nav.tabs button[data-t="${t}"]`); if (b && getComputedStyle(b).display !== 'none') { b.click(); return true; } return false; }, t);
      if (!has) continue; await page.waitForTimeout(500); r = await v1(page);
      ok(!r.cats && !r.people, `${t}: no V1 drawings (cats ${r.cats}, people ${r.people})`);
      await page.evaluate(() => { document.getElementById('side').dataset.tab = 'cats'; lastKey = ''; render(); });
    }
    // an old save without characters: everyone gets one, a twin pair shares it
    const mig = await page.evaluate(() => {
      const st = JSON.parse(JSON.stringify(S));
      const strip = o => { delete o.char; delete o.who; };
      st.queue.forEach(strip); st.slots.forEach(s => s.cat && strip(s.cat));
      st.queue[0].color = st.queue[2].color = '#123456'; st.queue[0].stripe = st.queue[2].stripe = '#654321'; st.queue[0].pers = st.queue[2].pers = 'steady';
      delete st.queue[0].dog; delete st.queue[2].dog;
      localStorage.setItem(KEY, JSON.stringify(st)); return true;
    });
    await page.reload(); await page.waitForTimeout(1200);
    const after = await page.evaluate(() => ({ noChar: S.queue.concat(S.slots.map(s => s.cat).filter(Boolean)).filter(o => !o.dog && !o.char).length,
      noWho: S.queue.filter(o => !o.who).length, twin: S.queue[0].char === S.queue[2].char }));
    ok(mig && !after.noChar && !after.noWho && after.twin, `old save: characters given on load, twin pair shares one (${JSON.stringify(after)})`);
    r = await v1(page);
    ok(!r.cats && !r.people, `old save: no V1 drawings (cats ${r.cats}, people ${r.people})`);
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  console.log(fails ? `${fails} FAILED` : 'all V2 cast checks passed');
  process.exit(fails ? 1 : 0);
})();
