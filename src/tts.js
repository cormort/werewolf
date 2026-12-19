// ── 旁白語音：只放預先錄好的 audio/narrator.mp3（FireRedTTS3 生成，tools/narrator_tts.ipynb）──
// 角色發言不念（瀏覽器內建語音太假）；沒有對應錄音的旁白句子也不念
const TTS = { on: true };
try { TTS.on = localStorage.getItem('ww-tts') !== 'off'; } catch (e) {}
const ttsOn = () => TTS.on;

// ── 旁白錄音：audio/narrator.mp3（FireRedTTS3 生成，tools/narrator_tts.ipynb）──
// 所有旁白句子接成一個檔，narrator.json 記每句的 [起點秒, 長度秒]
const NARR = { clips: null, raw: null, buf: null, srcs: [] };
Promise.all([
  fetch('audio/narrator.json').then(r => r.ok ? r.json() : Promise.reject()),
  fetch('audio/narrator.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject()),
]).then(([j, b]) => { NARR.clips = j.clips; NARR.raw = b; narrDecode(); }).catch(() => {});
function narrDecode() {
  if (!NARR.raw || !SND.ctx || NARR.decoding) return;
  NARR.decoding = true;
  SND.ctx.decodeAudioData(NARR.raw).then(buf => {
    NARR.buf = buf;
    NARR.raw = null;
    removeEventListener('pointerdown', narrDecode);
  }).catch(() => { NARR.decoding = false; });
}
addEventListener('pointerdown', narrDecode);   // audio.js 的解鎖先跑，這時 SND.ctx 已建立
// 旁白文字 → 句子 id；名字依 CHARS 座位編號
function narrIds(text) {
  if (!NARR.clips) return null;
  const idx = name => (name === '阿遠' ? 9 : CHARS.findIndex(c => c.name === name)); // 9 = 多人連線時 0 號位的阿遠
  const t = String(text);
  let m, ids = null;
  if ((m = t.match(/第 (\d+) 夜 · 天黑請閉眼/))) ids = [`night${m[1]}`];
  else if ((m = t.match(/第 (\d+) 天 · 天亮了/))) ids = [`day${m[1]}`];
  else if ((m = t.match(/^(\S+) 昨晚倒下了/))) ids = [`dead${idx(m[1])}`];
  else if ((m = t.match(/^(\S+) 被投票放逐/))) ids = [`out${idx(m[1])}`];
  else if ((m = t.match(/獵人 (\S+) 開槍帶走了 (\S+?)！/))) ids = [`shoot${idx(m[1])}`, `took${idx(m[2])}`];
  else if ((m = t.match(/你開槍帶走了 (\S+?)！/))) ids = ['shoot0', `took${idx(m[1])}`];
  else if ((m = t.match(/獵人 (\S+) 選擇不開槍/))) ids = [`nofire${idx(m[1])}`];
  else if (t.includes('你選擇不開槍')) ids = ['nofire0'];
  else if ((m = t.match(/騎士 (\S+) 決鬥 (\S+?)：\S+ 是(狼人|好人)/))) ids = [`duel${idx(m[1])}`, `duel${m[3] === '狼人' ? 'wolf' : 'good'}${idx(m[2])}`];
  else if (t.includes('平安夜')) ids = ['peace'];
  else if (t.includes('二次平票')) ids = ['pk2'];
  else if (t.includes('進入平票 PK')) ids = ['pk'];
  else if (t.includes('全員棄票')) ids = ['abstain'];
  else if (t.includes('狼人陣營勝利')) ids = ['win_wolf'];
  else if (t.includes('好人陣營勝利')) ids = ['win_good'];
  return ids && ids.every(id => NARR.clips[id]) ? ids : null;
}
// 播出需要音檔已解碼完成
function narrClips(text) {
  return NARR.buf ? narrIds(text) : null;
}
function narrPlay(ids) {
  if (!SND.ctx) audioInit();
  const A = SND.ctx;
  if (!A || !SND.buses) return;
  if (A.state === 'suspended') A.resume().catch(() => {});
  let when = A.currentTime + 0.03;
  ids.forEach(id => {
    const [off, dur] = NARR.clips[id];
    const src = A.createBufferSource();
    src.buffer = NARR.buf;
    src.connect(SND.buses.master);
    src.start(when, off, dur);
    NARR.srcs.push(src);
    src.onended = () => { NARR.srcs = NARR.srcs.filter(x => x !== src); if (!NARR.srcs.length) ttsDuck(false); };
    when += dur + 0.08;
  });
  ttsDuck(true);
}

// 念的時候把配樂壓低
function ttsDuck(on) {
  SND.ducked = !!on;
  if (!SND.ctx || !SND.buses || !SND.musicOn) return;
  SND.buses.musicMaster.gain.setTargetAtTime(on ? 0.4 : 1, SND.ctx.currentTime, 0.25);
}

// 旁白要念多久（毫秒），讓後面的事件等它念完；沒錄音的句子是 0
// 用句子表算長度，音檔還在解碼也要先預留時間，免得解碼完成後突然有聲、跟後面的事件重疊
function ttsMs(text) {
  const clips = ttsOn() && narrIds(text);
  return clips ? clips.reduce((t, c) => t + NARR.clips[c][1] * 1000, 0) + 300 : 0;
}

function ttsSay(text) {
  const clips = ttsOn() && narrClips(text);
  if (clips) narrPlay(clips);
}

function ttsStop() {
  NARR.srcs.forEach(s => { try { s.stop(); } catch (e) {} });
  NARR.srcs = [];
  ttsDuck(false);
}

const ttsBtn = document.getElementById('btn-tts');
const ttsLabel = () => {
  if (!ttsBtn) return;
  ttsBtn.textContent = TTS.on ? '🗣️ 旁白：開' : '🗣️ 旁白：關';
  ttsBtn.setAttribute('aria-pressed', String(TTS.on));
  ttsBtn.classList.toggle('off', !TTS.on);
};
ttsLabel();
if (ttsBtn) ttsBtn.onclick = () => {
  TTS.on = !TTS.on;
  try { localStorage.setItem('ww-tts', TTS.on ? 'on' : 'off'); } catch (e) {}
  if (TTS.on) { audioInit(); narrDecode(); }
  else ttsStop();
  ttsLabel();
};
