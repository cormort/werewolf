// ── PWA：註冊 sw.js，整個遊戲存進瀏覽器，離線也能單人玩 ──
if ('serviceWorker' in navigator) {
  const tip = document.getElementById('pwa-tip'), sw = navigator.serviceWorker;
  const say = t => { tip.textContent = t; tip.hidden = !t; };
  const hadOld = !!sw.controller;
  // 有新版：還在開局畫面就直接換新，玩到一半不打斷，下次打開才換
  sw.addEventListener('controllerchange', () => {
    if (hadOld && S.phase === 'start' && !NET.role && !NET.busy && LLM.status === 'idle') location.reload();
  });
  sw.register('sw.js').then(reg => {
    const w = reg.installing;
    if (hadOld || !w) return;
    say('📥 正在下載離線資料（約 12 MB）…');
    w.addEventListener('statechange', () => {
      if (w.state === 'activated') say('✅ 已可離線單人遊玩');
      else if (w.state === 'redundant') say('⚠️ 離線資料沒下載完，下次連網打開會接著抓');
    });
  }).catch(() => {});
}
