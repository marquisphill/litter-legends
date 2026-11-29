// foldable layouts: cover screens, unfolded portrait/landscape, and hinge postures (emulated display feature)
const { open, audit, setup, OUT } = require('./lib');
const DEVICES = [
  { tag: 'zfold7-inner', w: 750, h: 730 },
  { tag: 'zfold7-inner-tall', w: 750, h: 800 },
  { tag: 'zfold7-landscape', w: 832, h: 650 },
  { tag: 'zfold7-dpr3', w: 656, h: 640 },
  { tag: 'zfold7-cover', w: 411, h: 860 },
  { tag: 'fold-cover', w: 344, h: 882 },
  { tag: 'fold1-cover', w: 280, h: 653 },
  { tag: 'flip-open', w: 412, h: 915 },
  { tag: 'fold-inner-portrait', w: 884, h: 1104 },
  { tag: 'fold-inner-landscape', w: 1104, h: 884 },
  { tag: 'pixelfold-landscape', w: 841, h: 701 },
  { tag: 'pixelfold-portrait', w: 701, h: 841 },
  { tag: 'fold-book', w: 884, h: 1104, hinge: { orientation: 'vertical', offset: 442, maskLength: 0 } },
  { tag: 'fold-tabletop', w: 1104, h: 884, hinge: { orientation: 'horizontal', offset: 442, maskLength: 0 } },
  { tag: 'duo-book', w: 1114, h: 720, hinge: { orientation: 'vertical', offset: 540, maskLength: 34 } },
  { tag: 'duo-tabletop', w: 720, h: 1114, hinge: { orientation: 'horizontal', offset: 540, maskLength: 34 } },
];
const pick = process.argv[2] ? process.argv[2].split(',') : null;
(async () => {
  for (const d of DEVICES.filter(d => !pick || pick.includes(d.tag))) {
    const { browser, page, errors } = await open({ width: d.w, height: d.h });
    let cdp = null;
    if (d.hinge) {
      cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: d.w, height: d.h, deviceScaleFactor: 1, mobile: true, displayFeature: d.hinge });
      await page.waitForTimeout(300);
    }
    // Playwright's screenshot drops the emulated hinge, so hinge devices are captured through DevTools directly
    const shoot = async path => { if (!cdp) return page.screenshot({ path }); const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); require('fs').writeFileSync(path, Buffer.from(r.data, 'base64')); };
    await setup(page);
    const phone = await page.evaluate(() => stacked.matches);
    if (phone) await page.evaluate(() => { $('side').dataset.tab = 'cats'; });
    await page.waitForTimeout(300);
    const hingeCheck = () => page.evaluate(h => {
      if (!h) return [];
      const r = h.orientation === 'vertical' ? { left: h.offset, right: h.offset + Math.max(1, h.maskLength), top: 0, bottom: innerHeight } : { top: h.offset, bottom: h.offset + Math.max(1, h.maskLength), left: 0, right: innerWidth };
      const out = [];
      for (const el of document.querySelectorAll('.hud, .door, .catpane, #ups, .yardwrap, .side button, .catpane .portrait, .advance, .treat, .stat')) {
        const b = el.getBoundingClientRect(); if (!b.width || getComputedStyle(el).display === 'none') continue;
        { const sw = el.closest('.swipe'); if (sw) { const s = sw.getBoundingClientRect(), cx = b.left + b.width / 2; if (cx < s.left || cx > s.right) continue; } }
        if (b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top) out.push('ON HINGE ' + (el.className || el.id || el.tagName).toString().slice(0, 40));
      }
      return out;
    }, d.hinge);
    const info = await page.evaluate(() => { const y = document.querySelector('.yard').getBoundingClientRect(), p = document.querySelector('.portrait'), pr = p && p.getBoundingClientRect(), w = document.querySelector('#cats .walker');
      return { layout: stacked.matches ? 'phone' : 'panel', yard: Math.round(y.width) + 'x' + Math.round(y.height), portrait: pr ? Math.round(pr.width) + 'x' + Math.round(pr.height) : '-', cat: w ? Math.round(w.getBoundingClientRect().width) : '-', segs: window.viewport ? viewport.segments.length : 1 }; });
    const a1 = (await audit(page)).concat(await hingeCheck());
    await shoot(`${OUT}/${d.tag}.png`);
    // chat view
    if (phone) await page.evaluate(() => showView('chat', true)); else await page.evaluate(() => showView('chat', false));
    await page.waitForTimeout(500);
    const a2 = (await audit(page)).concat(await hingeCheck());
    await shoot(`${OUT}/${d.tag}-chat.png`);
    console.log(`== ${d.tag} ${d.w}x${d.h}${d.hinge ? ' hinge:' + d.hinge.orientation : ''}`, JSON.stringify(info), errors.filter(e => !/404/.test(e)).length ? errors : '');
    if (a1.length) console.log('   profile: ' + [...new Set(a1)].join('\n            '));
    if (a2.length) console.log('   chat:    ' + [...new Set(a2)].join('\n            '));
    await browser.close();
  }
})();
