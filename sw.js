// 離線快取。由 src/build.py 填入檔案清單後輸出成根目錄的 sw.js，請改 src/sw.js 再重新組裝。
const FILES = {
  "index.html": "0ebee21dd04c",
  "manifest.webmanifest": "dc465228d051",
  "models/village.json": "aea03bb6e985",
  "audio/narrator.json": "d983e4ef809d",
  "icons/180.png": "2fb561fea2cb",
  "icons/192.png": "37c99fdd0c59",
  "icons/512.png": "71ed030ba408",
  "audio/day.mp3": "8d65b5d13261",
  "audio/names/10.mp3": "0cd3a0c70ac6",
  "audio/names/11.mp3": "2a1688ed0e5d",
  "audio/names/12.mp3": "683b906b3aa1",
  "audio/names/13.mp3": "2c2bf10fd935",
  "audio/names/14.mp3": "9a3189d70fa4",
  "audio/names/15.mp3": "a7a241de4598",
  "audio/names/16.mp3": "00476885481c",
  "audio/names/17.mp3": "8a04200c0d48",
  "audio/names/18.mp3": "64b8607cd2e6",
  "audio/names/19.mp3": "d10545cdf4cd",
  "audio/names/20.mp3": "9118b2cd92f4",
  "audio/names/21.mp3": "efeaf956c50f",
  "audio/names/22.mp3": "5f2332c3cee4",
  "audio/names/23.mp3": "86ba32578b1b",
  "audio/names/24.mp3": "20fb1b222962",
  "audio/names/25.mp3": "94986da72296",
  "audio/names/26.mp3": "29ceb35de7b5",
  "audio/names/27.mp3": "da4a51570a5c",
  "audio/names/28.mp3": "72d6b96eb216",
  "audio/names/29.mp3": "3c9a2799bf04",
  "audio/names/30.mp3": "5dff77f3b2ba",
  "audio/names/31.mp3": "631b0cd16c94",
  "audio/names/32.mp3": "a474b0824dda",
  "audio/names/33.mp3": "f4bb3ba9f82f",
  "audio/names/34.mp3": "b2e7df5a74e9",
  "audio/names/35.mp3": "075d9de3c339",
  "audio/names/36.mp3": "7db28b271aee",
  "audio/narrator.mp3": "57f4046915b8",
  "audio/night.mp3": "5f94520d5a99",
  "audio/vote.mp3": "c6032579d993"
};   // 站內路徑 → 內容雜湊；檔案一改雜湊就變，更新時只重抓有變的
const LIBS = [
  "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
  "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js",
  "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js",
  "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js"
];     // 3D 函式庫（CDN 網址含版本號，內容不會變）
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
