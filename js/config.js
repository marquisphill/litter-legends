/* Litter Legends — tuning, stages, personalities, upgrades, characters.
   Change numbers and names here; no other file needs to change. */
/* ===== TUNING — change numbers here to rebalance ===== */
const CFG={secPerDay:4,startCoins:30,treatCost:5,treatBoost:15,growBase:18,startComfort:15,maxOdds:.95,
  cleanup:8,regressChance:.35,feeBase:80,feePerStar:30,tipPerDay:5,tutorialPay:60,deadlineMin:28,deadlineMax:36,
  evtMinDays:8,evtMaxDays:16,starAt:[1,3,6,10,15]};
const STAGES=['Box on the floor','Box raised halfway','Box at toilet height','Box on top of the toilet',
  'Training seat with litter','Seat with a small hole','Seat with a big hole'];
/* behavior cues, from worst to best */
const CUES=['Sniffs it and walks away','Uses it, but looks nervous','Uses it most of the time','Uses it like they own the place'];
const PERS={
  steady:{name:'Steady',hint:'What you see is what you get.',bias:0,noise:0,grow:1},
  diva:{name:'Diva',hint:'Always looks more ready than they really are.',bias:1,noise:0,grow:1},
  scaredy:{name:'Scaredy',hint:'Looks nervous even when they have it down. Learns fast.',bias:-1,noise:0,grow:1.3},
  gremlin:{name:'Gremlin',hint:'Hard to read, and trouble follows them.',bias:0,noise:1,grow:1,chaos:true}};
const UPS=[
  {id:'bath',name:'Extra bathroom',desc:'Room for one more client cat at a time.',cost:[150,350]},
  {id:'litter',name:'Better litter',desc:'Cats gain confidence 30% faster.',cost:[80,200]},
  {id:'whisper',name:'Cat whisperer',desc:'Shows the real success odds for every cat.',cost:[250]},
  {id:'flush',name:'Auto-flush',desc:'Nobody can leave the lid down anymore.',cost:[120]}];
/* ===== CHARACTERS — names, coats, personalities ===== */
const STARTERS=[{name:'Corner',color:'#a9adb3',stripe:'#5f646b',pers:'steady'},{name:'Panela',color:'#b07a45',stripe:'#7e5129',pers:'scaredy'}];
const NAMES=['Biscuit','Mochi','Shadow','Pepper','Nacho','Olive','Tofu','Gizmo','Luna','Chorizo','Waffles','Pixel','Mango','Bruno','Kiki','Sardine'];
const COATS=[['#e9b872','#c98a3e'],['#f5f1ea','#d9cfc0'],['#3a3440','#55505c'],['#8a8f98','#5c616a'],['#f0a04b','#c76f1c'],['#6b5a4a','#45392e'],['#d8c3a5','#a58b6a']];
