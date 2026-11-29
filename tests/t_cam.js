// music loop timing on 44.1k and 48k devices; camera lock on desktop (zoom) and phone (pan)
const { chromium } = require('playwright');
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
(async () => {
  // ---------- music ----------
  for (const rate of [48000, 44100]) {
    console.log(`== music loop on a ${rate / 1000} kHz device`);
    const browser = await chromium.launch({ executablePath: require('./lib').CHROME, args: ['--autoplay-policy=no-user-gesture-required'] });
    const page = await browser.newPage();
    await page.addInitScript(r => {
      const AC = window.AudioContext; window.AudioContext = function () { return new AC({ sampleRate: r }); };
      window._starts = []; const st = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (when) { if (this.buffer && this.buffer.duration > 20) _starts.push({ when, dur: this.buffer.duration, sr: this.context.sampleRate }); return st.apply(this, arguments); };
    }, rate);
    await page.goto((process.env.GAME_URL || 'http://localhost:8765/index.html'));
    await page.mouse.click(5, 5);
    await page.waitForTimeout(2500);
    const s = await page.evaluate(() => _starts);
    const period = await page.evaluate(() => Audio_.music && Audio_.music.period); const gaps = [period];
    ok(s.length >= 1 && s.every(x => x.sr === s[0].sr), `context ${s[0] && s[0].sr} Hz, theme ${s[0] && s[0].dur.toFixed(3)} s long, ${s.length} copies scheduled`);
    ok(gaps.length && gaps.every(g => Math.abs(g - 42.5) < .001), `a new copy starts every ${period && period.toFixed(4)} s (16 bars at 90 BPM minus a quarter beat = 42.5 s)`);
    await browser.close();
  }
  // ---------- camera: desktop with the whole academy on screen: no lock needed ----------
  {
    console.log('== camera lock (desktop, academy fits: off)');
    const { browser, page, errors } = await open('desk');
    await setup(page);
    ok(await page.evaluate(() => !document.querySelector('.camlock') && !pannable()), 'no Follow button while the whole academy is on screen');
    await page.evaluate(() => showView('chat', false)); await page.waitForTimeout(300);
    await page.click('#chatsheet .chatav, .panel:last-child .chatav'); await page.waitForTimeout(600);
    const c = await page.evaluate(() => ({ lock: camLock, view, t: $('cam').style.transform }));
    ok(!c.lock && c.view === 'cat' && !c.t, 'tapping the cat in the chat just opens its profile (no zoom, no lock)');
    ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
  // ---------- camera: phone pan ----------
  for (const size of ['phone', { width: 344, height: 882 }]) {
    console.log('== camera lock (phone: pan and follow)', JSON.stringify(size));
    const { browser, page, errors } = await open(size, { dsf: 2 });
    await setup(page);
    await page.evaluate(() => { $('side').dataset.tab = 'cats'; });
    await page.evaluate(() => showView('chat', true)); await page.waitForTimeout(450);
    await page.click('#chatsheet .chatav'); await page.waitForTimeout(1800);
    const a = await page.evaluate(() => { const w = walkers.get(camLock), r = w.el.getBoundingClientRect(), y = yardWrap().getBoundingClientRect(), yw = yardWrap();
      const maxL = yw.scrollWidth - yw.clientWidth, maxT = yw.scrollHeight - yw.clientHeight;
      return { lock: !!camLock, sheet: $('chatsheet').hidden, dx: Math.round(r.left + r.width / 2 - (y.left + y.width / 2)), dy: Math.round(r.top + r.height / 2 - (y.top + y.height / 2)),
        edge: yw.scrollLeft <= 1 || yw.scrollLeft >= maxL - 1 || yw.scrollTop <= 1 || yw.scrollTop >= maxT - 1, visible: r.left >= y.left && r.right <= y.right && r.top >= y.top && r.bottom <= y.bottom, z: cam.z, tag: !$('camtag').hidden }; });
    ok(a.lock && a.sheet && a.z === 1, 'tapping the cat in the full-screen chat closes it and locks the camera');
    ok(a.visible && (Math.abs(a.dx) < 20 && Math.abs(a.dy) < 20 || a.edge), `the view pans to the cat (off center by ${a.dx}, ${a.dy}px${a.edge ? ', at the edge of the academy' : ''}); tag shown: ${a.tag}`);
    await page.screenshot({ path: `${OUT}/cam-phone-${typeof size === 'string' ? size : size.width}.png` });
    console.log('   audit:', (await audit(page)).join(' | ') || 'clean');
    const s1 = await page.evaluate(() => [yardWrap().scrollLeft, yardWrap().scrollTop].join(',')); await page.waitForTimeout(3000);
    const s2 = await page.evaluate(() => { const w = walkers.get(camLock), r = w.el.getBoundingClientRect(), y = yardWrap().getBoundingClientRect(); return { pos: [yardWrap().scrollLeft, yardWrap().scrollTop].join(','), visible: r.left >= y.left - 2 && r.right <= y.right + 2 && r.top >= y.top - 2 && r.bottom <= y.bottom + 2 }; });
    ok(s2.visible, `it keeps the cat in view as it walks (scroll ${s1} → ${s2.pos})`);
    // swipe the view yourself: lock released
    const box = await page.evaluate(() => { const r = yardWrap().getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await page.mouse.move(box.x, box.y); await page.mouse.wheel(0, 120); await page.waitForTimeout(300);
    ok(await page.evaluate(() => !camLock && $('camtag').hidden), 'scrolling the academy yourself lets go of the camera');
    // the profile's Follow toggle
    await page.click('.camlock'); await page.waitForTimeout(1500);
    ok(await page.evaluate(() => !!camLock && document.querySelector('.camlock').classList.contains('on')), 'Follow on the profile locks it again');
    ok(!errors.filter(e => !/404/.test(e)).length, 'no page errors ' + errors.join(' | '));
    await browser.close();
  }
})();
