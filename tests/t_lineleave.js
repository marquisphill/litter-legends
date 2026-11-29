// a line client who stops texting walks slowly away; Call back (over their head, or on the door card) brings them back for 20 seconds
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  for (const size of ['phone', 'desk']) {
    console.log('== ' + size);
    const { browser, page, errors } = await open(size, { dsf: size === 'phone' ? 2 : 1 });
    await setup(page);
    const id = await page.evaluate(() => { S.day = 30; const o = S.queue[1]; o.lineTalk = true; o.talkH = nowH() - LINE_TALK.quietHours; lineQuietTick(); lastKey = ''; render(); return o.id; });
    await page.waitForTimeout(300);
    const s1 = await page.evaluate(id => { const o = who(id), b = document.querySelector(`#clients .client.leaving[data-id="${id}"]`), lab = b && b.querySelector('.callbk');
      const br = b && b.getBoundingClientRect(), lr = lab && lab.getBoundingClientRect(); return { leaving: o.leaveSec != null, talkers: lineTalkers().length, btn: !!b, above: !!(br && lr && lr.top <= br.top + 10), log: S.log[0] }; }, id);
    ok(s1.leaving && s1.talkers === 0 && s1.btn && s1.above, 'quiet for 12 hours: walks away, frees the spot, 📞 Call back over their head ' + JSON.stringify(s1));
    await page.waitForTimeout(3000);
    if (size === 'phone') await page.screenshot({ path: `${OUT}/lineleave-phone.png` });
    await page.evaluate(id => document.querySelector(`#clients .client.leaving[data-id="${id}"]`).click(), id);
    await page.waitForTimeout(300);
    const s2 = await page.evaluate(id => { const o = who(id); return { back: o && o.backSec, chat: lineChat === id, timer: !!document.querySelector(`.backtimer[data-id="${id}"]`) }; }, id);
    ok(s2.back > 15 && s2.chat && s2.timer, 'call back: they wait 20 s with a timer and their chat opens ' + JSON.stringify(s2));
    // text them: they stay
    await page.evaluate(id => sendReply(id, 'mid'), id); await page.waitForTimeout(400);
    ok(await page.evaluate(id => { const o = who(id); return !!o && o.backSec == null && o.leaveSec == null; }, id), 'a text keeps them in line');
    // a second client goes quiet, gets called back, is ignored: leaves for good
    const s3 = await page.evaluate(() => { const o = S.queue[2]; o.lineTalk = true; o.talkH = nowH() - 99; lineQuietTick(); callBack(o.id); for (let i = 0; i < LINE_TALK.backSec; i++) lineLeaveTick();
      const fin = o.final && o.leaveSec != null, again = callBack(o.id); for (let i = 0; i < LINE_TALK.walkSec; i++) lineLeaveTick(); return { fin, again: !!again, gone: !S.queue.includes(o) }; });
    ok(s3.fin && !s3.again && s3.gone, 'ignored for 20 s: they walk off for good (no second call back) ' + JSON.stringify(s3));
    // the door card offers Call back too (phones use the door page)
    const s4 = await page.evaluate(() => { const o = S.queue[0]; o.lineTalk = true; o.talkH = nowH() - 99; lineQuietTick(); selClient = o.id; lastKey = ''; render(); return { card: doorCard(o).includes('data-act="callback"') }; });
    ok(s4.card, 'the door card shows 📞 Call back');
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    ok(!errors.length, 'no errors ' + errors.join(' | '));
    await browser.close();
  }
})();
