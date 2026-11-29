// phone chat sheet + safe reply checks
const { open, audit, setup, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  const size = process.argv[2] ? (([w, h]) => ({ width: +w, height: +h }))(process.argv[2].split('x')) : 'phone';
  const tag = typeof size === 'string' ? size : process.argv[2];
  const { browser, page, errors } = await open(size, { dsf: 2 });
  await setup(page);
  await page.evaluate(() => { $('side').dataset.tab = 'cats'; });
  // tap a client in line: chat fills the screen
  await page.evaluate(() => { const k = 1, b = $('clients').children[k]; b.click(); });
  await page.waitForTimeout(450);
  const a = await page.evaluate(() => { const cs = $('chatsheet'), r = cs.querySelector('.phoneframe').getBoundingClientRect(); return { open: !cs.hidden, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight, mid: cs.querySelector('.qr.mid').textContent.trim(), n: cs.querySelectorAll('.qr').length }; });
  ok(a.open && a.h > a.vh * .9, `tapping a client opens the chat full screen (${Math.round(a.w)}x${Math.round(a.h)} of ${a.vw}x${a.vh}); safe chip "${a.mid}", ${a.n} chips`);
  console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
  await page.screenshot({ path: `${OUT}/${tag}-sheet-line.png` });
  // the safe reply to a complaint: soothes, changes nothing else
  const before = await page.evaluate(() => { const o = S.queue[1]; o.french = false; o.upset = true; o.mood = 0; o.chat = o.chat || []; o.chat.push({ from: 'owner', text: 'Is it supposed to smell like this in here?', kind: 'complaint' }); lastKey = ''; render(); return { fee: o.fee, days: o.days, mood: o.mood, chip: document.querySelector('#chatsheet .qr.mid').textContent.trim() }; });
  await page.click('#chatsheet .qr.mid'); await page.waitForTimeout(1100);
  const after = await page.evaluate(() => { const o = S.queue[1]; return { fee: o.fee, days: o.days, mood: o.mood, upset: !!o.upset, me: o.chat[o.chat.length - 2].text, them: o.chat[o.chat.length - 1].text }; });
  ok(before.chip.includes('Sorry') && !after.upset && after.fee === before.fee && after.days === before.days && after.mood === before.mood,
    `complaint → "${before.chip}": me "${after.me}" / owner "${after.them}" — calmed, nothing else changed`);
  await page.screenshot({ path: `${OUT}/${tag}-sheet-mid.png` });
  // French owner: the safe reply is never misunderstood
  const fr = await page.evaluate(async () => { const o = S.queue[1]; o.french = true; let bad = 0; for (let k = 0; k < 40; k++) { o.frKind = ['advice', 'praise', 'complaint'][k % 3]; o.chat.push({ from: 'owner', text: 'x', kind: o.frKind }); const f = o.fee, d = o.days; const r = reply(o.id, 'mid'); if (r.mix || o.fee !== f || o.days !== d) bad++; } o.french = false; return bad; });
  ok(fr === 0, 'French owners: 40 safe replies, never misread, never cost anything');
  // close by the ✕
  await page.click('#chatsheet .chatclose'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => $('chatsheet').hidden && !lineChat), 'the ✕ puts the phone away');
  // academy cat: Chat tab opens the sheet; Escape closes; swipe-down closes
  await page.evaluate(() => showView('chat', true)); await page.waitForTimeout(400);
  ok(await page.evaluate(() => !$('chatsheet').hidden && view === 'chat'), 'Chat tab on an academy cat opens its owner chat full screen');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => $('chatsheet').hidden && view === 'cat'), 'Escape closes it');
  await page.evaluate(() => showView('chat', true)); await page.waitForTimeout(400);
  await page.evaluate(() => $('phone').classList.remove('show')); // a client text sliding down would cover the top of the sheet
  const hb = await page.evaluate(() => { const r = document.querySelector('#chatsheet .chathead').getBoundingClientRect(); return { x: r.left + 120, y: r.top + 10 }; });
  await page.mouse.move(hb.x, hb.y); await page.mouse.down(); await page.mouse.move(hb.x, hb.y + 60, { steps: 4 }); await page.mouse.move(hb.x, hb.y + 140, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(800);
  ok(await page.evaluate(() => $('chatsheet').hidden), 'dragging the top down puts the phone away');
  await page.evaluate(() => showView('chat', true)); await page.waitForTimeout(400);
  await page.click('#chatsheet .homebtn'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => $('chatsheet').hidden), 'tapping the home bar closes it');
  // reunite from the sheet: the phone gets out of the way
  await page.evaluate(() => showView('chat', true)); await page.waitForTimeout(400);
  await page.evaluate(() => { document.querySelector('#chatsheet [data-act=reunite]').click(); });
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => $('chatsheet').hidden && reuniting), 'Reunite from the chat closes the phone so the reunion shows');
  await page.waitForTimeout(6000);
  ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
  await browser.close();
})();
