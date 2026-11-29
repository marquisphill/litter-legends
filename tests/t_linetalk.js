// who may text on their own: academy owners always; line clients from day 20, at most 2 at once, a new one every few days
const { open, setup } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  const { browser, page, errors } = await open('desk');
  await setup(page);
  // fire many random texts and see who spoke
  const run = (day, n) => page.evaluate(({ day, n }) => { S.day = day; S.queue.forEach(q => { delete q.lineTalk; q.chat = []; }); delete S.lineTalkDay; S.slots.forEach(s => s.cat && (s.cat.chat = []));
    CALM.days = 0; S.tut.doneDay = -99; const spoke = new Set(), acad = new Set();
    for (let i = 0; i < n; i++) { hushOff(); tutLast = 0; showTip(); }
    S.queue.forEach(q => { if ((q.chat || []).some(m => m.from === 'owner')) spoke.add(q.id); });
    S.slots.forEach(s => { if (s.cat && (s.cat.chat || []).some(m => m.from === 'owner')) acad.add(s.cat.id); });
    return { line: spoke.size, acad: acad.size, talkers: lineTalkers().length }; }, { day, n });
  const early = await run(6, 60);
  ok(early.line === 0 && early.acad > 0, `before day 20 only academy owners text: line ${early.line}, academy ${early.acad}`);
  const later = await run(25, 60);
  ok(later.line === 1, `day 25: one line client starts a chat (${later.line})`);
  const more = await page.evaluate(() => { const r = []; for (let d = 0; d < 12; d++) { S.day++; for (let i = 0; i < 20; i++) { hushOff(); tutLast = 0; showTip(); } r.push(lineTalkers().length); } return r; });
  ok(more[0] === 1 && Math.max(...more) === 2 && more.indexOf(2) >= 2, 'a second one joins a few days later, never more than 2: ' + more.join(','));
  // the player can still text any line client
  const mine = await page.evaluate(() => { const o = S.queue.find(q => !q.lineTalk); o.chat.push({ from: 'me', text: 'hi' }); const r = reply(o.id, 'hi'); return !!r && !o.lineTalk; });
  ok(mine, 'the player can text a line client who isn\'t chatting (and it doesn\'t count toward the 2)');
  ok(!errors.length, 'no errors ' + errors.join(' | '));
  await browser.close();
})();
