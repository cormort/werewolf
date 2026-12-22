// ── PWA：註冊 sw.js，整個遊戲存進瀏覽器，離線也能單人玩 ──
if ('serviceWorker' in navigator) {
  const tip = document.getElementById('pwa-tip'), sw = navigator.serviceWorker;
  const say = t => { tip.textContent = t; tip.hidden = !t; };
  const hadOld = !!sw.controller;
  // 有新版（已下載好）：跳提醒讓玩家決定；玩到一半或在連線房間裡先不吵，等結束再跳。按「稍後」則下次打開自動是新版
  const box = document.getElementById('pwa-update');
  let timer = 0;
  document.getElementById('pwa-now').onclick = () => location.reload();
  document.getElementById('pwa-later').onclick = () => { clearInterval(timer); box.hidden = true; };
  sw.addEventListener('controllerchange', () => {
    if (!hadOld) return;
    const show = () => { box.hidden = !['start', 'end'].includes(S.phase) || !!NET.role || NET.busy; };
    clearInterval(timer);
    timer = setInterval(show, 1000);
    show();
  });
  sw.register('sw.js').then(reg => {
    // 主畫面 App 常駐背景不會重新載入，切回來時主動問一次有沒有新版
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    const w = reg.installing;
    if (hadOld || !w) return;
    say('📥 正在下載離線資料（約 12 MB）…');
    w.addEventListener('statechange', () => {
      if (w.state === 'activated') say('✅ 已可離線單人遊玩');
      else if (w.state === 'redundant') say('⚠️ 離線資料沒下載完，下次連網打開會接著抓');
    });
  }).catch(() => {});
}
