/* 3D ding countdown (Phill 2026-12-03, "about 10 seconds"): a cat waiting in line at a full room counts down DING.countSec;
   a ding lands only if it's still waiting when the count runs out, then the count starts again. Node only: node tests/sim_ding3d.js */
const fs=require('fs'),vm=require('vm'),path=require('path');
const rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const ctx={TIPS:[],console,Math,JSON,Date,Set,Map,localStorage:{getItem:()=>null,setItem(){},removeItem(){}},performance:{now:()=>0},setTimeout:f=>f()};vm.createContext(ctx);
vm.runInContext(rd('3d/js/config.js')+'\n;\n'+rd('3d/js/game.js'),ctx);
const R=rd('3d/js/render.js'),fn=n=>{const i=R.indexOf('function '+n+'(');if(i<0)throw n;let d=0,k=R.indexOf('{',i);for(;k<R.length;k++){if(R[k]=='{')d++;else if(R[k]=='}'&&!--d)break;}return R.slice(i,k+1);};
const el=()=>({classList:{add(){},remove(){},toggle(){},contains:()=>false},style:{setProperty(){}},dataset:{},offsetHeight:40,remove(){this.gone=true},setAttribute(){},isConnected:true});
vm.runInContext(`var walkers=new Map(),celebrating=new Set(),FLOATS=[],SOUNDS_=[],NOTES=[],lastKey='';
const $=()=>({appendChild(){}});document={createElement:el};function el(){return (${el.toString()})();}
function floatAt(e,t){FLOATS.push(t)}function playSound(s){SOUNDS_.push(s)}function render(){}function notify(c,t){NOTES.push(t)}
function catOfW(w){return S.slots[w.slot]&&S.slots[w.slot].cat}function hopUp(w){w.onBox=true}function startUse(){}function newTarget(){}const useTime=()=>5;
var TIPS_=[];function t3Event(k,c,x){TIPS_.push([k,c&&c.name,x&&x.id])}
function plural(n,w){return n+' '+w+(n==1?'':'s')}
${['roomFull','dingStart','dingWarn','dingShow','dingStop','dingTick','denyRoom','leaveLine','lineSpot','lineTick'].map(fn).join('\n')}
globalThis.R={get TIPS(){return TIPS_},walkers,FLOATS,NOTES,lineTick,get S(){return S},DING,STAGES};`,ctx);
const {R:X}=ctx;let ok=0,bad=0;const check=(c,m)=>{if(c){ok++;console.log('  ✓',m)}else{bad++;console.log('  FAIL',m)}};
const S=X.S;S.t3={ph:6,off:true};S.rooms=[1,1,1,1,1,1,1];
S.slots.forEach(s=>s.cat=null);
const mk=(i,stage,extra={})=>{S.slots[i].cat=Object.assign({id:'c'+i,name:'Cat'+i,stage,pers:'steady',fee:100,due:99,chat:[]},extra);
  const w={id:'c'+i,slot:i,el:el(),queued:null,qT:0};X.walkers.set(w.id,w);return w;};
const blocker=mk(0,2);blocker.onBox=true; // someone on Room 3's only stall
const w=mk(1,2);w.queued=2;w.qT=1;
const run=(sec,dt=.1)=>{for(let t=0;t<sec;t+=dt)X.lineTick(w,dt);};
run(.1);check(w.dingLeft>9.8&&w.dct,'waiting at a full room: the countdown starts at '+X.DING.countSec+' and shows over the cat');
run(9.5);check(!S.slots[1].cat.dings,'no ding before the count runs out');
run(.6);check(S.slots[1].cat.dings===1&&w.dingLeft>9,'the count runs out: one ding, and the count starts again');
run(10.1);check(S.slots[1].cat.dings===2,'another 10 seconds still waiting: a second ding');
blocker.onBox=false;run(.1);check(w.onBox&&w.queued==null&&w.dingLeft==null&&w.dct==null,'a stall frees up: the cat goes in, the countdown is gone');
check(S.slots[1].cat.dings===2,'no ding for getting in');
// third ding drops a stage
w.onBox=false;blocker.onBox=true;w.queued=2;w.qT=2;run(10.2);
check(S.slots[1].cat.stage===1&&w.queued==null&&w.dct==null,'the 3rd ding drops it back a stage and it leaves the line');
// a client cat at stage 1 turns into a kitten, owner texts
const k=mk(2,0);const b2=mk(3,0);b2.onBox=true;k.queued=0;k.qT=3;S.slots[2].cat.dings=2;S.slots[2].cat.dingStage=0;
for(let t=0;t<10.2;t+=.1)X.lineTick(k,.1);check(!S.slots.some(s=>s.cat&&s.cat.id==='c2'),'a stage-1 client cat\'s 3rd ding: it turns back into a kitten');check(X.NOTES.length===1,'and its owner sends an appalled text');
check(X.TIPS.some(t=>t[0]==='ding'&&t[2]==='c1'),'the tutorial hears about the first countdown as it starts (the ding tip waits for it)');
check(X.TIPS.some(t=>t[0]==='kitten'&&t[2]==='c2'),'and is warned while a stage-1 client cat on its last ding counts down');
// before the first client cat is in: no countdown, no dings
S.t3={ph:3,seen:{},show:{},cg:0,elig:0,rels:[]};const p=mk(4,4);const b3=mk(5,4);b3.onBox=true;p.queued=4;p.qT=4;
for(let t=0;t<30;t+=.1)X.lineTick(p,.1);check(p.dct==null&&!S.slots[4].cat.dings,'before the first client cat is in: the cat just waits, no countdown, no dings');
console.log(`passed ${ok} failed ${bad}`);process.exit(bad?1:0);
