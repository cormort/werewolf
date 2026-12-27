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
  const bufCopy = NARR.raw.slice(0);
  SND.ctx.decodeAudioData(bufCopy).then(buf => {
    NARR.buf = buf;
    NARR.raw = null;
    NARR.decoding = false;
    removeEventListener('pointerdown', narrDecode);
  }).catch(() => { NARR.decoding = false; });
}
// 隨機姓名的句子每個名字一個小檔（audio/names/10.mp3 起，順序＝CHARS 的 alt 由上而下），只載入這局抽到的，換局就丟掉
const ALT_NAMES = CHARS.flatMap(c => c.alt), altNo = id => { const n = +String(id).match(/\d*$/)[0]; return n >= 10 ? n : 0; };
NARR.names = {};
function narrNames() {
  if (!NARR.clips || !SND.ctx || !S.ps) return;
  const need = S.ps.map(p => 10 + ALT_NAMES.indexOf(p.name)).filter(n => n >= 10 && NARR.clips[`dead${n}`]);
  Object.keys(NARR.names).forEach(n => { if (!need.includes(+n)) delete NARR.names[n]; });
  need.filter(n => !(n in NARR.names)).forEach(n => {
    NARR.names[n] = null; // 載入中
    fetch(`audio/names/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => SND.ctx.decodeAudioData(b))
      .then(buf => { if (n in NARR.names) NARR.names[n] = buf; }).catch(() => { delete NARR.names[n]; });
  });
}
const narrBuf = id => (altNo(id) ? NARR.names[altNo(id)] : NARR.buf);
addEventListener('pointerdown', narrDecode);   // audio.js 的解鎖先跑，這時 SND.ctx 已建立
// 旁白文字 → 句子 id；名字依 CHARS 座位編號
function narrIds(text) {
  if (!NARR.clips) return null;
  const alt = name => (ALT_NAMES.includes(name) ? 10 + ALT_NAMES.indexOf(name) : -1);
  const idx = name => (name === '阿遠' ? 9 : CHARS.some(c => c.name === name) ? CHARS.findIndex(c => c.name === name) : alt(name)); // 阿遠是後來才補錄的第 9 號
  const t = String(text);
  let m, ids = null;
  if ((m = t.match(/第 (\d+) 夜 · 天黑請閉眼/))) ids = [`night${m[1]}`];
  else if ((m = t.match(/第 (\d+) 天 · 天亮了/))) ids = [`day${m[1]}`];
  else if ((m = t.match(/^(\S+) 昨晚倒下了/))) ids = [`dead${idx(m[1])}`];
  else if ((m = t.match(/^(\S+) 被投票放逐/))) ids = [`out${idx(m[1])}`];
  else if ((m = t.match(/獵人 (\S+) 開槍帶走了 (\S+?)！/))) ids = [`shoot${idx(m[1])}`, `took${idx(m[2])}`];
  else if ((m = t.match(/獵人 (\S+) 選擇不開槍/))) ids = [`nofire${idx(m[1])}`];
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
  const ids = narrIds(text);
  return ids && ids.every(narrBuf) ? ids : null;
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
    src.buffer = narrBuf(id);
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
  if (ttsOn()) narrNames();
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
