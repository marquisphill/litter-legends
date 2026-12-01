#!/usr/bin/env node
/* Builds app/www, the folder Capacitor packs into the Android app.
     node scripts/build-www.mjs            the V2 game (default)
     GAME=3d node scripts/build-www.mjs    the 3D academy (3d/ folder)
   It only copies: the game folders in the repo are never changed.
   - V2 lives in v2/ and plays ../sounds and ../music, so the app keeps that layout:
     www/v2/, www/sounds/, www/music/ (only the sound and music files V2 names), and
     www/index.html opens v2/.
   - 3d/ is self-contained, so it is copied as www/.
   - The Google Fonts link is swapped for the bundled copies in app/fonts, so the app
     works offline. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(APP, '..');
const WWW = path.join(APP, 'www');
const GAME = process.env.GAME || 'v2';
const FONTS_RE = /\s*<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">|\s*<link href="https:\/\/fonts\.googleapis\.com\/[^"]*" rel="stylesheet">/g;

const copyDir = (from, to) => fs.cpSync(from, to, { recursive: true, filter: s => !path.basename(s).startsWith('.') });

function localFonts(gameDir, fontsHref) {
  fs.mkdirSync(path.join(gameDir, 'fonts'), { recursive: true });
  for (const f of fs.readdirSync(path.join(APP, 'fonts'))) fs.copyFileSync(path.join(APP, 'fonts', f), path.join(gameDir, 'fonts', f));
  for (const f of fs.readdirSync(gameDir).filter(f => f.endsWith('.html'))) {
    const p = path.join(gameDir, f), html = fs.readFileSync(p, 'utf8');
    if (!html.includes('fonts.googleapis.com')) continue;
    const out = html.replace(FONTS_RE, '').replace('<link rel="stylesheet"', `<link rel="stylesheet" href="${fontsHref}">\n<link rel="stylesheet"`);
    fs.writeFileSync(p, out);
  }
}

/* every ../sounds/x or ../music/x a game file names, that exists in the repo */
function sharedAudio(gameDir) {
  const found = new Set(), walk = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|css|html)$/.test(e.name)) for (const m of fs.readFileSync(p, 'utf8').matchAll(/\.\.\/((?:sounds|music)\/[A-Za-z0-9_.\-]+)/g)) found.add(m[1]);
    }
  };
  walk(gameDir);
  return [...found].filter(f => fs.existsSync(path.join(REPO, f))).sort();
}

fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(WWW, { recursive: true });

if (GAME === 'v2') {
  const dir = path.join(WWW, 'v2');
  copyDir(path.join(REPO, 'v2'), dir);
  const audio = sharedAudio(dir);
  for (const f of audio) { fs.mkdirSync(path.dirname(path.join(WWW, f)), { recursive: true }); fs.copyFileSync(path.join(REPO, f), path.join(WWW, f)); }
  localFonts(dir, 'fonts/fonts.css');
  fs.writeFileSync(path.join(WWW, 'index.html'), '<!DOCTYPE html><meta charset="utf-8"><title>Chat le Tub</title><script>location.replace("v2/index.html")</script>\n');
  console.log(`www: V2 game + ${audio.length} sound and music files`);
} else if (GAME === '3d') {
  copyDir(path.join(REPO, '3d'), WWW);
  localFonts(WWW, 'fonts/fonts.css');
  console.log('www: 3D academy');
} else {
  console.error(`Unknown GAME "${GAME}" (use v2 or 3d)`); process.exit(1);
}
