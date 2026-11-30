// the academy rating in the HUD: five drawn stars (no emoji), the next one filling up, and how many graduates the next star needs
const { open, setup, audit, OUT } = require('./lib');
const ok = (c, m) => console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m);
const read = page => page.evaluate(() => ({ text: $('stars').textContent.replace(/\s+/g, ' ').trim(), visText: $('stars').innerText.replace(/\s+/g, ' ').replace(/★ /g, '★').trim(), on: document.querySelectorAll('#stars .hstar.on').length,
  svgs: document.querySelectorAll('#stars .hstar>svg').length, fill: (document.querySelector('#stars .hfill') || {}).style ? document.querySelector('#stars .hfill').style.clipPath : '', label: $('stars').getAttribute('aria-label') }));
const set = (page, rep) => page.evaluate(r => { S.rep = r; live(); }, rep);
(async () => {
  for (const sz of ['desk', 'big', 'phone', { width: 750, height: 730 }, { width: 411, height: 860 }, { width: 280, height: 653 }, { width: 1024, height: 700 }]) {
    const tag = typeof sz === 'string' ? sz : sz.width + 'x' + sz.height;
    console.log('== star bar', tag);
    const { browser, page, errors } = await open(sz, { dsf: 2 });
    await setup(page, { third: true });
    // fresh-looking rating: 0 stars, 1 graduate to the first
    await set(page, 0); let r = await read(page);
    ok(r.svgs === 5 && r.on === 0 && !/⭐/.test(r.text) && /1 more grad(uate)? to star 1|1 (grad )?for ★1/.test(r.visText), `0 points: "${r.visText}", ${r.on}/5 lit, drawn stars, no emoji`);
    // star points 4 (starAt 1,3,6,...): 2 stars, 2 more to star 3, star 3 a third full
    await set(page, 4); r = await read(page);
    ok(r.on === 2 && /2 more grad(uate)?s to star 3|2 (grads )?for ★3/.test(r.visText) && /inset\(0(px)? 67% 0(px)? 0(px)?\)/.test(r.fill), `4 points: "${r.visText}", ${r.on} lit, next star filled ${r.fill}`);
    ok(/2 of 5 stars\. 2 more graduates to star 3/.test(r.label), `read aloud: "${r.label}"`);
    const a = await audit(page); ok(!a.length, 'audit: ' + (a.join(' | ') || 'clean'));
    await page.waitForTimeout(1500); // let the +coins float clear before the picture
    await page.screenshot({ path: `${OUT}/starbar-${tag}.png` });
    // exactly on a star: nothing partly filled
    await set(page, 6); r = await read(page);
    ok(r.on === 3 && !r.fill && /4 more graduates? to star 4|4 more grads to star 4|4 (grads )?for ★4/.test(r.visText), `6 points: "${r.visText}"`);
    // one away: singular
    await set(page, 14); r = await read(page);
    ok(r.on === 4 && /1 more grad(uate)? to star 5|1 (grad )?for ★5/.test(r.visText), `14 points: "${r.visText}"`);
    // five stars
    await set(page, 15); r = await read(page);
    ok(r.on === 5 && /Top rating/.test(r.visText), `15 points: "${r.visText}"`);
    const a5 = await audit(page); ok(!a5.length, 'audit at 5 stars: ' + (a5.join(' | ') || 'clean'));
    await page.screenshot({ path: `${OUT}/starbar5-${tag}.png` });
    ok(!errors.length, 'no errors ' + errors.join(';'));
    await browser.close();
  }
})();
