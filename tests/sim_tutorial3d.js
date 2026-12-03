/* 3D tutorial (Phill 2026-12-03): the five phases and what each one lets in. Runs the game rules in Node, no browser: node tests/sim_tutorial3d.js
   (the tips and the HUD reveal are in 3d/js/tut3d.js; this checks the rules in game.js that move the phases on) */
const fs=require('fs'),vm=require('vm'),path=require('path');
const store={};
function load(saved){
  const ctx={console,Math,JSON,Date,Set,Map,Array,Object,String,Number,
    localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v},removeItem:k=>{delete store[k]}}};
  if(saved)store['chat-le-tub-3d']=saved;else delete store['chat-le-tub-3d'];
  vm.createContext(ctx);
  let code=['3d/js/config.js','3d/js/game.js'].map(f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')).join('\n;\n');
  code+='\n;globalThis.__=()=>({get S(){return S},newOffer,nextDay,hourTick,dropArrive,advance,graduate,releaseGraduate,keepAttendant,releaseOrphan,accept,sendAway,dingCat,giantDay,giantWaits,'+
    't3Step,t3Finish,t3Skip,t3on,t3ph,t3show,lineCap,TUT3,KITTEN,CFG,SPAM_LOG});';
  vm.runInContext(code,ctx);return ctx.__();
}
let ok=0,bad=0;const check=(c,m)=>{if(c){ok++;console.log('  ✓',m)}else{bad++;console.log('  FAIL',m)}};
const day=G=>{for(let h=0;h<24;h++)G.hourTick();G.nextDay();G.t3Step();};
const cats=G=>G.S.slots.map(s=>s.cat).filter(Boolean);
/* press Advance until the cat moves up (or graduates); the sim gives it full confidence and lifts a lid, as a player would */
function up(G,c){const S=G.S;for(let n=0;n<200;n++){const i=S.slots.findIndex(s=>s.cat===c);if(i<0)return 'gone';
  if(c.napUntil!=null&&S.day<c.napUntil){day(G);continue;}c.comfort=100;c.blocked=false;G.SPAM_LOG.clear();const r=G.advance(i);if(r==='up'||r==='grad')return r;}return 'stuck';}
function graduateCat(G,c){for(let n=0;n<10&&!c.graduating;n++)up(G,c);G.releaseGraduate(c.id);return c;}

console.log('## phase 1: practice cats only');
let G=load(null),S=G.S;
check(G.t3on()&&G.t3ph()===1,'a new game starts the tutorial in phase 1');
check(!S.dropper&&!S.queue.length&&!S.opened,'nobody at the gate, nobody in line');
check(!G.t3show('cats')&&!G.t3show('chat')&&!G.t3show('shop')&&!G.t3show('day')&&!G.t3show('coins')&&!G.t3show('treats'),'the HUD starts bare, no treats');
const corner=cats(G).find(c=>c.tutorial&&!c.orphan);
check(G.CFG.starAt[0]===5,'the first star takes 5 graduations');
for(let d=0;d<4;d++)day(G);
check(G.t3ph()===1&&!S.dropper,'still phase 1 after a few days of play');
let k=0;while(corner.stage<G.TUT3.kitsAt-1&&k++<20)up(G,corner);G.t3Step();
check(G.t3ph()===1,'phase 1 until a practice cat reaches stage '+(G.TUT3.kitsAt+1));
up(G,corner);const ph=G.t3Step();

console.log('## phase 2: orphans');
check(ph===2&&G.t3ph()===2,'stage '+(G.TUT3.kitsAt+1)+' starts phase 2');
check(S.dropper&&S.dropper.first&&(S.dropper.more||[]).length===G.TUT3.firstKits-1,'a drop-off with '+G.TUT3.firstKits+' kittens is on its way (cannot be turned away)');
check([0,1,2].every(r=>S.roomDirty[r])&&!S.roomDirty[4],'the rooms the practice cats used are dirty');
check(G.t3show('cats')&&!G.t3show('chat'),'Cats appear, client buttons not yet');
G.dropArrive();check(S.kittens.length===G.TUT3.firstKits&&S.t3.kitsIn,'two kittens on the lawn');
const someone=cats(G).find(c=>c.tutorial);check(G.dingCat(someone)==='wait','no dings yet (a cat just waits its turn)');
for(let d=0;d<G.KITTEN.growDays+1;d++){day(G);check(!S.queue.length&&!S.dropper,'day '+S.day+': no clients, no new drop-offs');}
const orph=cats(G).filter(c=>c.orphan);check(orph.length===2,'both kittens grew up into orphans');
const [A,B]=orph;const rep0=S.rep;graduateCat(G,A);check(S.rep===rep0,'an orphan graduating earns no star point');
check(A.orphanAsk&&A.keepOnly,'the first orphan to graduate can only be kept');
check(G.releaseOrphan(A.id)===null&&cats(G).includes(A),'Release is locked for it');
graduateCat(G,B);
check(B.orphanAsk&&!B.keepOnly,'the next orphan can be released');
check(G.releaseOrphan(B.id)!==null&&S.t3.rels.length===1,'releasing it works, and it is remembered');
check(G.t3ph()===2&&!S.queue.length&&!S.opened,'releasing does not open the academy');

console.log('## phase 3: the first client');
G.keepAttendant(A.id);
check(G.t3ph()===3&&S.attendants.length===1,'keeping the first orphan starts phase 3');
check(S.queue.length===1&&!S.queue[0].dog&&!S.queue[0].french,'one plain client comes');
check(G.t3show('chat')&&G.t3show('door')&&!G.t3show('day')&&!G.t3show('shop')&&!G.t3show('treats'),'Chat and Contracts appear, still no treats or shop');
check(G.dingCat(A)==='wait','no dings before a client cat is in');
G.sendAway(S.queue[0].id);check(!S.queue.length,'sending the client away brings no one at once');
G.t3Step();check(S.queue.length===1,'another client comes so the tutorial can go on');
for(let d=0;d<3;d++){day(G);check(S.queue.length===1&&!S.dropper&&!S.opened,'day '+S.day+': still one client, no drop-offs (released orphan not back yet)');}
const ci=G.accept(S.queue[0].id);const client=S.slots[ci].cat;
check(client&&!S.queue.length,'taking the client brings no replacement');
check(G.t3show('day')&&G.t3show('treats')&&G.t3show('shop')&&G.t3show('coins')&&!G.t3show('whisper'),'the first client cat brings the Day, treats, coins and the shop (no Cat whisperer yet)');
check(G.dingCat(cats(G).find(c=>c.tutorial&&!c.graduating)||client)!=='wait','dings are on once a client cat is in');
const rep1=S.rep;graduateCat(G,client);check(S.rep===rep1+1,'a client cat earns a star point');
check(S.t3.cg===1&&G.t3show('coins')&&G.t3show('stars'),'the client graduates: coins and stars appear');

console.log('## phase 4: shop, dings, kittens, treat rush');
check(G.t3Step()===4&&G.t3ph()===4,'the first client graduation starts phase 4');
check(S.opened&&S.queue.length===G.lineCap()&&G.t3show('shop')&&G.t3show('stall'),'clients line up and the shop opens');
check(G.t3show('whisper'),'the Cat whisperer comes to the shop');
S.giantPool.push({id:'x',name:'Missed',pers:'steady',stage:0});check(!G.giantDay(),'no giants before phase 5, even with one waiting');
for(let n=1;n<G.TUT3.giantAfter;n++){let o=S.queue.find(q=>!q.dog);if(!o){day(G);n--;continue;}const i=G.accept(o.id);if(i<0){day(G);n--;continue;}graduateCat(G,S.slots[i].cat);check(G.t3Step()===(n===G.TUT3.giantAfter-1?5:null),'client graduation '+(n+1));}

console.log('## phase 5: the first giant');
check(G.t3ph()===5&&S.giant&&S.giant.tut,'the giant comes');
check(S.giant.cat.name===B.name&&S.giant.cat.orphan,'it is the orphan released earlier ('+B.name+')');
check(!(S.released||[]).some(r=>r.name===B.name),'and it does not also come back as a client');
S.giant=null;G.t3Finish();check(G.t3ph()===6&&!G.t3on()&&G.t3show('giant')&&G.t3show('cats'),'after the giant the tutorial is done: everything on');

console.log('## never released anyone: the first giant falls back');
G=load(null);S=G.S;Object.assign(S.t3,{ph:4,cg:G.TUT3.giantAfter});S.opened=true;S.giantPool=[{id:'m',name:'Missy',pers:'steady',stage:2,backDay:99}];
G.t3Step();check(S.giant&&S.giant.cat.name==='Missy','a cat that missed its deadline comes as the giant');
G=load(null);S=G.S;Object.assign(S.t3,{ph:4,cg:G.TUT3.giantAfter});S.opened=true;S.giantPool=[];
G.t3Step();check(S.giant&&S.giant.cat.orphan,'with no one else, a stray comes');

console.log('## Skip tutorial, and old saves');
G=load(null);S=G.S;G.t3Skip();
check(!G.t3on()&&S.opened&&S.queue.length>0&&G.t3show('shop')&&G.t3show('chat'),'skip opens everything: clients, shop, chat');
const old=JSON.parse(store['chat-le-tub-3d']);delete old.t3;G=load(JSON.stringify(old));
check(!G.t3on()&&G.t3ph()===6,'a save from before the tutorial plays on without it');

console.log(`passed ${ok} failed ${bad}`);process.exit(bad?1:0);
