/* 3D opening (Phill 2026-12-03): no clients, drop-offs or client texts until the first orphan is kept or released. Runs the game rules in Node, no browser: node tests/sim_opening3d.js */
const fs=require('fs'),vm=require('vm');
const store={};
function load(saved){
  const ctx={console,Math,JSON,Date,Set,Map,Array,Object,String,Number,
    localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v},removeItem:k=>{delete store[k]}}};
  if(saved)store['chat-le-tub-3d']=saved;else delete store['chat-le-tub-3d'];
  vm.createContext(ctx);
  let code=['3d/js/config.js','3d/js/game.js'].map(f=>fs.readFileSync(require('path').join(__dirname,'..',f),'utf8')).join('\n;\n').replace('\n;\n','\n;TUT3.on=false; // the opening without the 3D tutorial (tests/sim_tutorial3d.js covers the tutorial)\n;\n');
  code+='\n;globalThis.__=()=>({S,newOffer,nextDay,hourTick,dropArrive,dropTurnAway,advance,graduate,releaseGraduate,keepAttendant,releaseOrphan,lineCap,dropCheck});';
  vm.runInContext(code,ctx);return ctx.__();
}
let ok=0,bad=0;const check=(c,m)=>{if(c){ok++;console.log('  ✓',m)}else{bad++;console.log('  FAIL',m)}};
for(const choice of ['keep','release']){
  console.log('## new game, then',choice);
  const G=load(null);let S=G.S;
  check(S.opened===false,'new game starts closed');
  check(S.queue.length===0,'no clients in line on day 1');
  check(S.dropper&&S.dropper.first,'the first kitten is on its way');
  check(!G.dropTurnAway(),'the first kitten cannot be turned away');
  G.dropArrive();check(S.kittens.length===1,'first kitten on the lawn');
  // run days until an orphan exists, checking nothing else comes
  let leaks=0,orphan=null;
  for(let d=0;d<200&&!orphan;d++){for(let h=0;h<24;h++)G.hourTick();G.nextDay();
    if(S.queue.length||S.dropper)leaks++;orphan=S.slots.map(s=>s.cat).find(c=>c&&c.orphan);}
  check(orphan,'kitten grew into an orphan by day '+S.day);
  // train it (the sim lifts a lid-down block, as the player would)
  let i=S.slots.findIndex(s=>s.cat===orphan),tries=0;
  while(orphan.stage<6||!orphan.graduating){
    if(orphan.napUntil!=null&&S.day<orphan.napUntil){for(let h=0;h<24;h++)G.hourTick();G.nextDay();}
    orphan.comfort=100;orphan.blocked=false;const r=G.advance(i);tries++;
    if(r==='grad'||orphan.graduating){if(!orphan.graduating)G.graduate(i);break;}
    if(S.queue.length||S.dropper)leaks++;
    if(tries%5===0){for(let h=0;h<24;h++)G.hourTick();G.nextDay();if(S.queue.length||S.dropper)leaks++;}
    if(tries>500)break;}
  check(orphan.graduating,'orphan graduated (day '+S.day+')');
  G.releaseGraduate(orphan.id);check(orphan.orphanAsk,'orphan waits on Keep / Release');
  for(let d=0;d<5;d++){for(let h=0;h<24;h++)G.hourTick();G.nextDay();if(S.queue.length||S.dropper)leaks++;}
  check(leaks===0&&S.queue.length===0&&!S.dropper,'no clients or drop-offs before the choice (still none 5 days after graduating)');
  check(!S.over,'no game over during the opening');
  if(choice==='keep')G.keepAttendant(orphan.id);else G.releaseOrphan(orphan.id);
  check(S.opened===true,'Keep/Release opens the academy');
  check(S.queue.length===2,'first clients line up right away: '+S.queue.length);
  const nd=S.dropNext;check(nd===S.day+2,'first drop-off due in 2 days');
  for(let d=0;d<2;d++){for(let h=0;h<24;h++)G.hourTick();G.nextDay();}
  check(!!S.dropper&&!S.dropper.first,'a regular drop-off arrives after that');
  check(G.dropTurnAway(),'a regular drop-off can be turned away');
  check(S.queue.every(o=>!o.orphan),'no orphan in the client line');
}
console.log('## old save from before this change');
{const G0=load(null);const S0=G0.S;delete S0.opened;S0.queue=[G0.newOffer(),G0.newOffer(),G0.newOffer()];S0.dropNext=S0.day+1;delete S0.dropper;
 const G=load(JSON.stringify(S0));check(G.S.opened===true,'old save counts as opened');check(G.S.queue.length===3,'old save keeps its clients');
 G.nextDay();G.nextDay();check(!!G.S.dropper,'old save keeps getting drop-offs');}
console.log('passed',ok,'failed',bad);
if(bad)process.exit(1);
