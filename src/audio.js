// ── 配樂與音效引擎：多情緒動態配樂（夜／日／投票緊張）＋防休眠爆音排程＋獨立開關 ──
const SND = {
  musicOn: true,
  sfxOn: true,
  ctx: null,
  mood: 'night',
  timer: null,
  next: 0,
  step: 0,
  bar: 0,
  buses: null,
  ducked: false,
};

try {
  SND.musicOn = localStorage.getItem('ww-music') !== 'off';
  SND.sfxOn = localStorage.getItem('ww-sfx') !== 'off';
} catch (e) {}

const mtof = n => 440 * 2 ** ((n - 69) / 12);

// 4 小節和聲進行（以 D=62 為中心）
const NIGHT_CHORDS = [
  [50, 57, 62, 65, 69], // Dm9
  [46, 53, 58, 62, 65], // Bbmaj7
  [43, 50, 55, 58, 62], // Gm7
  [45, 52, 57, 61, 64], // A7
];
const NIGHT_ARP = [2, 3, 4, 3, 2, 4, 3, 1];

const DAY_CHORDS = [
  [50, 57, 62, 66, 69], // D
  [45, 52, 57, 61, 64], // A
  [47, 54, 59, 62, 66], // Bm
  [43, 50, 55, 59, 62], // G
];
const DAY_MEL = [
  [62, 66, 69, 74, 71, 69, 66, 64],
  [61, 64, 69, 73, 71, 69, 64, 61],
  [62, 66, 71, 74, 71, 69, 66, 62],
  [67, 66, 64, 62, 64, 66, 69, 66],
];

const VOTE_BASS = [38, 38, 41, 38, 36, 36, 39, 36, 34, 34, 38, 34, 33, 33, 37, 40];
const VOTE_TOP = [62, 65, 69, 65, 60, 64, 67, 64, 58, 62, 65, 62, 57, 61, 64, 69];

function createWarmIR(A, seconds = 2.6) {
  const len = Math.floor(A.sampleRate * seconds);
  const ir = A.createBuffer(2, len, A.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = (1 - i / len) ** 2.6;
      const white = Math.random() * 2 - 1;
      lp = lp * 0.72 + white * 0.28; // 低通阻尼，讓殘響溫暖不刺耳
      d[i] = lp * env;
    }
  }
  return ir;
}

function createNoiseBuffer(A) {
  const len = A.sampleRate * 1.5;
  const buf = A.createBuffer(1, len, A.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function audioInit() {
  if (!SND.musicOn && !SND.sfxOn && !(typeof ttsOn === 'function' && ttsOn())) return;
  if (SND.ctx) {
    if (SND.ctx.state === 'suspended') SND.ctx.resume().catch(() => {});
    syncAudioGains();
    if (SND.musicOn) loadTracks();
    if (typeof narrDecode === 'function') narrDecode();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const A = new AC();
  SND.ctx = A;

  const comp = A.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  comp.connect(A.destination);

  const master = A.createGain();
  master.gain.value = 0.55;
  master.connect(comp);

  const musicMaster = A.createGain();
  musicMaster.gain.value = SND.musicOn ? 1 : 0;
  musicMaster.connect(master);

  const rev = A.createConvolver();
  rev.buffer = createWarmIR(A, 2.5);
  const wet = A.createGain();
  wet.gain.value = 0.36;
  rev.connect(wet);
  wet.connect(master);

  const makeBus = (target, sendRev, initGain) => {
    const g = A.createGain();
    g.gain.value = initGain;
    g.connect(target);
    if (sendRev) g.connect(rev);
    return g;
  };

  const night = makeBus(musicMaster, true, SND.mood === 'night' ? 1 : 0);
  const day = makeBus(musicMaster, true, SND.mood === 'day' ? 1 : 0);
  const vote = makeBus(musicMaster, true, SND.mood === 'vote' ? 1 : 0);
  const fx = makeBus(master, true, SND.sfxOn ? 1 : 0);

  // 夜晚低頻氛圍鋪底（雙失諧暖濾波）
  const droneLP = A.createBiquadFilter();
  droneLP.type = 'lowpass';
  droneLP.frequency.value = 210;
  droneLP.Q.value = 1.4;
  const lfo = A.createOscillator(), lg = A.createGain();
  lfo.frequency.value = 0.08;
  lg.gain.value = 95;
  lfo.connect(lg);
  lg.connect(droneLP.frequency);
  lfo.start();
  const dg = A.createGain();
  dg.gain.value = 0.075;
  droneLP.connect(dg);
  dg.connect(night);
  [38, 38.07, 45].forEach(n => {
    const o = A.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = mtof(n);
    o.connect(droneLP);
    o.start();
  });

  SND.noise = createNoiseBuffer(A);
  SND.buses = { master, musicMaster, night, day, vote, fx };
  SND.droneGain = dg;
  // Gemini（Lyria）生成的錄音配樂各走一條匯流排；錄音本身已有空間感，不送殘響
  SND.trackBus = {};
  ['night', 'day', 'vote'].forEach(m => { SND.trackBus[m] = makeBus(musicMaster, false, m === SND.mood ? TRACK_VOL : 0); });
  if (SND.musicOn) loadTracks();
  SND.next = A.currentTime + 0.08;
  SND.step = 0;
  SND.bar = 0;
  syncAudioGains();
  if (typeof narrDecode === 'function') narrDecode();

  if (!SND.timer) SND.timer = setInterval(audioTick, 85);
}

function syncAudioGains() {
  if (!SND.ctx || !SND.buses) return;
  const t = SND.ctx.currentTime;
  SND.buses.musicMaster.gain.setTargetAtTime(SND.musicOn ? (SND.ducked ? 0.4 : 1) : 0, t, 0.12);
  SND.buses.fx.gain.setTargetAtTime(SND.sfxOn ? 1 : 0, t, 0.05);
}

function setMusicMood(mood) {
  if (!mood || mood === SND.mood) return;
  SND.mood = mood;
  if (!SND.ctx || !SND.buses) return;
  const t = SND.ctx.currentTime;
  SND.buses.night.gain.setTargetAtTime(mood === 'night' ? 1 : 0, t, 0.75);
  SND.buses.day.gain.setTargetAtTime(mood === 'day' ? 1 : 0, t, 0.75);
  SND.buses.vote.gain.setTargetAtTime(mood === 'vote' ? 1 : 0, t, 0.45);
  Object.entries(SND.trackBus || {}).forEach(([m, g]) => g.gain.setTargetAtTime(m === mood ? TRACK_VOL : 0, t, m === 'vote' ? 0.45 : 0.75));
}

// ── 錄音配樂：audio/{night,day,vote}.mp3（Gemini 創作音樂生成）──
// 用 <audio> 串流（解碼成 AudioBuffer 三首要 ~190MB 記憶體），經 Web Audio 匯流排做淡入淡出。
// 每個情境兩個元素輪流播，結尾與下一輪開頭交疊 TRACK_XFADE 秒；載入前或失敗時該情境繼續播合成配樂。
const TRACK_VOL = 0.5;   // 錄音配樂相對音量（已統一為 -16 LUFS），覺得太大聲就調這裡
const TRACK_XFADE = 4;   // 每輪結尾與下一輪開頭交疊的秒數
function loadTracks() {
  if (SND.tr || !SND.ctx || !SND.trackBus) return;
  SND.tr = {};
  ['night', 'day', 'vote'].forEach(m => {
    const t = { els: [], gains: [], cur: 0, on: false, failed: false, pauseAt: 0 };
    for (let k = 0; k < 2; k++) {
      const el = new Audio(`audio/${m}.mp3`);
      el.preload = m === SND.mood ? 'auto' : 'metadata';
      el.addEventListener('error', () => { t.failed = true; t.on = false; });
      const g = SND.ctx.createGain();
      g.gain.value = k === 0 ? 1 : 0;
      SND.ctx.createMediaElementSource(el).connect(g);
      g.connect(SND.trackBus[m]);
      t.els.push(el);
      t.gains.push(g);
    }
    SND.tr[m] = t;
  });
}
// iOS Safari 只讓在使用者手勢中播過的元素之後自由播放：第一次點擊時每個元素播一下就停（經 gain 0 不會出聲）
function primeTracks() {
  if (!SND.tr) return;
  let allPrimed = true;
  Object.values(SND.tr).forEach(t => t.els.forEach(el => {
    if (el._primed) return;
    allPrimed = false;
    if (el._priming) return; // 這個手勢已經在試，等結果再決定要不要重試
    el._priming = true;
    const p = el.play();
    if (!p) { el._primed = true; el._priming = false; return; }
    p.then(() => {
      el._primed = true;
      el._priming = false;
      if (!(t.on && t.els[t.cur] === el)) el.pause();
    }).catch(() => { el._priming = false; });
  }));
  SND.primed = allPrimed;
}
// 目前情境的錄音是否真的在出聲（還在緩衝就讓合成配樂頂著）
function trackLive(m) {
  const t = SND.tr && SND.tr[m];
  if (!t || !t.on || t.failed) return false;
  const el = t.els[t.cur];
  return !el.paused && el.currentTime > 0.05;
}
function ramp(g, to, secs) {
  const now = SND.ctx.currentTime;
  g.gain.cancelScheduledValues(now);
  g.gain.setValueAtTime(g.gain.value, now);
  g.gain.linearRampToValueAtTime(to, now + secs);
}
function pumpTracks() {
  if (!SND.tr) return;
  const now = SND.ctx.currentTime;
  Object.entries(SND.tr).forEach(([m, t]) => {
    const active = SND.musicOn && m === SND.mood && !t.failed;
    const el = t.els[t.cur];
    if (active && !t.on) {
      t.on = true;
      t.pauseAt = 0;
      el.play().catch(() => { t.on = false; });
    } else if (!active && t.on) {
      t.on = false;
      t.pauseAt = now + 2;   // 等匯流排淡出再暫停，回來時接著播
    }
    if (!t.on && t.pauseAt && now >= t.pauseAt) {
      t.els.forEach(e => e.pause());
      t.pauseAt = 0;
    }
    // 快播完：另一個元素從頭淡入、這個淡出
    if (t.on && el.duration > TRACK_XFADE * 3 && (el.ended || el.duration - el.currentTime <= TRACK_XFADE)) {
      const o = 1 - t.cur, next = t.els[o];
      next.currentTime = 0;
      next.play().catch(() => {});
      ramp(t.gains[o], 1, TRACK_XFADE);
      ramp(t.gains[t.cur], 0, TRACK_XFADE);
      setTimeout(() => { if (t.els[t.cur] !== el) el.pause(); }, TRACK_XFADE * 1000 + 300);
      t.cur = o;
    }
  });
  // 夜晚錄音在播時關掉合成低音嗡鳴
  const droneTo = trackLive('night') ? 0 : 0.075;
  if (SND.droneGain && SND.droneTo !== droneTo) {
    SND.droneTo = droneTo;
    SND.droneGain.gain.setTargetAtTime(droneTo, now, 1.2);
  }
}

function pluck(freq, t, bus, { type = 'triangle', vol = 0.1, dur = 0.7, cutoff = 2200, attack = 0.01 } = {}) {
  const A = SND.ctx;
  const o = A.createOscillator();
  const f = A.createBiquadFilter();
  const g = A.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  f.type = 'lowpass';
  f.frequency.setValueAtTime(cutoff, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(260, cutoff * 0.25), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
  o.connect(f);
  f.connect(g);
  g.connect(bus);
  o.start(t);
  o.stop(t + dur + 0.04);
  return o;
}

function softPerc(t, bus, vol = 0.08, freq = 950) {
  const A = SND.ctx;
  const src = A.createBufferSource();
  src.buffer = SND.noise;
  const bp = A.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = 3.2;
  const g = A.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + 0.055);
  src.connect(bp);
  bp.connect(g);
  g.connect(bus);
  src.start(t);
  src.stop(t + 0.07);
}

function audioTick() {
  const A = SND.ctx;
  if (!A || !SND.buses || A.state !== 'running') return;
  pumpTracks();
  if (!SND.musicOn) return;
  // 結算，或目前情境的錄音配樂已在播：不排合成音符
  if (SND.mood === 'end' || trackLive(SND.mood)) { SND.next = A.currentTime + 0.2; return; }

  // 防分頁休眠回來一次補播幾十顆音造成爆音
  if (A.currentTime - SND.next > 0.45) {
    SND.next = A.currentTime + 0.08;
  }

  while (SND.next < A.currentTime + 0.28) {
    const t = SND.next;
    const step = SND.step % 8;
    const bar = Math.floor(SND.step / 8) % 4;

    if (SND.mood === 'night') {
      const ch = NIGHT_CHORDS[bar];
      const note = ch[NIGHT_ARP[step]];
      pluck(mtof(note), t, SND.buses.night, { type: 'triangle', vol: 0.075, dur: 1.35, cutoff: 1400 });
      if (step === 0) {
        pluck(mtof(ch[0]), t, SND.buses.night, { type: 'sine', vol: 0.13, dur: 2.8, cutoff: 700, attack: 0.06 });
        pluck(mtof(ch[2] + 12), t + 0.18, SND.buses.night, { type: 'sine', vol: 0.032, dur: 2.2, cutoff: 1800, attack: 0.08 });
      }
      if (step === 5 && Math.random() < 0.35) {
        // 極微弱的夜蟲遠鳴
        pluck(4150 + Math.random() * 250, t, SND.buses.night, { type: 'sine', vol: 0.008, dur: 0.18, cutoff: 5000 });
      }
      SND.next += 0.44;
    } else if (SND.mood === 'day') {
      const ch = DAY_CHORDS[bar];
      const mel = DAY_MEL[bar][step];
      pluck(mtof(mel), t, SND.buses.day, { type: 'triangle', vol: 0.095, dur: 0.55, cutoff: 2600 });
      if (step % 4 === 0) {
        pluck(mtof(ch[0]), t, SND.buses.day, { type: 'sine', vol: 0.13, dur: 1.05, cutoff: 900 });
      }
      if (step === 2 || step === 6) {
        pluck(mtof(ch[2]), t, SND.buses.day, { type: 'triangle', vol: 0.045, dur: 0.42, cutoff: 1700 });
      }
      SND.next += 0.30;
    } else if (SND.mood === 'vote') {
      const idx = SND.step % 16;
      pluck(mtof(VOTE_BASS[idx]), t, SND.buses.vote, { type: 'sawtooth', vol: 0.075, dur: 0.24, cutoff: 540 });
      if (idx % 2 === 0) {
        pluck(mtof(VOTE_TOP[idx]), t, SND.buses.vote, { type: 'triangle', vol: 0.065, dur: 0.42, cutoff: 1650 });
        softPerc(t, SND.buses.vote, idx % 4 === 0 ? 0.075 : 0.038, idx % 4 === 0 ? 780 : 1450);
      }
      SND.next += 0.24;
    }
    SND.step++;
  }
}

function sfx(kind, pitch = 1) {
  if (!SND.sfxOn) return;
  if (!SND.ctx) audioInit();
  const A = SND.ctx;
  if (!A || !SND.buses) return;
  if (A.state === 'suspended') A.resume().catch(() => {});
  const t = A.currentTime + 0.015;
  const F = SND.buses.fx;

  if (kind === 'howl') {
    [1, 1.498].forEach((m, j) => {
      const o = A.createOscillator(), g = A.createGain();
      const v = A.createOscillator(), vg = A.createGain();
      const lp = A.createBiquadFilter();
      o.type = j ? 'triangle' : 'sine';
      lp.type = 'lowpass';
      lp.frequency.value = 1200;
      v.frequency.value = 5.6;
      vg.gain.value = 8 * m;
      v.connect(vg);
      vg.connect(o.frequency);
      o.frequency.setValueAtTime(240 * m, t);
      o.frequency.linearRampToValueAtTime(540 * m, t + 0.55);
      o.frequency.linearRampToValueAtTime(505 * m, t + 1.55);
      o.frequency.linearRampToValueAtTime(280 * m, t + 2.25);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(j ? 0.055 : 0.16, t + 0.42);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 2.35);
      o.connect(lp); lp.connect(g); g.connect(F);
      o.start(t); v.start(t); o.stop(t + 2.4); v.stop(t + 2.4);
    });
  } else if (kind === 'owl') {
    [0, 0.44].forEach((d, idx) => {
      const o = pluck(idx ? 410 : 445, t + d, F, { type: 'sine', vol: 0.11, dur: 0.4, cutoff: 950, attack: 0.04 });
      o.frequency.linearRampToValueAtTime(idx ? 345 : 385, t + d + 0.36);
    });
  } else if (kind === 'dawn') {
    [62, 66, 69, 74, 78, 81].forEach((n, j) =>
      pluck(mtof(n), t + j * 0.10, F, { type: 'triangle', vol: 0.10, dur: 1.5, cutoff: 2800 })
    );
  } else if (kind === 'bell') {
    [1, 2.0, 2.76, 5.4].forEach((m, j) =>
      pluck(196 * m, t, F, { type: 'sine', vol: 0.16 / (j + 1), dur: 3.1 / (j * 0.45 + 1), cutoff: 3400, attack: 0.005 })
    );
  } else if (kind === 'drum') {
    const o = pluck(118, t, F, { type: 'sine', vol: 0.42, dur: 0.42, cutoff: 450, attack: 0.004 });
    o.frequency.exponentialRampToValueAtTime(42, t + 0.36);
    softPerc(t, F, 0.12, 620);
  } else if (kind === 'pk') {
    [57, 60, 64, 69].forEach((n, j) =>
      pluck(mtof(n), t + j * 0.07, F, { type: 'sawtooth', vol: 0.08, dur: 0.85, cutoff: 1400 })
    );
  } else if (kind === 'gunshot') {
    // 獵人開槍音效：爆裂白噪 + 低頻重擊
    const src = A.createBufferSource();
    src.buffer = SND.noise;
    const lp = A.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(4200, t);
    lp.frequency.exponentialRampToValueAtTime(240, t + 0.38);
    const g = A.createGain();
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    src.connect(lp); lp.connect(g); g.connect(F);
    src.start(t); src.stop(t + 0.45);
    const sub = pluck(145, t, F, { type: 'sine', vol: 0.48, dur: 0.32, cutoff: 360, attack: 0.002 });
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.28);
  } else if (kind === 'seer') {
    [74, 78, 81, 86, 90, 93].forEach((n, j) =>
      pluck(mtof(n), t + j * 0.06, F, { type: 'sine', vol: 0.075, dur: 0.85, cutoff: 4200 })
    );
  } else if (kind === 'potion') {
    for (let j = 0; j < 7; j++) {
      const f0 = 280 + Math.random() * 320;
      const o = pluck(f0, t + j * 0.075, F, { type: 'sine', vol: 0.095, dur: 0.13, cutoff: 2400 });
      o.frequency.exponentialRampToValueAtTime(f0 * 2.1, t + j * 0.075 + 0.1);
    }
  } else if (kind === 'talk') {
    for (let j = 0; j < 3; j++) {
      pluck((290 + Math.random() * 140) * pitch, t + j * 0.095, F, { type: 'triangle', vol: 0.055, dur: 0.11, cutoff: 1600 });
    }
  } else if (kind === 'good') {
    [62, 66, 69, 74, 78, 81, 86].forEach((n, j) =>
      pluck(mtof(n), t + j * 0.10, F, { type: 'triangle', vol: 0.14, dur: 1.4, cutoff: 3400 })
    );
  } else if (kind === 'wolf') {
    [38, 41, 44, 50, 53].forEach((n, j) =>
      pluck(mtof(n), t + j * 0.06, F, { type: 'sawtooth', vol: 0.065, dur: 2.6, cutoff: 900, attack: 0.05 })
    );
  } else if (kind === 'click') {
    pluck(660, t, F, { type: 'triangle', vol: 0.04, dur: 0.05, cutoff: 1800, attack: 0.002 });
  }
}

// 首次互動喚醒 Web Audio 後自動移除監聽
function unlockAudio() {
  audioInit();
  primeTracks();
  if (SND.ctx && SND.ctx.state === 'running') {
    removeEventListener('pointerdown', unlockAudio);
    removeEventListener('keydown', unlockAudio);
  }
}
addEventListener('pointerdown', unlockAudio);
addEventListener('keydown', unlockAudio);

// 系統音訊中斷（例如 iOS 通話）後 AudioContext 可能再次 suspended；保留輕量監聽，下次互動時恢復並重試未成功的 priming
function keepAudioAlive() {
  if (SND.ctx && SND.ctx.state !== 'running') SND.ctx.resume().catch(() => {});
  if (SND.tr && !SND.primed) primeTracks();
}
addEventListener('pointerdown', keepAudioAlive);
addEventListener('keydown', keepAudioAlive);

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b && b.id !== 'btn-music' && b.id !== 'btn-sfx') sfx('click');
});

function bindAudioControls() {
  const mBtn = document.getElementById('btn-music');
  const sBtn = document.getElementById('btn-sfx');
  const updateBtns = () => {
    if (mBtn) {
      mBtn.textContent = SND.musicOn ? '🎵 配樂：開' : '🎵 配樂：關';
      mBtn.setAttribute('aria-pressed', String(SND.musicOn));
      mBtn.classList.toggle('off', !SND.musicOn);
    }
    if (sBtn) {
      sBtn.textContent = SND.sfxOn ? '🔊 音效：開' : '🔇 音效：關';
      sBtn.setAttribute('aria-pressed', String(SND.sfxOn));
      sBtn.classList.toggle('off', !SND.sfxOn);
    }
  };
  updateBtns();
  if (mBtn) mBtn.onclick = () => {
    SND.musicOn = !SND.musicOn;
    try { localStorage.setItem('ww-music', SND.musicOn ? 'on' : 'off'); } catch (e) {}
    if (SND.musicOn) { audioInit(); primeTracks(); }
    syncAudioGains();
    updateBtns();
  };
  if (sBtn) sBtn.onclick = () => {
    SND.sfxOn = !SND.sfxOn;
    try { localStorage.setItem('ww-sfx', SND.sfxOn ? 'on' : 'off'); } catch (e) {}
    if (SND.sfxOn) { audioInit(); sfx('click'); }
    syncAudioGains();
    updateBtns();
  };
}
