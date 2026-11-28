/* Litter Legends — sound. Loads short effects into the Web Audio API and plays them exactly as delivered.
   Add a sound: drop the file in /sounds and list it in SOUNDS. (Optional per-sound 'wobble' adds random pitch; off by default.) */
const SOUNDS={
  purr:{file:'sounds/not_ready.wav',vol:.6},      // clicked Advance, cat wasn't ready and stays on its stage (little purr)
  up:{file:'sounds/advance_up.wav',vol:.6},        // cat moves to the next stage
  back:{file:'sounds/advance_back.mp3',vol:.6},     // cat slips back a stage
  graduate:{file:'sounds/graduate.mp3',vol:.6},    // graduation ceremony (starts with the celebration, ~3.2s)
  levelup:{file:'sounds/graduate.mp3',vol:.6},     // level up (same as graduation for now)
  flush:{file:'sounds/toilet_flush.wav',vol:.6},   // a new stall opens (plays together with levelup)
  talk:{file:'sounds/client_talk.mp3',vol:.6},      // a client in line starts talking (one phone buzz)
  treat:{file:'sounds/give_treat.wav',vol:.6},     // giving a treat (file used exactly as delivered)
  // poof:{file:'sounds/poof.wav',vol:.6},         // a cat is expelled (waiting for the file)
  notreats:{file:'sounds/no_treats.wav',vol:.6},   // clicked Give treat with no treats and not enough coins
  coins:{file:'sounds/client_coins.wav',vol:.6},   // an owner agrees to pay more
  bank:{file:'sounds/client_coins.wav',vol:.6},    // coins land in your bank (graduation pay, reunion gifts)
  reunite:{file:'sounds/graduate.mp3',vol:.6},     // twins reunited (same as graduation until it gets its own file)
  gifttreat:{file:'sounds/client_treat.wav',vol:.6}, // an owner donates treats ("here you go")
  // gift:{file:'sounds/french_gift.mp3',vol:.6},  // little song when you accept a French grand gift (until then a built-in jingle plays)
};
/* background music: the composer's WAV exactly as delivered (8 bars at 90 BPM + its natural tail).
   It loops by starting a fresh copy every `loopSamples` (exactly 8 bars), while the previous copy's tail
   is still ringing, so the ring-out overlaps the next downbeat like a continuous performance. Nothing is cut or mixed. */
const MUSIC={file:'music/main_theme.wav',loopSamples:940800,vol:.45};
const AUDIO_KEY='litter-legends-audio';
const Audio_={ctx:null,buffers:{},music:null,musicGain:null,settings:{muted:false,sfx:.8,music:.5}};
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
  Audio_.musicGain=Audio_.ctx.createGain();Audio_.musicGain.connect(Audio_.ctx.destination);syncMusicVolume();
  fetch(MUSIC.file).then(r=>r.arrayBuffer()).then(b=>Audio_.ctx.decodeAudioData(b)).then(startMusic).catch(()=>{});
}
function startMusic(buf){
  const ctx=Audio_.ctx,period=MUSIC.loopSamples/buf.sampleRate;let next=ctx.currentTime+.05;
  const pump=()=>{while(next<ctx.currentTime+1.5){const src=ctx.createBufferSource();src.buffer=buf;src.connect(Audio_.musicGain);src.start(next);next+=period;}};
  pump();Audio_.music={buffer:buf,period,timer:setInterval(pump,250)};
}
function syncMusicVolume(){if(!Audio_.musicGain)return;const s=Audio_.settings;
  Audio_.musicGain.gain.setTargetAtTime(s.muted?0:MUSIC.vol*s.music,Audio_.ctx.currentTime,.05);}
/* the game pauses when the tab is hidden, so the music does too */
document.addEventListener('visibilitychange',()=>{const c=Audio_.ctx;if(!c)return;document.hidden?c.suspend():c.resume();});
function playSound(name){
  const s=SOUNDS[name];if(!s||Audio_.settings.muted)return;
  const vol=s.vol*Audio_.settings.sfx;if(vol<=0)return;
  const ctx=Audio_.ctx,buf=Audio_.buffers[name];
  if(ctx&&buf){if(ctx.state==='suspended')ctx.resume();
    const src=ctx.createBufferSource(),g=ctx.createGain();
    src.buffer=buf;src.playbackRate.value=1+(Math.random()*2-1)*(s.wobble||0);g.gain.value=vol;
    src.connect(g).connect(ctx.destination);src.start();return;}
  {try{ // engine not ready yet (first press) or file couldn't be decoded
    const a=new Audio(s.file);a.volume=Math.min(1,vol);a.play().catch(()=>{});}catch(e){}}
}
function setMuted(m){Audio_.settings.muted=m;saveAudio();syncMusicVolume();}
function setVolume(kind,v){Audio_.settings[kind]=v;saveAudio();syncMusicVolume();}

addEventListener('pointerdown',startAudio,{once:true,capture:true});
addEventListener('keydown',startAudio,{once:true,capture:true});

/* placeholder for the French gift song: a soft bell jingle built in code. Replaced by SOUNDS.gift once that file exists */
function playGiftSong(){if(SOUNDS.gift){playSound('gift');return;}const ctx=Audio_.ctx;if(!ctx||Audio_.settings.muted)return;
  const v=.18*Audio_.settings.sfx,t0=ctx.currentTime+.02,notes=[[523.25,0],[659.25,.16],[783.99,.32],[1046.5,.48],[987.77,.72],[1046.5,.88],[1318.5,1.04]];
  for(const[f,at]of notes){for(const[mult,g]of[[1,1],[2,.25],[3.01,.08]]){const o=ctx.createOscillator(),gn=ctx.createGain();o.type='sine';o.frequency.value=f*mult;
    gn.gain.setValueAtTime(0,t0+at);gn.gain.linearRampToValueAtTime(v*g,t0+at+.01);gn.gain.exponentialRampToValueAtTime(.0001,t0+at+.9);
    o.connect(gn).connect(ctx.destination);o.start(t0+at);o.stop(t0+at+1);}}}
