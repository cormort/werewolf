// 離線快取。由 src/build.py 填入檔案清單後輸出成根目錄的 sw.js，請改 src/sw.js 再重新組裝。
const FILES = /*FILES*/{};   // 站內路徑 → 內容雜湊；檔案一改雜湊就變，更新時只重抓有變的
const LIBS = /*LIBS*/[];     // 3D 函式庫（CDN 網址含版本號，內容不會變）
// 同網域（github.io）還有別的網站，只能動自己的 werewolf-* 快取
const CACHE = 'werewolf-files', FONTS = 'werewolf-fonts';
const keyOf = path => new URL(`${path}?v=${FILES[path]}`, registration.scope).href;
const KEYS = [...Object.keys(FILES).map(keyOf), ...LIBS];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  // 抓到一個存一個：中途斷線，下次從缺的接著抓
  await Promise.all(KEYS.map(async k => { if (!await c.match(k)) await c.add(k); }));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all((await c.keys()).filter(r => !KEYS.includes(r.url)).map(r => c.delete(r)));
})()));

// <audio> 會要求片段（Range），Safari 一定要收到 206 才肯播
async function ranged(req, res) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m || (!m[1] && !m[2])) return res;
  const blob = await res.blob(), size = blob.size;
  const from = m[1] ? +m[1] : Math.max(0, size - m[2]);
  const to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(blob.slice(from, to + 1), { status: 206, headers: {
    'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg',
    'Content-Length': to - from + 1, 'Content-Range': `bytes ${from}-${to}/${size}`, 'Accept-Ranges': 'bytes',
  } });
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    // 字型有上百個分段，只留用過的；離線時沒有的字改用系統字型
    e.respondWith((async () => {
      const c = await caches.open(FONTS), hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) e.waitUntil(c.put(req, res.clone()));
      return res;
    })());
    return;
  }
  const path = url.href.startsWith(registration.scope) ? url.pathname.slice(new URL(registration.scope).pathname.length) || 'index.html' : '';
  const key = Object.hasOwn(FILES, path) ? keyOf(path) : LIBS.includes(url.href) ? url.href : '';
  if (!key) return;   // 其他（連線、WebLLM…）照常走網路
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(hit => (hit ? ranged(req, hit) : fetch(req))));
});
