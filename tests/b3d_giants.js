// 3D giants (Phill 2026-12-05): a released orphan waits with the giants and comes back big; the tutorial's first giant still comes after TUT3.giantAfter client graduations
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for (const mode of ['skip','tut']){
const p=await b.newPage({viewport:{width:1366,height:768}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:8765/3d/index.html');await p.waitForFunction(()=>window.__g3d&&S&&S.t3);
const r=await p.evaluate((mode)=>{const o=[];
 if(mode==='tut'){S.t3.ph=4;S.t3.rels=[{name:'Bean',char:'mochi',coat:'#ccc'}];S.released=[{name:'Bean',char:'mochi'}];S.t3.cg=3;o.push('cg3 step '+t3Step()+' giant '+!!S.giant);S.t3.cg=4;o.push('cg4 step '+t3Step()+' giant '+(S.giant&&S.giant.cat.name));}
 else {t3Skip();if(t3Cur)t3Close();const sl=S.slots.find(s=>s.cat);sl.cat.orphan=true;sl.cat.orphanAsk=true;releaseOrphan(sl.cat.id);o.push('pool '+S.giantPool.length);for(let d=0;d<30&&!S.giant;d++){S.day++;kittenDay();o.push('day '+S.day+' giant '+(S.giant&&S.giant.cat.name));}}
 return o.join(' | ');},mode);
await p.waitForTimeout(4000);
const seen=await p.evaluate(()=>{const g=window.__g3d;return S.giant?'giant in S, target room '+(S.giant.target+1):'none';});
console.log(mode,r,'|',seen);if(!/giant (Corner|Bean)/.test(r)){console.log('FAIL');process.exit(1);}await p.evaluate(()=>{if(t3Cur)t3Close();});await p.close();}
await b.close();})();
