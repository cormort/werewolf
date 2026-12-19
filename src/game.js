// ── 遊戲核心引擎：角色設定、規則（預女獵/女巫自救/平票PK/遺言/白天發言）與推理 AI ──
const ROLES = {
  wolf:   { name: '狼人',   icon: '🐺', side: 'wolf', desc: '夜晚與隊友襲擊一名玩家；白天偽裝身分，混淆視聽。' },
  seer:   { name: '預言家', icon: '🔮', side: 'good', desc: '每夜查驗一名玩家的陣營（好人／狼人），白天引導村莊投票。' },
  witch:  { name: '女巫',   icon: '🧪', side: 'good', desc: '擁有一瓶解藥與一瓶毒藥，每夜限用一瓶；首夜可自救，次夜起不可自救。解藥用盡後無法再得知夜襲目標。' },
  hunter: { name: '獵人',   icon: '🏹', side: 'good', desc: '被狼人襲擊或白天投票放逐時，可開槍帶走一名存活玩家（被女巫毒殺則無法開槍）。' },
  knight: { name: '騎士',   icon: '⚔️', side: 'good', desc: '白天發言時可翻牌與一名玩家決鬥（每局一次）：對方是狼人則狼人出局、跳過投票直接入夜；對方是好人則騎士以死謝罪。' },
  guard:  { name: '守衛',   icon: '🪖', side: 'good', desc: '每夜（狼人行動前）守護一名玩家免於狼人襲擊，可守自己、也可以不守，不能連續兩晚守同一人；擋不住毒藥。同一晚被守又被女巫救的人反而會死（同守同救）。' },
  mod:    { name: '主持人', icon: '🎙️', side: 'mod', desc: '不上座，看得到所有人的身分與夜晚行動。' },
  vil:    { name: '村民',   icon: '🛡️', side: 'good', desc: '沒有特殊技能，透過發言、投票紀錄與邏輯推理找出潛伏的狼人。' },
};

const MODES = {
  classic8: {
    id: 'classic8', label: '8人經典（預女獵）', short: '8人·預女獵',
    roles: ['wolf', 'wolf', 'seer', 'witch', 'hunter', 'vil', 'vil', 'vil'],
    summary: '2 狼人 · 預言家 · 女巫 · 獵人 · 3 村民'
  },
  pure8: {
    id: 'pure8', label: '8人純粹（預女）', short: '8人·預女',
    roles: ['wolf', 'wolf', 'seer', 'witch', 'vil', 'vil', 'vil', 'vil'],
    summary: '2 狼人 · 預言家 · 女巫 · 4 村民'
  },
  std9: {
    id: 'std9', label: '9人標準（3狼·預女獵）', short: '9人·3狼預女獵',
    roles: ['wolf', 'wolf', 'wolf', 'seer', 'witch', 'hunter', 'vil', 'vil', 'vil'],
    summary: '3 狼人 · 預言家 · 女巫 · 獵人 · 3 村民'
  },
  knight9: {
    id: 'knight9', label: '9人騎士（3狼·預女騎）', short: '9人·3狼預女騎',
    roles: ['wolf', 'wolf', 'wolf', 'seer', 'witch', 'knight', 'vil', 'vil', 'vil'],
    summary: '3 狼人 · 預言家 · 女巫 · 騎士 · 3 村民'
  },
  guard9: {
    id: 'guard9', label: '9人守衛（3狼·預女守）', short: '9人·3狼預女守',
    roles: ['wolf', 'wolf', 'wolf', 'seer', 'witch', 'guard', 'vil', 'vil', 'vil'],
    summary: '3 狼人 · 預言家 · 女巫 · 守衛 · 3 村民'
  },
};

const CHARS = [
  { name: '你',   title: '旅人',     trait: 'calm',    cloak: '#982c38', trim: '#e6be6c', hairColor: '#251710', skin: '#efc5a2', hair: 'HairShort', acc: ['AccScarf'],               hatColor: '#2c1f1a', scarfColor: '#d49a3a', pitch: 1.00 },
  { name: '阿明', title: '學者',     trait: 'sharp',   cloak: '#2a5f54', trim: '#c9b37c', hairColor: '#3a2214', skin: '#ecc09d', hair: 'HairShort', acc: ['AccGlasses'],             hatColor: '#283c36', scarfColor: '#5c8f7d', pitch: 0.94 },
  { name: '小美', title: '占星少女', trait: 'keen',    cloak: '#554082', trim: '#d7b2ff', hairColor: '#171522', skin: '#f4cfb3', hair: 'HairLong',  acc: ['AccWitchHat'],            hatColor: '#352659', scarfColor: '#a67ce0', pitch: 1.24 },
  { name: '老王', title: '村中長老', trait: 'elder',   cloak: '#7b5528', trim: '#d8b46e', hairColor: '#c8c4bc', skin: '#e1b08c', hair: 'HairShort', acc: ['AccBeard', 'AccHat'],     hatColor: '#4c341d', scarfColor: '#9c6e38', pitch: 0.78 },
  { name: '阿珍', title: '守望者',   trait: 'calm',    cloak: '#284a78', trim: '#9bc4f0', hairColor: '#3b254f', skin: '#f0c6a4', hair: 'HairBun',   acc: ['AccScarf'],               hatColor: '#233b5c', scarfColor: '#c97c4b', pitch: 1.16 },
  { name: '大雄', title: '鐵匠學徒', trait: 'bold',    cloak: '#7c3248', trim: '#e09a68', hairColor: '#9b5822', skin: '#e5b38c', hair: 'HairSpiky', acc: ['AccCap'],                 hatColor: '#4e2431', scarfColor: '#c95c5c', pitch: 0.88 },
  { name: '小芳', title: '藥草師',   trait: 'warm',    cloak: '#3c6e3c', trim: '#c7df8d', hairColor: '#5e2220', skin: '#f2ccb0', hair: 'HairBob',   acc: ['AccHeadband'],            hatColor: '#2e512e', scarfColor: '#e0a94c', pitch: 1.28 },
  { name: '阿杰', title: '巡林客',   trait: 'skeptic', cloak: '#4d5364', trim: '#b8c0d4', hairColor: '#2d2d34', skin: '#e6b895', hair: 'HairShort', acc: ['AccHat', 'AccScarf'],     hatColor: '#2e313d', scarfColor: '#7a3b3b', pitch: 0.90 },
  { name: '林伯', title: '老旅商',   trait: 'witty',   cloak: '#265c66', trim: '#dfb86c', hairColor: '#b7b3ab', skin: '#dfa985', hair: 'HairShort', acc: ['AccBeard', 'AccGlasses', 'AccCap'], hatColor: '#243d44', scarfColor: '#c9974c', pitch: 0.82 },
];

const TRAIT_LINES = {
  calm:    ['先別急著跟著投，仔細看看前後矛盾的人。', '資訊還不夠多，我傾向穩一點再投。', '把邏輯理清楚再投，別被風向帶著走。'],
  sharp:   ['我一直在記誰投給誰，待會投票就看得出誰是狼。', '剛才的發言藏著破綻，大家多留個心眼。', '好人要集中票，分票只會讓狼人漁翁得利。'],
  keen:    ['我有種不太好的預感，今晚的氣氛太安靜了。', '某幾個人的眼神一直在躲，真的沒問題嗎？', '聽完預言家和大家的發言再決定吧。'],
  elder:   ['老夫在村裡待了這麼多年，狼人最愛混在沉默裡。', '沉住氣，年輕人，看清楚誰在刻意轉移焦點。', '這局有技能的角色很關鍵，大家保護好資訊來源。'],
  bold:    ['別囉嗦了，誰最像狼，今天就直接投他！', '我百分之百是好人，有懷疑儘管查驗我！', '躲在後面不表態的最可疑，亮明立場吧！'],
  warm:    ['昨晚還好沒有更多人出事，我們要互相照應。', '希望大家理性討論，別冤枉了好人呀。', '我只是個普通村民，會全力配合真預言家。'],
  skeptic: ['嘴上說自己是好人的，往往最不能輕信。', '這場發言太工整了，反而像是提前編好的劇本。', '先別急著選邊站，等兩邊都說完再判斷。'],
  witty:   ['嘿，看誰笑得最僵硬，八成就是披著羊皮的！', '這桌氣氛比寒風還冷，我看狼人早就坐不住了。', '我先在旁邊看戲——當然，該投票時我絕不手軟。'],
};

const rnd = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

let S = { phase: 'start', mode: 'classic8', rolePref: 'random', logFilter: 'all' };
// ME：這台裝置的視角座位（單機 0；多人連線各自的座位；-1 = 只當主持人）。
// 房主處理別人的操作時會暫時把 ME 換成那個座位（見 act()）
let ME = 0;
const MOD = { id: -1, role: 'mod', alive: false };
const P = i => S.ps[i];
const me = () => (S.ps && S.ps[ME]) || MOD;
const isHuman = id => (S.humans || [0]).includes(id);
const alive = () => S.ps.filter(p => p.alive);
const good = p => p.role !== 'wolf';
// 名字先存成座位記號，顯示時才依視角換成「你」或角色名（多人連線時每個人看到的不同）
const nm = i => `⟦${i}⟧`;
const txt = (s, v = ME) => String(s)
  .replace(/⟦(\d+)⟧/g, (_, i) => (+i === v ? '你' : P(+i).name))
  .replace(/獵人 你 /g, '你');
// 私密紀錄（to = 看得到的座位）；主持人全看得到
const sees = (e, v = ME) => !e.to || v < 0 || e.to.includes(v);

function say(t, c = '', opts = {}) {
  const entry = {
    t, c,
    day: S.day || 0,
    key: !!opts.key || c === 'x' || c === 's' || c === 'n' || c === 'd' || c === 'k',
    speaker: opts.speaker != null ? opts.speaker : null,
    bubble: opts.bubble || null,
    votes: opts.votes || null,
    to: opts.to || null,
    pendingLlm: false,
    llm: false,
  };
  S.log.push(entry);
  return entry;
}

function speakLine(id, text, cls = '', key = false, intent = null) {
  const prefixMatch = text.match(/^(【[^】]+】)/);
  const prefix = prefixMatch ? prefixMatch[1] : '';
  const body = prefix ? text.slice(prefix.length) : text;
  const entry = say(`${nm(id)}：${text}`, cls, { speaker: id, bubble: text, key });

  if (!isHuman(id) && typeof LLM !== 'undefined' && LLM.isReady() && S.ps && P(id)) {
    const p = P(id);
    const wolfMates = p.role === 'wolf'
      ? S.ps.filter(x => x.id !== id && x.role === 'wolf').map(x => x.name).join('、')
      : '';
    const recent = S.log
      .slice(-6, -1)
      .filter(e => !e.t.startsWith('──') && !e.to)
      .map(e => txt(e.t, -1))
      .join('；')
      .slice(-260);
    entry.pendingLlm = true;
    LLM.enqueueSpeech(entry, {
      id,
      name: p.name,
      title: p.title,
      trait: p.trait,
      roleName: ROLES[p.role].name,
      wolfMates,
      day: S.day,
      aliveNames: alive().map(x => x.name).join('、'),
      recent,
      intent: txt(intent || body, -1),
      prefix,
    });
  }
  return entry;
}

// ── AI 懷疑度矩陣 ──
function initSuspicion(n) {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (__, j) => (i === j ? -999 : (Math.random() - 0.5) * 0.6))
  );
}

function adjustSus(targetId, delta, filterFn = () => true) {
  if (!S.suspicion) return;
  S.ps.forEach(p => {
    if (isHuman(p.id) || p.id === targetId || !p.alive) return;
    if (p.role === 'wolf') return; // 狼人自有視角
    if (filterFn(p)) S.suspicion[p.id][targetId] += delta;
  });
}

// 紀錄公開跳牌，避免同一人重複跳同一身分／同一對象導致貝氏推理重複加權
function addClaim(c) {
  const dup = S.claims.some(x => x.by === c.by && x.role === c.role && x.kind === c.kind && x.t === c.t && !!x.isWolf === !!c.isWolf);
  if (!dup) S.claims.push(c);
}

// ── AI 推理：列舉「誰是狼」的每一種組合，用公開資訊與自己知道的事加權，算出每人是狼的機率 ──
// 只用玩家看得到的資訊（夜裡死因不公開；女巫知道自己救過誰、毒過誰）。
const WP = new Map(); // 快取：同樣的局面不重算
function combos(a, k, from = 0, cur = [], out = []) {
  if (cur.length === k) { out.push(cur.slice()); return out; }
  for (let i = from; i <= a.length - (k - cur.length); i++) { cur.push(a[i]); combos(a, k, i + 1, cur, out); cur.pop(); }
  return out;
}
function wolfProb(aiId) {
  const ai = P(aiId), n = S.ps.length;
  if (ai.role === 'wolf') return S.ps.map(p => +(p.role === 'wolf'));
  const key = JSON.stringify([S.gameId, aiId, S.claims.length, S.voteLog.length, S.ps.map(p => p.alive), S.suspicion[aiId], S.checks, S.savedTarget, ai.role === 'guard' ? S.guardHistory : null]);
  if (WP.has(key)) return WP.get(key);
  const k = S.ps.filter(p => p.role === 'wolf').length; // 狼數是板子公開的
  const nightDead = S.ps.filter(p => ['wolf', 'poison', 'both'].includes(p.deathCause));
  const sameNight = p => nightDead.filter(q => q.deathDay === p.deathDay).length;
  const seerClaims = S.claims.filter(c => c.role === 'seer');
  const claimants = [...new Set(seerClaims.map(c => c.by))];
  const prob = Array(n).fill(0);
  let total = 0;
  combos(S.ps.map(p => p.id).filter(id => id !== aiId), k).forEach(W => {
    const w = new Set(W), bad = id => w.has(id);
    let L = Math.exp(0.35 * W.reduce((s, t) => s + S.suspicion[aiId][t], 0)); // 發言印象（含真人的指控／保人）
    // 自己知道的事（女巫與守衛改採極低係數而非硬歸零，避免狼人自刀後與騎士決鬥矛盾導致整局推理失效）
    if (ai.role === 'seer') for (const t in S.checks) if (bad(+t) !== S.checks[t]) return;
    if (ai.role === 'witch') Object.values(S.savedTarget).forEach(t => { if (bad(t)) L *= 0.04; });
    if (ai.role === 'guard' && S.guardHistory) {
      Object.entries(S.guardHistory).forEach(([d, t]) => {
        const dayNum = +d;
        if (t == null || t === aiId || !bad(t)) return;
        const nightHadDeath = nightDead.some(p => p.deathDay === dayNum);
        const witchClaimedDay = S.claims.some(c => c.role === 'witch' && c.day === dayNum);
        if (!nightHadDeath && !witchClaimedDay) L *= 0.35;
      });
    }
    // 夜裡倒下的多半是被狼刀的好人（雙死那晚其中一個可能是被毒的）
    nightDead.forEach(p => {
      if (!bad(p.id)) return;
      if (ai.role === 'witch') L *= (p.deathCause === 'poison' || p.deathCause === 'both') ? 1 : 0.02;
      else L *= sameNight(p) > 1 ? 0.5 : 0.08;
    });
    // 主持人公布的事與神職跳牌（同一人同身分只加權一次，避免重複跳牌造成指數膨脹）
    const seenRole = new Set();
    S.claims.forEach(c => {
      if (c.kind === 'duel') { if (bad(c.by) || bad(c.t) !== c.isWolf) L = 0; }
      else if (c.role === 'hunter') {
        if (c.kind === 'shot') { if (bad(c.by)) L = 0; }
        else if (!seenRole.has(`h:${c.by}`)) { seenRole.add(`h:${c.by}`); if (bad(c.by)) L *= 0.2; }
      } else if (c.role === 'guard') {
        if (!seenRole.has(`g:${c.by}`)) {
          seenRole.add(`g:${c.by}`);
          if (ai.role === 'guard' ? c.by !== aiId && !bad(c.by) : bad(c.by)) L *= ai.role === 'guard' ? 0.03 : 0.3;
        }
      } else if (c.role === 'witch') {
        if (!seenRole.has(`w:${c.by}`)) {
          seenRole.add(`w:${c.by}`);
          if (ai.role === 'witch' && c.by !== aiId) { if (!bad(c.by)) L *= 0.03; }
          else if (bad(c.by)) L *= 0.15;
        }
        if (c.kind === 'silver' && !bad(c.by) && bad(c.t) && !(ai.role === 'witch' && c.by === aiId)) L *= 0.02;
      }
    });
    // 預言家只有一位：好人跳預言家就是真的，查驗一定對；狼悍跳通常把好人說成狼
    const realSeers = claimants.filter(c => !bad(c));
    if (ai.role === 'seer') {
      const otherRealSeers = realSeers.filter(c => c !== aiId);
      if (otherRealSeers.length) L *= 0.03 ** otherRealSeers.length; // 我才是真的，其他跳的都是狼
    } else if (realSeers.length > 1) {
      L *= 0.03 ** (realSeers.length - 1);
    }
    seerClaims.forEach(c => {
      if (!bad(c.by)) { if (bad(c.t) !== c.isWolf) L *= 0.03; }
      else if (bad(c.t)) L *= 0.3;
    });
    // 票型：狼很少投隊友，好人投到狼的機會比亂投高
    S.voteLog.forEach(v => Object.entries(v.voters).forEach(([a, t]) => {
      if (+a === aiId) return;
      if (bad(+a)) { if (bad(t)) L *= 0.15; } else if (!bad(t)) L *= 0.6;
    }));
    if (!L) return;
    total += L;
    W.forEach(t => { prob[t] += L; });
  });
  const res = total ? prob.map(x => x / total) : prob.map((_, i) => (i === aiId ? 0 : k / (n - 1)));
  if (WP.size > 400) WP.clear();
  WP.set(key, res);
  return res;
}

// 懷疑度 0～10：自己視角下「他是狼」的機率 ×10
function getAiSus(aiId, targetId) {
  const tgt = P(targetId);
  if (!tgt || !tgt.alive || aiId === targetId) return -999;
  return 10 * wolfProb(aiId)[targetId];
}

// 預言家報查驗（真的假的都用這套）：結果、為什麼驗他、前面的查驗整理、對跳的人、今天投誰
function seerSpeech(by, t, isWolf, next) {
  const before = S.claims.filter(c => c.by === by && c.role === 'seer' && c.t !== t);
  const rival = [...new Set(S.claims.filter(c => c.role === 'seer' && c.by !== by).map(c => c.by))].find(id => P(id).alive);
  const tAlive = P(t).alive;
  const parts = [before.length ? rnd(['繼續報查驗：', '我是預言家，今天的查驗：']) : rival != null ? '我才是真預言家！' : '我是預言家。'];
  parts.push(tAlive
    ? (isWolf ? `昨晚驗了 ${nm(t)}，他是狼人！` : `昨晚驗了 ${nm(t)}，他是好人。`)
    : `昨晚驗了 ${nm(t)}，他是${isWolf ? '狼人' : '好人'}，雖然他已經倒下了，大家照這個線索找剩下的狼。`);
  if (Math.random() < 0.5 && !S.claims.some(c => c.by === t)) parts.push(`會驗他是因為${reasonFor(t, by)}。`); // 驗另位跳預言家者不用講理由（夜裡驗的時候他還沒跳）
  if (before.length) {
    const g = before.filter(c => !c.isWolf).map(c => nm(c.t)), k = before.filter(c => c.isWolf).map(c => nm(c.t));
    parts.push(`前面${g.length ? `驗過的好人是 ${g.join('、')}` : ''}${g.length && k.length ? '，' : ''}${k.length ? `驗出的狼人是 ${k.join('、')}` : ''}。`);
  }
  const calledMe = rival != null && S.claims.some(c => c.by === rival && c.t === by && c.isWolf);
  if (rival != null && rival !== t) parts.push(calledMe
    ? rnd([`${nm(rival)} 說我是狼？真預言家不可能驗出我是狼，他就是假冒的。`, `${nm(rival)} 直接指我是狼，擺明是狼隊派出來裝預言家的。`])
    : rnd([`${nm(rival)} 是假冒的預言家，別被他騙了。`, `${nm(rival)} 跟我搶預言家，大家比比看誰的查驗比較合理。`]));
  if (calledMe && (!isWolf || !tAlive)) next = rival; // 被另一位預言家指是狼，今天就投他
  parts.push(isWolf && tAlive ? rnd(['今天全票投他出去，別分票！', '好人集中票，今天就把他投出去。']) : next != null ? `今天我建議投 ${nm(next)}。` : '今天大家自己判斷，別亂分票。');
  // 預告今晚驗誰（警徽流）：真預言家晚上照著驗，悍跳的隔天照著報，前後才對得上
  const pool = alive().filter(p => p.id !== by && p.id !== t && p.id !== next && !(P(by).role === 'seer' && p.id in S.checks)
    && !S.claims.some(c => (c.by === by && c.t === p.id) || (c.by === p.id && c.role === 'seer')));
  const plan = pool.length && Math.random() < 0.4 ? (P(by).role === 'wolf' ? wolfPick(pool) : topSuspectFor(by, pool)) : null;
  if (plan) {
    S.seerPlan[by] = plan.id;
    parts.push(rnd([`今晚我會驗 ${nm(plan.id)}，要是我倒了，大家先盯他。`, `我的驗人順序：今晚驗 ${nm(plan.id)}，他的發言我看不透。`]));
  }
  return parts.join('');
}

// 從公開資訊幫「懷疑某人」找一個說得出口的理由
function reasonFor(id, speaker = -1) {
  const r = [];
  S.claims.filter(c => c.role === 'seer' && c.t === id && c.isWolf && c.by !== id && c.by !== speaker).forEach(c => r.push(`他被 ${nm(c.by)} 驗出是狼`));
  if (S.claims.some(c => c.role === 'seer' && c.by === id) && S.claims.some(c => c.role === 'seer' && c.by !== id)) r.push('他跳預言家的時機太巧');
  S.voteLog.forEach(v => {
    const t = v.voters[id];
    if (t == null) return;
    if (['wolf', 'poison', 'both'].includes(P(t).deathCause) && P(t).deathDay === v.day + 1) r.push(`他第 ${v.day} 天投了 ${nm(t)}，結果 ${nm(t)} 當晚就倒了`);
    if (S.claims.some(c => c.day <= v.day && ((c.role === 'seer' && !c.isWolf && c.t === t) || (c.role === 'witch' && c.kind === 'silver' && c.t === t)))) r.push(`他把票投給被保的 ${nm(t)}`);
    const tally = Object.values(v.voters).filter(x => x === t).length;
    if (tally === 1) r.push(`他第 ${v.day} 天一個人把票投給 ${nm(t)}，像在分票`);
  });
  return r.length ? rnd(r) : rnd(['他的發言一直在跟風，沒有自己的判斷', '他講話一直在打太極，不敢表態', '他前面的發言和投票對不起來', '他太安靜了，像在躲']);
}

function topSuspectFor(aiId, candidates) {
  const list = candidates.filter(p => p.id !== aiId && p.alive);
  if (!list.length) return null;
  let best = list[0], bestS = -Infinity;
  list.forEach(p => {
    const sc = getAiSus(aiId, p.id) + (Math.random() - 0.5) * 0.9;
    if (sc > bestS) { bestS = sc; best = p; }
  });
  return best;
}

// ── 開局與發牌 ──
function start(modeOverride, prefOverride, humans) {
  const mp = !!humans;
  humans = humans || [0];
  const modeKey = modeOverride || S.mode || 'classic8';
  const mode = MODES[modeKey] || MODES.classic8;
  const pref = prefOverride !== undefined ? prefOverride : (S.rolePref || 'random');
  let roles = shuffle(mode.roles);

  // 若玩家選擇指定體驗角色，且此模式含該角色，則交換到 0 號位
  if (pref && pref !== 'random' && !mp) {
    const idx = roles.indexOf(pref);
    if (idx > 0) [roles[0], roles[idx]] = [roles[idx], roles[0]];
  }

  const n = roles.length;
  if (typeof LLM !== 'undefined') LLM.clearQueue();
  WP.clear();
  S = {
    gameId: Date.now() + Math.random(),
    phase: '',
    mode: modeKey,
    rolePref: pref,
    logFilter: S.logFilter || 'all',
    day: 1,
    ps: roles.map((r, i) => ({
      id: i,
      name: i === 0 && mp ? '阿遠' : CHARS[i].name,
      title: CHARS[i].title,
      trait: CHARS[i].trait,
      role: r,
      alive: true,
      deathCause: null,
      deathDay: null,
    })),
    humans,
    mp,
    done: [],
    votes: {},
    log: [],
    checks: {},
    announcedChecks: {},
    pot: { save: 1, poison: 1 },
    savedTarget: {},
    kill: null,
    poisonT: null,
    wolfSuggest: null,
    claims: [],
    publicSus: [],
    suspicion: initSuspicion(n),
    pkList: [],
    hunterQueue: null,
    lwQueue: null,
    duelUsed: false,
    guardT: null,
    lastGuard: null,
    guardHistory: {},
    seerPlan: {},
    knightWarn: null,
    hook: {},
    doubleSaveDays: {},
    spokeToday: false,
    speechMode: 'none',
    sel: null,
    lastVotes: {},
    voteLog: [],
    winner: null,
    nightDeaths: [],
  };

  say(`新局開始：${mode.label}（${mode.summary}）`, 'k', { key: true });
  humans.forEach(h => {
    const r = ROLES[P(h).role];
    say(`你的身分是【${r.icon} ${r.name}】——${r.desc}`, 's', { key: true, to: [h] });
    if (P(h).role === 'wolf') {
      const mates = S.ps.filter(p => p.id !== h && p.role === 'wolf').map(p => nm(p.id));
      say(`你的狼隊友是：${mates.join('、')}`, 's', { key: true, to: [h] });
    }
  });
  night();
}

// ── 夜晚流程：狼人 → 預言家 → 女巫 → 天亮 ──
function night() {
  S.kill = null;
  S.poisonT = null;
  S.sel = null;
  S.pkList = [];
  S.lastVotes = {};
  S.spokeToday = false;
  S.speechMode = 'none';
  S.wolfSuggest = null;
  S.nightDeaths = [];
  S.guardT = null;
  S.done = [];
  S.votes = {};

  say(`── 第 ${S.day} 夜 · 天黑請閉眼 ──`, 'n', { key: true });
  toGuard();
}

// ── 守衛：狼人行動前守護一人，不可連兩晚守同一人 ──
function toGuard() {
  S.phase = 'guard';
  S.sel = null;
  const g = S.ps.find(p => p.role === 'guard');
  if (g && g.alive) {
    if (isHuman(g.id)) return;
    S.guardT = aiGuardPick(g);
    S.lastGuard = S.guardT;
    if (S.guardT != null) {
      S.guardHistory[S.day] = S.guardT;
      say(`🎙️ 守衛 ${nm(g.id)} 守護 ${nm(S.guardT)}。`, 's', { to: [] });
    }
  }
  toWolf();
}

function aiGuardPick(g) {
  if (S.day === 1) return null; // 首夜空守，避免和女巫解藥「同守同救」奶穿
  const ok = p => p.alive && p.id !== S.lastGuard;
  // 守最可信的跳預言家，否則守自己，再不然守最可信的人
  const seers = [...new Set(S.claims.filter(c => c.role === 'seer').map(c => c.by))].map(P).filter(ok);
  seers.sort((a, b) => getAiSus(g.id, a.id) - getAiSus(g.id, b.id));
  if (seers.length && getAiSus(g.id, seers[0].id) < 3) return seers[0].id;
  if (ok(g)) return g.id;
  const rest = alive().filter(p => ok(p) && p.id !== g.id).sort((a, b) => getAiSus(g.id, a.id) - getAiSus(g.id, b.id));
  return rest.length ? rest[0].id : null;
}

function toWolf() {
  S.phase = 'wolf';
  S.sel = null;

  const wolvesAlive = alive().filter(p => p.role === 'wolf');
  const humanWolves = wolvesAlive.filter(p => isHuman(p.id)).map(p => p.id);
  if (humanWolves.length) {
    const mate = wolvesAlive.find(p => !isHuman(p.id));
    const sug = pickWolfTarget(true);
    S.wolfSuggest = sug;
    if (mate && sug != null) {
      say(`（狼隊密語）${nm(mate.id)} 建議今晚襲擊【${nm(sug)}】。`, 's', { key: true, to: humanWolves });
    }
    return;
  }
  S.kill = pickWolfTarget(false);
  if (S.kill != null) say(`🎙️ 狼人襲擊 ${nm(S.kill)}。`, 's', { to: [] });
  toSeer();
}

// 狼人眼中某位好人的威脅（只看公開資訊）：跳出來的神職、真預言家的金水、常投或常踩到狼的人
function threat(id) {
  const mine = c => c.by === id && good(P(c.by));
  let t = Math.random();
  // 有狼悍跳還活著時先別刀真預言家：他夜裡倒下等於幫大家證明誰是假的
  const faking = S.claims.some(c => c.role === 'seer' && P(c.by).role === 'wolf' && P(c.by).alive);
  if (S.claims.some(c => c.role === 'seer' && mine(c))) t += faking ? -2 : 6;
  if (S.claims.some(c => c.role === 'witch' && mine(c))) t += 4;
  if (S.claims.some(c => c.role === 'guard' && mine(c))) t += 3;
  if (S.claims.some(c => c.role === 'seer' && c.t === id && !c.isWolf && good(P(c.by)))) t += 2;
  if (P(id).role === 'knight' && S.claims.some(c => c.role === 'knight' && c.by === id)) t += 1;
  S.voteLog.forEach(v => { if (v.voters[id] != null && P(v.voters[id]).role === 'wolf') t += 1.5; });
  if (S.claims.some(c => c.role === 'hunter' && c.by === id)) t -= 8; // 刀亮牌獵人會被帶走一隻狼
  return t;
}

// 狼人白天的目標：跟著好人最懷疑的那位好人衝票（票型像在跟風）；差不多時挑威脅大的
function wolfPick(candidates) {
  const goodCands = candidates.filter(good);
  if (!goodCands.length) return candidates[0] || null;
  const voters = alive().filter(a => good(a) && !isHuman(a.id));
  const pull = g => voters.reduce((s, a) => s + (a.id === g.id ? 0 : getAiSus(a.id, g.id)), 0) + threat(g.id) / 2;
  return goodCands.reduce((b, g) => (pull(g) > pull(b) ? g : b));
}

// 保不住的隊友：多數好人 AI 最懷疑的就是他（今天怎樣都會被票出去）。狼人這時會倒鉤踩他、投他，換取好人信任
function doomedMate(exclude, cands = alive()) {
  const al = alive();
  const voters = al.filter(a => good(a) && !isHuman(a.id));
  if (!voters.length || al.length < 2) return null;
  const top = v => {
    const pool = al.filter(x => x.id !== v.id);
    return pool.reduce((b, x) => (getAiSus(v.id, x.id) > getAiSus(v.id, b.id) ? x : b), pool[0]).id;
  };
  const tops = voters.map(top);
  return cands.find(w => w.role === 'wolf' && w.id !== exclude && w.alive && tops.filter(t => t === w.id).length * 2 > voters.length) || null;
}

function pickWolfTarget(excludePlayer) {
  const goods = alive().filter(p => good(p));
  if (!goods.length) return null;
  return goods.reduce((b, g) => (threat(g.id) > threat(b.id) ? g : b)).id;
}

function toSeer() {
  S.phase = 'seer';
  S.sel = null;
  const seer = S.ps.find(p => p.role === 'seer');
  if (!seer) return toWitch();
  if (seer.alive && isHuman(seer.id)) return;
  if (seer.alive) {
    const pool = alive().filter(p => p.id !== seer.id && !(p.id in S.checks));
    if (pool.length) {
      // AI 預言家優先查驗還沒被驗過、懷疑度最高的人
      const planned = pool.find(p => p.id === S.seerPlan[seer.id]);
      const pick = planned || topSuspectFor(seer.id, pool) || rnd(pool);
      delete S.seerPlan[seer.id];
      S.checks[pick.id] = pick.role === 'wolf';
      say(`🎙️ 預言家 ${nm(seer.id)} 查驗 ${nm(pick.id)}：${pick.role === 'wolf' ? '狼人' : '好人'}。`, 's', { to: [] });
    }
  }
  toWitch();
}

function canWitchSelfSave() {
  return S.day === 1;
}

function canPlayerWitchSave() {
  if (!S.pot.save || S.kill == null) return false;
  const w = S.ps.find(p => p.role === 'witch');
  if (w && S.kill === w.id && !canWitchSelfSave()) return false;
  return true;
}

function toWitch() {
  S.phase = 'witch';
  S.sel = null;
  const witch = S.ps.find(p => p.role === 'witch');
  if (!witch) return dawn();
  if (witch.alive && isHuman(witch.id)) return;

  if (witch.alive) {
    const canSaveTarget = S.pot.save && S.kill != null && (S.kill !== witch.id || canWitchSelfSave());
    // AI 女巫首夜高機率救人；次夜視對方是否關鍵神職決定
    const hasGuard = S.ps.some(p => p.role === 'guard');
    const victimClaimedSeer = !hasGuard && S.kill != null && S.claims.some(c => c.role === 'seer' && c.by === S.kill);
    if (canSaveTarget && (S.day === 1 ? Math.random() < 0.82 : (victimClaimedSeer || Math.random() < 0.45))) {
      S.pot.save = 0;
      S.savedTarget[S.day] = S.kill;
      say(`🎙️ 女巫 ${nm(witch.id)} 用解藥救了 ${nm(S.kill)}。`, 's', { to: [] });
      S.kill = null;
    } else if (S.pot.poison && S.day >= 2) {
      const pool = alive().filter(p => p.id !== witch.id && !Object.values(S.savedTarget).includes(p.id));
      const suspect = topSuspectFor(witch.id, pool);
      if (suspect && getAiSus(witch.id, suspect.id) > 7.5) { // 有七成五把握才毒，免得毒到對跳的真預言家
        S.poisonT = suspect.id;
        S.pot.poison = 0;
        say(`🎙️ 女巫 ${nm(witch.id)} 毒了 ${nm(suspect.id)}。`, 's', { to: [] });
      }
    }
  }
  dawn();
}

function dawn() {
  // 守衛：守中刀口 → 不死；同守同救 → 奶穿（照死）
  const saved = S.savedTarget[S.day];
  if (S.guardT != null) {
    if (S.kill === S.guardT) S.kill = null;
    else if (saved != null && saved === S.guardT) {
      S.kill = saved;
      S.doubleSaveDays[S.day] = saved;
    }
  }
  const deadIds = [...new Set([S.kill, S.poisonT].filter(x => x != null))];
  S.nightDeaths = deadIds;
  say(`── 第 ${S.day} 天 · 天亮了 ──`, 'd', { key: true });

  if (!deadIds.length) {
    say('昨晚是平安夜，無人出局。', 'd', { key: true });
  } else {
    // 打亂雙死公告順序，不洩露誰是刀死誰是毒死
    shuffle(deadIds).forEach(i => {
      const p = P(i);
      p.alive = false;
      p.deathDay = S.day;
      p.deathCause = (i === S.kill && i === S.poisonT) ? 'both' : (i === S.poisonT ? 'poison' : 'wolf');
      say(`${nm(i)} 昨晚倒下了。`, 'x', { key: true });
    });

    // 首夜死亡有遺言
    if (S.day === 1) {
      deadIds.forEach(i => {
        if (!isHuman(i)) leaveLastWords(i, 'night');
      });
      const humanDead = deadIds.filter(isHuman);
      const w = alive().filter(p => p.role === 'wolf').length;
      const g = alive().length - w;
      if (humanDead.length && w > 0 && w < g) {
        S.lwQueue = { ids: humanDead, reason: 'night', deadIds };
        S.phase = 'lastWords';
        S.sel = null;
        return;
      }
    }

    return finishDawnDeaths(deadIds);
  }
  afterDawn();
}

function finishDawnDeaths(deadIds) {
  // 檢查是否有獵人因狼刀出局（被毒殺不能開槍！）
  const wolfKilledHunter = deadIds.find(i => P(i).role === 'hunter' && P(i).deathCause === 'wolf');
  if (wolfKilledHunter != null && alive().length > 1) {
    return triggerHunter(wolfKilledHunter, 'speak');
  }
  const poisonedHunter = deadIds.find(i => P(i).role === 'hunter' && P(i).deathCause === 'poison');
  if (poisonedHunter != null && isHuman(poisonedHunter)) {
    say('你遭到女巫毒殺，獵槍無法擊發！', 'x', { key: true, to: [poisonedHunter] });
  }
  afterDawn();
}

function afterDawn() {
  if (win()) return;
  if (runAiSpeeches()) return; // 騎士決鬥成功，已直接入夜

  S.done = [];
  S.votes = {};
  S.phase = alive().some(p => isHuman(p.id)) ? 'speak' : 'vote';
  S.sel = null;
}

// ── 騎士決鬥（白天發言時，每局一次）；回傳 true 表示白天已結束 ──
const KNIGHT_CONTEST = 6, KNIGHT_WARN = 0.5;
function duel(kid, tid, line = null) {
  S.duelUsed = true;
  const hit = P(tid).role === 'wolf';
  S.claims.push({ by: kid, role: 'knight', t: tid, isWolf: hit, day: S.day, kind: 'duel' });
  if (!isHuman(kid)) speakLine(kid, line || `我是騎士！我要和 ${nm(tid)} 決鬥——${reasonFor(tid, kid)}！`, 'k', true);
  const loser = P(hit ? tid : kid);
  loser.alive = false;
  loser.deathCause = 'duel';
  loser.deathDay = S.day;
  say(hit ? `⚔️ 騎士 ${nm(kid)} 決鬥 ${nm(tid)}：${nm(tid)} 是狼人，被斬殺出局！`
          : `⚔️ 騎士 ${nm(kid)} 決鬥 ${nm(tid)}：${nm(tid)} 是好人，騎士以死謝罪！`, 'x', { key: true });
  if (!isHuman(kid)) {
    // 決鬥後的收尾：斬到狼就順著線索帶隊，失手就認錯、幫被冤枉的人洗白
    const rc = hit && S.claims.some(c => c.role === 'seer' && c.by === tid) && S.claims.find(c => c.role === 'seer' && c.by !== tid && P(c.by).alive);
    const rival = rc ? rc.by : null;
    const mates = hit && S.voteLog.length ? alive().filter(p => p.id !== kid && S.voteLog.some(v => v.voters[p.id] != null && v.voters[p.id] === v.voters[tid]))
      .sort((a, b) => getAiSus(kid, b.id) - getAiSus(kid, a.id)) : [];
    speakLine(kid, !hit ? `……是我判斷錯了，對不起大家。${nm(tid)} 是好人，別再懷疑他，剩下的交給你們了。`
      : rival != null ? `果然是假冒預言家的狼！另一位 ${nm(rival)} 才是真預言家，好人跟著他走。`
      : mates.length ? `斬到狼了！${nm(mates[0].id)} 之前跟他投同一個人，明天要好好解釋。`
      : '斬到狼了！好人繼續找剩下的狼。', 'k', true);
    if (rival != null) adjustSus(rival, -2);
    if (!hit) adjustSus(tid, -3);
    else if (mates.length) adjustSus(mates[0].id, 0.8);
  }
  if (win()) return true;
  if (!hit) return false;
  say('決鬥成功，跳過投票直接入夜。', 'd', { key: true });
  S.day++;
  night();
  return true;
}

// ── 獵人開槍階段 ──
function triggerHunter(hunterId, nextPhase) {
  if (isHuman(hunterId)) {
    S.hunterQueue = { id: hunterId, nextPhase };
    S.phase = 'hunter';
    S.sel = null;
    say('【獵人發動技能】你倒下前舉起獵槍！請選擇一名存活玩家帶走，或選擇不開槍。', 'k', { key: true, to: [hunterId] });
    return;
  }
  // AI 獵人開槍（實測就算沒把握，開槍仍比不開好）
  const target = topSuspectFor(hunterId, alive());
  S.claims.push({ by: hunterId, role: 'hunter', t: hunterId, isWolf: false, day: S.day, kind: 'shot' }); // 主持人公布了獵人身分
  if (target) {
    target.alive = false;
    target.deathCause = 'hunter';
    target.deathDay = S.day;
    // 開槍台詞看情境：夜裡被刀／被查殺我的人／帶頭投我的人／之前就亮過槍
    const caller = S.claims.find(c => c.role === 'seer' && c.by === target.id && c.t === hunterId && c.isWolf);
    const lastV = nextPhase === 'night' && S.voteLog[S.voteLog.length - 1];
    const votedMe = lastV && lastV.voters[target.id] === hunterId;
    const warned = S.claims.some(c => c.role === 'hunter' && c.by === hunterId && c.kind === 'claim');
    const open = nextPhase === 'speak' ? rnd(['昨晚被襲擊的是我——我是獵人！', '狼人殺到獵人了，那我就不客氣了！'])
      : warned ? '我說過投我一定帶走一個，' : rnd(['你們投錯了，我是獵人！', '我是獵人！']);
    const why = caller ? `你把獵人說成狼，你就是假冒預言家的狼` : `${reasonFor(target.id, hunterId)}${votedMe ? '，今天還投了我' : ''}`;
    speakLine(hunterId, `${open}走之前我帶走 ${nm(target.id)}——${why}！`, 'x', true);
    say(`💥 獵人 ${nm(hunterId)} 開槍帶走了 ${nm(target.id)}！`, 'x', { key: true });
  } else {
    say(`獵人 ${nm(hunterId)} 選擇不開槍，沒有帶走任何人。`, 'd', { key: true });
  }
  if (win()) return;
  if (nextPhase === 'speak') afterDawn();
  else { S.day++; night(); }
}

// ── 遺言系統 ──
function leaveLastWords(id, reason) {
  const p = P(id);
  if (p.role === 'seer') {
    const unrepAll = Object.keys(S.checks).map(Number).filter(k => !S.announcedChecks[k]);
    const unrep = unrepAll.find(k => P(k).alive && S.checks[k]) ?? unrepAll.find(k => P(k).alive) ?? unrepAll[0];
    if (unrep != null) {
      S.announcedChecks[unrep] = true;
      addClaim({ by: id, role: 'seer', t: unrep, isWolf: !!S.checks[unrep], day: S.day, kind: 'check' });
      const res = S.checks[unrep] ? '狼人' : '好人';
      speakLine(id, `【遺言】我是真預言家！我查驗過 ${nm(unrep)}，他是${res}${P(unrep).alive ? '，好人別投錯！' : '，雖然他已倒下，大家照這個線索找剩下的狼！'}`, 'k', true);
      return;
    }
    speakLine(id, '【遺言】我是預言家，前面報的查驗都是真的，大家照著走！', 'k', true);
    return;
  }
  if (p.role === 'witch') {
    const saved = Object.values(S.savedTarget).find(k => P(k) && P(k).alive);
    if (saved != null) {
      addClaim({ by: id, role: 'witch', t: saved, isWolf: false, day: S.day, kind: 'silver' });
      speakLine(id, `【遺言】我是女巫，${nm(saved)} 是我用解藥救下來的，可以信任！`, 'k', true);
      adjustSus(saved, -3.5);
      return;
    }
  }
  if (p.role === 'guard') {
    const g = S.guardHistory[S.day], seerC = S.claims.find(c => c.role === 'seer' && P(c.by).alive && getAiSus(id, c.by) < 3);
    const top = !seerC && topSuspectFor(id, alive());
    addClaim({ by: id, role: 'guard', t: id, isWolf: false, day: S.day, kind: 'claim' });
    if (top) adjustSus(top.id, 1.2);
    speakLine(id, `【遺言】我是守衛，${g != null && g !== id && P(g).alive ? `昨晚守的是 ${nm(g)}，` : ''}我走了晚上就沒人守了。${seerC ? `${nm(seerC.by)} 是我信的預言家，好人跟著他走。` : top ? `我最懷疑 ${nm(top.id)}，大家盯緊他。` : '好人要更小心夜裡的刀。'}`, 'k', true);
    return;
  }
  if (p.role === 'wolf' && S.claims.some(c => c.role === 'seer' && c.by === id)) {
    const real = S.claims.find(c => c.role === 'seer' && c.by !== id && P(c.by).alive);
    speakLine(id, real ? `【遺言】我才是真預言家！${nm(real.by)} 是假冒的狼，好人千萬別跟錯！` : '【遺言】我是預言家，我報的查驗都是真的，大家照著走！', 'k', true);
    return;
  }
  if (p.role === 'wolf') {
    const goods = alive().filter(good);
    if (goods.length) {
      const scapegoat = wolfPick(goods); // 跟好人用同一句遺言，把大家的懷疑引到最像狼的好人身上
      speakLine(id, `【遺言】我是好人，如果我出局了，請大家重點盯緊 ${nm(scapegoat.id)}！`, '', false);
      adjustSus(scapegoat.id, 1.2);
      return;
    }
  }
  const top = topSuspectFor(id, alive());
  if (top) {
    speakLine(id, `【遺言】我是好人，如果我出局了，請大家重點盯緊 ${nm(top.id)}！`, '', false);
    adjustSus(top.id, 1.2);
  } else {
    speakLine(id, reason === 'night' ? '【遺言】沒想到首夜就倒了，祝好人順利贏下這局！' : '【遺言】你們投錯好人了，加油找出真狼吧！', '', false);
  }
}

// ── 白天 AI 發言（動態上下文推理）──
function runAiSpeeches() {
  const spoken = new Set();

  // 1. 存活 AI 預言家報查驗（優先報存活查殺 → 存活金水 → 昨晚已倒下的查驗）
  const seer = S.ps.find(p => p.role === 'seer');
  if (seer && seer.alive && !isHuman(seer.id)) {
    const uncheckedAll = Object.keys(S.checks).map(Number).filter(i => !S.announcedChecks[i]);
    const uncheckedAlive = uncheckedAll.filter(i => P(i).alive);
    const wolfFound = uncheckedAlive.find(i => S.checks[i]);
    const targetId = wolfFound != null ? wolfFound : (uncheckedAlive[0] ?? uncheckedAll[0]);
    if (targetId != null) {
      const isWolf = !!S.checks[targetId];
      S.announcedChecks[targetId] = true;
      addClaim({ by: seer.id, role: 'seer', t: targetId, isWolf, day: S.day, kind: 'check' });
      const next = (isWolf && P(targetId).alive) ? null : topSuspectFor(seer.id, alive().filter(p => !(p.id in S.checks) || S.checks[p.id]));
      speakLine(seer.id, seerSpeech(seer.id, targetId, isWolf, next && getAiSus(seer.id, next.id) > 3 ? next.id : null), 'k', true);
      spoken.add(seer.id);

      // AI 狼人視情況悍跳對跳（若場上還沒有狼悍跳過）
      const wolfAlreadyClaimed = S.claims.some(c => c.role === 'seer' && P(c.by).role === 'wolf');
      const fakeWolves = alive().filter(p => p.role === 'wolf' && !isHuman(p.id) && !spoken.has(p.id));
      // 悍跳：被查殺時 60%、預言家發金水時 30%（悍跳有風險，跳越多好人勝率越高：30%/10% 時約 49%，現在約 57%）
      if (!wolfAlreadyClaimed && fakeWolves.length && Math.random() < (isWolf ? 0.6 : 0.3)) {
        // 被查殺的狼自己起跳最自然；假查驗多半發金水，亂報查殺容易被拆穿
        const fw = fakeWolves.find(p => isWolf && p.id === targetId) || rnd(fakeWolves);
        const fakeTargets = alive().filter(p => good(p) && p.id !== seer.id && !S.claims.some(c => c.t === p.id || c.by === p.id));
        const fakeIsWolf = !fakeTargets.length || Math.random() < 0.5;
        const ft = fakeIsWolf ? seer : rnd(fakeTargets);
        if (ft) {
          addClaim({ by: fw.id, role: 'seer', t: ft.id, isWolf: fakeIsWolf, day: S.day, kind: 'check' });
          const nx = fakeIsWolf ? null : wolfPick(alive().filter(p => p.id !== fw.id && p.id !== ft.id));
          speakLine(fw.id, seerSpeech(fw.id, ft.id, fakeIsWolf, nx ? nx.id : null), 'k', true);
          spoken.add(fw.id);
        }
      }
    }
  }

  // 1.5 悍跳的狼人像真預言家一樣每天報一個新查驗：多半發金水，偶爾查殺大家已經在懷疑的好人
  const fake = alive().find(p => p.role === 'wolf' && !isHuman(p.id) && !spoken.has(p.id)
    && S.claims.some(c => c.role === 'seer' && c.by === p.id) && !S.claims.some(c => c.by === p.id && c.day === S.day));
  if (fake) {
    const told = new Set(S.claims.filter(c => c.by === fake.id).map(c => c.t));
    const pool = alive().filter(p => p.id !== fake.id && !told.has(p.id) && !S.claims.some(c => c.by === p.id));
    const goods = pool.filter(good), mates = pool.filter(p => p.role === 'wolf');
    const voters = alive().filter(a => good(a) && !isHuman(a.id));
    const sus = g => voters.reduce((s, a) => s + (a.id === g.id ? 0 : getAiSus(a.id, g.id)), 0);
    const rival = S.claims.find(c => c.role === 'seer' && c.by !== fake.id && P(c.by).alive && !told.has(c.by));
    let t = null, isWolf = false;
    const planned = pool.find(p => p.id === S.seerPlan[fake.id]);
    delete S.seerPlan[fake.id];
    if (rival && Math.random() < 0.6) { t = P(rival.by); isWolf = true; } // 查殺對跳的預言家
    else if (planned) t = planned; // 昨天預告要驗的人，今天照著報（發金水）
    else if (mates.length && Math.random() < 0.15) t = rnd(mates); // 偶爾給隊友發金水保他
    else if (goods.length) t = goods.reduce((b, g) => (sus(g) > sus(b) ? g : b)); // 給大家最懷疑的好人發金水，看起來像在幫好人澄清
    if (t) {
      addClaim({ by: fake.id, role: 'seer', t: t.id, isWolf, day: S.day, kind: 'check' });
      const nx = isWolf ? null : wolfPick(alive().filter(p => p.id !== fake.id && p.id !== t.id));
      speakLine(fake.id, seerSpeech(fake.id, t.id, isWolf, nx ? nx.id : null), 'k', true);
      spoken.add(fake.id);
    }
  }

  // 2. 存活 AI 女巫報救人資訊（若救過的人還活著且尚未公布，或被懷疑）
  const witch = S.ps.find(p => p.role === 'witch');
  if (witch && witch.alive && !isHuman(witch.id) && !spoken.has(witch.id)) {
    // 救過的人今天被跳預言家的指為狼：直接跳女巫保人、反打假預言家
    const savedDay = Object.keys(S.savedTarget).find(d => {
      const t = S.savedTarget[d];
      return t !== witch.id && P(t).alive && S.claims.some(c => c.role === 'seer' && c.t === t && c.isWolf && c.day === S.day && P(c.by).alive);
    });
    if (savedDay != null) {
      const t = S.savedTarget[savedDay];
      const caller = S.claims.find(c => c.role === 'seer' && c.t === t && c.isWolf && c.day === S.day && P(c.by).alive).by;
      addClaim({ by: witch.id, role: 'witch', t, isWolf: false, day: S.day, kind: 'silver' });
      speakLine(witch.id, `${nm(caller)} 說 ${nm(t)} 是狼？我是女巫，第 ${savedDay} 晚被狼襲擊的就是 ${nm(t)}，是我用解藥救的。狼不會殺自己人，${nm(caller)} 連我救的人都硬說是狼，他就是假冒預言家的狼！`, 'k', true);
      spoken.add(witch.id);
      adjustSus(t, -2.6);
      adjustSus(caller, 1.2);
    }
    const savedId = S.savedTarget[S.day];
    if (!spoken.has(witch.id) && savedId != null && P(savedId).alive && savedId !== witch.id && Math.random() < 0.55) {
      addClaim({ by: witch.id, role: 'witch', t: savedId, isWolf: false, day: S.day, kind: 'silver' });
      speakLine(witch.id, rnd([
        `我是女巫。昨晚被狼襲擊的是 ${nm(savedId)}，我用解藥救了他，狼不會殺自己人，他應該是好人。`,
        `我先亮女巫身分：昨晚平安夜是我救的，被襲擊的是 ${nm(savedId)}，他可以先當好人看。`,
      ]), 'k', true);
      spoken.add(witch.id);
      adjustSus(savedId, -2.6);
    }
    const poisoned = S.ps.find(p => ['poison', 'both'].includes(p.deathCause) && p.deathDay === S.day);
    if (!spoken.has(witch.id) && poisoned && Math.random() < 0.5) {
      addClaim({ by: witch.id, role: 'witch', t: poisoned.id, isWolf: true, day: S.day, kind: 'poison' });
      speakLine(witch.id, `我是女巫，昨晚 ${nm(poisoned.id)} 是我毒的——${reasonFor(poisoned.id, witch.id)}，我判斷他是狼。我的毒已經用掉了。`, 'k', true);
      spoken.add(witch.id);
    }
    // 兩瓶藥都用完、還沒跳過：身上沒東西可藏了，把夜裡的資訊一次交代清楚
    if (!spoken.has(witch.id) && !S.pot.save && !S.pot.poison && !S.claims.some(c => c.by === witch.id && c.role === 'witch') && Math.random() < 0.5) {
      const sd = Object.keys(S.savedTarget).find(d => S.savedTarget[d] !== witch.id);
      const pz = S.ps.find(p => ['poison', 'both'].includes(p.deathCause));
      if (sd != null) addClaim({ by: witch.id, role: 'witch', t: S.savedTarget[sd], isWolf: false, day: S.day, kind: 'silver' });
      else addClaim({ by: witch.id, role: 'witch', t: witch.id, isWolf: false, day: S.day, kind: 'claim' });
      speakLine(witch.id, `我是女巫，兩瓶藥都用完了，把資訊講清楚：${sd != null ? `第 ${sd} 晚救了 ${nm(S.savedTarget[sd])}，他應該是好人；` : ''}${pz ? `第 ${pz.deathDay} 晚毒了 ${nm(pz.id)}。` : ''}我沒有藥了，接下來靠大家投票。`, 'k', true);
      spoken.add(witch.id);
      if (sd != null) adjustSus(S.savedTarget[sd], -2);
    }
  }

  // 2.4 AI 守衛：平安夜又剛好守了跳預言家的人，偶爾出來認領（會暴露自己，所以不常跳）
  const guard = S.ps.find(p => p.role === 'guard');
  const gT = guard && S.guardHistory[S.day];
  if (guard && guard.alive && !isHuman(guard.id) && !spoken.has(guard.id) && !S.nightDeaths.length && gT != null && gT !== guard.id && P(gT).alive
    && S.claims.some(c => c.role === 'seer' && c.by === gT) && !S.claims.some(c => c.role === 'witch' && c.day === S.day) && Math.random() < 0.3) {
    addClaim({ by: guard.id, role: 'guard', t: gT, isWolf: false, day: S.day, kind: 'claim' });
    speakLine(guard.id, rnd([
      `我是守衛，昨晚守的就是 ${nm(gT)}。平安夜女巫又沒說話，多半是我守中了——狼想殺的就是他，${nm(gT)} 這個預言家我信。`,
      `我先亮守衛身分：昨晚我守 ${nm(gT)}，結果平安夜。狼第一個想殺的就是他，他是真預言家的機會很大。今晚我不能連守，${nm(gT)} 自己小心。`,
    ]), 'k', true);
    spoken.add(guard.id);
    adjustSus(gT, -1.5);
  }

  // 2.45 守的人還是倒了：不是被毒就是同守同救出事，出來問女巫（只有守衛自己知道守了誰）
  const gDead = gT != null && gT !== guard.id && P(gT).deathDay === S.day && ['wolf', 'poison', 'both'].includes(P(gT).deathCause);
  if (gDead && guard.alive && !isHuman(guard.id) && !spoken.has(guard.id) && Math.random() < 0.5) {
    addClaim({ by: guard.id, role: 'guard', t: gT, isWolf: false, day: S.day, kind: 'claim' });
    speakLine(guard.id, rnd([
      `我是守衛，昨晚守的就是 ${nm(gT)}，結果他還是倒了。不是被毒，就是女巫也救了他、同守同救出事了。女巫可以出來說一下嗎？`,
      `我先亮守衛身分：${nm(gT)} 是我昨晚守的人，守衛擋得住狼殺、擋不住毒。他倒了要嘛是被毒，要嘛是同守同救——女巫，你昨晚有沒有用藥？`,
    ]), 'k', true);
    spoken.add(guard.id);
    const w = S.ps.find(p => p.role === 'witch');
    if (w && w.alive && !isHuman(w.id) && S.savedTarget[S.day] === gT) { // 女巫回應：是同守同救
      addClaim({ by: w.id, role: 'witch', t: gT, isWolf: false, day: S.day, kind: 'silver' });
      speakLine(w.id, `我是女巫，昨晚被狼襲擊的就是 ${nm(gT)}，我也救了他……結果同守同救反而害他出局了。${nm(gT)} 是好人，我的解藥用掉了。`, 'k', true);
      spoken.add(w.id);
    }
  }

  // 2.5 AI 騎士：留到殘局（≤6 人）才決鬥
  const knight = S.ps.find(p => p.role === 'knight');
  const liar = knight && S.claims.find(c => c.role === 'seer' && c.t === knight.id && c.isWolf && c.day === S.day && P(c.by).alive);
  if (liar && knight.alive && !isHuman(knight.id) && !S.duelUsed) {
    spoken.add(knight.id);
    if (duel(knight.id, liar.by, rnd([
      `${nm(liar.by)} 說我是狼？我是騎士，我自己是不是狼我最清楚——你一定是假冒預言家，我現在就跟你決鬥！`,
      `騎士翻牌！${nm(liar.by)} 拿我開刀，真預言家不可能驗出我是狼，我跟你決鬥！`,
    ]))) return true;
  }
  const kOk = knight && knight.alive && !isHuman(knight.id) && !S.duelUsed;
  // 兩個預言家吵不完：騎士直接翻牌決鬥比較像假的那位
  const sc = [...new Set(S.claims.filter(c => c.role === 'seer').map(c => c.by))].filter(id => P(id).alive && id !== (knight && knight.id));
  if (kOk && sc.length > 1) {
    const f = sc.reduce((b, id) => (getAiSus(knight.id, id) > getAiSus(knight.id, b) ? id : b));
    if (getAiSus(knight.id, f) >= KNIGHT_CONTEST) {
      spoken.add(knight.id);
      if (duel(knight.id, f, rnd([
        `兩個預言家吵不完，我直接翻牌幫大家驗——我是騎士，我決鬥 ${nm(f)}！`,
        `騎士翻牌！兩個預言家這樣耗下去只會讓狼佔便宜，我賭 ${nm(f)} 是假冒的，決鬥！`,
      ]))) return true;
    }
  }
  // 昨天放過話的對象還是說服不了我：照說的決鬥
  const kw = S.knightWarn;
  if (kOk && kw && kw.day === S.day - 1 && P(kw.t).alive && getAiSus(knight.id, kw.t) >= 3.5) {
    spoken.add(knight.id);
    if (duel(knight.id, kw.t, `昨天我說過了，${nm(kw.t)} 今天還是說服不了我——我是騎士，決鬥！`)) return true;
  }
  if (kOk && alive().length <= 6) {
    const t = topSuspectFor(knight.id, alive());
    if (t && getAiSus(knight.id, t.id) >= 5) {
      spoken.add(knight.id);
      if (duel(knight.id, t.id)) return true;
    } else if (t && getAiSus(knight.id, t.id) >= 3.5 && !kw && Math.random() < KNIGHT_WARN) {
      // 有點懷疑但還不夠：先放話，不直接跳身分
      S.knightWarn = { day: S.day, t: t.id };
      spoken.add(knight.id);
      speakLine(knight.id, `${nm(t.id)}，你今天的說法我不太買單，${reasonFor(t.id, knight.id).replace(/^他/, '你')}。明天你再說服不了我，我就用我的方式處理你。`);
    }
  }

  // 3. 其他存活 AI 發言（2~3 位）：狼人和好人用同一套說法，不會因為台詞露餡
  const claimants = [...new Set(S.claims.filter(c => c.role === 'seer').map(c => c.by))].filter(id => P(id).alive);
  // 今天被查殺的人一定會站出來回應，其餘隨機
  const calledToday = id => S.claims.some(c => c.role === 'seer' && c.t === id && c.isWolf && c.day === S.day && c.by !== id);
  const others = shuffle(alive().filter(p => !isHuman(p.id) && !spoken.has(p.id)))
    .sort((a, b) => calledToday(b.id) - calledToday(a.id)).slice(0, 3);
  others.forEach(p => {
    spoken.add(p.id);
    const wolf = p.role === 'wolf';
    // 被查殺：喊冤、反咬對方是悍跳（好人說的是真心話，狼人照樣喊冤）
    const called = S.claims.find(c => c.role === 'seer' && c.t === p.id && c.isWolf && c.day === S.day && c.by !== p.id && P(c.by).alive);
    if (called && ['witch', 'hunter', 'guard'].includes(p.role)) {
      const gLast = p.role === 'guard' && S.guardHistory[S.day];
      const silver = p.role === 'witch' && Object.values(S.savedTarget).find(i => P(i).alive && i !== p.id);
      addClaim({ by: p.id, role: p.role, t: p.id, isWolf: false, day: S.day, kind: 'claim' });
      speakLine(p.id, p.role === 'witch'
        ? `${nm(called.by)} 說我是狼？我是女巫！${silver != null ? `${nm(silver)} 就是我救的。` : ''}把神職說成狼的一定是假預言家，今天投 ${nm(called.by)}。`
        : p.role === 'guard'
          ? `${nm(called.by)} 說我是狼？我是守衛！${gLast != null && gLast !== p.id ? `昨晚我守的是 ${nm(gLast)}。` : ''}把守衛說成狼，他一定是假預言家，投我出去晚上就沒人保護大家了。今天投 ${nm(called.by)}。`
          : `我是獵人，${nm(called.by)} 敢說我是狼就是假預言家。要投我也行，我出局一定帶走他。`, 'k', true);
      adjustSus(called.by, 1.2);
      return;
    }
    if (called) {
      speakLine(p.id, rnd([
        `${nm(called.by)} 說我是狼？我自己是好人，我最清楚——他一定是假冒預言家的狼！今天請投 ${nm(called.by)}。`,
        `我是好人！${nm(called.by)} 拿我開刀，說明他根本不是預言家。大家別被他帶走。`,
        `${nm(called.by)} 你驗錯人了吧？我真的是好人，敢隨便指我是狼的才是狼，我今天一定投你。`,
      ]), 'k');
      adjustSus(called.by, 0.6);
      return;
    }
    // 狼人棄保隊友：隊友已經保不住，乾脆跟著好人一起懷疑他，換取好人信任
    const doomed = wolf && doomedMate(p.id);
    if (doomed && Math.random() < 0.3) {
      S.hook[p.id] = { day: S.day, t: doomed.id };
      speakLine(p.id, rnd([
        `${nm(doomed.id)} 我也覺得是狼，${reasonFor(doomed.id, p.id)}，今天我跟著大家投他。`,
        `說真的，大家講的我都同意，${nm(doomed.id)} 怎麼看都不像好人，這輪我投他。`,
        `${nm(doomed.id)} 今天該走了。${reasonFor(doomed.id, p.id)}，我不想再浪費一天。`,
      ]));
      return;
    }
    // 騎士還沒決鬥、昨天被好幾個人投：放話「再推我就翻牌」（不直接跳身分）
    const lastV = S.voteLog[S.voteLog.length - 1];
    const votedMe = lastV ? Object.values(lastV.voters).filter(t => t === p.id).length : 0;
    if (p.role === 'knight' && !S.duelUsed && votedMe >= 2 && Math.random() < 0.5) {
      const top = topSuspectFor(p.id, alive());
      speakLine(p.id, `昨天有 ${votedMe} 票投我？我這張身分很硬，別把票浪費在我身上。${top ? `我比較在意 ${nm(top.id)}，再有人帶風向推我，我就直接翻牌跟他對決。` : ''}`);
      adjustSus(p.id, -0.8);
      return;
    }
    // 獵人昨天被好幾個人投：暗示自己有槍（不直接跳身分）
    if (p.role === 'hunter' && votedMe >= 2 && Math.random() < 0.5) {
      const top = topSuspectFor(p.id, alive());
      speakLine(p.id, rnd([
        `昨天 ${votedMe} 票投我？投我可以，但我走的時候不會一個人走。${top ? `我第一個要算帳的就是 ${nm(top.id)}。` : ''}`,
        `要推我的想清楚，我這張身分出局對狼比較虧。${top ? `真要找狼，先看看 ${nm(top.id)}。` : ''}`,
      ]));
      adjustSus(p.id, -0.8);
      return;
    }
    // 女巫還有毒、昨天被推票：暗示手上有東西（不直接跳）
    if (p.role === 'witch' && S.pot.poison && votedMe >= 2 && Math.random() < 0.5) {
      const top = topSuspectFor(p.id, alive());
      speakLine(p.id, `先別急著推我，我手上還有東西。${top ? `${nm(top.id)} 一直帶風向，我今晚會好好想想要不要處理他。` : ''}`);
      adjustSus(p.id, -0.8);
      return;
    }
    // 守衛昨天被推票：暗示自己晚上有在做事（不直接跳）
    if (p.role === 'guard' && votedMe >= 2 && Math.random() < 0.5) {
      const top = topSuspectFor(p.id, alive());
      speakLine(p.id, rnd([
        `昨天 ${votedMe} 票投我？我晚上是有在做事的，投我出去等於拆掉好人的盾。${top ? `要找狼先看 ${nm(top.id)}。` : ''}`,
        `我不方便講太多，但我出局對好人很虧，晚上會少一層保護。${top ? `${nm(top.id)} 比我更值得投。` : ''}`,
      ]));
      adjustSus(p.id, -0.8);
      return;
    }
    // 村民（和裝民的狼）被推票：自報平民，叫大家別浪費票
    const asVil = p.role === 'vil' || wolf;
    if (asVil && votedMe >= 2 && Math.random() < 0.5) {
      const t = wolf ? wolfPick(alive().filter(x => x.id !== p.id)) : topSuspectFor(p.id, alive());
      speakLine(p.id, rnd([
        `昨天有 ${votedMe} 票投給我？我是平民，沒技能也沒什麼好藏的，投我出去只是浪費一輪。${t ? `${nm(t.id)} 比我可疑多了。` : ''}`,
        `我就只是個普通平民，你們要投我我也擋不住，但投完就會發現投錯了。${t ? `我建議看 ${nm(t.id)}——${reasonFor(t.id, p.id)}。` : ''}`,
      ]));
      return;
    }
    // 推敲昨晚出局者：只看公開的夜死名單（排除女巫已公開認領毒殺的），不偷看祕密死因
    const publicNightPool = (S.nightDeaths || []).filter(id => !S.claims.some(c => c.role === 'witch' && c.kind === 'poison' && c.t === id && c.day === S.day));
    const victimId = publicNightPool.length === 1 ? publicNightPool[0] : (publicNightPool.length > 1 ? rnd(publicNightPool) : null);
    const victim = victimId != null ? P(victimId) : null;
    const lastVote = victim && S.voteLog.length && S.voteLog[S.voteLog.length - 1].voters[victim.id];
    if (asVil && lastVote != null && lastVote !== p.id && P(lastVote).alive && (!wolf || good(P(lastVote))) && Math.random() < 0.35) {
      speakLine(p.id, rnd([
        `昨晚倒的是 ${nm(victim.id)}，他昨天投的是 ${nm(lastVote)}。狼挑他下手，會不會是怕他繼續懷疑 ${nm(lastVote)}？${nm(lastVote)} 要好好解釋。`,
        `我在想狼為什麼挑 ${nm(victim.id)} 下手——他前一天一直在針對 ${nm(lastVote)}。這條線我會跟。`,
      ]));
      if (!wolf) adjustSus(lastVote, 0.3);
      return;
    }
    // 被預言家驗出是好人：表態相信哪一邊
    const gold = S.claims.find(c => c.role === 'seer' && c.t === p.id && !c.isWolf && c.day === S.day && P(c.by).alive);
    // 有兩位預言家時，好人只在自己也信對方時才跟，不然直說驗我是好人不代表你就是真預言家
    const rival = gold && claimants.find(id => id !== gold.by);
    if (gold && rival != null && !wolf && getAiSus(p.id, gold.by) > getAiSus(p.id, rival)) {
      speakLine(p.id, `${nm(gold.by)} 說我是好人，但我是好人不代表他就是真預言家。兩邊比起來我還是比較信 ${nm(rival)}。`);
      adjustSus(gold.by, 0.6);
      return;
    }
    if (gold && Math.random() < 0.6) {
      const t = wolf ? wolfPick(alive().filter(x => x.id !== p.id && x.id !== gold.by)) : topSuspectFor(p.id, alive().filter(x => x.id !== gold.by));
      speakLine(p.id, `${nm(gold.by)} 驗出我是好人，謝謝信任。${t ? `我跟著 ${nm(gold.by)} 走，今天我比較想投 ${nm(t.id)}。` : ''}`);
      return;
    }
    // 兩位預言家時表態選邊：好人挺比較可信的；狼人多半挺假冒預言家的隊友，有時反過來挺真預言家騙信任
    if (claimants.length > 1 && !claimants.includes(p.id) && Math.random() < 0.5) {
      const mate = claimants.find(id => P(id).role === 'wolf');
      const side = wolf
        ? (mate != null && Math.random() < 0.65 ? mate : claimants.find(id => P(id).role !== 'wolf'))
        : claimants.reduce((b, id) => (getAiSus(p.id, id) < getAiSus(p.id, b) ? id : b));
      if (side != null) {
        const foe = claimants.find(id => id !== side);
        speakLine(p.id, rnd([
          `兩個預言家我信 ${nm(side)}，${nm(foe)} 的查驗聽起來比較像編的。`,
          `我信 ${nm(side)}，他報查驗的邏輯比較順；${nm(foe)} 跳出來的時機太巧了。`,
          `兩個預言家比起來我選 ${nm(side)} 這邊，今天先把 ${nm(foe)} 投出去看看。`,
        ]));
        adjustSus(foe, 0.6);
        return;
      }
    }
    // 依把握程度說話：很有把握就直接點名；半信半疑就說「傾向」；沒頭緒就講性格台詞（狼人隨機挑一種語氣裝得一樣）
    const t = wolf ? (Math.random() < 0.75 ? wolfPick(alive().filter(x => x.id !== p.id)) : null) : topSuspectFor(p.id, alive());
    const sure = t == null ? 0 : wolf ? rnd([8, 6, 3.5]) : getAiSus(p.id, t.id);
    if (t != null && sure > 3) {
      const why = reasonFor(t.id, p.id);
      speakLine(p.id, rnd(sure >= 7.5 ? [
        `我很確定 ${nm(t.id)} 是狼，${why}，這輪我投他。`,
        `${why}——${nm(t.id)} 我幾乎可以確定了，大家集中票。`,
        `不用再猶豫了，今天投 ${nm(t.id)}，${why}。`,
      ] : sure >= 5 ? [
        `我最懷疑 ${nm(t.id)}，${why}，這輪我投他。`,
        `${why}，所以我覺得 ${nm(t.id)} 很可疑。`,
        `大家注意 ${nm(t.id)}——${why}。`,
      ] : [
        ...(asVil ? [`我這邊是平民視角，沒有夜裡的資訊，只能從發言判斷：${nm(t.id)}${why.replace(/^他/, '')}，我先投他。`] : []),
        `資訊還不多，硬要選的話我會投 ${nm(t.id)}，${why}。`,
        `我還沒很確定，目前比較在意 ${nm(t.id)}，${why}，有不同看法可以說服我。`,
        `${nm(t.id)} 我先打個問號，${why}，再聽聽其他人怎麼說。`,
      ]));
      adjustSus(t.id, sure >= 5 ? 0.6 : 0.3);
      return;
    }
    const pool = TRAIT_LINES[p.trait] || TRAIT_LINES.calm;
    speakLine(p.id, rnd(pool));
  });
  return false;
}

// ── 玩家白天發言互動 ──
function playerSpeakSeer(targetId) {
  const isWolf = !!S.checks[targetId];
  const tAlive = P(targetId).alive;
  S.announcedChecks[targetId] = true;
  addClaim({ by: ME, role: 'seer', t: targetId, isWolf, day: S.day, kind: 'check' });
  const msg = tAlive
    ? (isWolf ? `我是預言家！昨晚查驗 ${nm(targetId)} 是狼人，請大家跟我投他出局！` : `我是預言家！昨晚查驗 ${nm(targetId)} 是好人，大家可以保他！`)
    : `我是預言家！我查驗過 ${nm(targetId)}，他是${isWolf ? '狼人' : '好人'}，雖然他已倒下，大家照這個線索找剩下的狼！`;
  speakLine(ME, msg, 'k', true);

  // 若你是真預言家，存活的 AI 狼人可能跳出來跟你對跳（被你查殺的狼最常跳）
  const wolfAlreadyClaimed = S.claims.some(c => c.role === 'seer' && P(c.by).role === 'wolf');
  const fakeWolves = alive().filter(p => p.role === 'wolf' && !isHuman(p.id));
  if (!wolfAlreadyClaimed && fakeWolves.length && Math.random() < (isWolf ? 0.6 : 0.3)) {
    const fw = fakeWolves.find(p => isWolf && p.id === targetId) || rnd(fakeWolves);
    const fakeTargets = alive().filter(p => good(p) && p.id !== ME && !S.claims.some(c => c.t === p.id || c.by === p.id));
    const fakeIsWolf = !fakeTargets.length || Math.random() < 0.5;
    const ft = fakeIsWolf ? P(ME) : rnd(fakeTargets);
    if (ft) {
      addClaim({ by: fw.id, role: 'seer', t: ft.id, isWolf: fakeIsWolf, day: S.day, kind: 'check' });
      const nx = fakeIsWolf ? null : wolfPick(alive().filter(p => p.id !== fw.id && p.id !== ft.id));
      speakLine(fw.id, seerSpeech(fw.id, ft.id, fakeIsWolf, nx ? nx.id : null), 'k', true);
    }
  }
  finishPlayerSpeech();
}

function playerSpeakWitchSilver() {
  const saved = Object.values(S.savedTarget).reverse().find(id => P(id) && P(id).alive && id !== ME);
  if (saved == null) return;
  addClaim({ by: ME, role: 'witch', t: saved, isWolf: false, day: S.day, kind: 'silver' });
  speakLine(ME, `我是女巫，我用解藥救過 ${nm(saved)}，請大家先不要投他！`, 'k', true);
  adjustSus(saved, -3.2);
  finishPlayerSpeech();
}

function playerSpeakHunter() {
  addClaim({ by: ME, role: 'hunter', t: ME, isWolf: false, day: S.day, kind: 'claim' });
  speakLine(ME, '我直接攤牌，我是獵人！狼人少來惹我，好人別亂推我！', 'k', true);
  adjustSus(ME, -2.5);
  finishPlayerSpeech();
}

function playerSpeakGuard() {
  const g = S.guardHistory && S.guardHistory[S.day];
  addClaim({ by: ME, role: 'guard', t: g != null ? g : ME, isWolf: false, day: S.day, kind: 'claim' });
  const detail = g == null ? '' : g === ME ? '昨晚我守了自己，' : `昨晚我守的是 ${nm(g)}，`;
  speakLine(ME, `我是守衛！${detail}今晚我會繼續保護好人，請別誤投我！`, 'k', true);
  adjustSus(ME, -2.0);
  if (g != null && g !== ME && P(g).alive && !S.nightDeaths.length) adjustSus(g, -1.2);
  finishPlayerSpeech();
}

function playerSpeakFakeSeer(targetId, fakeIsWolf) {
  addClaim({ by: ME, role: 'seer', t: targetId, isWolf: fakeIsWolf, day: S.day, kind: 'check' });
  const msg = fakeIsWolf
    ? `我是預言家！昨晚查驗 ${nm(targetId)} 是狼人，今天把他投出去！`
    : `我是預言家！昨晚查驗 ${nm(targetId)} 是好人，請大家信任我！`;
  speakLine(ME, msg, 'k', true);
  finishPlayerSpeech();
}

function playerSpeakAccuse(targetId) {
  S.publicSus.push({ by: ME, t: targetId, dir: 1, day: S.day });
  speakLine(ME, `我覺得 ${nm(targetId)} 的發言和立場最可疑，建議大家今天重點關注他！`);
  adjustSus(targetId, 1.9);
  finishPlayerSpeech();
}

function playerSpeakDefend(targetId) {
  S.publicSus.push({ by: ME, t: targetId, dir: -1, day: S.day });
  speakLine(ME, `我聽起來覺得 ${nm(targetId)} 像是好人，今天建議先保他。`);
  adjustSus(targetId, -1.6);
  finishPlayerSpeech();
}

// 逐句解析自由發言中的正負面立場（先判否定詞與保人詞，避免「阿明不是狼」被反向當成踩人）
function analyzeFreeText(text) {
  const posRe = /不是狼|不像狼|非狼|不是壞人|不覺得.{0,6}是狼|不認為.{0,6}是狼|不太像狼|別投|不要投|別踩|不懷疑|好人|金水|銀水|保|信任|真的|無辜|可信|清白/;
  const negRe = /狼|懷疑|可疑|踩|投|假|悍跳|出他|出掉|怪|殺|騙/;
  const clauses = text.split(/[，。！？；,\.!?\n]+/).filter(Boolean);
  const mentioned = alive().filter(p => p.id !== ME && text.includes(p.name));
  const sentiments = {};

  mentioned.forEach(p => {
    const seg = clauses.filter(c => c.includes(p.name)).join(' ') || text;
    if (posRe.test(seg)) {
      sentiments[p.id] = 'pos';
      adjustSus(p.id, -1.5);
    } else if (negRe.test(seg)) {
      sentiments[p.id] = 'neg';
      adjustSus(p.id, 1.8);
    } else {
      sentiments[p.id] = 'neu';
    }
  });
  return { mentioned, sentiments };
}

function playerSpeakCustom(rawText) {
  const text = String(rawText || '').trim().slice(0, 120);
  if (!text) return;
  speakLine(ME, text, '', false);

  const { mentioned, sentiments } = analyzeFreeText(text);

  // 挑一位相關的存活 AI 即時回應你的發言
  const responder = mentioned.find(p => !isHuman(p.id)) || rnd(alive().filter(p => !isHuman(p.id)));
  if (responder) {
    const dir = sentiments[responder.id];
    const fallback = dir === 'neg'
      ? '你別亂扣帽子，我可是好人，大家聽我解釋！'
      : dir === 'pos'
        ? '謝謝你願意相信我，我也會站在好人這邊！'
        : '我聽到你的觀點了，待會投票我會把這點算進去。';
    const intent = `剛才「${P(ME).name}」發言說：「${text}」。請以你的身分與性格簡短直接回應他的這句話，並表達你的立場。`;
    speakLine(responder.id, fallback, '', false, intent);
  }
  finishPlayerSpeech();
}

function finishLastWords() {
  const q = S.lwQueue;
  if (!q) return;
  q.ids.shift();
  if (q.ids.length) {
    S.sel = null;
    return;
  }
  S.lwQueue = null;
  if (q.reason === 'night') finishDawnDeaths(q.deadIds || []);
  else finishExile(q.outId);
}

function finishExile(outId) {
  const outP = P(outId);
  if (outP.role === 'hunter' && alive().length > 1) {
    return triggerHunter(outId, 'night');
  }
  if (win()) return;
  S.day++;
  night();
}

function finishPlayerSpeech() {
  S.spokeToday = true;
  S.speechMode = 'none';
  if (!S.done.includes(ME)) S.done.push(ME);
  S.sel = null;
  advanceDay();
}

// ── 白天要等所有存活真人都發言／投票完，才進下一步 ──
function waitingOn() {
  if (S.phase === 'pkSpeak') {
    return S.pkList.filter(id => P(id)?.alive && isHuman(id) && !S.done.includes(id));
  }
  if (S.phase === 'lastWords') {
    return S.lwQueue && S.lwQueue.ids.length ? [S.lwQueue.ids[0]] : [];
  }
  if (!['speak', 'vote', 'pk'].includes(S.phase)) return [];
  return alive()
    .filter(p => isHuman(p.id) && !S.done.includes(p.id) && !(S.phase === 'pk' && S.pkList.includes(p.id)))
    .map(p => p.id);
}
function advanceDay() {
  if (waitingOn().length) return;
  if (S.phase === 'speak') {
    S.phase = 'vote';
    S.done = [];
    S.votes = {};
  } else if (S.phase === 'pkSpeak') {
    S.phase = 'pk';
    S.done = [];
    S.votes = {};
  } else if (S.phase === 'vote' || S.phase === 'pk') {
    castVote(S.votes, S.phase === 'pk');
  }
}
function castMine(t) {
  S.votes[ME] = t;
  if (!S.done.includes(ME)) S.done.push(ME);
  S.sel = null;
  advanceDay();
}

// 真人斷線改由電腦接手：若正在等他，讓電腦補上這一步
function aiTakeOver(seat) {
  const r = P(seat).role, ph = S.phase;
  if (ph === 'guard' && r === 'guard') toGuard();
  else if (ph === 'wolf' && !alive().some(p => p.role === 'wolf' && isHuman(p.id))) toWolf();
  else if (ph === 'seer' && r === 'seer') toSeer();
  else if (ph === 'witch' && r === 'witch') toWitch();
  else if (ph === 'hunter' && S.hunterQueue && S.hunterQueue.id === seat) {
    const q = S.hunterQueue;
    S.hunterQueue = null;
    triggerHunter(seat, q.nextPhase);
  } else if (ph === 'lastWords' && S.lwQueue && S.lwQueue.ids[0] === seat) {
    leaveLastWords(seat, S.lwQueue.reason);
    finishLastWords();
  } else advanceDay();
}

// ── 投票與平票 PK ──
function castVote(votes, isPk = false) {
  const al = alive();
  const candidates = isPk ? S.pkList.map(P).filter(p => p.alive) : al;
  const tally = {};
  const voteDetails = {};
  const lines = [];

  // 狼隊協同集火目標
  const wolfGoal = (() => {
    const t = wolfPick(candidates);
    return t ? t.id : null;
  })();

  al.forEach(p => {
    let t = null;
    if (isPk && S.pkList.includes(p.id)) return; // PK 台上的人不投票
    if (isHuman(p.id)) {
      t = (votes || {})[p.id] ?? null;
    } else if (p.role === 'wolf') {
      const d = doomedMate(p.id, candidates);
      const hooked = S.hook[p.id] && S.hook[p.id].day === S.day && S.hook[p.id].t;
      t = d && hooked === d.id ? d.id : wolfGoal; // 說了倒鉤才投隊友（全員倒鉤時好人勝率掉到 36%，太強）
    } else {
      const pool = candidates.filter(c => c.id !== p.id);
      const pick = topSuspectFor(p.id, pool);
      t = pick ? pick.id : null;
    }

    if (t == null) {
      lines.push(`${nm(p.id)} 棄票`);
    } else {
      tally[t] = (tally[t] || 0) + 1;
      (voteDetails[t] ||= []).push(p.id);
      lines.push(`${nm(p.id)}→${nm(t)}`);
    }
  });

  S.lastVotes = tally;
  const voters = {};
  Object.entries(voteDetails).forEach(([t, vs]) => vs.forEach(v => { voters[v] = Number(t); }));
  S.voteLog.push({ day: S.day, voters });
  say(`${isPk ? 'PK 投票' : '投票'}：${lines.join('、')}`, '', { key: true, votes: voteDetails });

  const vals = Object.values(tally);
  const max = vals.length ? Math.max(...vals) : 0;
  const top = max > 0 ? Object.keys(tally).map(Number).filter(k => tally[k] === max) : [];

  if (!top.length) {
    say('全員棄票，今天無人放逐。', 'd', { key: true });
    S.day++;
    return night();
  }

  if (top.length > 1) {
    if (!isPk) {
      // 進入平票 PK 輪！
      S.pkList = top;
      S.sel = null;
      S.done = [];
      S.votes = {};
      say(`⚖️ ${top.map(nm).join('、')} 同得 ${max} 票，進入平票 PK 辯論！`, 'k', { key: true });
      top.forEach(id => {
        if (!isHuman(id)) {
          const p = P(id);
          const defense = S.claims.some(c => c.role === 'seer' && c.by === id) ? '我是真預言家，投我出局好人就完了！'
            : p.role === 'witch' ? '我是女巫，千萬別投錯我！'
            : p.role === 'hunter' ? '我是獵人，投我出局我就開槍！'
            : p.role === 'knight' && !S.duelUsed ? '我是騎士，留著我還能決鬥找狼！'
            : p.role === 'guard' ? '我是守衛，投我出局，晚上就沒人保護大家了！'
            : '我真的是好人，請大家改投另一位！';
          if (['witch', 'hunter', 'guard'].includes(p.role) || (p.role === 'knight' && !S.duelUsed)) {
            addClaim({ by: id, role: p.role, t: id, isWolf: false, day: S.day, kind: 'claim' });
          }
          speakLine(id, `【PK 辯論】${defense}`, '', false);
        }
      });
      S.phase = top.some(isHuman) ? 'pkSpeak' : 'pk';
      return;
    }
    say(`二次平票（${top.map(nm).join('、')} 各 ${max} 票），今日無人放逐。`, 'd', { key: true });
    S.pkList = [];
    S.day++;
    return night();
  }

  // 唯一最高票 → 放逐！
  const outId = top[0];
  const outP = P(outId);
  outP.alive = false;
  outP.deathCause = 'vote';
  outP.deathDay = S.day;
  S.pkList = [];
  say(`${nm(outId)} 被投票放逐（${max} 票）。`, 'x', { key: true });

  // 遺言階段（真人被放逐且戰局未結束或身為獵人時，可親自留下遺言）
  if (!isHuman(outId)) {
    leaveLastWords(outId, 'vote');
    return finishExile(outId);
  }
  const wLeft = alive().filter(p => p.role === 'wolf').length;
  const gLeft = alive().length - wLeft;
  if ((wLeft > 0 && wLeft < gLeft) || (outP.role === 'hunter' && alive().length > 1)) {
    S.lwQueue = { ids: [outId], reason: 'vote', outId };
    S.phase = 'lastWords';
    S.sel = null;
    return;
  }
  finishExile(outId);
}

function win() {
  const w = alive().filter(p => p.role === 'wolf').length;
  const g = alive().length - w;
  if (w > 0 && w < g) return false;
  S.phase = 'end';
  S.winner = w > 0 ? 'wolf' : 'good';
  say(
    w > 0 ? '🐺 狼人人數已不低於好人，掌控村莊，狼人陣營勝利！' : '✨ 狼人全數出局，村莊重歸平靜，好人陣營勝利！',
    'x',
    { key: true }
  );
  return true;
}

// ── 可選目標判定與標籤 ──
function myTurn() {
  if (!S.ps) return false;
  if (S.phase === 'hunter') return !!S.hunterQueue && S.hunterQueue.id === ME;
  if (S.phase === 'lastWords') return !!S.lwQueue && S.lwQueue.ids[0] === ME;
  const m = me();
  if (!m.alive) return false;
  if (['guard', 'wolf', 'seer', 'witch'].includes(S.phase)) return m.role === S.phase;
  return waitingOn().includes(ME);
}

function pickable(p) {
  if (!S.ps || !p.alive || !myTurn()) return false;
  if (S.phase === 'hunter') return p.id !== ME;
  if (S.phase === 'guard') return p.id !== S.lastGuard;
  if (S.phase === 'wolf') return true; // 狼人可刀好人（亦可自刀戰術）
  if (S.phase === 'seer') return p.id !== ME && !(p.id in S.checks);
  if (S.phase === 'witch') return p.id !== ME && !!S.pot.poison;
  if (S.phase === 'speak') return p.id !== ME;
  if (S.phase === 'vote') return p.id !== ME;
  if (S.phase === 'pk') return S.pkList.includes(p.id);
  return false;
}

function tag(p) {
  const tags = [];
  if (S.mp && isHuman(p.id)) tags.push('<em class="c">玩家</em>');
  if (S.phase === 'end' || ME < 0) { // 結束或主持人：公開所有身分
    const r = ROLES[p.role];
    tags.push(`<em class="${p.role === 'wolf' ? 'w' : 'g'}">${r.icon} ${r.name}</em>`);
  } else {
    if (p.id === ME) {
      const r = ROLES[p.role];
      tags.push(`<em class="${p.role === 'wolf' ? 'w' : 'g'}">${r.icon} ${r.name}</em>`);
    }
    if (me().role === 'wolf' && p.role === 'wolf' && p.id !== ME) {
      tags.push('<em class="w">🐺 狼隊友</em>');
    }
    if (me().role === 'seer' && p.id in S.checks) {
      tags.push(S.checks[p.id] ? '<em class="w">驗出狼</em>' : '<em class="g">驗過好人</em>');
    }
    if (me().role === 'witch' && Object.values(S.savedTarget).includes(p.id) && p.id !== ME) {
      tags.push('<em class="g">被救過</em>');
    }
    // 公開跳牌標記
    const claimedSeer = S.claims.some(c => c.role === 'seer' && c.by === p.id);
    if (claimedSeer && p.id !== ME) tags.push('<em class="c">自稱預言家</em>');
    const claimedWitch = S.claims.some(c => c.role === 'witch' && c.by === p.id);
    if (claimedWitch && p.id !== ME) tags.push('<em class="c">自稱女巫</em>');
    const claimedHunter = S.claims.some(c => c.role === 'hunter' && c.by === p.id);
    if (claimedHunter && p.id !== ME) tags.push('<em class="c">自稱獵人</em>');
    const claimedGuard = S.claims.some(c => c.role === 'guard' && c.by === p.id);
    if (claimedGuard && p.id !== ME) tags.push('<em class="c">自稱守衛</em>');
    if (S.claims.some(c => c.role === 'knight' && c.by === p.id) && p.id !== ME) {
      const proved = S.claims.some(c => c.role === 'knight' && c.by === p.id && c.kind === 'duel');
      tags.push(`<em class="c">${proved ? '騎士' : '自稱騎士'}</em>`);
    }
  }
  if (S.phase === 'pk' && S.pkList.includes(p.id)) {
    tags.push('<em class="w">PK</em>');
  }
  if (S.lastVotes && S.lastVotes[p.id]) {
    tags.push(`<em class="v">${S.lastVotes[p.id]}票</em>`);
  }
  return tags.length ? `<span class="tags">${tags.join('')}</span>` : '';
}

// ── 面板 HTML 產生器 ──
const btn = (a, t, dis, cls = '', data = '') =>
  `<button class="b${cls ? ' ' + cls : ''}" data-a="${a}"${data}${dis ? ' disabled' : ''}>${t}</button>`;

// 目標下拉選單：列出這個階段能選的人，和點 3D 角色同步（three.js 綁 onchange）
function targetSelect() {
  const opts = S.ps.filter(pickable);
  if (!opts.length) return '';
  return `
      <div class="free-chat">
        <select id="sel-target" aria-label="選擇對象">
          <option value="">— 選擇對象 —</option>
          ${opts.map(p => `<option value="${p.id}"${S.sel === p.id ? ' selected' : ''}>${p.name}（${p.title}）</option>`).join('')}
        </select>
      </div>`;
}

function panel() {
  const s = S.sel;
  const sn = s != null && S.ps ? P(s).name : '';

  if (S.phase === 'start' && NET.role === 'client') return netClientLobby();
  if (S.phase === 'start') {
    const modeOpts = Object.values(MODES).map(m =>
      `<button class="chip${S.mode === m.id ? ' on' : ''}" data-mode="${m.id}"><strong>${m.short}</strong><small>${m.summary}</small></button>`
    ).join('');
    const prefList = [
      ['random', '🎲 隨機身分'],
      ['wolf', '🐺 狼人'],
      ['seer', '🔮 預言家'],
      ['witch', '🧪 女巫'],
      ['hunter', '🏹 獵人'],
      ['knight', '⚔️ 騎士'],
      ['guard', '🪖 守衛'],
      ['vil', '🛡️ 村民'],
    ].filter(([k]) => k === 'random' || MODES[S.mode].roles.includes(k));
    const prefOpts = prefList.map(([k, lbl]) =>
      `<button class="pill${S.rolePref === k ? ' on' : ''}" data-pref="${k}">${lbl}</button>`
    ).join('');

    return `
      <div class="phead"><span class="badge night">🌙 月下村莊</span><h2>準備入座</h2></div>
      <p>選擇角色配置與想玩的身分。夜晚依序：（守衛守護 →）狼人襲擊 → 預言家查驗 → 女巫用藥；白天發言推理、平票 PK 放逐。</p>
      <div class="grp"><label>角色配置</label><div class="chips">${modeOpts}</div></div>
      ${NET.role === 'host' ? '' : `<div class="grp"><label>體驗身分</label><div class="pills">${prefOpts}</div></div>`}
      ${netLobbyBox()}
      <div class="btns">${btn('start', '⚔️ 開始遊戲', false, 'primary')}</div>`;
  }

  if (S.phase !== 'end' && !myTurn()) return waitPanel();

  if (S.phase === 'guard') {
    const last = S.lastGuard === ME ? '昨晚守了自己，今晚不能再守自己。'
      : S.lastGuard != null ? `昨晚守了 <b>${nm(S.lastGuard)}</b>，今晚不能再守他。` : '';
    return `
      <div class="phead"><span class="badge night">🪖 守衛睜眼</span><h2>守護一名玩家</h2></div>
      <p>${last}被守護的人今晚不會被狼人殺死（擋不住毒藥；若女巫同一晚也救他，反而會死）。可以守自己。${s != null ? `<br>守護目標：<b>${sn}</b>` : ''}</p>
${targetSelect()}
      <div class="btns">
        ${btn('guard', '🪖 守護', s == null, 'primary')}
        ${btn('guardSkip', '不守人', false, 'alt')}
      </div>`;
  }

  if (S.phase === 'wolf') {
    const warnSelf = s != null && P(s).role === 'wolf' ? '（⚠️ 襲擊自己或隊友的戰術）' : '';
    const sugHint = S.wolfSuggest != null ? `隊友建議：<b>${nm(S.wolfSuggest)}</b>。` : '';
    const multiHumanWolf = alive().filter(p => p.role === 'wolf' && isHuman(p.id)).length > 1 ? '（多位真人狼人時，任一狼人按確認即鎖定今晚目標）' : '';
    return `
      <div class="phead"><span class="badge red">🐺 狼人睜眼</span><h2>選擇今晚的獵物</h2></div>
      <p>${sugHint}從下拉選單或點 3D 角色選擇襲擊目標。${multiHumanWolf}${s != null ? `<br>已選目標：<b>${sn}</b>${warnSelf}` : ''}</p>
${targetSelect()}
      <div class="btns">${btn('kill', '🩸 確認襲擊', s == null, 'primary')}</div>`;
  }

  if (S.phase === 'seer') {
    const anyLeft = S.ps.some(pickable);
    return `
      <div class="phead"><span class="badge seer">🔮 預言家睜眼</span><h2>查驗一名玩家</h2></div>
      <p>選擇一位尚未查驗的存活玩家，窺探其真實陣營。${s != null ? `<br>查驗目標：<b>${sn}</b>` : ''}</p>
${targetSelect()}
      <div class="btns">
        ${btn('check', '✨ 開始查驗', s == null, 'primary')}
        ${anyLeft ? '' : btn('skip', '全都驗過了，略過', false, 'alt')}
      </div>`;
  }

  if (S.phase === 'witch') {
    const canSeeVictim = !!S.pot.save;
    const selfBlocked = S.kill === ME && !canWitchSelfSave();
    const victimText = !canSeeVictim
      ? '解藥已用盡，無法得知今晚誰被襲擊。'
      : S.kill != null
        ? `今晚 <b>${nm(S.kill)}</b> 遭到狼人襲擊！${selfBlocked ? '（次夜起不可自救）' : (S.kill === ME ? '（首夜可自救）' : '')}`
        : '今晚無人遭到狼人襲擊。';
    return `
      <div class="phead"><span class="badge witch">🧪 女巫睜眼</span><h2>調和魔藥</h2></div>
      <p>${victimText}<br>每夜限用一瓶藥。${S.pot.poison ? '若要使用毒藥，請先點選目標。' : '毒藥已用盡。'}${s != null ? `<br>毒藥目標：<b>${sn}</b>` : ''}</p>
${targetSelect()}
      <div class="btns">
        ${btn('save', `💚 用解藥救人 (${S.pot.save})`, !canPlayerWitchSave(), 'good')}
        ${btn('poison', `☠️ 用毒藥 (${S.pot.poison})`, !(S.pot.poison && s != null), 'primary')}
        ${btn('pass', '不用藥，天亮', false, 'alt')}
      </div>`;
  }

  if (S.phase === 'hunter') {
    return `
      <div class="phead"><span class="badge red">🏹 獵人開槍</span><h2>臨終反擊！</h2></div>
      <p>你在出局前扣下板機！選擇一名存活玩家帶走，或選擇不開槍。${s != null ? `<br>瞄準目標：<b>${sn}</b>` : ''}</p>
${targetSelect()}
      <div class="btns">
        ${btn('shoot', '💥 開槍帶走', s == null, 'primary')}
        ${btn('holdFire', '不開槍', false, 'alt')}
      </div>`;
  }

  if (S.phase === 'speak') {
    const unrepChecks = me().role === 'seer'
      ? Object.keys(S.checks).map(Number).filter(i => !S.announcedChecks[i])
      : [];
    const savedAlive = me().role === 'witch'
      ? Object.values(S.savedTarget).reverse().find(id => P(id) && P(id).alive && id !== ME)
      : null;
    const alreadySilver = savedAlive != null && S.claims.some(c => c.by === ME && c.role === 'witch' && c.t === savedAlive);
    const alreadyHunter = S.claims.some(c => c.by === ME && c.role === 'hunter');
    const alreadyGuard = S.claims.some(c => c.by === ME && c.role === 'guard');

    const roleBtns = [];
    unrepChecks.forEach(id => {
      const deadTag = P(id).alive ? '' : '（已出局）';
      const label = S.checks[id] ? `🔮 報出狼人：${nm(id)}${deadTag}` : `🔮 報出好人：${nm(id)}${deadTag}`;
      roleBtns.push(btn('speakSeer', label, false, S.checks[id] ? 'primary' : 'good', ` data-t="${id}"`));
    });
    if (savedAlive != null && !alreadySilver) {
      roleBtns.push(btn('speakSilver', `🧪 公開救過的人：${nm(savedAlive)}`, false, 'good'));
    }
    if (me().role === 'hunter' && !alreadyHunter) {
      roleBtns.push(btn('speakHunter', '🏹 公開自己是獵人', false, 'alt'));
    }
    if (me().role === 'guard' && !alreadyGuard) {
      roleBtns.push(btn('speakGuard', '🪖 公開自己是守衛', false, 'good'));
    }
    if (me().role === 'knight' && !S.duelUsed) {
      roleBtns.push(btn('duel', `⚔️ 翻牌決鬥${sn ? '：' + sn : ''}`, s == null, 'primary'));
    }
    if (me().role === 'wolf') {
      roleBtns.push(btn('fakeKill', `🎭 冒充預言家，說${sn || '他'}是狼`, s == null, 'alt'));
      roleBtns.push(btn('fakeGold', `🎭 冒充預言家，說${sn || '他'}是好人`, s == null, 'alt'));
    }

    return `
      <div class="phead"><span class="badge day">☀️ 第 ${S.day} 天 · 發言階段</span><h2>輪到你發言</h2></div>
      <p>從下拉選單（或點 3D 角色）選一名玩家，可以「懷疑」或「力保」他；也可直接打字自由發言，AI 會即時回應並調整推理！</p>
      ${targetSelect()}
      <div class="free-chat">
        <input id="chat-in" type="text" maxlength="100" placeholder="${typeof LLM !== 'undefined' && LLM.isReady() ? '輸入自由發言（WebLLM 將即時針對你的話回應）…' : '輸入自由發言（如：我覺得阿明很可疑）…'}" autocomplete="off">
        ${btn('customSpeak', '💬 發言', false, 'alt')}
      </div>
      <div class="btns">
        ${roleBtns.join('')}
        ${btn('accuse', `👉 懷疑${sn ? '：' + sn : ''}`, s == null, 'alt')}
        ${btn('defend', `🤝 力保好人${sn ? '：' + sn : ''}`, s == null, 'alt')}
        ${btn('toVote', '結束發言 → 進入投票', false, 'primary')}
      </div>`;
  }

  if (S.phase === 'pkSpeak') {
    const roleBtn = me().role === 'seer' ? btn('pkClaim', '🔮 聲明我是預言家', false, 'good')
      : me().role === 'witch' ? btn('pkClaim', '🧪 聲明我是女巫', false, 'good')
      : me().role === 'hunter' ? btn('pkClaim', '🏹 聲明我是獵人', false, 'alt')
      : me().role === 'guard' ? btn('pkClaim', '🪖 聲明我是守衛', false, 'good')
      : me().role === 'knight' && !S.duelUsed ? btn('pkClaim', '⚔️ 聲明我是騎士', false, 'good')
      : '';
    return `
      <div class="phead"><span class="badge red">⚖️ 平票 PK 辯論</span><h2>輪到你拉票自辯</h2></div>
      <p>你與 ${S.pkList.filter(i => i !== ME).map(nm).join('、')} 平票！發表自辯演說說服大家改投另一位。</p>
      <div class="free-chat">
        <input id="chat-in" data-enter="pkCustom" type="text" maxlength="100" placeholder="輸入 PK 自辯內容（可提到懷疑對象）…" autocomplete="off">
        ${btn('pkCustom', '💬 送出辯論', false, 'primary')}
      </div>
      <div class="btns">
        ${roleBtn}
        ${btn('pkDefend', '🛡️ 我是好人，請投另一位！', false, 'alt')}
        ${btn('pkSkip', '略過辯論', false, 'alt')}
      </div>`;
  }

  if (S.phase === 'lastWords') {
    const unrep = me().role === 'seer'
      ? Object.keys(S.checks).map(Number).filter(i => !S.announcedChecks[i])
      : [];
    const savedAlive = me().role === 'witch'
      ? Object.values(S.savedTarget).reverse().find(id => P(id) && P(id).alive && id !== ME)
      : null;
    const quick = [];
    unrep.forEach(id => {
      const deadTag = P(id).alive ? '' : '·亡';
      quick.push(btn('lwSeer', `🔮 遺言報查驗：${nm(id)}（${S.checks[id] ? '狼' : '好'}${deadTag}）`, false, S.checks[id] ? 'primary' : 'good', ` data-t="${id}"`));
    });
    if (savedAlive != null && !S.claims.some(c => c.by === ME && c.role === 'witch' && c.t === savedAlive)) {
      quick.push(btn('lwSilver', `🧪 遺言公開救過：${nm(savedAlive)}`, false, 'good'));
    }
    if (me().role === 'guard' && !S.claims.some(c => c.by === ME && c.role === 'guard')) {
      const g = S.guardHistory && S.guardHistory[S.day];
      quick.push(btn('lwGuard', g != null && g !== ME ? `🪖 遺言交代守衛（昨晚守 ${nm(g)}）` : '🪖 遺言公開自己是守衛', false, 'good'));
    }
    return `
      <div class="phead"><span class="badge red">🕯️ 遺言階段</span><h2>留下你的最後遺言</h2></div>
      <p>${S.lwQueue && S.lwQueue.reason === 'night' ? '你昨晚倒下了，首夜出局可以留下一段遺言提醒場上玩家。' : '你遭到放逐，離場前可以留下遺言交待線索。'}</p>
      <div class="free-chat">
        <input id="chat-in" data-enter="lwSpeak" type="text" maxlength="100" placeholder="輸入遺言（如：阿明很可疑，大家注意他）…" autocomplete="off">
        ${btn('lwSpeak', '💬 留下遺言', false, 'primary')}
      </div>
      <div class="btns">
        ${quick.join('')}
        ${btn('lwSkip', '不留遺言，直接離場', false, 'alt')}
      </div>`;
  }

  if (S.phase === 'vote' || S.phase === 'pk') {
    const isPk = S.phase === 'pk';
    const pkHint = isPk ? `平票候選人：<b>${S.pkList.map(nm).join('、')}</b>。只能投給其中一人！` : '綜合發言與投票紀錄，選出你認為最像狼人的玩家。';
    return `
      <div class="phead"><span class="badge ${isPk ? 'red' : 'day'}">${isPk ? '⚖️ 平票 PK 投票' : `☀️ 第 ${S.day} 天 · 投票放逐`}</span><h2>${isPk ? '最終決選！' : '投出你的關鍵一票'}</h2></div>
      <p>${pkHint}${s != null ? `<br>準備投給：<b>${sn}</b>` : ''}</p>
${targetSelect()}
      <div class="btns">
        ${btn(isPk ? 'votePk' : 'vote', isPk ? '⚖️ 確認 PK 投票' : '🗳️ 確認投票', s == null, 'primary')}
        ${btn(isPk ? 'abstainPk' : 'abstain', '棄票', false, 'alt')}
      </div>`;
  }

  if (S.phase === 'end') {
    const won = (S.winner === 'wolf') === (me().role === 'wolf');
    const r = ROLES[me().role];
    const wolves = S.ps.filter(p => p.role === 'wolf').map(p => nm(p.id)).join('、');
    const gods = S.ps.filter(p => p.role !== 'wolf' && p.role !== 'vil')
      .map(p => `${ROLES[p.role].icon}${ROLES[p.role].name}：${nm(p.id)}`).join(' · ');
    const causeText = p => {
      if (p.deathCause === 'wolf' && S.doubleSaveDays && S.doubleSaveDays[p.deathDay] === p.id) return '同守同救';
      return { wolf: '遭狼襲擊', poison: '女巫毒殺', both: '襲擊加毒殺', vote: '投票放逐', hunter: '獵人開槍', duel: '騎士決鬥' }[p.deathCause] || '出局';
    };
    const fallen = S.ps.filter(p => !p.alive)
      .sort((a, b) => (a.deathDay || 0) - (b.deathDay || 0))
      .map(p => `<li><b>第${p.deathDay || 1}天</b> · ${nm(p.id)}（${ROLES[p.role].name}）— ${causeText(p)}</li>`)
      .join('');
    return `
      <div class="phead"><span class="badge ${S.winner === 'wolf' ? 'red' : 'good'}">${S.winner === 'wolf' ? '🐺 狼人勝利' : '✨ 好人勝利'}</span><h2>${ME < 0 ? '本局結束' : won ? '🎉 你贏得了勝利！' : '💀 遺憾落敗'}</h2></div>
      <p>${ME < 0 ? '' : `你的身分是 <b>${r.icon} ${r.name}</b>，`}本局歷時 <b>${S.day}</b> 天。所有玩家身分已在 3D 場上公開！</p>
      <div class="recap">
        <div class="recap-row"><span class="recap-k">🐺 狼人</span><span>${wolves}</span></div>
        <div class="recap-row"><span class="recap-k">✨ 神職</span><span>${gods}</span></div>
        ${fallen ? `<ul class="recap-list">${fallen}</ul>` : ''}
      </div>
      <div class="btns">
        ${NET.role === 'client' ? '等待房主開新局…' + btn('netLeave', '離開房間', false, 'alt') : btn('start', '🔄 同樣配置再來一局', false, 'primary') + btn('lobby', '⚙️ 更換配置／身分', false, 'alt')}
      </div>`;
  }

  return '';
}

// 不是自己行動的時候：夜晚閉眼、白天等其他玩家；沒有真人要投票時，任何人都能按「看下一輪」
function waitPanel() {
  const ph = S.phase, w = waitingOn();
  const day = ['speak', 'vote', 'pk', 'pkSpeak', 'lastWords'].includes(ph);
  const onStage = ph === 'pk' && S.pkList.includes(ME);
  // 電腦的夜晚行動瞬間完成，顯示「預言家行動」等於告訴大家預言家是真人，所以只有主持人看得到是哪一步
  const badge = !day && ph !== 'hunter' && ME >= 0 ? '🌙 夜晚行動'
    : { guard: '🪖 守衛行動', wolf: '🐺 狼人行動', seer: '🔮 預言家行動', witch: '🧪 女巫行動', hunter: '🏹 獵人開槍', speak: '☀️ 白天發言', vote: '☀️ 白天投票', pkSpeak: '⚖️ PK 辯論', pk: '⚖️ 平票 PK', lastWords: '🕯️ 遺言階段' }[ph] || '';
  const title = ME < 0 ? '主持中' : onStage ? '你在 PK 台上' : !me().alive ? '觀戰中' : day ? '等待其他玩家' : '天黑請閉眼';
  let msg = ph === 'hunter' && S.hunterQueue ? `等待獵人 <b>${nm(S.hunterQueue.id)}</b> 決定是否開槍…`
    : ph === 'lastWords' && w.length ? `等待 <b>${nm(w[0])}</b> 發表遺言…`
    : !day ? '夜晚行動進行中，請稍候…'
    : onStage ? `PK 台上的玩家不能投票，由其他人在 <b>${S.pkList.map(nm).join('、')}</b> 之間決選。`
    : ME >= 0 && !me().alive ? '你已出局，可持續觀察場上推理與投票結果。'
    : '';
  if (day && ph !== 'lastWords' && w.length) msg += `${msg ? '<br>' : ''}等待 <b>${w.map(nm).join('、')}</b> ${ph === 'speak' || ph === 'pkSpeak' ? '發言' : '投票'}…`;
  const canWatch = (ph === 'vote' || ph === 'pk') && !w.length;
  return `
      <div class="phead"><span class="badge ${day ? 'day' : 'night'}">${badge}</span><h2>${title}</h2></div>
      <p>${msg}</p>
      ${canWatch ? `<div class="btns">${btn(ph === 'pk' ? 'watchPk' : 'watch', ph === 'pk' ? '▶ 看 PK 結果' : '▶ 看下一輪', false, 'primary')}</div>` : ''}`;
}

// ── 操作分派：檢查是不是輪到這個座位、目標合不合法（多人連線時也擋掉過期或偽造的操作）──
const ACT_PHASE = {
  guard: 'guard', guardSkip: 'guard', kill: 'wolf', check: 'seer', skip: 'seer', save: 'witch', poison: 'witch', pass: 'witch',
  shoot: 'hunter', holdFire: 'hunter',
  pkDefend: 'pkSpeak', pkClaim: 'pkSpeak', pkCustom: 'pkSpeak', pkSkip: 'pkSpeak',
  lwSpeak: 'lastWords', lwSeer: 'lastWords', lwSilver: 'lastWords', lwGuard: 'lastWords', lwSkip: 'lastWords',
  vote: 'vote', abstain: 'vote', watch: 'vote', votePk: 'pk', abstainPk: 'pk', watchPk: 'pk',
};
const SEL_ACTS = ['guard', 'kill', 'check', 'poison', 'shoot', 'duel', 'fakeKill', 'fakeGold', 'accuse', 'defend', 'vote', 'votePk'];
function act(seat, a, d = {}) {
  if (!Object.hasOwn(ACT, a)) return;
  const prevMe = ME, prevSel = S.sel, phase = S.phase;
  ME = seat;
  if ('sel' in d) S.sel = d.sel;
  try {
    if (a !== 'start' && a !== 'lobby') {
      if (!S.ps || S.phase !== (ACT_PHASE[a] || 'speak')) return;
      if (a === 'watch' || a === 'watchPk' ? waitingOn().length : !myTurn()) return;
      if (SEL_ACTS.includes(a) && !(S.sel != null && P(S.sel) && pickable(P(S.sel)))) return;
    }
    ACT[a](d);
  } finally {
    ME = prevMe;
    if (S.phase !== phase) S.sel = null;
    else if ('sel' in d) S.sel = prevSel;
  }
}

// ── 玩家操作（由 act() 呼叫；ME = 操作的座位、S.sel = 他選的目標）──
const ACT = {
  start() { start(undefined, undefined, netHumans()); },
  lobby() {
    if (typeof LLM !== 'undefined') LLM.clearQueue();
    S = { gameId: Date.now() + Math.random(), phase: 'start', mode: S.mode || 'classic8', rolePref: S.rolePref || 'random', logFilter: 'all' };
  },
  guard() {
    if (S.sel == null) return;
    S.guardT = S.lastGuard = S.sel;
    S.guardHistory[S.day] = S.sel;
    say(`🪖 你今晚守護${S.sel === ME ? '自己' : ' ' + nm(S.sel)}。`, 's', { key: true, to: [ME] });
    toWolf();
  },
  guardSkip() {
    S.guardT = S.lastGuard = null;
    say('🪖 你今晚選擇不守人。', 's', { key: true, to: [ME] });
    toWolf();
  },
  kill() {
    if (S.sel == null) return;
    S.kill = S.sel;
    say(`${nm(ME)}決定今晚襲擊 ${nm(S.kill)}。`, 's', { key: true, to: alive().filter(p => p.role === 'wolf' && isHuman(p.id)).map(p => p.id) });
    toSeer();
  },
  check() {
    if (S.sel == null) return;
    const p = P(S.sel);
    const isWolf = p.role === 'wolf';
    S.checks[p.id] = isWolf;
    say(`🔮 查驗結果：${nm(p.id)} 是【${isWolf ? '狼人' : '好人'}】！`, 's', { key: true, to: [ME] });
    toWitch();
  },
  skip() { toWitch(); },
  save() {
    if (!canPlayerWitchSave()) return;
    const target = S.kill;
    S.pot.save = 0;
    S.savedTarget[S.day] = target;
    S.kill = null;
    say(`💚 你使用解藥救下了 ${nm(target)}。`, 's', { key: true, to: [ME] });
    dawn();
  },
  poison() {
    if (!S.pot.poison || S.sel == null) return;
    S.pot.poison = 0;
    S.poisonT = S.sel;
    say(`☠️ 你向 ${nm(S.sel)} 投下了毒藥。`, 's', { key: true, to: [ME] });
    dawn();
  },
  pass() { dawn(); },
  shoot() {
    if (S.sel == null || !S.hunterQueue) return;
    const t = P(S.sel);
    S.claims.push({ by: ME, role: 'hunter', t: ME, isWolf: false, day: S.day, kind: 'shot' });
    t.alive = false;
    t.deathCause = 'hunter';
    t.deathDay = S.day;
    say(`💥 獵人 ${nm(ME)} 開槍帶走了 ${nm(t.id)}！`, 'x', { key: true });
    const next = S.hunterQueue.nextPhase;
    S.hunterQueue = null;
    if (win()) return;
    if (next === 'speak') afterDawn();
    else { S.day++; night(); }
  },
  holdFire() {
    if (!S.hunterQueue) return;
    S.claims.push({ by: ME, role: 'hunter', t: ME, isWolf: false, day: S.day, kind: 'shot' });
    say(`獵人 ${nm(ME)} 選擇不開槍，沒有帶走任何人。`, 'd', { key: true });
    const next = S.hunterQueue.nextPhase;
    S.hunterQueue = null;
    if (win()) return;
    if (next === 'speak') afterDawn();
    else { S.day++; night(); }
  },
  speakSeer(d) {
    const tid = Number(d.t);
    if (me().role === 'seer' && tid in S.checks && !S.announcedChecks[tid]) playerSpeakSeer(tid);
  },
  speakSilver() { if (me().role === 'witch') playerSpeakWitchSilver(); },
  speakHunter() { if (me().role === 'hunter') playerSpeakHunter(); },
  speakGuard() { if (me().role === 'guard') playerSpeakGuard(); },
  duel() { if (me().role === 'knight' && !S.duelUsed && !duel(ME, S.sel)) finishPlayerSpeech(); },
  fakeKill() { if (me().role === 'wolf') playerSpeakFakeSeer(S.sel, true); },
  fakeGold() { if (me().role === 'wolf') playerSpeakFakeSeer(S.sel, false); },
  accuse() { if (S.sel != null) playerSpeakAccuse(S.sel); },
  defend() { if (S.sel != null) playerSpeakDefend(S.sel); },
  customSpeak(d) { if (typeof d.text === 'string' && d.text.trim()) playerSpeakCustom(d.text); },
  toVote() { finishPlayerSpeech(); },
  pkDefend() {
    speakLine(ME, '【PK 辯論】我真的是好人，請大家別投錯，改投另一位！', '', false);
    adjustSus(ME, -1.3);
    if (!S.done.includes(ME)) S.done.push(ME);
    advanceDay();
  },
  pkClaim() {
    const r = me().role;
    const lines = {
      seer: '【PK 辯論】我是真預言家，把我投出去好人就沒有查驗了！',
      witch: '【PK 辯論】我是女巫，手裡還有關鍵資訊，千萬別投我！',
      hunter: '【PK 辯論】我是獵人，投我出局我就開槍帶人！',
      guard: '【PK 辯論】我是守衛，投我出局晚上就沒人保護好人了！',
      knight: '【PK 辯論】我是騎士，留著我明天還能翻牌決鬥找狼！',
    };
    if (lines[r]) {
      if (['witch', 'hunter', 'guard'].includes(r) || (r === 'knight' && !S.duelUsed)) {
        addClaim({ by: ME, role: r, t: ME, isWolf: false, day: S.day, kind: 'claim' });
      }
      speakLine(ME, lines[r], 'k', true);
      adjustSus(ME, -2.2);
    }
    if (!S.done.includes(ME)) S.done.push(ME);
    advanceDay();
  },
  pkCustom(d) {
    const text = String(d.text || '').trim().slice(0, 120);
    if (!text) return;
    speakLine(ME, `【PK 辯論】${text}`, '', false);
    analyzeFreeText(text);
    adjustSus(ME, -0.9);
    if (!S.done.includes(ME)) S.done.push(ME);
    advanceDay();
  },
  pkSkip() {
    if (!S.done.includes(ME)) S.done.push(ME);
    advanceDay();
  },
  lwSpeak(d) {
    const text = String(d.text || '').trim().slice(0, 120);
    if (!text) return;
    speakLine(ME, `【遺言】${text}`, 'k', true);
    analyzeFreeText(text);
    finishLastWords();
  },
  lwSeer(d) {
    const tid = Number(d.t);
    if (me().role === 'seer' && tid in S.checks && !S.announcedChecks[tid]) {
      S.announcedChecks[tid] = true;
      addClaim({ by: ME, role: 'seer', t: tid, isWolf: !!S.checks[tid], day: S.day, kind: 'check' });
      speakLine(ME, `【遺言】我是預言家！我查驗過 ${nm(tid)}，他是${S.checks[tid] ? '狼人' : '好人'}${P(tid).alive ? '，大家照著走！' : '，雖然他已倒下，大家照這個線索找剩下的狼！'}`, 'k', true);
    }
    finishLastWords();
  },
  lwSilver() {
    const saved = Object.values(S.savedTarget).reverse().find(id => P(id) && P(id).alive && id !== ME);
    if (me().role === 'witch' && saved != null) {
      addClaim({ by: ME, role: 'witch', t: saved, isWolf: false, day: S.day, kind: 'silver' });
      speakLine(ME, `【遺言】我是女巫，${nm(saved)} 是我用解藥救下來的，可以信任！`, 'k', true);
      adjustSus(saved, -3.2);
    }
    finishLastWords();
  },
  lwGuard() {
    if (me().role === 'guard') {
      const g = S.guardHistory && S.guardHistory[S.day];
      addClaim({ by: ME, role: 'guard', t: g != null ? g : ME, isWolf: false, day: S.day, kind: 'claim' });
      speakLine(ME, `【遺言】我是守衛，${g != null && g !== ME && P(g).alive ? `昨晚守的是 ${nm(g)}，` : ''}我走了晚上就沒人守了，大家小心夜裡的刀！`, 'k', true);
    }
    finishLastWords();
  },
  lwSkip() { finishLastWords(); },
  vote() { castMine(S.sel); },
  abstain() { castMine(null); },
  watch() { advanceDay(); },
  votePk() { castMine(S.sel); },
  abstainPk() { castMine(null); },
  watchPk() { advanceDay(); },
};
