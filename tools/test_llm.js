// 檢查更新／重新打開後，本機 AI 會用下載過的模型接回，不會重新下載。用法：node tools/test_llm.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/../src/llm.js', 'utf8') + '\nthis.LLM = LLM;';
const store = {}, cache = new Set();
let downloads = 0, crash = false;
const open = () => { // 等於重新載入頁面：只剩 localStorage 和瀏覽器快取
  const c = { console, S: {}, document: { getElementById: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    navigator: { gpu: { requestAdapter: async () => ({ features: new Set(['shader-f16']) }) } } };
  vm.createContext(c); vm.runInContext(src, c);
  c.LLM.webllmMod = { hasModelInCache: async id => cache.has(id), CreateMLCEngine: async id => {
    if (crash) return new Promise(() => {}); // 分頁當掉：永遠等不到結果
    if (!cache.has(id)) { downloads++; cache.add(id); }
    return { unload: async () => {} };
  } };
  return c.LLM;
};
(async () => {
  let L = open(); await L.resume(); assert(!L.isReady() && !downloads, '沒開過就不該自己載入');
  await L.load('qwen3-1.7b'); assert.equal(downloads, 1);
  L = open(); await L.resume(); assert(L.isReady() && L.selectedKey === 'qwen3-1.7b' && downloads === 1, '更新後要接回同一個模型、不重新下載');
  L.disable(); L = open(); await L.resume(); assert(!L.isReady() && L.selectedKey === 'qwen3-1.7b', '關掉後就不自動開，但記得選哪個');
  await L.load(L.selectedKey); assert.equal(downloads, 1);
  crash = true; L = open(); L.resume(); await new Promise(r => setTimeout(r, 20)); crash = false;
  L = open(); await L.resume(); assert(!L.isReady(), '上次載入到一半當掉，不該每次打開又當');
  await L.load(L.selectedKey); cache.clear();
  L = open(); await L.resume(); assert(!L.isReady() && downloads === 1 && !L.saved().got.length, '快取被清掉時不偷偷下載');
  console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
