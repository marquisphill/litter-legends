// 3D attendant panel (Phill 2026-12-05): no white space; Follow in the top bar toggles the camera lock; stats reach the card's right edge
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1366,height:768}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:8765/3d/index.html');await p.waitForFunction(()=>window.__g3d&&S&&S.t3);
await p.evaluate(()=>{t3Skip();if(t3Cur)t3Close();});await p.waitForTimeout(1500);
// keep a real attendant through the game's own path
const r=await p.evaluate(()=>{const s=S.slots.find(s=>s.cat);const c=s.cat;c.orphan=true;c.orphanAsk=true;selCat=c.id;render();document.querySelector('[data-act=attkeep]').click();return [selAtt,(S.attendants||[]).length];});
await p.waitForTimeout(2500);
const t=async()=>p.evaluate(()=>{const b=document.querySelector('[data-act=attfollow]');return [b&&b.textContent.trim(),window.__g3d.attLock, !!document.querySelector('.catface.sel'), !!document.querySelector('.attcard')];});
console.log('kept',r,await t());
await p.click('[data-act=attfollow]');await p.waitForTimeout(400);console.log('after1',await t());
await p.click('[data-act=attfollow]');await p.waitForTimeout(400);const a2=await t();console.log('after2',a2);const a=await p.evaluate(()=>{const s=document.querySelector('.attcard>.attstats').getBoundingClientRect(),c=document.querySelector('.attcard').getBoundingClientRect();return s.right/c.right;});console.log('stats reach',a.toFixed(2));if(a2[0]!=='🎯 Follow'||a<0.9){console.log('FAIL');process.exit(1);}console.log('PASS');
await b.close();})();
