// 檢查更新／重新打開後，本機 AI 會用下載過的模型接回，不會重新下載。用法：node tools/test_llm.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/../src/llm.js', 'utf8') + '\nthis.LLM = LLM;';
const store = {}, cache = new Set();
let downloads = 0, crash = false;
const open = () => { // 等於重新載入頁面：只剩 localStorage 和瀏覽器快取
  const c = { console, performance, S: {}, nm: () => '阿珍', txt: s => s, CHARS: [], document: { getElementById: () => null, querySelectorAll: () => [] },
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

  // 思考過程不能出現在台詞裡（含串流到一半的樣子），正常台詞不能被誤刪
  const say = '我懷疑阿明，他昨天投票的理由前後對不上。';
  for (const t of [`<think>\n分析\n</think>\n\n${say}`, `先分析局勢</think>${say}`, `阿珍：${say}`, say]) assert.equal(L.sanitize(t, '阿珍'), say);
  for (const t of ['<th', '<think>阿明很可疑，所以', '<think>\n想\n</thi', '好的，用户要我扮演阿珍，先看核心意圖', 'Okay, the user wants me to']) assert.equal(L.sanitize(t, '阿珍'), '', t);
  let req; const run = async (key, out) => {
    await L.load(key); const entry = { t: '阿珍：原台詞在這裡', bubble: '原台詞在這裡' };
    L.engine.chat = { completions: { create: async r => { req = r; return (async function* () { for (const c of out) yield { choices: [{ delta: { content: c } }] }; })(); } } };
    await L.runSpeechJob({ entry, ctx: { id: 1, name: '阿珍', intent: '' } }); return entry;
  };
  assert.equal((await run('qwen3-1.7b', say)).bubble, say); assert.equal(req.extra_body.enable_thinking, false);
  assert.equal((await run('qwen3-1.7b', '<think>一直想一直想')).bubble, '原台詞在這裡', '只有思考時保留原台詞');
  assert.equal((await run('qwen25-1.5b', say)).bubble, say); assert(!req.extra_body);
  console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
