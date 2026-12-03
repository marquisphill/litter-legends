/* 3D tutorial tips wait for their moment (Phill 2026-12-03). Node only: node tests/sim_tips3d.js */
const fs=require('fs'),vm=require('vm'),path=require('path').join(__dirname,'..')+'/';
const rd=f=>fs.readFileSync(path+f,'utf8');
const ctx={console,Math,JSON,Date,Set,Map,localStorage:{getItem:()=>null,setItem(){},removeItem(){}},setInterval(){},document:{addEventListener(){}}};vm.createContext(ctx);
vm.runInContext(rd('3d/js/config.js')+'\n;\n'+rd('3d/js/game.js'),ctx);
const T=rd('3d/js/tut3d.js');
vm.runInContext(`var walkers=new Map(),feast=null,selCat=null;function tutPause(){return false}function tutHide(){}function tutAdvanced(){}
const catOfW=w=>S.slots[w.slot]&&S.slots[w.slot].cat;const selCatObj=()=>null;
${T.slice(T.indexOf('let t3Cur'),T.indexOf('/* ===== SHOWING A TIP'))}
globalThis.X={t3Due,t3Event,t3Flags,walkers,get S(){return S}};`,ctx);
const {X}=ctx,S=X.S;let ok=0,bad=0;const check=(c,m)=>{if(c){ok++;console.log('  ✓',m)}else{bad++;console.log('  FAIL',m,JSON.stringify(X.t3Due()))}};
S.t3.seen={hi:1,ready:1,kittens:1,dirty:1,orphan:1,keep:1,release:1,client:1,haggle:1};S.t3.ph=3;S.coins=0;
const k=S.slots.findIndex(s=>!s.cat);S.slots[k].cat={id:'q',name:'Biscuit',stage:1,pers:'steady',due:S.day+9,fee:100,chat:[]};S.t3.show.client=S.t3.show.treats=1;
check(!X.t3Due(),'a client cat with 9 days left: no days tip yet');
S.slots[k].cat.due=S.day+5;check(X.t3Due()[0]==='days','down to 5 days: the days tip');S.t3.seen.days=1;
X.walkers.set('q',{id:'q',slot:k,mode:'escape'});check(X.t3Due()[0]==='escape'&&X.t3Due()[1].now,'a cat starts slipping out: the escape tip, at once');X.walkers.clear();
X.t3Event('ding',S.slots[k].cat,{id:'q'});check(!X.t3Due(),'a ding flag whose countdown is over is dropped');
X.walkers.set('q',{id:'q',slot:k,dingLeft:8});X.t3Event('ding',S.slots[k].cat,{id:'q'});check(X.t3Due()[0]==='ding','while the countdown runs: the ding tip');X.walkers.clear();
S.coins=500;check(X.t3Due()[0]==='shop','enough coins for treats: the shop tip');S.t3.seen.shop=1;
check(!X.t3Due(),'no Cat whisperer tip before it is in the shop');S.t3.show.whisper=1;check(X.t3Due()&&X.t3Due()[0]==='whisper','whisperer in the shop and affordable: its tip');
console.log(`passed ${ok} failed ${bad}`);process.exit(bad?1:0);
