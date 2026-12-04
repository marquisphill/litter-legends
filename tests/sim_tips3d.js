/* 3D tutorial cards come when their event happens (Phill 2026-12-03/04: "As things happen, the cards happen. Never randomly show a card").
   Node only: node tests/sim_tips3d.js */
const fs=require('fs'),vm=require('vm'),path=require('path').join(__dirname,'..')+'/';
const rd=f=>fs.readFileSync(path+f,'utf8');
const ctx={console,Math,JSON,Date,Set,Map,localStorage:{getItem:()=>null,setItem(){},removeItem(){}},setInterval(){},document:{addEventListener(){}}};vm.createContext(ctx);
vm.runInContext(rd('3d/js/config.js')+'\n;\n'+rd('3d/js/game.js'),ctx);
const T=rd('3d/js/tut3d.js');
vm.runInContext(`var walkers=new Map(),feast=null,selCat=null;function tutPause(){return false}function tutHide(){}function tutAdvanced(){}function notify(){return true}
const catOfW=w=>S.slots[w.slot]&&S.slots[w.slot].cat;const selCatObj=()=>null;
${T.slice(T.indexOf('let t3Cur'),T.indexOf('/* ===== SHOWING A TIP'))}
globalThis.X={t3Due,t3Event,t3Watch,t3Flags,walkers,notify,get S(){return S}};`,ctx);
const {X}=ctx,S=X.S;let ok=0,bad=0;const check=(c,m)=>{if(c){ok++;console.log('  ✓',m)}else{bad++;console.log('  FAIL',m,JSON.stringify(X.t3Due()))}};
const due=()=>{X.t3Watch();const d=X.t3Due();return d&&d[0];},close=k=>{S.t3.seen[k]=1;delete X.t3Flags[k];};
S.t3.seen={hi:1,ready:1};S.t3.ph=3;S.coins=0;X.t3Watch();
S.roomDirty[2]=1;check(due()==='dirty','a room gets dirty: the dirty card');close('dirty');
check(!due(),'a room that stays dirty brings no card later');
S.queue.push({id:'o1',name:'Mochi'});check(due()==='client','the first client arrives: the client card');close('client');
const k=S.slots.findIndex(s=>!s.cat);S.slots[k].cat={id:'q',name:'Biscuit',stage:1,pers:'steady',due:S.day+9,fee:100,chat:[]};S.t3.show.client=S.t3.show.treats=1;
check(!due(),'a client cat comes in with 9 days left: no card yet (no talk card until the owner texts)');
X.notify(S.slots[k].cat,'hi');check(due()==='haggle','the owner texts: the talk-to-the-owner card');close('haggle');
S.slots[k].cat.due=S.day+5;check(due()==='days','down to 5 days: the days card, right then');close('days');
X.walkers.set('q',{id:'q',slot:k,mode:'escape'});check(due()==='escape'&&X.t3Due()[1].now,'a cat starts slipping out: the escape card, at once');X.walkers.clear();
X.t3Event('ding',S.slots[k].cat,{id:'q'});check(!due(),'a ding card whose countdown is over is dropped, not shown late');
X.walkers.set('q',{id:'q',slot:k,dingLeft:8});X.t3Event('ding',S.slots[k].cat,{id:'q'});check(due()==='ding','while the countdown runs: the ding card');X.walkers.clear();delete X.t3Flags.ding;
X.t3Event('treat',S.slots[k].cat,{id:'q'});X.t3Flags.treat.age=S.t3&&31000;check(due()!=='treat','a treat card held back past its moment is dropped');
S.coins=500;check(due()==='shop','coins reach the price of treats: the shop card');close('shop');
check(!due(),'no Cat whisperer card before it is in the shop');S.t3.show.whisper=1;check(due()==='whisper','the Cat whisperer comes to the shop and you can afford it: its card');close('whisper');
S.coins=0;X.t3Watch();S.coins=500;check(!due(),'a card already seen never comes back');
S.t3.cg=1;check(due()==='paid','the first client cat graduates: the paid card');
console.log(`passed ${ok} failed ${bad}`);process.exit(bad?1:0);
