/* Litter Legends — sound. Loads short effects into the Web Audio API and plays them exactly as delivered.
   Add a sound: drop the file in /sounds and list it in SOUNDS. (Optional per-sound 'wobble' adds random pitch; off by default.) */
const SOUNDS={
  purr:{file:'sounds/not_ready.wav',vol:.6},      // clicked Advance, cat wasn't ready and stays on its stage (little purr)
  up:{file:'sounds/next_stage_v2.wav',vol:.6},     // cat moves to the next stage ("Next stage (success)_v2.wav", byte-identical)
  back:{file:'sounds/advance_back.mp3',vol:.6},     // cat slips back a stage
  graduate:{file:'sounds/graduate.mp3',vol:.6,hushMusic:true}, // graduation ceremony (starts with the celebration, ~3.2s); the main theme goes silent until it ends (Phill, 2026-11-29)
  // graduate2:{file:'sounds/graduate_2.wav',vol:.6,hushMusic:true}, // phase 2: a second cat graduates soon after the first (waiting for Phill's file; plays the regular graduate sound until then)
  // graduate3:{file:'sounds/graduate_3.wav',vol:.6,hushMusic:true}, // phase 3: a third graduate soon after: the full-screen Friends Forever card (waiting for Phill's file; plays the regular graduate sound until then)
  levelup:{file:'sounds/graduate.mp3',vol:.6},     // level up (same as graduation for now)
  flush:{file:'sounds/toilet_flush.wav',vol:.6},   // a new stall opens (plays on its own, right away)
  // newstall:{file:'sounds/new_stall.wav',vol:.6,hushMusic:true}, // the big center-screen new-stall celebration; the main theme goes silent until it ends (waiting for Phill's music; silent until then)
  talk:{file:'sounds/client_talk.mp3',vol:BUZZ_VOL},      // an owner texts and is UPSET (a complaint): one phone buzz (Phill, 2026-11-29: the buzz is only for upset messages)
  happytext:{file:'sounds/happy_text.wav',vol:.6}, // an owner texts and is NOT upset (praise, advice, gifts, golden advice, twin talk, hellos, thanks): "soft chime phone message (positive).wav"
  chatsend:{file:'sounds/chat_send.wav',vol:.6}, // you send a chat reply (any reply chip or the safe reply): "You send a chat reply.wav", byte-identical (2026-11-30)
  twins:{file:'sounds/twins_spotted.wav',vol:.6}, // twins spotted: the Reunite button appears (both owners have brought up the lost twin): "Twins spotted - Reunite button appears.wav", byte-identical (2026-11-30)
  shoo:{file:'sounds/shoo.wav',vol:.6},
  newday:{file:'sounds/new_day.wav',vol:.6}, // every morning, right when a new day begins: "A new day starts.wav", byte-identical (Phill, 2026-11-30)
  newday2:{file:'sounds/new_day_2.wav',vol:.6}, // the next morning: "A new day starts - second.wav", byte-identical (2026-11-30)
  newday3:{file:'sounds/new_day_3.wav',vol:.6}, // the morning after: "A new day starts - third.wav", byte-identical (2026-11-30)
  deadline:{file:'sounds/deadline_red.wav',vol:.6}, // deadline almost up: a cat's days left turn red (5 or fewer) at the start of a day: "Deadline almost up (days turn red).wav", byte-identical (2026-11-30)
  littertrack:{file:'sounds/litter_tracked.wav',vol:.6}, // trouble: litter gets tracked across the floor: "Trouble -  litter tracked across the floor.wav", byte-identical (2026-11-30)
  reset:{file:'sounds/reset_game.wav',vol:.6,restartMusic:true}, // the final Reset tap: the main theme stops at once, this plays, and when it ends the theme starts again from the top: "Reset game.wav", byte-identical (Phill, 2026-11-30) // the treat rush's 👋 Shoo! button: "Shoo! button.wav", byte-identical (2026-11-30)
  treat:{file:'sounds/give_treat.wav',vol:.6},     // giving a treat (file used exactly as delivered)
  poof:{file:'sounds/poof.wav',vol:.6},           // a cat is expelled (dust poof): "A cat is expelled (dust poof).wav", byte-identical (2026-11-29)
  notreats:{file:'sounds/no_treats.wav',vol:.6},   // clicked Give treat with no treats and not enough coins
  coins:{file:'sounds/client_coins.wav',vol:.6},   // an owner raises their price (agrees to pay more)
  bank:{file:'sounds/coins_in_bank.wav',vol:.6},  // coins land in your bank: any time your coins go up (client pays at graduation, reunion gifts)
  reunite:{file:'sounds/reunite_medley_v2.wav',vol:.6,hushMusic:true}, // twins reunited ("reunite medly_v2.wav")
  gifttreat:{file:'sounds/client_gives_treats.wav',vol:GIFTTREAT_VOL}, // an owner donates treats (also the reunion treat gift): "client gives treats to academy.wav"
  gift:{file:'sounds/french_gift.wav',vol:.6,hushMusic:true},    // song when you accept a French grand gift: "French grand gift song.wav", byte-identical (2026-11-29); the main theme goes silent until it ends (Phill, 2026-11-29)
  star:{file:'sounds/star.wav',vol:STAR_VOL,eq:STAR_EQ,hushMusic:true,duckSfx:true}, // the academy earns a star (center-screen star); the main theme goes silent until it ends
  sneak:{file:'sounds/escape_sneak.wav',vol:.6},   // a cat starts sneaking out (Catch! sign appears)
  caught:{file:'sounds/escape_caught.wav',vol:.6}, // you catch an escaping cat
  escaped:{file:'sounds/escape_out.wav',vol:.6,hushMusic:true}, // a cat escapes out the door; the main theme goes silent until it ends
  door:{file:'sounds/door_open.wav',vol:.6},     // Take: the door opens and the client's cat comes in (dogs in costume too)
  sweep:{file:'sounds/broom_sweep.wav',vol:SWEEP_VOL},   // tap a litter pile on the academy floor to sweep it
  lid:{file:'sounds/lift_lid.wav',vol:.6},        // Lift the lid (someone left a stall's lid down)
  click:{file:'sounds/button_click.wav',vol:.6},  // a button press that has no sound of its own
  rush:{file:'sounds/treat_rush.wav',vol:.6},      // treat rush starts (the other cats come running)
  // level:{file:'sounds/level_complete.mp3',vol:.6}, // a level is complete (Level 1: four stalls and five stars; the card for each new level) (waiting for the file; silent until then)
  // sweepall:{file:'sounds/sweep_all.mp3',vol:.6}, // Sweep all bought in the Level 5 shop: the floor and every toilet clean at once (waiting for the file; silent until then)
  // giant:{file:'sounds/giant.mp3',vol:.6},       // 3D: a giant walks in through the front gate (waiting for Phill's file; silent until then)
  // giantsmash:{file:'sounds/giant_smash.mp3',vol:.6}, // 3D: the giant touches a house and its stalls are gone (silent until Phill's file)
  // giantpoof:{file:'sounds/giant_poof.mp3',vol:.6},   // 3D: the giant is shooed away and goes poof (silent until Phill's file)
  // giantview:{file:'music/giant_view.wav',vol:.45},   // 3D: music while the Check for giants view is up (the main theme stops there; silent until Phill's file, Phill 2026-12-02)
  // roomfull:{file:'sounds/room_full.mp3',vol:.6}, // 3D: a cat finds every stall in its stage room taken and gets a ding (waiting for Phill's file; silent until then)
  // linecut:{file:'sounds/line_cut.mp3',vol:.6},   // 3D: a Gremlin squeezes in at the front of a room's line (waiting for Phill's file; silent until then)
  // linecaught:{file:'sounds/line_caught.mp3',vol:.6}, // 3D: a Gremlin tries to cut the line and is sent to the back (waiting for Phill's file; silent until then)
  // litterdone:{file:'sounds/litter_done.mp3',vol:.6}, // a cat finishes in the litter and its odds are checked (waiting for the file; silent until then)
  // woof:{file:'sounds/dog_woof.mp3',vol:.6},      // you took a dog in a cat costume and it runs in (waiting for the file; silent until then)
  dogcatch:{file:'sounds/dog_catch.wav',vol:.6},  // the dog reaches a cat: "The dog catches a cat (it loses 2 stages).wav", byte-identical; the cat's slip-back sound ('back') plays when it ends (playThen; Phill, 2026-11-29)
  litterscrub:{file:'sounds/litter_scoop.wav',vol:.6}, // each tap on a dirty litter while cleaning it, the last (5th) tap too ("Litter scoop.wav")
  litterchange:{file:'sounds/litter_change.wav',vol:.6}, // the last (5th) tap cleans a dirty litter: "The 5th tap cleans a dirty litter (fresh litter in that stall).wav", byte-identical (2026-11-29)
  pass:{file:'sounds/pass_client.wav',vol:.6},     // pass on a client (✕ Send away at the door / ✕ Cancel contract in their chat): "Pass on a client.wav", byte-identical (2026-11-29)
  // nap:{file:'sounds/cat_nap.mp3',vol:.6},      // you spammed Advance: the cat lies down for a nap (waiting for the file; silent until then)
  // runaway:{file:'sounds/cat_runaway.mp3',vol:.6}, // you spammed Advance again: the cat runs away (waiting for the file; silent until then)
  // lineleave:{file:'sounds/line_leave.mp3',vol:.6}, // a line client stopped texting and starts walking slowly away (waiting for the file; silent until then)
  // callback:{file:'sounds/call_back.mp3',vol:.6},   // you call a walking-away line client back (waiting for the file; silent until then)
  // walkout:{file:'sounds/client_walkout.mp3',vol:.6}, // a client in line gives up and walks away (empty academy) (waiting for the file; silent until then)
  // gameover:{file:'sounds/game_over.mp3',vol:.6}, // game over: no clients left and no cats in the academy (waiting for the file; silent until then)
  // tutorial:{file:'sounds/tutorial_card.mp3',vol:.6}, // a tutorial card pops up (practice moments, and the first time something new happens); Next/Skip presses play the button click (waiting for the file; silent until then)
};
/* background music: the composer's WAV exactly as delivered ("Main theme music_v4.wav": 16 bars at 90 BPM + a short quiet tail).
   It loops by starting a fresh copy every `loopSamples` (16 bars less a quarter beat, per Phill's ear), while the previous copy's tail
   is still ringing, so the ring-out overlaps the next downbeat like a continuous performance. Nothing is cut or mixed. */
/* whisper version ("Main theme music_v4-WHISPER CLONE_v2", Phill 2026-11-30; V1 keeps the first version): the same track with a harmony melody. It starts with every copy of the
   main theme on the same sample, muted; while the Cat whisperer is on the two crossfade (WHISPER_MUSIC in config.js), so the shared
   parts stay at one level and only the new melody comes in. Missing file: the main theme plays alone. */
const NEWDAY=['newday','newday2','newday3']; // the new-day sounds in turn: first, second, third, then first again (Phill, 2026-11-30)
const MUSIC={file:'music/main_theme.wav',whisper:'music/main_theme_whisper_v2.wav',loopSamples:1874250,vol:.45}; // loopSamples counts samples at the file's own rate (44.1 kHz): 16 bars (1,881,600) minus a quarter beat (7,350); by Phill's ear: 16 bars left a gap, half a beat early came in too soon (2026-11-29)
const AUDIO_KEY='chat-le-tub-3d-audio';
const Audio_={ctx:null,buffers:{},music:null,musicGain:null,mainGain:null,whisperGain:null,whisperOn:false,hush:0,duck:0,sfxBus:null,playing:{},settings:{muted:false,sfx:.8,music:.5}};
try{Object.assign(Audio_.settings,JSON.parse(localStorage.getItem(AUDIO_KEY))||{})}catch(e){}
const saveAudio=()=>{try{localStorage.setItem(AUDIO_KEY,JSON.stringify(Audio_.settings))}catch(e){}};

/* browsers only allow sound after the player interacts, so the audio engine starts on the first press */
function startAudio(){
  if(Audio_.ctx)return;
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  Audio_.ctx=new AC();
  for(const[name,s]of Object.entries(SOUNDS))
    fetch(s.file).then(r=>r.arrayBuffer()).then(b=>Audio_.ctx.decodeAudioData(b)).then(buf=>{Audio_.buffers[name]=buf;})
      .catch(()=>{Audio_.buffers[name]=null;}); // e.g. opened from disk: fall back to <audio> below
  Audio_.sfxBus=Audio_.ctx.createGain();Audio_.sfxBus.connect(Audio_.ctx.destination); // every sound effect but the one that ducks the rest goes through this
  Audio_.musicGain=Audio_.ctx.createGain();Audio_.musicGain.connect(Audio_.ctx.destination);syncMusicVolume();
  /* the loop length is counted at the WAV's own sample rate: the browser converts the decoded copy to the device rate
     (often 48 kHz), and timing the loop from that copy made it restart 1.7 s early and overlap the ending */
  const load=f=>fetch(f).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer();}).then(b=>{const rate=wavRate(b);return Audio_.ctx.decodeAudioData(b).then(buf=>({buf,rate}));});
  /* both versions are decoded before the loop starts, so every copy of each starts on the same sample */
  Promise.all([load(MUSIC.file),load(MUSIC.whisper).catch(()=>null)]).then(([m,w])=>startMusic(m.buf,m.rate,w&&w.buf)).catch(()=>{});
}
/* sample rate written in a WAV file's header (fmt chunk); null if it can't be read */
function wavRate(ab){try{const v=new DataView(ab),tag=o=>String.fromCharCode(v.getUint8(o),v.getUint8(o+1),v.getUint8(o+2),v.getUint8(o+3));
  if(tag(0)!=='RIFF'||tag(8)!=='WAVE')return null;
  for(let o=12;o+8<=v.byteLength;){const id=tag(o),size=v.getUint32(o+4,true);if(id==='fmt ')return v.getUint32(o+12,true);o+=8+size+(size&1);}}catch(e){}return null;}
function startMusic(buf,fileRate,wbuf){if(Audio_.music)return;
  const ctx=Audio_.ctx,period=MUSIC.loopSamples/(fileRate||44100);let next=ctx.currentTime+.05;
  const bus=g=>{const n=ctx.createGain();n.gain.value=g;n.connect(Audio_.musicGain);return n;};
  Audio_.mainGain=bus(1);if(wbuf)Audio_.whisperGain=bus(0);
  const srcs=new Set(),play=(b,out)=>{const src=ctx.createBufferSource();src.buffer=b;src.connect(out);src.start(next);srcs.add(src);src.onended=()=>srcs.delete(src);};
  const pump=()=>{syncWhisper();while(next<ctx.currentTime+1.5){play(buf,Audio_.mainGain);if(wbuf)play(wbuf,Audio_.whisperGain);next+=period;}};
  pump();Audio_.music={buffer:buf,whisper:wbuf||null,rate:fileRate,srcs,timer:setInterval(pump,250)};
}
/* crossfade main ↔ whisper version when the Cat whisperer starts or runs out (checked 4 times a second) */
/* stop the theme now (every copy); returns what's needed to start it again from the top */
function stopMusic(){const m=Audio_.music;if(!m)return null;clearInterval(m.timer);for(const s of m.srcs)try{s.stop();}catch(e){}
  for(const g of[Audio_.mainGain,Audio_.whisperGain])if(g)g.disconnect();Audio_.music=null;Audio_.whisperGain=null;Audio_.whisperOn=false;return m;}
/* a sound marked restartMusic (Reset game): the theme stops at once and starts over from the top when the sound ends */
function restartMusic(player){const m=stopMusic();if(!m)return;let done=false;const go=()=>{if(done)return;done=true;startMusic(m.buffer,m.rate,m.whisper);};
  if(!player)go();else{player.addEventListener('ended',go);player.addEventListener('error',go);}}
function syncWhisper(){const w=Audio_.whisperGain;if(!w)return;
  const on=typeof whisperOn==='function'&&!!S&&whisperOn();if(on===Audio_.whisperOn)return;Audio_.whisperOn=on;
  const t=Audio_.ctx.currentTime,len=on?WHISPER_MUSIC.fadeIn:WHISPER_MUSIC.fadeOut;
  for(const[g,to]of[[w,on?1:0],[Audio_.mainGain,on?0:1]]){g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(to,t+len);}}
function syncMusicVolume(){if(!Audio_.musicGain)return;const s=Audio_.settings;
  Audio_.musicGain.gain.setTargetAtTime(s.muted||Audio_.hush>0||Audio_.viewMute?0:MUSIC.vol*s.music,Audio_.ctx.currentTime,.05);}
/* 3D (Phill 2026-12-02): the main theme stops while the Check for giants view is up; Phill will send music for that view (silent slot 'giantview' until then) */
function setViewMute(on){on=!!on;if(Audio_.viewMute===on)return;Audio_.viewMute=on;syncMusicVolume();}
/* the game pauses when the tab is hidden, so the music does too */
document.addEventListener('visibilitychange',()=>{const c=Audio_.ctx;if(!c)return;document.hidden?c.suspend():c.resume();});
let SOUND_CALLS=0; // counts playSound calls, so a button press can tell whether it already made a sound
function playSound(name){SOUND_CALLS++;
  const s=SOUNDS[name];if(!s)return;
  const vol=s.vol*Audio_.settings.sfx;
  if(Audio_.settings.muted||vol<=0){if(s.restartMusic)restartMusic(null);return;} // sound off: the theme still starts over from the top
  const ctx=Audio_.ctx,buf=Audio_.buffers[name];
  if(ctx&&buf){if(ctx.state==='suspended')ctx.resume();
    const src=ctx.createBufferSource(),g=ctx.createGain();
    src.buffer=buf;src.playbackRate.value=1+(Math.random()*2-1)*(s.wobble||0);g.gain.value=vol;
    let head=src;if(s.eq)for(const f of eqFilters(ctx,s.eq)){head.connect(f);head=f;} // tone boost at playback only
    head.connect(g).connect(s.duckSfx||!Audio_.sfxBus?ctx.destination:Audio_.sfxBus);if(s.hushMusic)hushMusic(src);if(s.restartMusic)restartMusic(src);if(s.duckSfx)duckSfx(src);src.start();track(name,{src,g});return;}
  {try{ // engine not ready yet (first press) or file couldn't be decoded
    const a=new Audio(s.file);a.volume=Math.min(1,vol*(Audio_.duck>0&&!s.duckSfx?SFX_DUCK:1));const endD=s.duckSfx?duckSfx(a):()=>{},end=s.hushMusic?hushMusic(a):()=>{};if(s.restartMusic)restartMusic(a);a.play().catch(()=>{end();endD();});track(name,{a});}catch(e){}}
}
/* a playback tone boost (STAR_EQ): a peaking bump in the mids and a high shelf; the file itself is untouched */
function eqFilters(ctx,e){const m=ctx.createBiquadFilter();m.type='peaking';m.frequency.value=e.midHz;m.gain.value=e.midDb;m.Q.value=e.midQ;
  const h=ctx.createBiquadFilter();h.type='highshelf';h.frequency.value=e.highHz;h.gain.value=e.highDb;return [m,h];}
/* a sound marked hushMusic silences the main theme while it plays; the theme keeps its place and fades back in when the sound ends */
function hushMusic(player){Audio_.hush++;syncMusicVolume();let done=false;
  const end=()=>{if(done)return;done=true;Audio_.hush=Math.max(0,Audio_.hush-1);syncMusicVolume();};
  player.addEventListener('ended',end);player.addEventListener('error',end);return end;}
/* sounds still playing, by name, so a moment can cut one short (stopSound) */
function track(name,p){(Audio_.playing[name]=Audio_.playing[name]||[]).push(p);const el=p.src||p.a;
  el.addEventListener('ended',()=>{const l=Audio_.playing[name];if(l){const i=l.indexOf(p);if(i>=0)l.splice(i,1);}});}
/* stop a sound that's still playing (a quick STOP_FADE fade so it doesn't click); the file itself is untouched */
const STOP_FADE=.08; // seconds
function stopSound(name){const l=Audio_.playing[name];if(!l)return;Audio_.playing[name]=[];
  for(const p of l){try{if(p.src){const t=Audio_.ctx.currentTime;p.g.gain.cancelScheduledValues(t);p.g.gain.setValueAtTime(p.g.gain.value,t);p.g.gain.linearRampToValueAtTime(0,t+STOP_FADE);p.src.stop(t+STOP_FADE+.01);}
    else{p.a.pause();p.a.dispatchEvent(new Event('ended'));}}catch(e){}}}
/* a sound marked duckSfx (the star) turns the other sound effects down to SFX_DUCK while it plays, then back up */
function syncSfxBus(){if(!Audio_.sfxBus)return;Audio_.sfxBus.gain.setTargetAtTime(Audio_.duck>0?SFX_DUCK:1,Audio_.ctx.currentTime,.05);}
function duckSfx(player){Audio_.duck++;syncSfxBus();let done=false;
  const end=()=>{if(done)return;done=true;Audio_.duck=Math.max(0,Audio_.duck-1);syncSfxBus();};
  player.addEventListener('ended',end);player.addEventListener('error',end);return end;}
function setMuted(m){Audio_.settings.muted=m;saveAudio();syncMusicVolume();}
function setVolume(kind,v){Audio_.settings[kind]=v;saveAudio();syncMusicVolume();}

addEventListener('pointerdown',startAudio,{once:true,capture:true});
addEventListener('keydown',startAudio,{once:true,capture:true});

/* play one sound, then another the moment the first ends (the dog's catch sound, then the cat's slip-back sound).
   If the first can't play (muted, no file, or not loaded yet), the second plays right away. */
function playThen(first,next){const before=(Audio_.playing[first]||[]).slice();playSound(first);
  const p=(Audio_.playing[first]||[]).find(x=>!before.includes(x));
  if(!p){playSound(next);return;}let done=false;const go=()=>{if(done)return;done=true;playSound(next);};
  (p.src||p.a).addEventListener('ended',go);if(p.a)p.a.addEventListener('error',go);}
/* the French gift song: plays your file once it's listed in SOUNDS as 'gift'; silent until then (no sounds are made in code) */
function playGiftSong(){if(SOUNDS.gift)playSound('gift');}
