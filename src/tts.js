// ── 語音（TTS）：瀏覽器內建 Web Speech API 念電腦玩家發言與旁白 ──
// 不需音檔、WebLLM 即時台詞也念得出來；聲音取決於系統裝的中文語音（優先 zh-TW）
const TTS = { on: true, voices: [], ok: 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined' };
try { TTS.on = localStorage.getItem('ww-tts') !== 'off'; } catch (e) {}

function ttsLoadVoices() {
  if (!TTS.ok) return;
  const all = speechSynthesis.getVoices();
  const tw = all.filter(v => /zh[-_]TW/i.test(v.lang));
  TTS.voices = tw.length ? tw : all.filter(v => /^zh/i.test(v.lang));
}
if (TTS.ok) {
  ttsLoadVoices();
  speechSynthesis.addEventListener('voiceschanged', ttsLoadVoices);
}

// 依角色挑 macOS 的台灣中文語音（旁白：美佳）；找不到就依座位輪流用系統有的中文語音
const TTS_PREF = ['美佳', 'Eddy', 'Flo', 'Grandpa', 'Sandy', 'Rocko', 'Shelley', 'Reed', 'Grandpa'];
function ttsVoice(pid) {
  const i = pid == null ? 0 : pid;
  return TTS.voices.find(v => v.name.startsWith(TTS_PREF[i])) || TTS.voices[i % TTS.voices.length];
}

const ttsOn = () => TTS.ok && TTS.on;
const ttsClean = s => String(s)
  .replace(/[\p{Extended_Pictographic}️‍]/gu, '')
  .replace(/─+/g, '')
  .replace(/[·・]/g, '，')
  .replace(/[【】]/g, ' ')
  .trim();

// 個性決定語速；旁白（pid == null）穩一點；「語速：快」整體加快
function ttsRate(pid) {
  const trait = pid == null ? 'narrator' : (CHARS[pid] && CHARS[pid].trait);
  const base = { elder: 0.9, bold: 1.12, witty: 1.08, sharp: 1.06, narrator: 0.95 }[trait] || 1;
  return base * (fastPace ? 1.3 : 1);
}
// 估計念完要多久（中文約每字 0.21 秒），讓下一句與氣泡等語音念完；ponytail: 字數估算，語音實際快慢依系統而異
function ttsMs(text, pid) {
  if (!ttsOn()) return 0;
  return ttsClean(text).length * 210 / ttsRate(pid) + 350;
}

// 念的時候把配樂壓低
function ttsDuck(on) {
  if (!SND.ctx || !SND.buses || !SND.musicOn) return;
  SND.buses.musicMaster.gain.setTargetAtTime(on ? 0.4 : 1, SND.ctx.currentTime, 0.25);
}

function ttsSay(pid, text) {
  if (!ttsOn()) return;
  const clean = ttsClean(text);
  if (!clean) return;
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = 'zh-TW';
  const v = ttsVoice(pid);
  if (v) u.voice = v;
  // 角色音高（CHARS.pitch 0.78–1.28），讓同一個系統語音也聽得出是誰
  const p = pid == null ? 1 : ((CHARS[pid] && CHARS[pid].pitch) || 1);
  u.pitch = Math.min(2, Math.max(0.3, 1 + (p - 1) * 0.8));
  u.rate = ttsRate(pid);
  u.onstart = () => ttsDuck(true);
  u.onend = u.onerror = () => { if (!speechSynthesis.pending) ttsDuck(false); };
  speechSynthesis.speak(u);
}

function ttsStop() {
  if (!TTS.ok) return;
  speechSynthesis.cancel();
  ttsDuck(false);
}

// iOS Safari 要在使用者手勢裡先念過一次才會放行
addEventListener('pointerdown', () => {
  if (!TTS.ok) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  speechSynthesis.speak(u);
}, { once: true });

const ttsBtn = document.getElementById('btn-tts');
const ttsLabel = () => {
  if (!ttsBtn) return;
  ttsBtn.hidden = !TTS.ok;
  ttsBtn.textContent = TTS.on ? '🗣️ 語音：開' : '🗣️ 語音：關';
  ttsBtn.setAttribute('aria-pressed', String(TTS.on));
  ttsBtn.classList.toggle('off', !TTS.on);
};
ttsLabel();
if (ttsBtn) ttsBtn.onclick = () => {
  TTS.on = !TTS.on;
  try { localStorage.setItem('ww-tts', TTS.on ? 'on' : 'off'); } catch (e) {}
  if (!TTS.on) ttsStop();
  ttsLabel();
};
