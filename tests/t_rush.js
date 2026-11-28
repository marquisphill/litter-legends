// Rush day: every 100 days, 2 random cats get one Rush each, that day only
const { open, setup, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => { for (const sz of ['desk', 'phone']) {
  console.log('== rush day', sz);
  const { browser, page, errors } = await open(sz);
  await setup(page, { third: true });
  const pre = await page.evaluate(() => { S.day = 99; S.hour = 23; S.slots.forEach(s => { if (s.cat) s.cat.due = 400; }); $('side').dataset.tab = 'cats'; lastKey = ''; render(); return { offer: rushOffer(), btn: !!document.querySelector('.rush') }; });
  ok(!pre.offer && !pre.btn, 'day 99: no Rush anywhere');
  await page.waitForTimeout(1300);
  const d = await page.evaluate(() => { const o = rushOffer(); return { day: S.day, ids: o && o.ids, cats: S.slots.filter(s => s.cat).length, alert: $('alerts').textContent, log: S.log.slice(0, 3).join(' | ') }; });
  ok(d.day === 100 && d.ids && d.ids.length === 2 && /Rush day/.test(d.alert), `day 100: Rush day for 2 of ${d.cats} cats: "${d.alert}"`);
  const per = await page.evaluate(() => S.slots.filter(s => s.cat).map(s => { selCat = s.cat.id; view = 'cat'; lastKey = ''; render(); return { id: s.cat.id, offered: rushOffer().ids.includes(s.cat.id), btn: !!document.querySelector('.rush'), mark: /⚡/.test((document.querySelector(`[data-id="${s.cat.id}"].pick, .stackcard[data-id="${s.cat.id}"]`) || {}).textContent || '') }; }));
  ok(per.every(p => p.offered === p.btn) && per.filter(p => p.btn).length === 2, `only the 2 picked cats show ⚡ Rush on their profile (${per.map(p => p.btn ? '⚡' : '·').join(' ')}); marked on their ${sz === 'phone' ? 'cards' : 'chips'}: ${per.filter(p => p.offered).every(p => p.mark)}`);
  await page.screenshot({ path: `${OUT}/rushday-${sz}.png` });
  // hit on the first one
  const [a, b] = d.ids;
  const s0 = await page.evaluate(id => { const c = S.slots.map(s => s.cat).find(x => x && x.id === id); c.stage = 1; selCat = id; lastKey = ''; render(); window._r = Math.random; Math.random = () => .1; return c.stage; }, a);
  await page.click('.rush'); await page.evaluate(() => { Math.random = _r; }); await page.waitForTimeout(1400);
  const h = await page.evaluate(id => ({ stage: S.slots.map(s => s.cat).find(x => x && x.id === id).stage, btn: !!document.querySelector('.rush') }), a);
  ok(h.stage === s0 + 3 && !h.btn, `a hit: stage ${s0 + 1} → ${h.stage + 1}; its Rush is used up`);
  // miss on the second
  await page.evaluate(id => { selCat = id; lastKey = ''; render(); window._r = Math.random; Math.random = () => .9; }, b);
  const st = await page.evaluate(id => S.slots.map(s => s.cat).find(x => x && x.id === id).stage, b);
  await page.click('.rush'); await page.evaluate(() => { Math.random = _r; }); await page.waitForTimeout(300);
  const m = await page.evaluate(id => ({ stage: S.slots.map(s => s.cat).find(x => x && x.id === id).stage, btn: !!document.querySelector('.rush') }), b);
  ok(m.stage === st && !m.btn, 'a miss changes nothing, and that cat\'s Rush is gone too (once per cat)');
  // the next day: gone
  await page.evaluate(() => { S.day = 101; lastKey = ''; render(); });
  ok(await page.evaluate(() => !rushOffer() && S.slots.filter(s => s.cat).every(s => !canRush(s.cat))), 'day 101: no Rush for anyone');
  // day 200: a new Rush day; a Rush from the last stage graduates
  await page.evaluate(() => { S.day = 200; lateNews(); const o = rushOffer(); const c = S.slots.map(s => s.cat).find(x => x && x.id === o.ids[0]); c.stage = 5; selCat = c.id; lastKey = ''; render(); window._r = Math.random; Math.random = () => .1; });
  const g0 = await page.evaluate(() => S.grads.length);
  await page.click('.rush'); await page.evaluate(() => { Math.random = _r; }); await page.waitForTimeout(1500);
  ok(await page.evaluate(g0 => S.grads.length === g0 + 1, g0), 'day 200 is another Rush day; a Rush from stage 6 ends in graduation');
  await page.waitForTimeout(3500);
  ok(!errors.filter(x => !/404/.test(x)).length, 'no page errors ' + errors.join(' | '));
  await browser.close(); } })();
