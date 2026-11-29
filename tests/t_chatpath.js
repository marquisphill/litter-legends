// chat paths: owner answers fit what you said; which replies fit depends on the owner's message; fewer fit the happier they are; tricky before rewards
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  const { browser, page, errors } = await open('phone', { dsf: 2 });
  await setup(page);
  // 1) the screenshot bug: "Hello!" (safe reply, first message) gets a hello back, then the owner says something to reply to
  const hello = await page.evaluate(() => { const o = S.queue[1]; o.french = false; o.chat = []; const me = midSay(o); const r = reply(o.id, 'mid');
    return { me, line: r.line, next: r.next && r.next.line, fit: r.next && r.next.fit }; });
  ok(/Hello|Hi/.test(hello.me) && /Hi|Hello|Nice to meet|glad/i.test(hello.line) && !/Sounds good/.test(hello.line), `hello gets a hello: "${hello.me}" → "${hello.line}"`);
  ok(!!hello.next && !!hello.fit, `then the owner says something new: "${hello.next}"`);
  // 2) data: every line's codes are real replies, every owner key and mood key exists, French lines have both languages
  const data = await page.evaluate(() => { const bad = [];
    for (const p of CHAT.prompts) { for (const c of p.fit) if (!KIND_CODE[c]) bad.push('code ' + c); if (!MID.me[p.mid]) bad.push('mid ' + p.mid); if (p.fr && p.fr.length !== 2) bad.push('fr ' + p.t); }
    for (const k of Object.values(CHAT.fits)) for (const c of k) if (!KIND_CODE[c]) bad.push('fits ' + c);
    for (const k of ['jokeBad', 'thankBad', 'aboutBad', 'bragMiss', 'warmAgain', 'bragAgain', 'warmMeh']) { if (!OWNER_LINES[k]) bad.push('line ' + k); if (MOOD.react[k] == null) bad.push('react ' + k); }
    const counts = {}; for (const p of CHAT.prompts) if (!p.tricky) counts[p.fit.length] = (counts[p.fit.length] || 0) + 1;
    return { bad, counts, fr: CHAT.prompts.filter(p => p.fr).length, tricky: CHAT.prompts.filter(p => p.tricky).length }; });
  ok(!data.bad.length, 'chat lines are well formed ' + data.bad.join(', '));
  ok([1, 2, 3, 4, 5, 6].every(n => data.counts[n] >= 3), 'lines for every number of fitting replies: ' + JSON.stringify(data.counts) + `, ${data.tricky} tricky, ${data.fr} in French`);
  // 3) the happier the owner, the fewer replies fit
  const byMood = await page.evaluate(() => { const o = S.queue[1], out = {}; o.french = false;
    for (const m of [-5, -3, 0, 1, 5]) { o.mood = m; let sum = 0, n = 0; for (let i = 0; i < 40; i++) { o.pos = 0; const p = nextPrompt(o); if (rewardNext(o)) continue; sum += fitCodes(o, p.fit).length; n++; } out[m] = { avg: n ? +(sum / n).toFixed(2) : null, want: goodCount(o) }; }
    o.mood = 0; return out; });
  ok(byMood[5].avg <= 1.5 && byMood[1].avg < byMood[0].avg && byMood[0].avg < byMood[-3].avg && byMood[-3].avg >= 5, 'fitting replies by mood: ' + JSON.stringify(byMood));
  ok(Math.abs(byMood[0].avg - 4) <= .5, 'about half fit at a neutral mood (4 of 7 buttons, plus the safe reply)');
  const sorry = await page.evaluate(() => { const o = S.queue[1]; o.mood = 1; let n = 0; for (let i = 0; i < 40; i++) { const p = nextPrompt(o); if (CHAT.prompts.find(x => x.sorry && x.t.replaceAll('{name}', o.name) === p.line)) n++; } o.mood = 0; return n; });
  ok(sorry === 0, 'a happy owner never says sorry for being grumpy');
  // 3b) the owner's own messages follow the same rule (Phill, 2026-11-29)
  const own = await page.evaluate(() => { const o = S.queue[1]; o.french = false; const out = {};
    for (const m of [-4, 0, 5]) { o.mood = m; const r = {}; for (const k of ['praise', 'complaint', 'advice']) { let sum = 0; for (let i = 0; i < 30; i++) { const x = k === 'advice' ? tipMsg(o) : ownerMsg(o, k); sum += fitCodes(o, x.fit.replace('X', '')).length; } r[k] = +(sum / 30).toFixed(1); } out[m] = r; }
    o.mood = 0; const t = S.queue[0]; t.mood = 0; const tw = twinMsg(t); return { out, tw }; });
  ok(['praise', 'complaint', 'advice'].every(k => own.out[5][k] < own.out[0][k] && own.out[0][k] < own.out[-4][k]), 'owner messages: fewer fitting replies the happier they are ' + JSON.stringify(own.out));
  ok(!!own.tw.fit && /Tofu/.test(own.tw.line), `twin talk ends with a line that sets the replies: "${own.tw.line}"`);
  const shown2 = await page.evaluate(() => { S.slots.forEach(x => x.cat && (x.cat.mood = 0)); const keep = S.queue; S.queue = []; hushOff(); const r = Math.random; Math.random = () => .99; showTip(); Math.random = r; S.queue = keep;
    const all = S.slots.map(x => x.cat).filter(Boolean).map(c => c.chat[c.chat.length - 1]).filter(m => m && m.kind); const m = all[0]; return m && [m.kind, m.fit, m.text]; });
  ok(!!(shown2 && shown2[1]), 'a message that arrives on its own carries which replies fit: ' + JSON.stringify(shown2));
  // 4) a reply that fits works and warms them up; one that doesn't backfires and cools them off
  const fitRes = await page.evaluate(() => { const o = S.slots[1].cat; o.french = false; o.upset = false; o.mood = 0; o.pos = 0; o.goldenOffer = false; o.golden = false; S.tutGrads = 2;
    const say = (fit, mid) => o.chat.push({ from: 'owner', text: 'x', fit, mid });
    say('H', 'open'); const f0 = o.fee; const a = reply(o.id, 'haggle'); const haggleUp = o.fee > f0, ma = o.mood;
    say('J', 'share'); const f1 = o.fee; const b = reply(o.id, 'haggle'); const noRaise = o.fee <= f1, mb = o.mood;
    say('JE', 'share'); const c = reply(o.id, 'joke'); const pos1 = o.pos;
    say('JE', 'share'); const d = reply(o.id, 'thank'); const pos2 = o.pos;
    return { a: [a.fit, a.key, haggleUp, ma], b: [b.fit, b.key, noRaise, mb], c: [c.fit, c.key, pos1], d: [d.fit, d.key, d.line, pos2] }; });
  ok(fitRes.a[0] === true && fitRes.a[2], 'a haggle that fits raises the fee: ' + JSON.stringify(fitRes.a));
  ok(fitRes.b[0] === false && fitRes.b[2] && fitRes.b[3] < fitRes.a[3], 'a haggle that doesn\'t fit gets no raise and cools them off: ' + JSON.stringify(fitRes.b));
  ok(fitRes.c[0] === true && fitRes.d[0] === false && fitRes.d[3] === 0 && /thank|welcome/i.test(fitRes.d[2]), 'fitting replies build the streak, a wrong one starts it over with a fitting answer: ' + JSON.stringify(fitRes.d));
  // 5) treats: a fitting ask gets a donation (once); asking again doesn't fit
  const tr = await page.evaluate(() => { const o = S.slots[1].cat; o.donated = false; const t0 = S.treats; o.chat.push({ from: 'owner', text: 'x', fit: 'T', mid: 'ask' }); const a = reply(o.id, 'dazzle');
    o.chat.push({ from: 'owner', text: 'x', fit: 'T', mid: 'ask' }); const b = reply(o.id, 'dazzle'); return { got: S.treats - t0, a: a.key, b: b.key }; });
  ok(tr.got >= 1 && tr.a === 'dazzleYes' && tr.b === 'dazzleDone', 'Treats? that fits gets a donation, once: ' + JSON.stringify(tr));
  // 6) tricky lines right before a reward
  const tricky = await page.evaluate(() => { const o = S.slots[0].cat; o.mood = 0; o.pos = GOLD.minMsgs - 1; o.goldenOffer = false; o.golden = false; o.french = false; o.seenP = [];
    let t = 0, max = 0; for (let i = 0; i < 20; i++) { const p = nextPrompt(o); const pr = CHAT.prompts.find(x => p.line === x.t.replaceAll('{name}', o.name)); if (pr && pr.tricky) t++; max = Math.max(max, fitCodes(o, p.fit).length); }
    const r = rewardNext(o); o.pos = 0; return { r, t, max }; });
  ok(tricky.r && tricky.t >= 15 && tricky.max <= 2, `one fitting reply from secret advice: tricky lines (${tricky.t}/20), at most ${tricky.max} fit`);
  // 7) French: a reply that doesn't fit is lost in translation; one that fits isn't
  const fr = await page.evaluate(() => { const o = S.queue[1]; o.french = true; let mix = 0, fitMix = 0;
    for (let i = 0; i < 20; i++) { o.chat.push({ from: 'owner', text: 'x', fit: 'J', mid: 'share' }); if (reply(o.id, 'brag').mix) mix++; o.chat.push({ from: 'owner', text: 'x', fit: 'J', mid: 'share' }); if (reply(o.id, 'joke').mix) fitMix++; }
    const p = nextPrompt(o); o.french = false; return { mix, fitMix, frLine: p.line, tr: p.tr }; });
  ok(fr.mix >= 17 && fr.fitMix === 0, `French: wrong replies get lost in translation (${fr.mix}/20; the rest were a rare grand gift), fitting ones never (${fr.fitMix}/20)`);
  ok(!!fr.tr && fr.frLine !== fr.tr, `French owners say their next line in French: "${fr.frLine}"`);
  // 8) twins: About always works (that's how you hear about the lost twin)
  const tw = await page.evaluate(() => { const t = S.queue[0]; t.twinHeard = false; t.chat.push({ from: 'owner', text: 'x', fit: 'J', mid: 'share' }); const r = reply(t.id, 'about'); return { fit: r.fit, heard: t.twinHeard }; });
  ok(tw.fit && tw.heard, 'a twin\'s owner always talks when you ask About');
  // 9) on screen: a real exchange on the phone, typing, the answer, then the next line; no page scroll, nothing clipped
  await page.evaluate(() => { const o = S.slots[0].cat; o.chat = []; o.mood = 0; selCat = o.id; lastKey = ''; render(); });
  await page.evaluate(() => showView('chat', true)); await page.waitForTimeout(400);
  await page.click('#chatsheet .qr[data-k=mid]'); await page.waitForTimeout(2300);
  const k = await page.evaluate(() => fitNow(S.slots[0].cat).find(k => k !== 'take'));
  await page.click(`#chatsheet .qr[data-k=${k}]`); await page.waitForTimeout(2300);
  const shown = await page.evaluate(() => [...document.querySelectorAll('#chatsheet .msg')].map(m => m.className.replace('msg ', '') + ': ' + m.textContent));
  ok(shown.length >= 6, 'the thread shows hello, answer, next line, reply, answer, next line:\n      ' + shown.join('\n      '));
  console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
  await page.screenshot({ path: `${OUT}/chatpath-phone.png` });
  ok(!errors.length, 'no errors ' + errors.join(' | '));
  await browser.close();
})();
