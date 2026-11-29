// shared helpers for the Playwright checks
const { chromium } = require('playwright');
const OUT = require('path').join(__dirname, 'shots'); // screenshots land here (not committed)
// Chrome to drive: $CHROME, else the system Chrome if there is one, else Playwright's own browser
const CHROME = process.env.CHROME || (require('fs').existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
require('fs').mkdirSync(OUT, { recursive: true });
const URL = process.env.GAME_URL || 'http://localhost:8765/index.html';
const SIZES = { desk: { width: 1366, height: 768 }, big: { width: 1920, height: 1080 }, phone: { width: 390, height: 844 } };

async function open(size, opts = {}) {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: SIZES[size] || size, deviceScaleFactor: opts.dsf || 1, reducedMotion: opts.reduce ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL);
  await page.waitForTimeout(400);
  // record sounds instead of playing them
  await page.evaluate(() => { window._sounds = []; window.playSound = n => { _sounds.push(n); SOUND_CALLS++; }; });
  // idle escapes would wander cats out mid-test; only the escape tests keep them
  if (!opts.escapes) await page.evaluate(() => { ESCAPE.idleSec = 1e9; });
  // the tutorial would hold the clock and cover the screen; only the tutorial tests keep it
  if (!opts.tutorial) await page.evaluate(() => { TUTORIAL.on = false; tutHide(); if (!S.queue.length) { while (S.queue.length < CFG.queueSize) S.queue.push(newOffer()); save(); lastKey = ''; render(); } }); // a game made with the tutorial on starts with an empty street
  return { browser, page, errors };
}

/* scroll check + overlap / clipping audit of the right panel, street and floor overlays */
async function audit(page) {
  return page.evaluate(() => {
    const out = [];
    const se = document.scrollingElement;
    if (se.scrollHeight > innerHeight + 1 || se.scrollWidth > innerWidth + 1) out.push(`PAGE SCROLL ${se.scrollWidth}x${se.scrollHeight} vs ${innerWidth}x${innerHeight}`);
    const desc = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '') + (el.textContent ? ` "${el.textContent.trim().slice(0, 24)}"` : '');
    const shown = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); if (!(r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none')) return false;
      for (let p = el; p && p !== document.body; p = p.parentElement) if (+getComputedStyle(p).opacity < .05) return false; return true; };
    // on-screen within its swipe panel (the off-screen panel is ignored)
    const inView = el => { const sw = el.closest('.swipe'); if (!sw) return true; const r = el.getBoundingClientRect(), s = sw.getBoundingClientRect(); const cx = r.left + r.width / 2; return cx > s.left && cx < s.right; };
    // inside a scrolling thread, only what's in view counts
    const inMsgs = el => { const m = el.closest('.msgs'); if (!m || m === el) return true; const r = el.getBoundingClientRect(), s = m.getBoundingClientRect(); return r.bottom > s.top + 2 && r.top < s.bottom - 2; };
    // what you can actually see of an element inside a scrolling area (chat thread, phone academy view)
    const vis = el => { let r = el.getBoundingClientRect(); r = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      for (const sel of ['.msgs', '.yardwrap']) { const m = el.closest(sel); if (m && m !== el) { const s = m.getBoundingClientRect(); r = { left: Math.max(r.left, s.left), top: Math.max(r.top, s.top), right: Math.min(r.right, s.right), bottom: Math.min(r.bottom, s.bottom) }; } }
      return r; };
    const scope = [...document.querySelectorAll('.side *, .street *, #phone *, #alerts *, #phone, #alerts, #tip')].filter(el => shown(el) && inView(el) && inMsgs(el) && !el.closest('svg') && el.tagName !== 'svg');
    // 1) content spilling out of its own box
    for (const el of scope) {
      const cs = getComputedStyle(el);
      if (/auto|scroll/.test(cs.overflowX) || el.classList.contains('swipe')) continue;
      if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && (el.matches('button,.stat,.tag,.pchips span,.tcost,.num,.pname,.qr,.up,.seg,.alert,.giftcard,.chathead b,.mchip,.reunitebtn,.catchme'))) out.push(`SPILL ${desc(el)} ${el.scrollWidth}>${el.clientWidth}`);
    }
    // 2) clipped by an ancestor that hides overflow
    for (const el of scope) {
      if (el.closest('.msgs') && !el.classList.contains('msgs')) continue; // the thread scrolls
      if (el.closest('.stat.bank,.stat.gift')) continue; // swelling numbers grow on purpose
      const r = el.getBoundingClientRect();
      let p = el.parentElement;
      while (p && p !== document.body) {
        const cs = getComputedStyle(p);
        if (p.classList.contains('yardwrap')) break; // the academy pans on phones: clipping there is the point
        if (getComputedStyle(p).display === 'contents') { p = p.parentElement; continue; } // a layout-only wrapper has no box
        if (/hidden|clip|auto|scroll/.test(cs.overflowX + cs.overflowY)) {
          const pr = p.getBoundingClientRect(), sw = p.classList.contains('swipe');
          const h = !sw && (r.left < pr.left - 1 || r.right > pr.right + 1), v = r.top < pr.top - 1 || r.bottom > pr.bottom + 1;
          if ((h || v) && !(p.classList.contains('side') && cs.overflowY === 'auto')) out.push(`CLIP ${desc(el)} by ${desc(p)} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}] in [${Math.round(pr.left)},${Math.round(pr.top)},${Math.round(pr.right)},${Math.round(pr.bottom)}]`);
          break;
        }
        p = p.parentElement;
      }
    }
    // 3) overlapping pieces that should sit side by side
    const parts = scope.filter(el => el.matches('button,.stat,.tag,.pname,.pchips>span,.pips,.cue,.chathead>*,.nums>span,.moodm,.badge,.catsay,.alert,#phone,.tiptext,.statusbar,.homebar,.swipenav,.chips,.portrait,.actions,.quick,.door>*'));
    const skipPair = (a, b) => a.contains(b) || b.contains(a) || (a.classList.contains('badge') || b.classList.contains('badge')) && (a.closest('.seg') === b || b.closest('.seg') === a);
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
      const a = parts[i], b = parts[j]; if (skipPair(a, b)) continue;
      const ra = vis(a), rb = vis(b); if (ra.right <= ra.left || ra.bottom <= ra.top || rb.right <= rb.left || rb.bottom <= rb.top) continue;
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ox > 2 && oy > 2) {
        // a portrait legitimately contains its overlays
        if (a.classList.contains('portrait') || b.classList.contains('portrait')) continue;
        if (a.matches('.stat.bank,.stat.gift') || b.matches('.stat.bank,.stat.gift')) continue;
        out.push(`OVERLAP ${desc(a)} x ${desc(b)} (${Math.round(ox)}x${Math.round(oy)})`);
      }
    }
    return [...new Set(out)];
  });
}

/* a busy mid-game state: tutorial done, three client cats, a twin pair, moods, a returning owner on the way */
async function setup(page, o = {}) {
  await page.evaluate((o) => {
    fresh(); if (S.tut) { S.tut.stage = 6; S.tut.practiceDone = true; } S.day = 6; S.coins = 260; S.treats = 0; S.tutGrads = 2; S.tutorialReward = true; S.rep = 3; S.up.bath = 1;
    S.slots = [{ cat: null }, { cat: null }, { cat: null }];
    S.queue = [newOffer(), newOffer(), newOffer()];
    const a = S.queue[0]; a.name = o.longName ? 'Madeleine' : 'Mochi'; a.pers = 'diva'; a.color = '#f0a04b'; a.stripe = '#c76f1c'; a.french = !!o.french;
    accept(a.id); const ca = S.slots[0].cat;
    accept(S.queue[0].id); const cb = S.slots[1].cat; cb.mood = -3; cb.pers = 'gremlin';
    // twin of Mochi waiting in line
    const t = S.queue[0]; Object.assign(t, { pers: ca.pers, color: ca.color, stripe: ca.stripe, name: 'Tofu', twinHeard: true, chat: [{ from: 'owner', text: TWIN.lines[1].replaceAll('{name}', 'Tofu'), twin: true }] });
    ca.twinHeard = true; ca.mood = 4; ca.visits = o.repeat ? 2 : 1; ca.veteran = !!o.vet;
    ca.chat = [{ from: 'me', text: 'Hi! Welcome to Chat le Tub 👋' }, { from: 'owner', text: 'Hi! This is Mochi. Be gentle, okay?' },
      { from: 'owner', text: TWIN.lines[0].replaceAll('{name}', 'Mochi'), twin: true }];
    if (o.third) { accept(S.queue[1].id); }
    S.queue.forEach(q => { delete q.dog; }); // the fixed test line has no surprise dogs (t_dog covers them)
    save(); lastKey = ''; selCat = ca.id; view = 'cat'; lineChat = null; render();
  }, o);
  await page.waitForTimeout(300);
}
module.exports = { open, audit, setup, OUT, SIZES, CHROME };
