// No emojis anywhere (Phill 2026-11-30): every emoji on screen becomes one of ChatGPT's icons (v2/js/icons.js); chat texts lose theirs.
// Checks phone, fold (open and closed) and desktop: the main screen, the Cats / Contracts / Shop sheets, the chat, How to play, the log,
// a tutorial card with pictures; no visible emoji text, every icon picture loads, no page scroll, and the swapping doesn't churn.
const { open, OUT } = require('./lib');
const SIZES = { phone: { width: 390, height: 844 }, foldin: { width: 750, height: 730 }, foldcover: { width: 411, height: 860 }, desk: { width: 1366, height: 768 } };
let fails = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  FAIL ') + m); if (!c) fails++; };
const scan = page => page.evaluate(() => {
  const EMO = /\p{Extended_Pictographic}|\p{Regional_Indicator}|[✓✕↺★♡⬆]/u, bad = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode, p = n.parentElement; if (!p || p.closest('.emo,script,style')) continue;
    const cs = getComputedStyle(p); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (EMO.test(n.nodeValue)) bad.push((p.className || p.tagName) + ': ' + n.nodeValue.trim().slice(0, 40)); }
  document.querySelectorAll('[title]').forEach(e => { if (EMO.test(e.title)) bad.push('title: ' + e.title.slice(0, 40)); });
  const imgs = [...document.querySelectorAll('.eico img')].filter(i => i.getBoundingClientRect().width > 0);
  const broken = imgs.filter(i => i.complete && !i.naturalWidth).map(i => i.src.split('/').pop());
  const se = document.scrollingElement;
  return { bad, icons: imgs.length, broken, scroll: se.scrollHeight > innerHeight + 1 || se.scrollWidth > innerWidth + 1 };
});
async function setupState(page) {
  await page.evaluate(() => {
    fresh(); if (S.tut) { S.tut.stage = 6; S.tut.practiceDone = true; } S.day = 6; S.coins = 260; S.treats = 4; S.tutGrads = 2; S.rep = 3;
    S.slots = [{ cat: null }, { cat: null }, { cat: null }];
    S.queue = []; for (let i = 0; i < 4; i++) S.queue.push(newOffer()); S.queue.forEach(q => { delete q.dog; q.french = false; });
    accept(S.queue[0].id); accept(S.queue[0].id);
    const c = S.slots[0].cat; c.stage = 2; c.chat = [{ from: 'me', text: 'Hi! Welcome to Chat le Tub 👋' }, { from: 'owner', text: 'Aww, you\'re sweet 🥰 {name} ate them all 🙈' }];
    selCat = c.id; view = 'cat'; S.whisperUntil = S.day + 20; save(); lastKey = ''; render();
  });
  await page.waitForTimeout(900);
}
(async () => {
  for (const [name, size] of Object.entries(SIZES)) {
    console.log(name);
    const { browser, page, errors } = await open(size);
    await setupState(page);
    let r = await scan(page);
    ok(!r.bad.length, `main screen: no emoji text ${r.bad.slice(0, 3).join(' | ')}`);
    ok(r.icons > 10 && !r.broken.length, `main screen: ${r.icons} icons, none broken ${r.broken.join(',')}`);
    ok(!r.scroll, 'main screen: no page scroll');
    // the swapper settles: few icon nodes made per second once the screen is still
    const churn = await page.evaluate(() => new Promise(res => { let n = 0; const mo = new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(a => { if (a.nodeType === 1 && a.classList.contains('eico')) n++; }))); mo.observe(document.body, { subtree: true, childList: true }); setTimeout(() => { mo.disconnect(); res(n); }, 3000); }));
    ok(churn < 40, `icon swaps settle (${churn} new icons in 3 s)`);
    for (const t of ['catlist', 'door', 'ups']) {
      const has = await page.evaluate(t => { const b = document.querySelector(`nav.tabs button[data-t="${t}"]`); if (b && getComputedStyle(b).display !== 'none') { b.click(); return true; } return false; }, t);
      if (!has) continue; await page.waitForTimeout(500); r = await scan(page);
      ok(!r.bad.length && !r.broken.length && !r.scroll, `${t} sheet: no emoji, icons load, no scroll ${r.bad.slice(0, 3).join(' | ')}`);
      if (name === 'phone') await page.screenshot({ path: `${OUT}/icons-${name}-${t}.png` });
      await page.evaluate(() => { document.getElementById('side').dataset.tab = 'cats'; lastKey = ''; render(); }); await page.waitForTimeout(200);
    }
    await page.evaluate(() => { const c = S.slots[0].cat; const b = document.querySelector('nav.tabs .chattab'); if (b && getComputedStyle(b).display !== 'none') b.click(); else { lineChat = null; view = 'chat'; lastKey = ''; render(); } });
    await page.waitForTimeout(600); r = await scan(page);
    const msgs = await page.evaluate(() => [...document.querySelectorAll('.msg')].map(m => m.textContent));
    ok(!r.bad.length && msgs.some(t => /sweet/.test(t)) && !msgs.some(t => /\p{Extended_Pictographic}/u.test(t)), `chat: owner and player texts lose their emojis (${msgs.slice(0, 2).join(' / ')})`);
    if (name === 'phone') await page.screenshot({ path: `${OUT}/icons-${name}-chat.png` });
    await page.evaluate(() => { lineChat = null; view = 'cat'; document.getElementById('side').dataset.tab = 'cats'; lastKey = ''; render(); document.querySelector('[data-m="help"]').click(); });
    await page.waitForTimeout(500); r = await scan(page);
    ok(!r.bad.length && !r.broken.length, `How to play: no emoji ${r.bad.slice(0, 3).join(' | ')}`);
    await page.screenshot({ path: `${OUT}/icons-${name}-help.png` });
    ok(!errors.length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // a tutorial card with pictures (the treat rush card draws its pictures in SVG)
  {
    const { browser, page } = await open(SIZES.phone, { tutorial: true });
    await page.waitForTimeout(800);
    let r = await scan(page);
    ok(!r.bad.length && !r.broken.length, `tutorial welcome card: no emoji ${r.bad.slice(0, 3).join(' | ')}`);
    await page.evaluate(() => { if (typeof tutShow === 'function' && TUTORIAL.cards.rush) tutShow('rush'); });
    await page.waitForTimeout(600); r = await scan(page);
    ok(!r.bad.length && !r.broken.length, `tutorial rush card: no emoji ${r.bad.slice(0, 3).join(' | ')}`);
    await page.screenshot({ path: `${OUT}/icons-phone-tutorial.png` });
    await browser.close();
  }
  console.log(fails ? `${fails} FAILED` : 'all icon checks passed');
  process.exit(fails ? 1 : 0);
})();
