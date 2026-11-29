// a new stall: the flush, then the big center-screen celebration with the new toilet (waits for tutorial cards; its music slot hushes the theme)
const { open, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const SIZES = [['phone', 'phone'], ['zfold7-inner', { width: 750, height: 730 }], ['zfold7-cover', { width: 411, height: 860 }], ['fold1-cover', { width: 280, height: 653 }],
  ['desk', 'desk'], ['big', 'big'],
  ['fold-book', { width: 884, height: 1104 }, { orientation: 'vertical', offset: 442, maskLength: 0 }], ['fold-tabletop', { width: 1104, height: 884 }, { orientation: 'horizontal', offset: 442, maskLength: 0 }]];
const pick = process.argv[2] ? process.argv[2].split(',') : null;
(async () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../js/audio.js'), 'utf8');
  ok(/\/\/ newstall:\{[^}]*hushMusic:true/.test(src), 'newstall sound slot is silent (commented) and marked hushMusic');
  for (const [tag, size, hinge] of SIZES.filter(s => !pick || pick.includes(s[0]))) {
    console.log('== new stall at', tag);
    const { browser, page, errors } = await open(size);
    let cdp = null;
    if (hinge) { cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: true, displayFeature: hinge }); await page.waitForTimeout(300); }
    await page.evaluate(() => { S.coins = 2000; lastKey = ''; render(); _sounds.length = 0; });
    await page.evaluate(() => { $('side').dataset.tab = 'ups'; $('b-bath').click(); });
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => _sounds[0] === 'flush' && !document.querySelector('.stallup') && tutBusy()), 'flush plays first, alone; tutorial cards wait');
    await page.waitForTimeout(1900);
    const r = await page.evaluate(() => { const b = document.querySelector('.stallup'), c = b && b.querySelector('.stallcard').getBoundingClientRect(), se = document.scrollingElement;
      const kids = b ? [...b.querySelectorAll('.stallbig,.stalltitle,.stallrow,.stallsub')].map(e => e.getBoundingClientRect()) : [];
      return { on: !!b, txt: b && b.textContent.replace(/\s+/g, ' ').trim(), snd: _sounds.join(), inside: kids.every(k => k.left >= 0 && k.top >= -40 && k.right <= innerWidth && k.bottom <= innerHeight),
        cx: c && Math.round(c.left + c.width / 2), cy: c && Math.round(c.top + c.height / 2), W: innerWidth, H: innerHeight, scroll: se.scrollHeight > innerHeight + 1 || se.scrollWidth > innerWidth + 1,
        row: b && b.querySelectorAll('.stallrow i').length, rowOn: b && b.querySelectorAll('.stallrow i.on,.stallrow i.new').length }; });
    ok(r.on && /New stall!/.test(r.txt), 'center card is up: ' + r.txt);
    ok(r.snd === 'flush,newstall', 'sounds: ' + r.snd);
    ok(r.inside && !r.scroll, `nothing cut off, no page scroll (card center ${r.cx},${r.cy} in ${r.W}x${r.H})`);
    ok(r.row === 4 && r.rowOn === 3, `stall row: ${r.rowOn} of ${r.row} lit`);
    if (hinge) { const shot = await cdp.send('Page.captureScreenshot'); require('fs').writeFileSync(`${OUT}/stallup-${tag}.png`, Buffer.from(shot.data, 'base64'));
      ok(hinge.orientation === 'vertical' ? r.cx < hinge.offset : r.cy < hinge.offset, 'card sits on one screen, off the hinge'); }
    else await page.screenshot({ path: `${OUT}/stallup-${tag}.png` });
    if (tag === 'phone') ok(await page.evaluate(() => { const n = document.querySelectorAll('#phone.show').length; showTip(); return !document.querySelector('#phone.show') && n === 0; }), 'no client texts while the card is up');
    for (let k = 0; k < 3; k++) await page.click('.stallcard', { force: true });
    await page.waitForTimeout(200);
    ok(await page.evaluate(() => !!document.querySelector('.stallup:not(.out)')), 'the first 3 taps do nothing: it stays up');
    await page.click('.stallcard', { force: true }); await page.waitForTimeout(600);
    ok(await page.evaluate(() => !document.querySelector('.stallup') && !stallShow && !tutBusy()), 'the 4th tap closes it');
    if (tag === 'phone') {
      // a tutorial card up: the celebration waits for it
      await page.evaluate(() => { window._tp = true; window.tutPause = () => _tp; $('b-bath').click(); });
      await page.waitForTimeout(2200);
      ok(await page.evaluate(() => !document.querySelector('.stallup')), 'waits while a tutorial card is up');
      await page.evaluate(() => { _tp = false; }); await page.waitForTimeout(700);
      const t = await page.evaluate(() => { const b = document.querySelector('.stallup'); return b && b.querySelectorAll('.stallrow i.on,.stallrow i.new').length; });
      ok(t === 4, 'comes up once the card is gone (4 of 4 stalls lit)');
      // a star earned with the stall waits its turn
      await page.evaluate(() => { STARUP.push(2); starUp(); }); await page.waitForTimeout(300);
      ok(await page.evaluate(() => !document.querySelector('.starup')), 'the star waits for the stall card');
      await page.waitForTimeout(5800);
      ok(await page.evaluate(() => !document.querySelector('.stallup') && !!document.querySelector('.starup')), 'the stall card closes on its own, then the star shows');
      // level up (both practice cats graduated): free stall wording
      await page.evaluate(() => { document.querySelectorAll('.starup').forEach(x => x.remove()); S.slots.pop(); levelUp(); }); await page.waitForTimeout(1200);
      const lv = await page.evaluate(() => document.querySelector('.stallup') && document.querySelector('.stallup').textContent);
      ok(/Level up/.test(lv || '') && /on the house/.test(lv || ''), 'level up wording: ' + lv);
      await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/stallup-levelup-phone.png` });
      await page.click('.stallup .celebx'); await page.waitForTimeout(600);
      ok(await page.evaluate(() => !document.querySelector('.stallup')), 'the ✕ closes it right away');
    }
    ok(!errors.length, 'no errors ' + errors.join(' | '));
    await browser.close();
  }
  // reduced motion: shows, no rays
  const { browser, page, errors } = await open('phone', { reduce: true });
  await page.evaluate(() => { S.coins = 2000; lastKey = ''; render(); $('b-bath').click(); }); await page.waitForTimeout(600);
  ok(await page.evaluate(() => !!document.querySelector('.stallup') && !document.querySelector('.stallup .rays')), 'reduced motion: card shows, no spinning rays');
  await page.waitForTimeout(2700);
  ok(await page.evaluate(() => !document.querySelector('.stallup')), 'reduced motion: closes on its own');
  ok(!errors.length, 'no errors ' + errors.join(' | '));
  await browser.close();
})();
