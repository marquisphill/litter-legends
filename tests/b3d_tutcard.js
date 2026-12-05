// Browser check (3D, 2026-12-05): ChatGPT's porcelain tip cards (GPT-0002). Shows every TUT3 tip (and its More line)
// at one size and checks the card stays on screen, keeps its 340px cap, uses the spec's type, and both buttons are tappable.
// Usage: node tests/b3d_tutcard.js 390x844   (repo served on :8765)
const { chromium } = require('playwright');
const URL = process.env.GAME_URL || 'http://localhost:8765/3d/index.html';
const OUT = process.env.SHOTS || '/tmp/s';
const size = process.argv[2] || '390x844';
const SHOT = (process.env.SHOTKEYS || 'hi,notyet,kitten,done').split(',');
let pass = 0, fail = 0;
const ok = (c, m) => { if (!c) console.log('  ✗ ' + m); c ? pass++ : fail++; };
(async () => {
  const [w, h] = size.split('x').map(Number);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await b.newPage({ viewport: { width: w, height: h }, hasTouch: w < 800, isMobile: w < 800 });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.addInitScript(() => localStorage.clear());
  await page.goto(URL); await page.waitForFunction(() => window.__g3d && typeof S !== 'undefined' && S && S.t3);
  await page.waitForFunction(() => t3Cur && t3Cur.key === 'hi', null, { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  const keys = await page.evaluate(() => Object.keys(TUT3.tips));
  const rows = [];
  for (const k of keys) {
    for (const more of [false, true]) {
      const r = await page.evaluate(([k, more]) => {
        if (t3Cur) t3Close();
        const id = (S.slots.find((s) => s.cat) || {}).cat;
        t3Show(k, { name: 'Amélie-Françoise', n: 3, sel: id && id.id, id: id && id.id });
        if (more) { if (!TUT3.tips[k].more) return null; t3More(); }
        const cd = document.querySelector('#tut .tutcard'), cr = cd.getBoundingClientRect();
        const st = (q) => { const e = cd.querySelector(q); if (!e) return null; const s = getComputedStyle(e); return { f: s.fontFamily, w: s.fontWeight, z: parseFloat(s.fontSize) }; };
        const btn = (q) => { const e = cd.querySelector(q); return e ? e.getBoundingClientRect() : null; };
        return { l: cr.left, t: cr.top, r: cr.right, b: cr.bottom, w: cr.width, h: cr.height, sh: cd.scrollHeight, ch: cd.clientHeight,
          title: st('.tuttitle'), body: st('p'), key: st('.tutkey'), ok: btn('.tutnext'), skip: btn('.tutskip'), mark: !!cd.querySelector('.tutmark'),
          over: [...cd.querySelectorAll('.tuttext,p,.tutfoot')].some((e) => e.scrollWidth > e.clientWidth + 1) };
      }, [k, more]);
      if (!r) continue;
      const tag = `${k}${more ? '+more' : ''}`;
      rows.push(`${tag}:${Math.round(r.h)}`);
      ok(r.l >= 0 && r.t >= 0 && r.r <= w && r.b <= h, `${tag}: card on screen`);
      ok(r.w <= 340.5, `${tag}: width ${r.w} ≤ 340`);
      ok(!r.over, `${tag}: no text spilling sideways`);
      ok(r.sh <= r.ch + 1 || r.h >= h - 21, `${tag}: scrolls only when the screen is too short`);
      const big = w >= 360;
      ok(r.title && /Nunito/.test(r.title.f) && r.title.w === '900' && r.title.z === (big ? 23 : 20), `${tag}: title type ${JSON.stringify(r.title)}`);
      ok(r.body && r.body.w === '700' && r.body.z === (big ? 18 : 16), `${tag}: body type ${JSON.stringify(r.body)}`);
      if (r.key) ok(r.key.w === '900', `${tag}: keyword weight`);
      ok(r.mark, `${tag}: toilet mark`);
      ok(r.ok && r.ok.height >= 40 && r.ok.width >= (big ? 90 : 76), `${tag}: Got it is tappable`);
      ok(k === 'done' ? !r.skip : r.skip && r.skip.height >= 40, `${tag}: Skip ${k === 'done' ? 'hidden on the last card' : 'tappable'}`);
      if (SHOT.includes(k)) await page.screenshot({ path: `${OUT}/tutcard-${size}-${tag}.png` });
    }
  }
  // Skip still needs two taps, and Got it still closes the card
  const flow = await page.evaluate(() => { if (t3Cur) t3Close(); t3Show('hi'); const s = document.querySelector('#tut .tutskip'); s.click(); const armed = !!t3Cur && s.classList.contains('armed');
    document.querySelector('#tut .tutnext').click(); return { armed, closed: !t3Cur }; });
  ok(flow.armed, 'Skip asks for a second tap'); ok(flow.closed, 'Got it closes the card');
  console.log(size, 'heights:', rows.join(' '));
  console.log(`${size}: ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
