// feature checks: twins + reunion, chat mood, graduation pay + bank sound, repeat customers, shop treats,
// escapes, deadline pickups, line-client chat, unread dots, twin odds, and a long run hunting for vanishing cats
const { open, setup, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const only = process.argv[2];
(async () => {
  // ---------- 1) reunion on desktop ----------
  if (!only || only === 'reunion') {
    console.log('== reunion (desk)');
    const { browser, page, errors } = await open('desk');
    await setup(page);
    const pre = await page.evaluate(() => { const ca = S.slots[0].cat, t = S.queue[0];
      return { can: canReunite(ca), wtwin: walkers.get(ca.id).el.classList.contains('twin'), mark: !!$('clients').children[0].querySelector('.twinmark'), coins: S.coins, treats: S.treats || 0,
        gift: Math.round(ca.fee * TWIN.giftPct) + Math.round(t.fee * TWIN.giftPct), due: ca.due, days: t.days, comfort: ca.comfort, mood: ca.mood }; });
    ok(pre.can && pre.wtwin && pre.mark, 'twins are flagged: profile/floor heart/line heart ' + JSON.stringify({ can: pre.can, w: pre.wtwin, m: pre.mark }));
    await page.click('.reunitebtn', { force: true });
    await page.waitForTimeout(350); await page.screenshot({ path: `${OUT}/reunion-1.png` });
    const mid = await page.evaluate(() => ({ r: reuniting, hidden: walkers.get(S.slots[0].cat.id).el.style.visibility, lent: $('clients').children[0].classList.contains('lent'), shown: $('coins').textContent, coins: S.coins }));
    ok(mid.r && mid.hidden === 'hidden' && mid.lent, 'both real cats step away while the reunion plays');
    ok(+mid.shown === pre.coins && mid.coins === pre.coins + pre.gift, `bank count waits for the gift to land (shows ${mid.shown}, bank ${mid.coins})`);
    await page.waitForTimeout(1100); await page.screenshot({ path: `${OUT}/reunion-2.png` });
    await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/reunion-3.png` });
    await page.waitForTimeout(4200);
    const post = await page.evaluate(() => { const ca = S.slots[0].cat, t = S.queue.find(q => q.name === 'Tofu');
      return { r: reuniting, ru: ca.reunited && t.reunited, coins: S.coins, shown: +$('coins').textContent, treats: S.treats, due: ca.due, days: t.days, comfort: ca.comfort, mood: ca.mood,
        vis: walkers.get(ca.id).el.style.visibility, lent: document.querySelectorAll('.client.lent').length, marks: document.querySelectorAll('.twinmark,.walker.twin').length,
        thanks: ca.chat[ca.chat.length - 1].text, tthanks: t.chat && t.chat[t.chat.length - 1].text, sounds: _sounds.join(','), left: document.querySelectorAll('.rcat,.reunion').length, can: canReunite(ca) }; });
    ok(!post.r && post.ru && !post.can, 'reunited flags set, no second reunion');
    ok(post.coins === pre.coins + pre.gift && post.shown === post.coins, `coins +${pre.gift} and the HUD caught up`);
    ok(post.treats === pre.treats + 2 * 3, `treats +6 (${post.treats})`);
    ok(post.due === pre.due + 4 && post.days === pre.days + 4, 'both owners added 4 days');
    ok(post.comfort === Math.min(100, pre.comfort + 20) && post.mood === Math.min(5, pre.mood + 2), 'the academy twin got +20 confidence; mood +2');
    ok(post.vis === '' && post.lent === 0 && post.marks === 0 && post.left === 0, 'cats back in place, overlay and hearts cleaned up');
    ok(/Tofu/.test(post.thanks) && /Mochi|Madeleine/.test(post.tthanks || ''), 'both owners texted thanks naming the twin');
    ok(/reunite/.test(post.sounds) && /bank/.test(post.sounds) && /gifttreat/.test(post.sounds), 'sounds: ' + post.sounds);
    ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // ---------- 2) reunion on a phone ----------
  if (!only || only === 'reunion') {
    console.log('== reunion (phone)');
    const { browser, page, errors } = await open('phone', { dsf: 2 });
    await setup(page);
    await page.evaluate(() => { $('side').dataset.tab = 'cats'; startReunion(S.slots[0].cat.id); });
    await page.waitForTimeout(2300); await page.screenshot({ path: `${OUT}/reunion-phone.png` });
    await page.waitForTimeout(4500);
    ok(await page.evaluate(() => !reuniting && yardWrap().style.overflow === ''), 'phone: reunion finished, the academy pans again');
    ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // ---------- 3) chat mood ----------
  if (!only || only === 'mood') {
    console.log('== chat mood');
    const { browser, page, errors } = await open('desk');
    await setup(page);
    await page.evaluate(() => { const cb = S.slots[1].cat; cb.mood = 0; cb.french = false; selCat = cb.id; view = 'chat'; lastKey = ''; render(); });
    const m0 = await page.evaluate(() => ({ m: S.slots[1].cat.mood, l: learnMult(S.slots[1].cat) }));
    await page.evaluate(() => { S.slots[1].cat.chat.push({ from: 'owner', text: 'Thanks for squeezing us in!', fit: 'KE', mid: 'share' }); lastKey = ''; render(); });
    await page.click('.panel:last-child .qr[data-k=thank]'); await page.waitForTimeout(1100);
    const m1 = await page.evaluate(() => ({ m: S.slots[1].cat.mood, l: learnMult(S.slots[1].cat), pop: !!document.querySelector('.moodm.up'), face: document.querySelector('.panel:last-child .moodm .mf').textContent }));
    ok(m1.m === m0.m + 1 && m1.l < m0.l && m1.pop, `thanks: mood ${m0.m}→${m1.m}, learn ×${m0.l.toFixed(2)}→×${m1.l.toFixed(2)}, meter popped ${m1.face}`);
    await page.screenshot({ path: `${OUT}/mood-up.png` });
    await page.waitForTimeout(1200); await page.evaluate(() => { S.slots[1].cat.chat.push({ from: 'owner', text: 'Make me laugh?', fit: 'J', mid: 'worry' }); lastKey = ''; render(); });
    await page.click('.panel:last-child .qr[data-k=haggle]'); await page.waitForTimeout(1100);
    const m2 = await page.evaluate(() => ({ m: S.slots[1].cat.mood, l: learnMult(S.slots[1].cat), down: !!document.querySelector('.moodm.down') }));
    ok(m2.m === m1.m - 1 || m2.m === m1.m - 2, `haggle: mood ${m1.m}→${m2.m}`);
    // grumpy vs smitten growth per day
    const g = await page.evaluate(() => { const c = S.slots[1].cat; c.mood = -5; const a = grow(c); c.mood = 5; const b = grow(c); c.mood = 0; const n = grow(c); return [a, n, b]; });
    ok(g[0] > g[1] && g[1] > g[2], `daily growth: grumpy ${g[0].toFixed(1)} > neutral ${g[1].toFixed(1)} > smitten ${g[2].toFixed(1)}`);
    // complaint / praise from the owner move it too
    const c = await page.evaluate(() => { const o = S.slots[1].cat; o.mood = 0; S.queue = []; hushOff(); const r = Math.random; Math.random = () => .99; showTip(); Math.random = r; return o.mood; });
    ok(c === MOOD_CHECK(-1), 'a complaint lowers the mood') ;
    ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // ---------- 4) graduation: mood bonus, held coins + bank sound, return visit ----------
  if (!only || only === 'grad') {
    console.log('== graduation, bonus, return');
    const { browser, page, errors } = await open('desk');
    await setup(page);
    const pre = await page.evaluate(() => { CFG.maxOdds = 1; const c = S.slots[1].cat; c.mood = 4; c.stage = 6; c.comfort = 100; c.reunited = true; selCat = c.id; view = 'cat'; lastKey = ''; render();
      return { coins: S.coins, fee: c.fee, left: c.due - S.day, id: c.id, name: c.name }; });
    await page.evaluate(() => { _sounds.length = 0; });
    await page.click('.advance');
    await page.waitForTimeout(400);
    const mid = await page.evaluate(() => ({ shown: +$('coins').textContent, coins: S.coins, sounds: _sounds.join(',') }));
    const bonus = Math.round(pre.fee * MOOD_BONUS(4)), expect = pre.fee + pre.left * 5 + bonus;
    ok(mid.coins === pre.coins + expect, `paid fee ${pre.fee} + tip ${pre.left * 5} + happy-owner bonus ${bonus}`);
    ok(mid.shown === pre.coins && !/bank/.test(mid.sounds), 'HUD coins wait during the ceremony (no bank sound yet)');
    await page.waitForTimeout(3600);
    const post = await page.evaluate(() => ({ shown: +$('coins').textContent, coins: S.coins, sounds: _sounds.join(','), alumni: S.alumni.length, log: S.log.slice(0, 3).join(' | ') }));
    ok(post.shown === post.coins && /graduate.*bank/.test(post.sounds), 'coins land with the bank sound: ' + post.sounds);
    ok(post.alumni === 1 && /💌/.test(post.log), 'a smitten owner is coming back');
    // the return visit
    await page.evaluate(() => { LINE_TALK.fromDay = 0; S.day = S.alumni[0].at; sendAway(S.queue[2].id); lastKey = ''; render(); });
    await page.waitForTimeout(1300);
    const back = await page.evaluate(() => { const o = S.queue.find(q => q.visits === 2); return o && { name: o.name, greetDone: !o.greet, sys: o.chat.some(m => m.from === 'sys'), last: o.chat[o.chat.length - 1].text, bubble: $('phone').classList.contains('show'), tag: $('door').textContent }; });
    ok(back && back.name === pre.name && back.greetDone && back.sys && back.bubble, `${back && back.name} is back in line and says: "${back && back.last}"`);
    await page.screenshot({ path: `${OUT}/return-greet.png` });
    const en = await page.evaluate(() => { const o = S.queue.find(q => q.visits === 2); accept(o.id); const c = S.slots.map(s => s.cat).find(c => c && c.visits === 2); return c && { comfort: c.comfort, mult: learnMult(c), mood: c.mood }; });
    ok(en && en.comfort >= 15 + 25 && en.mult > 2, `repeat cat starts at ${en && en.comfort} confidence (repeat bonus + home practice from the owner's mood) and learns ×${en && en.mult.toFixed(2)} (owner mood ${en && en.mood})`);
    ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // ---------- 5) shop treats ----------
  if (!only || only === 'shop') {
    console.log('== shop treats');
    const { browser, page, errors } = await open('desk');
    await setup(page);
    const a = await page.evaluate(() => ({ c: S.coins, t: S.treats || 0 }));
    await page.click('#b-treats'); await page.click('#b-treats'); await page.waitForTimeout(200);
    const b = await page.evaluate(() => ({ c: S.coins, t: S.treats, s: _sounds.join(','), shown: $('treatcount').textContent }));
    ok(b.c === a.c - 10 && b.t === a.t + 2 && b.shown === String(b.t), `two taps: −10 coins, +2 treats (${b.s})`);
    const d = await page.evaluate(() => { S.coins = 3; live(); return $('b-treats').disabled; });
    ok(d, 'greyed out with fewer than 5 coins');
    await page.screenshot({ path: `${OUT}/shop-treat.png`, clip: { x: 980, y: 660, width: 386, height: 108 } });
    ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // ---------- 6) escapes ----------
  if (!only || only === 'escape') {
    console.log('== escapes');
    const { browser, page, errors } = await open('desk', { dsf: 1, escapes: true });
    await setup(page);
    await page.evaluate(() => { lastActive = Date.now() - 11000; nextEscape = 0; });
    await page.waitForTimeout(1300);
    const e1 = await page.evaluate(() => { const w = [...walkers.values()].find(w => w.mode === 'escape'); return w && { id: w.id, cta: !!document.querySelector('.catchme'), tutorialSafe: true }; });
    ok(e1 && e1.cta, 'after 10s idle a client cat sneaks off with a Catch! sign');
    await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/escape-catch.png` });
    await page.click('.catchme', { force: true });
    const e2 = await page.evaluate(id => { const w = walkers.get(id); return { mode: w.mode, cta: document.querySelectorAll('.catchme').length, inAcademy: S.slots.some(s => s.cat && s.cat.id === id) }; }, e1.id);
    ok(!e2.mode && !e2.cta && e2.inAcademy, 'tapping Catch! keeps the cat');
    // let one get away (fast walk for the test)
    const before = await page.evaluate(() => ({ rep: S.rep, n: S.slots.filter(s => s.cat).length }));
    await page.evaluate(() => { ESCAPE.runSec = 1; lastActive = Date.now() - 11000; nextEscape = 0; });
    await page.waitForTimeout(1300); await page.evaluate(() => { nextEscape = Date.now() + 99999; }); // one escaper only
    let gone = false; for (let k = 0; k < 60 && !gone; k++) { await page.waitForTimeout(250); gone = await page.evaluate(n => S.slots.filter(s => s.cat).length < n, before.n); }
    await page.waitForTimeout(200);
    const e3 = await page.evaluate(() => ({ rep: S.rep, n: S.slots.filter(s => s.cat).length, note: $('phone').classList.contains('show') && $('phone').textContent, log: S.log[0] }));
    ok(gone && e3.rep === Math.max(0, before.rep - 1), `a cat got away: −1 star point. Log: "${e3.log}"`);
    ok(!!e3.note, 'its owner texts: ' + (e3.note || '').replace(/\s+/g, ' ').slice(0, 80));
    await page.screenshot({ path: `${OUT}/escape-gone.png` });
    // starter cats never run
    const t = await page.evaluate(() => { fresh(); lastKey = ''; for (const w of walkers.values()) { w.el.remove(); } walkers.clear(); render(); lastActive = Date.now() - 20000; nextEscape = 0; maybeEscape(); return [...walkers.values()].some(w => w.mode); });
    ok(!t, 'Corner and Panela never escape');
    ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // ---------- 7) deadline pickup walks out ----------
  if (!only || only === 'pickup') {
    console.log('== deadline pickup');
    const { browser, page, errors } = await open('desk');
    await setup(page);
    const id = await page.evaluate(() => { const c = S.slots[1].cat; c.due = S.day; nextDay(); render(); return c.id; });
    await page.waitForTimeout(300);
    const p1 = await page.evaluate(id => { const w = walkers.get(id); return { mode: w && w.mode, note: $('phone').classList.contains('show') && $('phone').textContent.replace(/\s+/g, ' ') }; }, id);
    ok(p1.mode === 'leave' && p1.note, `the cat walks out with its owner; note: ${p1.note && p1.note.slice(0, 70)}`);
    await page.waitForTimeout(700); await page.screenshot({ path: `${OUT}/pickup.png` });
    let gone = false; for (let k = 0; k < 60 && !gone; k++) { await page.waitForTimeout(250); gone = await page.evaluate(id => !walkers.has(id), id); }
    ok(gone, 'and is gone once it is out the door');
    ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // ---------- 8) V2 demo layout: chats open as a sheet; unread badge on Chat ----------
  if (!only || only === 'panel') {
    console.log('== line chat + unread');
    const { browser, page, errors } = await open('desk');
    await setup(page);
    await page.click('#clients .client:nth-child(2)'); await page.waitForTimeout(400);
    const a = await page.evaluate(() => ({ sheet: !$('chatsheet').hidden, line: !!lineChat, av: (document.querySelector('#chatsheet .chatav') || {}).tagName, profile: !!document.querySelector('#catdetail .portrait') }));
    ok(a.sheet && a.line && a.av === 'SPAN' && a.profile, 'clicking someone in line opens their chat as a sheet (avatar not a link); the card stays behind it');
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    await page.evaluate(() => { const w = walkers.get(S.slots[0].cat.id); w.el.click(); }); await page.waitForTimeout(300);
    const b = await page.evaluate(() => ({ sheet: !$('chatsheet').hidden, profile: !!document.querySelector('#catdetail .portrait'), strip: !!document.querySelector('#catdetail .contract') }));
    ok(!b.sheet && b.profile && b.strip, 'tapping a cat in the academy shows its contract strip and profile');
    await page.evaluate(() => { const o = S.slots[1].cat; sayOwner(o, 'Hello?', false, 'reply'); o.chat.push({ from: 'owner', text: 'Hello?' }); lastKey = ''; render(); }); await page.waitForTimeout(300);
    const c = await page.evaluate(() => ({ badge: !$('chatbadge').hidden && +$('chatbadge').textContent > 0 }));
    ok(c.badge, 'another owner texts: a count on the Chat button');
    await page.click('.tabs .chattab'); await page.waitForTimeout(500);
    const d = await page.evaluate(() => ({ un: unread.has(S.slots[1].cat.id), sheet: !$('chatsheet').hidden, who: selCat === S.slots[1].cat.id }));
    ok(!d.un && d.sheet && d.who, 'Chat opens that owner\'s chat and clears it');
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    const e = await page.evaluate(() => { fresh(); for (const w of walkers.values()) w.el.remove(); walkers.clear(); lineChat = null; selCat = null; view = 'cat'; lastKey = ''; render(); const ct = document.querySelector('#catdetail .contract'); return { strip: ct && ct.textContent, profile: !!document.querySelector('.portrait') }; });
    ok(e.profile && /Practice cat/.test(e.strip || ''), 'starter cats (no owner) show "Practice cat" on the strip and the profile');
    ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // ---------- 9) twin odds + no accidental look-alikes; 10) long run: walkers always match the academy ----------
  if (!only || only === 'sim') {
    console.log('== twin odds + long run');
    const { browser, page, errors } = await open('desk');
    const r = await page.evaluate(() => { fresh(); S.day = 5; let tw = 0, acc = 0, N = 3000;
      for (let k = 0; k < N; k++) { S.queue = [newOffer(), newOffer()]; const o = newOffer(); const here = clientCats();
        if (here.some(x => lookOf(x) === lookOf(o))) { if (o.fee > 0 && here.some(x => x.name !== o.name)) tw++; } }
      return { tw: tw / N }; });
    ok(r.tw > .07 && r.tw < .2, `a new client is a twin ~${(r.tw * 100).toFixed(1)}% of the time (with look-alike-free others)`);
    const sim = await page.evaluate(async () => { fresh(); S.coins = 999; S.tutGrads = 2; S.tutorialReward = true; S.slots = [{ cat: null }, { cat: null }, { cat: null }, { cat: null }]; lastKey = ''; render();
      const bad = []; const wait = ms => new Promise(r => setTimeout(r, ms));
      for (let d = 0; d < 80; d++) {
        if (Math.random() < .6 && freeSlot() >= 0) { const o = S.queue[0]; const i = accept(o.id); if (i >= 0) arriving.add(S.slots[i].cat.id); }
        if (Math.random() < .3) sendAway(S.queue[1].id);
        S.slots.forEach((s, i) => { if (s.cat && Math.random() < .25) { s.cat.comfort = 100; CFG.maxOdds = 1; const out = advance(i); if (s.cat && s.cat.graduating) releaseGraduate(s.cat.id); } });
        nextDay(); lastKey = ''; render(); await wait(30);
        const ids = new Set(S.slots.map(s => s.cat && s.cat.id).filter(Boolean));
        for (const id of ids) { const w = walkers.get(id); if (!w) bad.push(`day ${S.day}: cat ${id} has no walker`); else { if (w.el.style.visibility === 'hidden') bad.push(`day ${S.day}: walker hidden`); if (!(w.x >= 0 && w.x <= 100 && w.y >= -12 && w.y <= 100)) bad.push(`day ${S.day}: walker off the floor ${w.x},${w.y}`); if (!w.el.isConnected) bad.push('walker not in page'); } }
        for (const [id, w] of walkers) if (!ids.has(id) && w.mode !== 'leave' && !w.el.classList.contains('leave')) bad.push(`day ${S.day}: stray walker ${id}`);
      }
      return { bad: bad.slice(0, 8), days: S.day, grads: S.grads.length, alumni: (S.alumni || []).length };
    });
    ok(!sim.bad.length, `80 simulated days: every academy cat stays on screen (${sim.grads} grads, ${sim.alumni} owners coming back) ${sim.bad.join(' | ')}`);
    ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
function MOOD_CHECK(x) { return x; }
function MOOD_BONUS(m) { return .08 * m; }
