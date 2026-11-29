// gift cards in the owner's thread; who's talking on the street
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const cards = page => page.evaluate(() => [...document.querySelectorAll('.giftcard.got')].filter(e => e.getBoundingClientRect().width > 0).map(e => e.textContent.replace(/\s+/g, ' ').trim()));
(async () => {
  for (const size of ['desk', 'phone', 'big']) {
    console.log('== gift cards at', size);
    const { browser, page, errors } = await open(size);
    await setup(page);
    // an enrolled cat's owner: their answer gives coins at graduation, treats and days
    const id = await page.evaluate(() => S.slots[0].cat.id);
    await page.evaluate(() => { window._reply = window.reply; window.reply = (id, kind) => { const o = who(id); o.fee += 20; S.treats = (S.treats || 0) + 3; o.due += 2; return { line: 'You are the best! Here, take these.' }; }; });
    if (size === 'phone') { await page.evaluate(() => showView('chat', true)); await page.waitForTimeout(400); } else { await page.evaluate(() => showView('chat', false)); await page.waitForTimeout(300); }
    await page.evaluate(id => sendReply(id, 'warm'), id);
    await page.waitForTimeout(1500);
    const m = await page.evaluate(id => { const o = who(id), last = o.chat[o.chat.length - 1]; return { got: last.got, from: last.from }; }, id);
    ok(m.from === 'owner' && m.got && m.got.length === 3, 'the owner\'s message records what you got: ' + JSON.stringify(m.got));
    let c = await cards(page);
    ok(c.some(t => /You got/.test(t) && /\+20 coins at graduation/.test(t) && /\+3 treats/.test(t) && /\+2 days/.test(t)), 'the thread shows the card under it: ' + c.join(' || '));
    const order = await page.evaluate(() => { const g = [...document.querySelectorAll('.giftcard.got')].filter(e => e.getBoundingClientRect().width > 0).pop(), p = g && g.previousElementSibling; return p && p.className + ' | ' + p.textContent; });
    ok(/msg owner/.test(order || '') && /Here, take these/.test(order), 'right after the message it came with');
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    await page.screenshot({ path: `${OUT}/got-${size}.png` });
    // nothing given: no card
    await page.evaluate(() => { window.reply = () => ({ line: 'Okay!' }); });
    await page.evaluate(id => sendReply(id, 'mid'), id);
    await page.waitForTimeout(1500);
    ok(await page.evaluate(id => !who(id).chat[who(id).chat.length - 1].got, id), 'a reply that gives nothing adds no card');
    // a client in line: home practice
    await page.evaluate(() => { window.reply = (id) => { const o = who(id); o.mood = (o.mood || 0) + 4; return { line: 'We will practice every night!' }; }; });
    const lid = await page.evaluate(() => { const o = S.queue[1]; o.mood = 0; lineChat = o.id; selClient = o.id; $('side').dataset.tab = 'cats'; lastKey = ''; render(); return o.id; });
    await page.waitForTimeout(300);
    await page.evaluate(lid => sendReply(lid, 'warm'), lid);
    await page.waitForTimeout(1500);
    const pm = await page.evaluate(lid => { const o = who(lid); return o.chat[o.chat.length - 1].got; }, lid);
    ok(pm && pm.some(g => g[0] === '🏋️'), 'home practice shows up as a gift: ' + JSON.stringify(pm));
    // French grand gift
    await page.evaluate(id => { const o = who(id); o.giftOffer = { fee: 50, treats: 2, days: 3 }; o.chat.push({ from: 'owner', text: 'Un cadeau pour vous!', gift: true }); selCat = id; lineChat = null; view = 'chat'; lastKey = ''; render(); }, id);
    if (size === 'phone') { await page.evaluate(() => { $('side').dataset.tab = 'cats'; }); if (await page.evaluate(() => $('chatsheet').hidden)) await page.evaluate(() => showView('chat', true)); await page.waitForTimeout(400); } else { await page.evaluate(() => showView('chat', false)); }
    await page.waitForTimeout(300);
    await page.evaluate(() => { const b = [...document.querySelectorAll('.acceptgift[data-act="acceptgift"]')].find(x => x.getBoundingClientRect().width > 0); b.click(); });
    await page.waitForTimeout(800);
    if (size === 'phone') { await page.evaluate(() => { $('side').dataset.tab = 'cats'; }); if (await page.evaluate(() => $('chatsheet').hidden)) await page.evaluate(() => showView('chat', true)); await page.waitForTimeout(400); } else { await page.evaluate(() => showView('chat', false)); await page.waitForTimeout(300); }
    c = await cards(page);
    ok(c.some(t => /Grand gift/.test(t) && /\+50 coins at graduation/.test(t) && /\+2 treats/.test(t) && /\+3 days/.test(t)), 'the grand gift card: ' + c.filter(t => /Grand/.test(t)).join(''));
    ok(await page.evaluate(() => !document.querySelector('.giftcard.done')), 'no separate "Gift accepted" card (the gift card says it)');
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // the reunion: each owner's thread shows it with their gifts
  {
    console.log('== reunion gifts in both threads');
    const { browser, page, errors } = await open('desk');
    await setup(page);
    await page.click('.reunitebtn', { force: true });
    await page.waitForTimeout(9000);
    const r = await page.evaluate(() => { const a = S.slots[0].cat, t = S.queue.find(o => o.reunited) || S.slots.map(s => s.cat).find(c => c && c.reunited && c !== a);
      const last = o => (o.chat || []).filter(m => m.got).pop(); return { a: last(a), t: t && last(t) }; });
    ok(r.a && /reunited/.test(r.a.text) && r.a.got.length >= 3, 'the academy cat\'s thread: ' + JSON.stringify(r.a));
    ok(r.t && /reunited/.test(r.t.text) && r.t.got.length >= 3, 'the twin owner\'s thread: ' + JSON.stringify(r.t));
    await page.evaluate(() => showView('chat', false)); await page.waitForTimeout(400);
    const c = await cards(page);
    ok(c.some(t => /Reunion gifts/.test(t)), 'the card shows in the chat: ' + c.join(' || '));
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // who's talking
  for (const size of ['desk', 'phone']) {
    console.log('== who is talking at', size);
    const { browser, page, errors } = await open(size);
    await setup(page); // a fresh game starts with nobody outside (tutorial T1), so build a line
    for (const k of [0, 2]) {
      await page.evaluate(k => { say(k, 'Is it normal that he stares at the toilet?', false, 'praise'); }, k);
      await page.waitForTimeout(600);
      const t = await page.evaluate(k => ({ who: $('phone').querySelector('.notebody b span').textContent.trim(), name: S.queue[k].name, talking: [...$('clients').children].map(b => b.classList.contains('talking')), hush: [...$('clients').children].map(b => b.classList.contains('hush')) }), k);
      ok(t.who === `${t.name}'s owner`, `the notification names the speaker: "${t.who}"`);
      ok(t.talking.every((x, j) => x === (j === k)) && t.hush.every((x, j) => x === (j !== k)), `client ${k + 1} is lit, the others fade: ${JSON.stringify(t.talking)}`);
    }
    // a re-render keeps it
    await page.evaluate(() => { lastKey = ''; render(); });
    ok(await page.evaluate(() => $('clients').children[2].classList.contains('talking') && $('clients').children[0].classList.contains('hush')), 'a re-render keeps the speaker lit');
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    await page.waitForTimeout(TIP_SHOW_MS = 7600);
    ok(await page.evaluate(() => ![...$('clients').children].some(b => b.classList.contains('talking') || b.classList.contains('hush')) && !$('phone').classList.contains('show')), 'when the bubble goes, everyone is back to normal');
    // unread is a small dot, not the talking badge
    await page.evaluate(() => { unread.set(S.queue[1].id, 1); lastKey = ''; render(); });
    const ud = await page.evaluate(() => getComputedStyle($('clients').children[1], '::before').content);
    ok(ud === '""' || ud === "''", 'unread shows a dot (no 💬): ' + ud);
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
