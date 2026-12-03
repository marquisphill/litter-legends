/* 3D game over switch (Phill 2026-12-03: "remove the game over rule for now"). GAMEOVER_ON=false: an empty academy and an empty line never end the game.
   Runs the game rules in Node, no browser: node tests/sim_gameover3d.js */
const fs=require('fs'),vm=require('vm'),path=require('path');
const store={};
function load(saved,on){
  const ctx={console,Math,JSON,Date,Set,Map,Array,Object,String,Number,
    localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v},removeItem:k=>{delete store[k]}}};
  if(saved)store['chat-le-tub-3d']=saved;else delete store['chat-le-tub-3d'];
  vm.createContext(ctx);
  let code=['3d/js/config.js','3d/js/game.js'].map(f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')).join('\n;\n');
  if(on)code=code.replace('const GAMEOVER_ON=false;','const GAMEOVER_ON=true;');
  code+='\n;globalThis.__=()=>({S,newOffer,nextDay,hourTick,walkTick,save,GAMEOVER_ON});';
  vm.runInContext(code,ctx);return ctx.__();
}
let ok=0,bad=0;const check=(c,m)=>{if(c){ok++;console.log('  ✓',m)}else{bad++;console.log('  FAIL',m)}};
/* an opened game after the tutorial with nobody inside and a few clients in line */
function emptyAcademy(on){const G=load(null,on),S=G.S;S.opened=true;S.openDay=S.day;if(S.tut)S.tut.stage=6;S.slots.forEach(s=>s.cat=null);
  S.dropper=null;S.kittens=[];S.dropNext=S.day+1000;S.queue=[G.newOffer(),G.newOffer(),G.newOffer()];S.rep=40;G.save();return G;}
console.log('## game over off (the game as shipped)');
{const G=emptyAcademy(false),S=G.S;check(G.GAMEOVER_ON===false,'GAMEOVER_ON is false in config.js');
  const rep0=S.rep;let walks=0,overSeen=false;
  for(let h=0;h<24*5;h++){const r=G.hourTick();if(r&&r.o)walks++;if(r&&r.over)overSeen=true;if(h%24===23)G.nextDay();}
  check(walks===3,'all 3 clients still walk off (one every half day): '+walks);
  check(S.rep<rep0,'walk-offs still cost stars ('+rep0+' → '+S.rep+')');
  check(!S.over&&!overSeen,'no game over when the line and the academy are both empty');
  const d0=S.day;for(let d=0;d<10;d++){for(let h=0;h<24;h++)G.hourTick();G.nextDay();}
  check(S.day===d0+10&&!S.over,'days keep going with nobody anywhere');
  S.dropNext=S.day;G.nextDay();check(!!S.dropper,'kitten drop-offs still come, so the academy can fill again');}
console.log('## a save that ended in game over');
{const G0=emptyAcademy(true);G0.S.queue=[];G0.hourTick();check(G0.S.over===true,'(old save) ended in game over');
  const G=load(store['chat-le-tub-3d'],false);check(G.S.over===false,'loads with game over cleared, so the clock runs again');}
console.log('## switch back on (GAMEOVER_ON=true)');
{const G=emptyAcademy(true),S=G.S;let over=false;
  for(let h=0;h<24*3&&!over;h++){const r=G.hourTick();if(r&&r.over)over=true;}
  check(over&&S.over,'the old rule still works when switched back on');}
console.log(`\n${ok} passed, ${bad} failed`);process.exit(bad?1:0);
