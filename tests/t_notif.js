// client messages: a heads-up notification at the top of the screen in every layout; tap opens the chat; swipe up dismisses
const { open, audit, setup, OUT } = require('./lib');
const DEV = [
  { tag: 'desk', w: 1366, h: 768 }, { tag: 'big', w: 1920, h: 1080 }, { tag: 'phone', w: 390, h: 844 }, { tag: 'phone360', w: 360, h: 740 },
  { tag: 'zfold7-inner', w: 750, h: 730 }, { tag: 'zfold7-land', w: 832, h: 650 }, { tag: 'zfold7-cover', w: 411, h: 860 }, { tag: 'fold1-cover', w: 280, h: 653 },
  { tag: 'fold-portrait', w: 884, h: 1104 }, { tag: 'fold-land', w: 1104, h: 884 }, { tag: '1024x700', w: 1024, h: 700 },
  { tag: 'fold-book', w: 884, h: 1104, hinge: { orientation: 'vertical', offset: 442, maskLength: 0 } },
  { tag: 'fold-tabletop', w: 1104, h: 884, hinge: { orientation: 'horizontal', offset: 442, maskLength: 0 } },
];
const LONG = 'Is it normal that he stares at the toilet? He does it every single morning, right after breakfast, for like ten minutes, and then he sighs.';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); return c; };
(async () => {
  let bad = 0;
  for (const d of DEV) {
    console.log('==', d.tag);
    const { browser, page, errors } = await open({ width: d.w, height: d.h });
    if (d.hinge) { const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setDeviceMetricsOverride', { width: d.w, height: d.h, deviceScaleFactor: 1, mobile: true, displayFeature: d.hinge }); await page.waitForTimeout(300); }
    await setup(page);
    const check = async (label) => page.evaluate(() => {
      const el = $('phone'), r = el.getBoundingClientRect(), txt = el.querySelector('.notetext'), t = txt.getBoundingClientRect();
      const lh = parseFloat(getComputedStyle(txt).lineHeight) || 18, full = txt.scrollHeight;
      const pts = [[.1, .3], [.5, .3], [.9, .3], [.5, .7]].map(([fx, fy]) => { const e = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy); return !!e && el.contains(e); });
      return { show: el.classList.contains('show'), inView: r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight * .45, top: Math.round(r.top), w: Math.round(r.width), onTop: pts.every(Boolean), lines: Math.round(t.height / lh), shownPct: Math.round(100 * t.height / full), who: el.querySelector('.notebody b span').textContent };
    });
    // a client in line, while the player looks at another part of the academy
    await page.evaluate(() => { const y = document.querySelector('.yardwrap'); y.scrollTo(y.scrollWidth, y.scrollHeight); S.queue[1].french = true; });
    await page.evaluate(l => say(1, l, false, 'praise'), LONG); await page.waitForTimeout(600);
    let r = await check();
    if (!ok(r.show && r.inView && r.onTop && r.lines >= 2 && r.lines <= 3 && r.shownPct >= 50, `line client: pill at the top (y ${r.top}, ${r.w}px wide), on top of everything, ${r.lines} lines (${r.shownPct}% of the message), from "${r.who}"`)) bad++;
    await page.screenshot({ path: `${OUT}/notif-${d.tag}.png` });
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    // tap it: the chat opens
    await page.click('#phone .noteopen'); await page.waitForTimeout(500);
    const o1 = await page.evaluate(() => ({ line: lineChat, id: S.queue[1].id, sheet: !$('chatsheet').hidden, phone: stacked.matches, pill: $('phone').classList.contains('show') }));
    if (!ok(o1.line === o1.id && (!o1.phone || o1.sheet) && !o1.pill, `tapping it opens their chat${o1.phone ? ' (full screen)' : ''}`)) bad++;
    // their chat is open: the next message lands in the chat, no pill on top of it
    await page.evaluate(() => say(1, 'Also, he likes jazz.', false, 'advice')); await page.waitForTimeout(400);
    if (!ok(!(await page.evaluate(() => $('phone').classList.contains('show'))), 'with their chat open, no pill covers it')) bad++;
    await page.evaluate(() => { if (stacked.matches) closeChat(); lineChat = null; lastKey = ''; render(); }); await page.waitForTimeout(400);
    // an enrolled cat's owner
    await page.evaluate(() => { view = 'cat'; selCat = S.slots[1].cat.id; lastKey = ''; render(); sayOwner(S.slots[0].cat, 'Did Mochi eat? She gets cranky before dinner.', false, 'advice'); }); await page.waitForTimeout(600);
    r = await check();
    if (!ok(r.show && r.inView && r.onTop, `owner of an enrolled cat: pill at the top too, from "${r.who}"`)) bad++;
    // swipe up to dismiss
    const box = await page.evaluate(() => { const r = $('phone').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await page.mouse.move(box.x, box.y); await page.mouse.down(); await page.mouse.move(box.x, box.y - 20, { steps: 3 }); await page.mouse.move(box.x, box.y - 60, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(400);
    const sw = await page.evaluate(() => ({ pill: $('phone').classList.contains('show'), sheet: !$('chatsheet').hidden, view }));
    if (!ok(!sw.pill && !sw.sheet && sw.view === 'cat', 'swiping it up dismisses it (without opening the chat)')) bad++;
    // door: name + personality
    await page.evaluate(() => { if (stacked.matches || demoL()) $('side').dataset.tab = 'door'; else if (squareQ.matches) { doorPage = true; } selClient = S.queue[0].id; lastKey = ''; render(); }); await page.waitForTimeout(300);
    const door = await page.evaluate(() => [...document.querySelectorAll('.door')].filter(e => e.getBoundingClientRect().width > 0).map(e => ({ name: (e.querySelector('.dname') || {}).textContent, tag: e.querySelector('.tag').textContent })));
    if (!ok(door.length && door.every(x => x.name && x.tag), 'door cards show the name and personality: ' + door.map(x => `${x.name} (${x.tag})`).join(', '))) bad++;
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    if (errors.length) { bad++; console.log('  ✗ FAIL errors', errors.join('|')); }
    await browser.close();
  }
  console.log(bad ? `${bad} FAILED` : 'all clear');
})();
