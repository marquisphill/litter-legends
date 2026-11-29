// the cat profile's days-left badge: a big number with "days left" under it, coral when 5 or fewer, "Today!" on the last day, ∞ for practice cats
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const read = page => page.evaluate(() => { const d = $('dd'), n = d.querySelector('.ddn'), r = n ? n.getBoundingClientRect() : {};
  return { num: n ? n.textContent : '', lab: (d.querySelector('.ddl') || {}).textContent || '', late: d.classList.contains('late'), h: Math.round(r.height || 0), fs: n ? parseFloat(getComputedStyle(n).fontSize) : 0 }; });
const days = (page, l) => page.evaluate(l => { const c = S.slots[0].cat; c.due = S.day + l; live(); }, l);
(async () => {
  for (const sz of ['phone', { width: 411, height: 860 }, { width: 280, height: 653 }, { width: 750, height: 730 }, { width: 653, height: 841 }, 'desk', 'big']) {
    const tag = typeof sz === 'string' ? sz : sz.width + 'x' + sz.height;
    console.log('== days left', tag);
    const { browser, page, errors } = await open(sz, { dsf: 2 });
    await setup(page, { third: true });
    await days(page, 9); let r = await read(page);
    ok(r.num === '9' && r.lab === 'days left' && !r.late && r.fs >= 24, `9 days: "${r.num}" + "${r.lab}", number ${r.fs}px`);
    let a = await audit(page); ok(!a.length, 'audit: ' + (a.join(' | ') || 'clean'));
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${OUT}/daysleft-${tag}.png` });
    await days(page, 12); r = await read(page); ok(r.num === '12' && !r.late, `12 days, two digits: "${r.num}"`);
    a = await audit(page); ok(!a.length, 'audit at 12: ' + (a.join(' | ') || 'clean'));
    await days(page, 4); r = await read(page); ok(r.num === '4' && r.late, '4 days: coral');
    await days(page, 1); r = await read(page); ok(r.num === '1' && r.lab === 'day left', `1 day: "${r.lab}"`);
    await days(page, 0); r = await read(page); ok(r.num === 'Today!' && r.late, `last day: "${r.num}" + "${r.lab}"`);
    a = await audit(page); ok(!a.length, 'audit on the last day: ' + (a.join(' | ') || 'clean'));
    await page.screenshot({ path: `${OUT}/daysleft-today-${tag}.png` });
    // graduating: the rainbow rays turn around the cat, not the middle of the card
    await page.evaluate(() => { S.slots[0].cat.graduating = true; lastKey = ''; render(); }); await page.waitForTimeout(700);
    const g = await page.evaluate(() => { const r = document.querySelector('.portrait>.rays'), w = document.querySelector('.portrait .walker'); if (!r) return null; const a = r.getBoundingClientRect(), b = w.getBoundingClientRect();
      return Math.round(Math.hypot(a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2)); });
    ok(g !== null && g <= 3, `rays centered on the cat (off by ${g}px)`);
    await page.screenshot({ path: `${OUT}/daysleft-rays-${tag}.png` });
    // a practice cat: no deadline
    await page.evaluate(() => { fresh(); S.tut = { seen: {}, off: true }; lastKey = ''; selCat = S.slots[0].cat.id; render(); });
    r = await read(page); ok(r.num === '∞' && r.lab === 'no deadline', `practice cat: "${r.num}" + "${r.lab}"`);
    ok(!errors.length, 'no errors ' + errors.join(';'));
    await browser.close();
  }
})();
