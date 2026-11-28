const { open, setup } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => { for (const opts of [{}, { reduce: true }]) {
  console.log('== dog catch sound', JSON.stringify(opts));
  const { browser, page, errors } = await open('desk', opts);
  await setup(page);
  await page.evaluate(() => { S.slots.forEach(s => { if (s.cat) s.cat.stage = 4; }); S.slots[1].cat.stage = 0; DOG.scareMin = 2; DOG.scareMax = 2; _sounds.length = 0; const q = S.queue[0]; q.dog = true; const o = acceptDog(q.id); letDogIn(o); });
  for (let k = 0; k < 80 && await page.evaluate(() => dogs.length); k++) await page.waitForTimeout(250);
  const r = await page.evaluate(() => ({ sounds: _sounds.join(','), stages: S.slots.map(s => s.cat && s.cat.stage) }));
  const backs = (r.sounds.match(/\bback\b/g) || []).length;
  ok(backs === 1, `one cat lost 2 stages (stage 5 → 3) and played the slip-back sound; the one already on stage 1 didn't: sounds "${r.sounds}", stages ${JSON.stringify(r.stages)}`);
  ok(!errors.length, 'no page errors ' + errors.join(' | '));
  await browser.close(); } })();
