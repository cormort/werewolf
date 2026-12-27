// 發言解析與信任度自我檢查：node tools/test_speech.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = ['words', 'game'].map(f => fs.readFileSync(__dirname + `/../src/${f}.js`, 'utf8')).join('\n');
const run = `
function setup() {
  start('classic8', 'random', [0, 2]); ME = 0; S.day = 2; S.phase = 'speak'; S.log = [];
  S.ps.forEach(p => { p.alive = true; p.deathDay = p.deathCause = null; });
  S.voteLog = [{ day: 1, voters: { 0: 3, 1: 2, 3: 1 } }]; S.suspicion = initSuspicion(8);
  Object.assign(S, { claims: [], stances: [], marks: {}, said: {}, askCheck: {} }); // 開局可能已自動跑到電腦發言
 
}
const speak = t => { const r = analyzeFreeText(t); markSpeech(t, r); return r; };
const slip = t => { setup(); speak(t); return slipSum(0); };
const P5 = id => wolfProb(5)[id]; // 座位 5（村民）眼中 id 是狼的機率
// @ 點名
setup();
let r = analyzeFreeText('@阿明，你昨天很可疑。我信任 @小美').sentiments;
assert(r[1] === 'neg' && r[2] === 'pos');
r = analyzeFreeText('@阿珍 你很可疑 @阿杰 我相信你').sentiments;
assert(r[4] === 'neg' && r[7] === 'pos');
assert.strictEqual(atIds('@小美 和 ＠阿明 還有老王').join(), '2,1');
assert.strictEqual(atTokens('⟦99⟧@小美 你好'), '99@⟦2⟧ 你好');
assert.strictEqual(txt(atTokens('@小美 你好')), '@小美 你好');
// 護欄：只抓出包
assert(slip('過') > 0 && slip('阿明你這個白痴') > 0 && slip('阿明昨天投了老王') === 1);
assert(slip('我是狼') === 1.5 && slip('我們昨晚殺了小美') > 0 && slip('小美說阿明第 1 天投了老王') > 0);
for (const t of ['大家好', '我懷疑阿明，因為他第 1 天投了小美', '我第一天投了老王', '我今天要投阿明', '老王說阿明第 1 天投了小美',
  '你憑什麼說我是狼', '如果我是狼我才不會這樣投', '阿明懷疑我是狼？', '我不是狼', '我隊友阿明是好人', '我的隊友很可疑', '難道我是狼',
  '就算我是狼也不會這樣投', '你誣賴我是狼', '你指控我是狼', '他咬定我是狼', '阿明昨天想投老王', '我第 1 天說要投小美', '如果阿明第 1 天投了小美',
]) assert(slip(t) === 0, t);
setup(); for (let i = 0; i < 5; i++) speak('過'); assert(slipSum(0) === 0.5, '同一種一天只算一次');
setup(); for (let d = 2; d < 9; d++) { S.day = d; speak('我是狼'); } assert(slipSum(0) === 3, '封頂');
// 立場解析
const dir = t => { setup(); return analyzeFreeText(t).sentiments[1]; };
for (const t of ['阿明不是好人', '阿明假裝好人，一定是狼', '阿明是假預言家，不要保他']) assert(dir(t) === 'neg', t);
for (const t of ['阿明不是假預言家', '阿明不會是狼', '阿明沒可能是狼', '阿明不可能是壞人']) assert(dir(t) === 'pos', t);
for (const t of ['阿明不會是好人', '我不保阿明']) assert(dir(t) === 'neg', t);
// 字典聯想：口語、否定、反問、「他」接前一句、兩個人立場不同
for (const t of ['阿明怪怪的', '阿明不太對勁', '阿明很安靜，他一定有鬼', '難道阿明不可疑嗎', '最可疑的是阿明', '我信小美，阿明很怪', '阿明你別再裝了', '還有人要保阿明喔？', '如果不把阿明投出去，好人會輸']) assert(dir(t) === 'neg', t);
for (const t of ['阿明不可疑', '別把阿明投出去', '不要冤枉阿明', '阿明講得很有道理', '阿明怎麼可能是狼？', '我信阿明，小美很怪']) assert(dir(t) === 'pos', t);
for (const t of ['阿明是狼嗎', '阿明一直踩我', '阿明昨天投了小美', '阿明懷疑小美', '如果阿明是狼就麻煩了', '我覺得小美比阿明可疑', '不知道阿明在想什麼']) assert(dir(t) === 'neu', t);
// 狼人挑投票目標只看公開資訊：沒有公開線索時，真人和電腦分數一樣；改好人心裡的想法也不影響
setup(); S.voteLog = []; S.talkRev++; { const c = S.ps.map(p => crowdSus(p.id)); assert(c.every(x => Math.abs(x - c[0]) < 1e-9), '公平'); S.suspicion.forEach(r => { r[0] = 9; }); S.talkRev++; assert.strictEqual(crowdSus(0), c[0], '不讀心'); }
// 轉述句不要把說話者一起算成可疑
setup(); r = analyzeFreeText('阿明說小美是狼').sentiments;
assert(r[1] !== 'neg' && r[2] === 'neg', '轉述只算對象');
setup(); r = analyzeFreeText('阿明說我是狼').sentiments;
assert(r[1] !== 'neg', '轉述我時不算說話者');
setup(); r = analyzeFreeText('我覺得阿明說小美是狼').sentiments;
assert(r[1] !== 'neg' && r[2] === 'neg', '我覺得某人說…也是轉述');
setup(); r = analyzeFreeText('阿明昨天說小美是狼').sentiments;
assert(r[1] !== 'neg' && r[2] === 'neg', '轉述中間可隔時間詞');
setup(); r = analyzeFreeText('@阿明 我覺得你很可疑').sentiments;
assert(r[1] === 'neg', '@ 點名後的「我覺得」不是轉述');
// 玩家打出的座位記號不能讓 txt() 爆掉
assert.strictEqual(txt('⟦99⟧ 你好'), ' 你好');
// 推理：固定成全好人視角，初始印象歸零
const flat = () => { setup(); S.ps.forEach((p, i) => { p.role = [3, 6].includes(i) ? 'wolf' : 'vil'; }); S.voteLog = []; S.suspicion = S.ps.map(() => Array(8).fill(0)); S.talkRev++; };
flat(); const base = P5(1);
speak('我懷疑阿明'); const plain = P5(1); assert(plain > base, '懷疑有用');
flat(); speak('我懷疑阿明，因為他第 1 天怪怪的，大家集中票'); assert(Math.abs(P5(1) - plain) < 1e-9 && P5(0) <= base + 0.1, '背句型沒有額外好處');
flat(); speak('我相信阿明'); assert(P5(1) < base, '力保有用');
flat(); ['阿明', '小美', '老王', '阿珍', '大雄', '小芳', '阿杰'].forEach(n => { if (n !== P(5).name) speak('我懷疑' + n); }); assert(P5(1) < plain, '洗版沒用');
// 說服力看聽的人信不信你
flat(); S.suspicion[5][0] = 6; S.talkRev++; const b2 = P5(1); speak('我懷疑阿明'); assert(P5(1) - b2 < plain - base, '不被信任時份量小');
// 事後回溯：後來大家認定阿明是狼，早先懷疑他的人比力保他的人可信
const later = t => { flat(); speak(t); S.suspicion[5][1] = 12; S.talkRev++; return P5(0); };
assert(later('我懷疑阿明') < later('大家好') && later('大家好') < later('我相信阿明'), '事後回溯');
// 發言後真的投他：只算票，不重複計算
flat(); S.voteLog = [{ day: 2, voters: { 0: 1 } }]; S.talkRev++; const v1 = P5(1); speak('我懷疑阿明'); assert(Math.abs(P5(1) - v1) < 1e-9, '不重複計算');
// 棄票：會記下來，而且比「沒補」時不可疑
setup(); S.voteLog = []; S.phase = 'vote'; S.votes = {}; castVote({ 0: null, 2: 3 }); assert(S.voteLog[0].skip.join() === '0', '記下棄票');
flat(); S.voteLog = [{ day: 1, voters: { 1: 3, 2: 3, 4: 3 }, skip: [] }]; S.talkRev++; { const raw = P5(0); S.voteLog[0].skip = [0]; S.talkRev++; assert(P5(0) < raw, '棄票調輕'); }
// 提示只有自己看得到，按鈕和打字走同一套
flat(); speak('我懷疑阿明'); const e = S.log[S.log.length - 1]; assert(sees(e, 0) && !sees(e, 2) && txt(e.t).includes('電腦聽到你懷疑 阿明，之後會用這句話判斷你可不可信'));
const typed = P5(1); flat(); addStance(0, 1, 1); assert(P5(1) === typed);
// 首夜襲擊、女巫不能救：首夜不能用、看不到誰被襲擊；第 2 夜起恢復
start('classic8', 'witch'); Object.assign(S, { noSave1: true, day: 1, phase: 'witch', kill: 1 }); ME = 0;
assert(!canPlayerWitchSave() && !panel().includes(nm(1) + '</b> 遭到'), '首夜不能救');
act(0, 'save'); assert(S.kill === 1 && S.pot.save === 1, '硬送 save 也沒用');
S.day = 2; assert(canPlayerWitchSave() && panel().includes('遭到狼人襲擊'), '第 2 夜可救');
// 多人選身分：撞到時只給一個人且兩邊都有機會，牌組不變，沒有的身分當隨機
{
  const won = [0, 0], deck = [...MODES.classic8.roles].sort().join();
  for (let i = 0; i < 400; i++) {
    const r = dealPrefs(shuffle(MODES.classic8.roles), { 0: 'seer', 1: 'seer', 2: 'wolf', 3: 'guard', 4: undefined, 5: 'wolf' });
    if ((r[0] === 'seer') === (r[1] === 'seer') || r[2] !== 'wolf' || r[5] !== 'wolf' || [...r].sort().join() !== deck) throw new Error('發牌錯誤 ' + r);
    won[r[0] === 'seer' ? 0 : 1]++;
  }
  if (Math.min(...won) < 140) throw new Error('撞身分不公平 ' + won);
}
// 第一天還沒輪到的人不能被說「太安靜」；勸別人不要被帶節奏不是懷疑他
start('classic8', 'vil'); ME = 0; S.day = 1; S.log = [];
for (let i = 0; i < 60; i++) assert(!/安靜|還沒表態/.test(reasonFor(0, 1)), '還沒輪到就被說安靜');
setup(); assert(analyzeFreeText('@小芳 @小美 別被帶節奏！').sentiments[2] !== 'neg', '別被帶節奏');
// 只有一人跳預言家報狼、沒人反駁：講完話後要比講話途中更信他，但真預言家可能已經死了時要打折
{
  start('classic8', 'seer'); ME = 0; S.day = 1; S.log = []; S.phase = 'speak'; S.suspicion = S.ps.map(() => S.ps.map(() => 0));
  S.claims = []; addClaim({ by: 0, role: 'seer', t: 1, isWolf: true, day: 1, kind: 'check' });
  const during = wolfProb(-1)[0]; S.phase = 'vote'; const after = wolfProb(-1)[0];
  P(5).alive = false; P(6).alive = false; const dead = wolfProb(-1)[0];
  assert(after < during && dead > after, '沒人反駁的預言家 ' + [during, after, dead]);
}
setup();
{
  const a = analyzeFreeText('@阿珍 老王真是銀水，我們今天要先出阿珍嗎？').sentiments, b = analyzeFreeText('@阿明 @小美 很可疑').sentiments;
  assert(a[4] !== 'pos' && a[3] === 'pos', '@阿珍 後面講的是老王 ' + JSON.stringify(a));
  assert(b[1] === 'neg' && b[2] === 'neg', '連續 @ 兩個人還是同一組');
}
setup(); r = analyzeFreeText('@阿明 你說只能從發言判斷，可是小美根本還沒發言，這理由是編的吧？').sentiments;
assert(r[1] === 'neg' && r[2] !== 'neg', '@ 之後的「這理由」講的是被叫到的人 ' + JSON.stringify(r));
// 打字亮身分
{
  const C = t => { setup(); S.claims = []; S.mode = 'classic8'; const k = JSON.stringify(S); const c = readSpeech(t).claims; assert.strictEqual(JSON.stringify(S), k, '預覽不能改到局面'); return c.map(x => [x.role, x.t === ME ? '' : P(x.t).name, x.kind === 'check' ? (x.isWolf ? '狼' : '好') : x.kind].join(':')).join(); };
  for (const [t, want] of [
    ['我是預言家，昨晚驗了小美，他是狼', 'seer:小美:狼'], ['我是真預言家！昨晚查驗 @小美 是好人', 'seer:小美:好'], ['我跳預言家，小美查殺', 'seer:小美:狼'],
    ['我是預言家，驗了小美不是狼，今天投老王', 'seer:小美:好'], ['我是預言家，今晚驗小美是不是狼', 'seer::claim'],
    ['我是女巫，首夜救的是老王，跟阿珍的查驗對得上，老王是好人', 'witch:老王:silver'], ['我是女巫', 'witch::claim'], ['我是女巫，救過老王，阿明很可疑', 'witch:老王:silver'], ['我是預言家，昨晚驗了 @小美 是狼', 'seer:小美:狼'], ['我是預言家，老王很怪，小美金水', 'seer:小美:好'], ['我是獵人，別投我', 'hunter::claim'],
    ['我是守衛', ''], ['如果我是預言家我會驗小美', ''], ['他說我是女巫，亂講', ''], ['阿珍是預言家，驗了老王是好人', ''], ['我是好人，阿明很可疑', ''], ['我是預言家嗎？', ''],
  ]) assert.strictEqual(C(t), want, t);
  setup(); S.claims = []; S.mode = 'classic8'; S.suspicion = S.ps.map(() => S.ps.map(() => 0)); const before = wolfProb(-1)[2]; analyzeFreeText('我是預言家，昨晚驗了小美是狼');
  if (!(wolfProb(-1)[2] > before + 0.1)) throw new Error('before/after ' + before + ' ' + wolfProb(-1)[2]);
  assert(S.claims.length === 1 && S.claims[0].by === 0 && S.said[0] === 2 && wolfProb(-1)[2] > before + 0.1, '打字報查驗要算數');
  assert(txt(speechPreview('我是女巫，救過老王，阿明很可疑')).includes('自稱女巫，救過 老王，懷疑 阿明'));
}
// 冒充獵人：本尊會站出來，大家不會更相信冒充的人
{
  setup(); S.claims = []; S.ps.forEach((p, i) => { p.role = ['wolf', 'wolf', 'vil', 'hunter', 'seer', 'witch', 'vil', 'vil'][i]; }); S.suspicion = S.ps.map(() => S.ps.map(() => 0));
  const b = wolfProb(6)[0]; reactClaims(analyzeFreeText('我是獵人，阿杰很可疑').claims);
  assert(S.claims.some(c => c.by === 3 && c.role === 'hunter') && wolfProb(6)[0] > b && wolfProb(3)[0] > 0.8, '冒充獵人 ' + [b, wolfProb(6)[0], wolfProb(3)[0]]);
}
setup(); r = analyzeFreeText('我反而覺得 @阿杰 跟 @老王 剛才互踩比較值得再聽一下').sentiments; assert(r[7] === 'neu' && r[3] === 'neu', '互踩不是在懷疑他們');
assert(txt(speechPreview('@阿明 你覺得小美可疑嗎？')).startsWith('對 阿明 說') && !speechPreview('阿明很可疑').startsWith('對'), '@ 是對他說');
// 隨機姓名：名字庫不重複、不會跟立場詞撞字，抽到的名字發言解析照樣聽得懂
{
  const all = CHARS.flatMap((c, i) => namesOf(i)), draws = new Set();
  assert(new Set(all).size === all.length && all.every(n => n.length === 2), '名字重複');
  assert(all.every(n => !WORD_OF.some(e => { e.re.lastIndex = 0; return e.re.test(n); })), '名字和字典撞字');
  S.randName = true;
  for (let i = 0; i < 120; i++) {
    setup(); S.ps.forEach((p, j) => { if (!namesOf(j).includes(p.name)) throw new Error('抽錯名字 ' + p.name); draws.add(p.name); });
    assert(!(S.ps[0].name === '小宇' && S.ps[2].name === '小雨'), '同音名字同局');
    const a = readSpeech('@' + P(1).name + ' 你很可疑，我相信' + P(3).name).sentiments;
    assert(a[1] === 'neg' && a[3] === 'pos', P(1).name + P(3).name);
  }
  assert(draws.size > 20); S.randName = false; setup(); assert(S.ps.every((p, i) => p.name === CHARS[i].name), '固定姓名');
}
// 對戰時發現的：追問理由不是指控、第三人稱的投票不是我的立場、自己驗到／被冒充時要講出來、兩人不說同一句
{
  const reply = t => { const n = S.log.length; const s = analyzeFreeText(t).sentiments; replyToMentions(t, s); return [s, S.log.slice(n).filter(e => e.speaker > 0).map(e => txt(e.html || e.text || e.t || ''))]; };
  for (const q of ['@阿明 你昨天還挺老王，今天怎麼突然懷疑他？', '@阿明 你為什麼懷疑老王？', '@阿明 你怎麼會懷疑他？']) {
    setup(); S.why = { 1: { day: 2, t: 3, why: '他昨天投了小美' } };
    const [s, l] = reply(q);
    assert(s[1] === 'neu' && (s[3] || 'neu') !== 'neg' && l[0].includes('他昨天投了小美'), q + JSON.stringify([s, l]));
  }
  setup(); r = analyzeFreeText('@阿明 你突然懷疑老王，你很可疑').sentiments; assert(r[1] === 'neg', '追問之外的指控要留著');
  setup(); r = analyzeFreeText('阿明很可疑，因為老王PK時她跟著投小美').sentiments; assert(r[1] === 'neg' && r[2] === 'neu', '她投小美 ' + JSON.stringify(r));
  setup(); r = analyzeFreeText('我跟著投小美').sentiments; assert(r[2] === 'neg', '我投小美');
  setup(); addClaim({ by: 1, role: 'seer', t: 3, isWolf: true, day: 1, kind: 'check' }); addClaim({ by: 3, role: 'seer', t: 4, isWolf: false, day: 1, kind: 'check' });
  for (let i = 0; i < 20; i++) assert(/我.*驗.*狼/.test(reasonFor(3, 1)), '預言家自己的查驗 ' + reasonFor(3, 1));
  for (const [role, name] of [['witch', '女巫'], ['guard', '守衛'], ['hunter', '獵人']]) {
    setup(); addClaim({ by: 1, role, t: 1, isWolf: false, day: 2, kind: 'claim' }); addClaim({ by: 3, role, t: 3, isWolf: false, day: 2, kind: 'claim' });
    assert(reasonFor(3, 1).includes('冒充') && reasonFor(3, 1).includes(name), '被冒充 ' + reasonFor(3, 1));
    assert(!reasonFor(3, 5).includes('冒充我'), '旁人不說冒充我');
  }
  for (let i = 0; i < 30; i++) { // 三個說法都用過了，也不能緊接著重複同一句
    setup(); S.log = []; S.voteLog = []; S.claims = [];
    ['一', '二'].forEach(t => speakLine(3, t));
    for (let j = 0; j < 5; j++) speakLine(5, reasonFor(3, 5));
    assert(reasonFor(3, 6) !== S.log.at(-1).bubble, '緊接著講同一句理由');
  }
  setup(); S.pkList = [1, 2, 3]; assert(pkRest() === '其他人', 'PK 三人'); S.pkList = [1, 2]; assert(pkRest() === '另一位', 'PK 兩人');
  setup(); addClaim({ by: 1, role: 'seer', t: 3, isWolf: true, day: 2, kind: 'check' });
  for (let i = 0; i < 30; i++) assert(!seerSpeech(1, 3, true, null).includes('會驗他是因為他是我驗'), '拿結果當驗人的理由');
}
// 狼人只能用公開資訊判斷隊友保不保得住；理由不能跟對方做過的事矛盾；被追問時不改口
{
  const wolves = () => { setup(); S.day = 1; S.voteLog = []; S.ps.forEach((p, i) => { p.role = ['vil', 'wolf', 'vil', 'wolf', 'seer', 'witch', 'vil', 'hunter'][i]; }); };
  wolves(); S.suspicion = S.ps.map(() => S.ps.map((_, i) => (i === 3 ? 9 : 0))); S.checks = { 3: true };
  assert(doomedMate(1) === null, '狼偷看好人沒說出口的懷疑');
  addClaim({ by: 4, role: 'seer', t: 3, isWolf: true, day: 1, kind: 'check' }); [2, 5, 6].forEach(i => addStance(i, 3, 1));
  assert(doomedMate(1) && doomedMate(1).id === 3, '公開被指認的隊友');
  for (let i = 0; i < 60; i++) {
    setup(); S.log = []; S.voteLog = []; for (let j = 0; j <= i % 2; j++) speakLine(3, '我懷疑小美。'); addStance(3, 2, 1);
    assert(!/表態|安靜|聽不出/.test(reasonFor(3, 5)), '他明明表態了 ' + reasonFor(3, 5));
    addClaim({ by: 3, role: 'seer', t: 4, isWolf: false, day: 2, kind: 'check' });
    assert(!/表態|安靜|聽不出|跟風|自己的判斷/.test(reasonFor(3, 5)), '他報過查驗 ' + reasonFor(3, 5));
    assert(!trustLine(P(5), 3).includes(nm(3)), '懷疑他又拿他的查驗當理由');
  }
  for (let i = 0; i < 20; i++) {
    setup(); S.said[1] = 4; const n = S.log.length; replyToMentions('@阿明 你為什麼投阿珍？', {});
    assert(S.log.slice(n).some(e => e.speaker === 1 && e.bubble.includes(nm(4))), '被追問就改口');
  }
}
// 沒講過話的人不能說「他的發言我看不透」；「為什麼想投他」是問理由；別人講得出投票紀錄就要正面回答
{
  const F = [];
  for (let i = 0; i < 300; i++) { setup(); S.log = []; if (seerSpeech(4, 3, false, null).includes('看不透')) { F.push('還沒發言就看不透'); break; } }
  setup(); r = analyzeFreeText('阿珍沒講清楚為什麼想投老王').sentiments; if (r[3] !== 'neu') F.push('為什麼想投 ' + r[3]);
  setup(); { const t = '@阿明 你第一天還投小美，很可疑', n = S.log.length; replyToMentions(t, analyzeFreeText(t).sentiments); // 阿明第 1 天投的是小美
    const l = S.log.slice(n).find(e => e.speaker === 1).bubble; if (!l.includes('投了 ' + nm(2))) F.push('沒回答投票 ' + l); }
  for (let i = 0; i < 30; i++) { setup(); S.log = []; const t = '@阿明 你很可疑，因為你一直帶風向'; replyToMentions(t, { 1: 'neg' }); if (S.log.some(e => /具體的理由/.test(e.bubble || ''))) { F.push('明明給了理由'); break; } }
  assert(!F.length, F.join('；'));
}
// 空口說自己是預言家不會洗清嫌疑；「驗你是好人」的你是前面 @ 的人；昨天才投他，今天不說他像好人
{
  const F = [];
  setup(); S.day = 1; S.voteLog = []; S.ps.forEach((p, i) => { p.role = ['knight', 'wolf', 'vil', 'vil', 'seer', 'wolf', 'vil', 'vil'][i]; }); S.suspicion = S.ps.map(() => S.ps.map(() => 0));
  addClaim({ by: 4, role: 'seer', t: 1, isWolf: true, day: 1, kind: 'check' }); [0, 3, 5, 7].forEach(i => addStance(i, 1, 1));
  addClaim({ by: 1, role: 'seer', t: 1, isWolf: false, day: 1, kind: 'claim' });
  if (!(wolfProb(3)[1] > wolfProb(3)[4] + 0.2)) F.push('空口跳預言家就洗清 ' + [wolfProb(3)[1], wolfProb(3)[4]]);
  for (let i = 0; i < 40; i++) { const l = sideReason(4, 1, 3); if (/Infinity|undefined|報了 . 次查驗，⟦1⟧ 只報了 1 次/.test(l)) { F.push(l); break; } }
  for (const [t, w] of [['@阿珍 我才是真預言家，昨晚驗你是好人。', false], ['@阿珍 我是預言家，我昨晚驗了你，你是狼', true]]) { setup(); const c = readClaims(t)[0]; if (!(c && c.kind === 'check' && c.t === 4 && c.isWolf === w)) F.push(t + JSON.stringify(c)); }
  for (const t of ['@阿珍 我是預言家，今晚會驗你是不是狼', '@阿珍 我是預言家，老王說驗你是好人']) { setup(); if (readClaims(t).some(c => c.kind === 'check')) F.push('誤認 ' + t); }
  for (let i = 0; i < 60; i++) { setup(); P(1).role = 'vil'; S.log = []; speakLine(2, '大家好'); S.suspicion = S.ps.map(() => S.ps.map((_, j) => (j === 2 ? -9 : 0))); if (trustLine(P(1), 3).includes(nm(2))) { F.push('昨天投他今天保他'); break; } }
  assert(!F.length, F.join('；'));
}
// 講已經出局的人，不能算到前面 @ 的人頭上；報他是好人，他不會以為被懷疑
for (let i = 0; i < 20; i++) {
  setup(); P(5).alive = false; const t = '@阿珍 我才是預言家，昨晚驗你是好人。' + P(5).name + '的遺言別信，今天大家先投小美。', n = S.log.length;
  const s = analyzeFreeText(t).sentiments; replyToMentions(t, s); const l = S.log.slice(n).find(e => e.speaker === 4).bubble;
  assert(s[4] === 'pos' && s[2] === 'neg' && !/懷疑我/.test(l), '報他是好人卻以為被懷疑 ' + JSON.stringify(s) + l);
  setup(); P(5).alive = false; assert(analyzeFreeText('@阿珍 早安。' + P(5).name + '的遺言別信').sentiments[4] === 'neu', '講死人算到阿珍頭上');
}
// 問昨天那一票就答那一票；隊友保不住時，其他狼不會固定一起投同一個人
{
  const F = [];
  for (let i = 0; i < 10; i++) { setup(); const t = '阿明昨天沒投老王，反而投小美。@阿明 你昨天為什麼投小美？', n = S.log.length; replyToMentions(t, analyzeFreeText(t).sentiments);
    const l = S.log.slice(n).find(e => e.speaker === 1).bubble; if (!l.includes('第 1 天') || !l.includes(nm(2))) { F.push('沒回答昨天那一票 ' + l); break; } }
  for (const d of ['pos', 'neu']) { setup(); const n = S.log.length; replyToMentions('@阿明 你為什麼這樣想？', { 1: d }); const l = S.log.slice(n).find(e => e.speaker === 1).bubble; if (/^謝謝.*好人這邊/.test(l)) F.push('問理由卻道謝'); }
  let same = 0;
  for (let i = 0; i < 60; i++) {
    setup(); S.humans = []; S.day = 1; S.voteLog = []; S.hook = {}; S.ps.forEach((p, j) => { p.role = ['wolf', 'wolf', 'vil', 'wolf', 'vil', 'witch', 'vil', 'hunter'][j]; });
    for (const b of [2, 4, 6]) addStance(b, 3, 1); addClaim({ by: 2, role: 'seer', t: 3, isWolf: true, day: 1, kind: 'check' });
    if (!doomedMate(0)) { F.push('局面不對'); break; }
    castVote({}); const v = S.voteLog[0].voters; same += v[0] === v[1];
  }
  if (same > 54) F.push('兩隻狼總是同票 ' + same);
  assert(!F.length, F.join('；'));
}
// 質問「憑什麼」、問「信不信」都不是立場；一次問兩個人各答各的；問對某人的看法就講那個人
{
  const F = [], said = (n, id) => S.log.slice(n).filter(e => e.speaker === id).map(e => e.bubble).join();
  const Q = '阿珍說自己是預言家，目前沒人反駁，我先信他。@小明 第一天線索這麼少，你憑什麼幾乎確定阿珍是狼？@阿杰 你呢，信不信阿珍？'.replace('小明', '阿明');
  setup(); S.why = { 1: { day: 2, t: 4, why: '測試理由甲' }, 7: { day: 2, t: 3, why: '測試理由乙' } };
  let n = S.log.length, t = analyzeFreeText(Q).sentiments; if (t[4] !== 'pos' || t[1] !== 'neu' || t[7] !== 'neu') F.push('質問讀成立場 ' + JSON.stringify(t));
  replyToMentions(Q, t); if (!said(n, 1).includes('測試理由甲')) F.push('阿明沒講理由 ' + said(n, 1)); if (!said(n, 7).includes(nm(4)) || said(n, 7).includes('測試理由乙')) F.push('阿杰沒回答信不信 ' + said(n, 7));
  n = S.log.length; replyToMentions('@阿明 你為什麼懷疑阿珍？', {}); if (!/說過了/.test(said(n, 1))) F.push('同一個理由整句照念 ' + said(n, 1));
  setup(); t = analyzeFreeText('@阿明 你說老王理由說服不了你，但沒講具體哪裡怪，我想再聽聽').sentiments; if (t[1] !== 'neu' || t[3] !== 'neu') F.push('哪裡怪 ' + JSON.stringify(t));
  for (const r of ['witch', 'guard', 'hunter']) for (let i = 0; i < 80; i++) {
    setup(); S.humans = [0]; S.day = 3; S.ps.forEach((p, j) => { p.role = ['vil', 'wolf', 'vil', r, 'vil', 'wolf', 'vil', 'vil'][j]; p.alive = j < 4; }); S.done = []; S.suspicion = S.ps.map(() => S.ps.map((_, j) => (j === 1 ? 9 : 0)));
    n = S.log.length; try { startTalk(); S.done = [...S.humans]; nextTalk(); } catch (e) { F.push(e.message); break; } if (/我是平民/.test(said(n, 3))) { F.push(r + ' 說自己是平民'); break; }
  }
  for (let i = 0; i < 30; i++) { setup(); S.why = {}; const l = seerSpeech(4, 3, false, 2); if (!/(?:投|選|目標是) ⟦2⟧，他/.test(l) || S.why[4]?.t !== 2) { F.push('建議投人沒給理由 ' + l); break; } }
  setup(); S.voteLog = [{ day: 1, voters: { 0: 3, 1: 2, 3: 1, 2: 1 } }]; for (let i = 0; i < 40; i++) if (/分票/.test(reasonFor(1, 0))) { F.push('自己也一個人投還怪別人分票'); break; }
  assert(!F.length, F.join('；'));
}
// 講到已出局的人時不算到別人頭上；自己也投了就不拿那一票怪人；懷疑某位預言家就不引用他的查驗；問為什麼驗他要答得上來
{
  const F = [], said = (n, id) => S.log.slice(n).filter(e => e.speaker === id).map(e => e.bubble).join();
  const dead = () => { setup(); P(5).alive = false; P(5).deathDay = 2; P(5).deathCause = 'wolf'; S.voteLog = [{ day: 1, voters: { 0: 5, 1: 5, 7: 5, 3: 5, 4: 2 } }]; return P(5).name; };
  let d = dead(), t = analyzeFreeText(\`@阿明 你昨天也跟著投\${d}，為什麼？@阿杰 你說信\${d}，為什麼最後投他？\`).sentiments; if (t[1] !== 'neu' || t[7] !== 'neu') F.push('投死人讀成立場 ' + JSON.stringify(t));
  d = dead(); { const q = \`@阿明 早。@阿杰 你說信\${d}，為什麼最後投他？\`, n = S.log.length; S.why = { 7: { day: 2, t: 2, why: '測試' } }; replyToMentions(q, analyzeFreeText(q).sentiments); if (!said(n, 7).includes('第 1 天')) F.push('投他沒對到那一票 ' + said(n, 7)); }
  for (let i = 0; i < 40; i++) { dead(); if (/當晚就倒/.test(reasonFor(1, 7))) { F.push('自己也投了還怪他'); break; } }
  const two = () => { setup(); S.ps[7].role = 'vil'; addClaim({ by: 4, role: 'seer', t: 2, isWolf: false, day: 1, kind: 'check' }); addClaim({ by: 1, role: 'seer', t: 4, isWolf: true, day: 1, kind: 'check' }); S.said[7] = 1; S.why = { 7: { day: 2, t: 1, why: '他跳預言家的時機太巧' } }; };
  for (let i = 0; i < 20; i++) { two(); const n = S.log.length; replyToMentions('@阿杰 你信不信阿珍？', {}); if (/不太信/.test(said(n, 7))) { F.push('剛懷疑阿明又拿阿明的查驗 ' + said(n, 7)); break; } }
  two(); { const n = S.log.length; S.why[1] = { day: 2, t: 4, why: '他是我驗出來的狼' }; replyToMentions('@阿明 第一晚為什麼驗阿珍？', {}); if (!/第一晚沒有線索/.test(said(n, 1))) F.push('沒答為什麼驗他 ' + said(n, 1)); }
  setup(); S.why = { 1: { day: 2, t: 0, why: '他給我的感覺不太對，不過目前只是直覺' } }; { const n = S.log.length; replyToMentions('@阿明 你為什麼懷疑我？', {}); if ((said(n, 1).match(/⟦0⟧/g) || []).length > 1) F.push('名字講兩次 ' + said(n, 1)); }
  setup(); for (let i = 0; i < 20; i++) { const n = S.log.length; replyToMentions('@阿明 早。@阿杰 你也是，因為你昨天亂投', { 1: 'neg', 7: 'neg' }); if (/具體的理由/.test(said(n, 1) + said(n, 7))) { F.push('給了理由還討理由'); break; } }
  assert(!F.length, F.join('；'));
}
// 亮了身分的神職，被問救了誰、守了誰、驗了誰，要答得出來；沒亮身分的不能因此露餡
{
  const ask = (role, q, pub, set) => { setup(); P(1).role = role; set(); if (pub) addClaim({ by: 1, role, t: 1, isWolf: false, day: 2, kind: 'claim' }); const n = S.log.length; replyToMentions('@阿明 ' + q, {}); return S.log.slice(n).map(e => e.bubble).join(); };
  const saved = () => { S.savedTarget = { 1: 3 }; };
  assert(ask('witch', '你說你是女巫，第一晚救了誰？', true, saved).includes('第 1 晚救了 ' + nm(3)), '女巫沒答救了誰');
  assert(!/救了/.test(ask('witch', '你救了誰？', false, saved)), '沒亮身分就露餡');
  assert(/沒救|還沒/.test(ask('witch', '你救了誰？', true, () => { S.savedTarget = {}; })), '沒救過人');
  assert(ask('guard', '你昨晚守了誰？', true, () => { S.guardHistory = { 1: 4 }; }).includes(nm(4)), '守衛沒答守了誰');
  setup(); addClaim({ by: 1, role: 'seer', t: 3, isWolf: false, day: 1, kind: 'check' }); { const n = S.log.length; replyToMentions('@阿明 你驗了誰？', {}); assert(S.log.slice(n)[0].bubble.includes(nm(3)), '預言家沒答驗了誰'); }
}
// 騎士決鬥證明的事要用上；「狼在 A、B 裡面」不是懷疑前面那位；昨晚的判斷不能拿今早才知道的事當理由
{
  const F = [], said = (n, id) => S.log.slice(n).filter(e => e.speaker === id).map(e => e.bubble).join();
  for (let i = 0; i < 20; i++) {
    setup(); addClaim({ by: 1, role: 'seer', t: 4, isWolf: false, day: 1, kind: 'check' }); addClaim({ by: 2, role: 'seer', t: 5, isWolf: false, day: 1, kind: 'check' });
    addClaim({ by: 5, role: 'knight', t: 1, isWolf: false, day: 1, kind: 'duel' });
    if (!/騎士/.test(reasonFor(2, 3)) || !/騎士/.test(sideReason(1, 2, 3))) { F.push('沒用上決鬥結果 ' + reasonFor(2, 3) + sideReason(1, 2, 3)); break; }
    if ((seerSpeech(2, 5, false, 1).match(/冒充|假冒/g) || []).length > 1) { F.push('同一句講兩次'); break; }
  }
  setup(); let t = analyzeFreeText('阿珍是好人，又說得出毒了誰，我信他。剩下的狼在阿明、老王、阿杰裡面。').sentiments; if (t[4] !== 'pos') F.push('信他被讀成懷疑 ' + JSON.stringify(t));
  for (let i = 0; i < 40; i++) { setup(); P(5).alive = false; P(5).deathDay = 2; P(5).deathCause = 'wolf'; S.voteLog = [{ day: 1, voters: { 1: 5, 2: 5, 4: 3 } }]; if (/當晚就倒/.test(reasonFor(1, 3, false))) { F.push('昨晚就知道今早的事'); break; } }
  setup(); P(1).role = 'witch'; addClaim({ by: 1, role: 'witch', t: 1, isWolf: false, day: 2, kind: 'claim' }); { const n = S.log.length; replyToMentions('@阿明 你是女巫，為什麼昨天不先報身分？', { 1: 'neg' }); if (!/亮身分/.test(said(n, 1))) F.push('沒答為什麼不早說 ' + said(n, 1)); }
  assert(!F.length, F.join('；'));
}
// 沒人搶的預言家驗我是好人，問我信不信他要答得出來；問「怪在哪」「你說…你想怎麼證明」不是表態；問下一個驗誰就答接下來
{
  const F = [], said = (n, id) => S.log.slice(n).filter(e => e.speaker === id).map(e => e.bubble).join();
  const ask = (q, set = () => {}) => { setup(); addClaim({ by: 4, role: 'seer', t: 1, isWolf: false, day: 1, kind: 'check' }); set(); const n = S.log.length; replyToMentions(q, analyzeFreeText(q).sentiments); return said(n, /@阿珍/.test(q) ? 4 : 1); };
  let r = ask('@阿明 你怎麼看阿珍？'); if (!/沒有人跟他搶/.test(r)) F.push('沒人搶也說不確定 ' + r);
  r = ask('@阿明 阿珍驗你是好人，你為什麼不信他？', () => { P(4).alive = false; P(4).deathDay = 2; P(4).deathCause = 'vote'; }); if (!/沒有人跟他搶/.test(r)) F.push('問死掉的預言家答成別人 ' + r);
  r = ask('@阿明 你怎麼看阿珍？', () => addClaim({ by: 3, role: 'seer', t: 4, isWolf: true, day: 1, kind: 'check' })); if (/沒有人跟他搶/.test(r)) F.push('有人搶還說沒人搶');
  setup(); let t = analyzeFreeText('@阿明 你跟老王都說阿杰怪，他都還沒講話，怪在哪？').sentiments; if ([1, 3, 7].some(i => t[i] && t[i] !== 'neu')) F.push('怪在哪讀成立場 ' + JSON.stringify(t));
  setup(); t = analyzeFreeText('@阿明 你說投錯不等於狼，那你今天想怎麼證明自己？').sentiments; if (t[1] && t[1] !== 'neu') F.push('引述讀成相信 ' + JSON.stringify(t));
  r = ask('那下一個要驗誰？@阿珍 你今晚要驗誰？', () => { S.seerPlan[4] = [3]; }); if (!r.includes(nm(3))) F.push('沒答下一個驗誰 ' + r);
  r = ask('@阿珍 你驗了誰？'); if (!r.includes(nm(1))) F.push('舊的查驗問不到了 ' + r);
  setup(); t = analyzeFreeText('@阿明 你自己都說懷疑我只是直覺、拿不出理由，預言家第一天就報這種金水加直覺票，我覺得不太像真的。你驗阿珍是好人，那阿珍為什麼也跟你一樣先點老王？').sentiments; if (t[1] !== 'neg' || (t[4] && t[4] !== 'neu')) F.push('質疑讀成相信 ' + JSON.stringify(t));
  setup(); t = analyzeFreeText('@阿明 你說你是好人，我不信。').sentiments; if (t[1] !== 'neg') F.push('引述後表態沒讀到 ' + JSON.stringify(t));
  setup(); t = analyzeFreeText('我覺得阿明很怪。阿珍是好人。').sentiments; if (t[1] !== 'neg' || t[4] !== 'pos') F.push('一般表態壞掉 ' + JSON.stringify(t));
  assert(!F.length, F.join('；'));
}
// 把唯一、沒人搶的預言家投出去的人，比投別人的更可疑
{
  const sus = t => { setup(); addClaim({ by: 4, role: 'seer', t: 1, isWolf: false, day: 1, kind: 'check' }); S.voteLog = [{ day: 1, voters: { 5: t, 6: 3 } }]; S.phase = 'vote'; return wolfProb(-1)[5]; };
  assert(sus(4) > sus(3) + 0.1, '投掉唯一預言家沒被看重 ' + sus(4) + ' ' + sus(3));
}
// 共犯：查驗是好人、不知道誰是狼、不算進狼人數、跟狼人一起贏；有共犯時兩個人搶預言家不能推定其中一個一定是狼
{
  start('mad9', 'mad'); ME = 0;
  assert(me().role === 'mad' && good(me()) && evil(me()) && !S.log.some(e => e.to && e.to.includes(0) && e.t.includes('狼隊友')), '共犯不該知道狼人是誰');
  P(0).alive = true; S.phase = 'speak'; S.done = []; S.talk.queue = [0]; assert(panel().includes('fakeKill'), '共犯可以冒充預言家');
  S.ps.forEach((p, i) => { p.role = ['mad', 'vil', 'wolf', 'seer', 'wolf', 'vil', 'vil', 'witch', 'hunter'][i]; p.alive = i < 5; });
  assert(!win(), '2 狼對 3 個不是狼的人還沒結束'); P(1).alive = false; assert(win() && S.winner === 'wolf' && panel().includes('你贏得了勝利') && panel().includes('🎭 共犯'), '共犯跟狼人一起贏');
  const both = mode => { setup(); S.mode = mode; S.voteLog = []; S.suspicion = S.ps.map(() => S.ps.map(() => 0)); addClaim({ by: 1, role: 'seer', t: 5, isWolf: false, day: 1, kind: 'check' }); addClaim({ by: 3, role: 'seer', t: 6, isWolf: false, day: 1, kind: 'check' }); return wolfProb(-1); };
  const a = both('classic8'), b = both('mad9'); assert(b[1] + b[3] < a[1] + a[3] - 0.1, '有共犯時搶預言家的不一定是狼 ' + [a[1] + a[3], b[1] + b[3]]);
  for (let i = 0; i < 60; i++) { start('mad9', 'random', []); let k = 0; while (S.phase !== 'end') { if (++k > 60) throw new Error('共犯局卡住 ' + S.phase); advanceDay(); } if (S.log.some(e => /undefined|null|NaN|\\{[nw]\\}/.test(e.t))) throw new Error('台詞有洞 ' + S.log.find(e => /undefined|null|NaN|\\{[nw]\\}/.test(e.t)).t); }
}
// 兩人搶預言家：後跳的人說「剛好驗到對方是狼」比較可疑；沒把握時好人不急著投掉可能的真預言家，證據夠了照投
{
  const two = (day = 1) => { setup(); S.day = 1; S.voteLog = []; S.ps.forEach((p, i) => { p.role = ['vil', 'wolf', 'vil', 'wolf', 'seer', 'vil', 'witch', 'hunter'][i]; }); S.suspicion = S.ps.map(() => S.ps.map(() => 0));
    addClaim({ by: 4, role: 'seer', t: 2, isWolf: false, day: 1, kind: 'check' }); S.day = day; };
  two(); addClaim({ by: 1, role: 'seer', t: 4, isWolf: true, day: 1, kind: 'check' });
  assert(luckyCheck(1) && !luckyCheck(4) && P5(1) > P5(4) + 0.1, '太巧的查驗沒被懷疑 ' + [P5(1), P5(4)]);
  assert(/哪有這麼巧/.test(Array.from({ length: 30 }, () => reasonFor(1, 5)).join()), '沒講出太巧');
  two(2); addClaim({ by: 1, role: 'seer', t: 4, isWolf: true, day: 2, kind: 'check' }); assert(!luckyCheck(1), '對方昨天就跳了，隔天去驗他很合理');
  two(); addClaim({ by: 1, role: 'seer', t: 7, isWolf: false, day: 1, kind: 'check' });
  assert(!luckyCheck(1) && seerRisk(5, 4) > 1 && seerRisk(5, 1) > 1 && seerRisk(5, 3) === 0 && seerRisk(4, 1) === 0, '投預言家的風險');
  S.claims.push({ by: 7, role: 'knight', t: 1, isWolf: true, day: 1, kind: 'duel' }); assert(seerRisk(5, 1) < 0.01, '確定是狼就沒有風險');
}
// 每種性格的點名台詞都有名字和理由（含第二人稱當面說法）；半信半疑的不能說死要投他
for (const c of CHARS) for (const k of ['hard', 'mid', 'soft']) for (const l of accuseLines(c.trait, k, nm(1), '他很怪')) {
  assert(l.includes(nm(1)) && (l.includes('他很怪') || l.includes('你很怪')) && !(k === 'soft' && l.includes('投他')), c.trait + l);
  assert(!/\{[nwy]\}/.test(l), '未替換的佔位符 ' + l);
}
// 策略升級驗證：集中推人跟票、切割不保必死隊友、五種打法皆有行為差異、結構化組句不疊詞
{
  setup(); S.humans = []; S.day = 2; S.plan = 'push'; S.voteLog = [];
  S.ps.forEach((p, i) => { p.role = ['wolf', 'wolf', 'vil', 'vil', 'seer', 'witch', 'vil', 'hunter'][i]; });
  S.why = { 0: { day: 2, t: 2, why: '他很怪' } };
  castVote({}); assert(S.voteLog[0].voters[1] === 2, '集中推人時隊友未跟進 ' + JSON.stringify(S.voteLog[0].voters));
  setup(); S.day = 2; S.plan = 'cut'; S.voteLog = []; S.ps.forEach((p, i) => { p.role = ['wolf', 'wolf', 'vil', 'vil', 'seer', 'witch', 'vil', 'hunter'][i]; });
  addClaim({ by: 4, role: 'seer', t: 1, isWolf: true, day: 2, kind: 'check' }); [2, 3, 5, 6].forEach(i => addStance(i, 1, 1));
  for (let i = 0; i < 40; i++) assert(!trustLine(P(0), 2).includes(nm(1)), '切割策略仍保必死隊友');
  setup(); S.day = 2; S.styles = Array(8).fill('talk'); S.marks = { 3: { '2:測試': 1 } };
  assert(styleBias(5, 3) > 0, '聽發言打法應注意到發言出包');
  S.styles = Array(8).fill('lead'); addStance(2, 3, 1);
  assert(styleBias(5, 3) > 0, '帶頭打法應注意到場上已有討論焦點');
}
// 台詞夠多才不會每局都一樣；不重複，也不用對岸的狼人殺術語
for (const c of CHARS) {
  const all = [...TRAIT_LINES[c.trait], ...['hard', 'mid', 'soft'].flatMap(k => TRAIT_ACCUSE[c.trait][k])];
  assert(TRAIT_LINES[c.trait].length >= 12 && new Set(all).size === all.length, c.trait + ' 台詞太少或重複');
  for (const l of all) assert(!/表水|過麥|悍跳|對跳|金水|查殺|銀水|奶穿|狼坑|站邊|帶節奏|倒鉤/.test(l), l);
}
// 策略：四種狼隊策略的平均要貼近原本的機率（不然勝率會跑掉）；被投票的人會換打法；隊友保不住會改切割
{
  const avg = k => Object.values(WOLF_PLANS).reduce((a, x) => a + x[k], 0) / Object.keys(WOLF_PLANS).length;
  for (const [k, v] of [['hit', SEER.hit], ['clear', SEER.clear], ['hook', 0.3], ['blend', WOLF_BLEND], ['split', 0.35]]) assert(Math.abs(avg(k) - v) < 0.03, k + ' 平均 ' + avg(k));
  let moved = 0, kept = 0, plans = 0;
  for (let i = 0; i < 200; i++) {
    start('std9', 'random', []); let k = 0; while (S.phase !== 'end' && k++ < 60) advanceDay();
    assert(S.log.some(e => e.t.includes('狼隊這局的策略')) && S.log.some(e => e.t.includes('好人的打法')), '結束沒公布策略');
    if (S.planLog.length > 1) plans++;
    start('std9', 'random', []); S.day = 2; S.ps.forEach(p => { p.alive = true; }); S.voteLog = [{ day: 1, voters: { 1: 3, 2: 3, 4: 5 }, flip: [], skip: [], said: {} }];
    const was = [...S.styles]; shiftPlans(); if (S.styles[3] !== was[3]) moved++; if (S.styles[5] === was[5]) kept++;
  }
  assert(moved > 100 && moved < 180 && kept === 200 && plans > 10, '換策略 ' + [moved, kept, plans]);
}
// 發言：每天隨機起點、照座位輪一圈，真人排在輪到的位置
const play = (stop, n = 200) => { while (S.phase !== 'end' && n-- > 0 && !stop()) { // 真人座位 0 一路跳過，直到 stop
  const mine = waitingOn().includes(0), a = mine && { speak: 'toVote', vote: 'abstain', pk: 'abstainPk', pkSpeak: 'pkSkip', lastWords: 'lwSkip' }[S.phase];
  if (a) act(0, a); else if (S.phase === 'wolf') act(0, 'kill', { sel: alive().find(good).id }); else advanceDay(); } if (n <= 0) throw new Error('卡住 ' + S.phase); };
{
  const first = new Set(), before = new Set();
  for (let i = 0; i < 150; i++) {
    start('std9', 'vil'); play(() => S.phase === 'speak'); if (S.phase !== 'speak' || !P(0).alive) continue;
    const e = S.log.find(x => x.day === 1 && x.t.startsWith('今天抽到從')), at = +e.t.match(/⟦(\\d)⟧/)[1], turn = [...S.talk.had, ...S.talk.queue];
    first.add(at); before.add(S.talk.had.length); assert(S.talk.queue[0] === 0 && turn[0] === at, '輪到真人要停');
    const step = turn.map(x => (x - at + 9) % 9); assert(step.every((x, k) => !k || x > step[k - 1]), '照座位 ' + turn);
    act(0, 'toVote'); assert(S.phase !== 'speak' && !S.talk.queue.length, '後面的人要接著講完 ' + S.phase);
  }
  assert(first.size >= 8 && before.size >= 6, '起點要隨機 ' + [first.size, before.size]);
}
// 狼隊密談：隊友各說一句；指示隔天照做；偽造的指示擋掉
{
  const night1 = (...ts) => { start('std9', 'wolf'); ME = 0; assert(S.phase === 'wolf' && S.wolfIdeas.length === 2, '隊友各說一句'); ts.forEach(t => act(0, 'wolfOrder', { t: typeof t === 'function' ? t() : t })); };
  const kill = keep => act(0, 'kill', { sel: alive().find(p => good(p) && p.id !== keep).id });
  let push = 0, fake = 0, n = 0;
  for (let i = 0; i < 150; i++) {
    night1(); const x = rnd(alive().filter(good)).id, m = rnd(aiMates()).id;
    act(0, 'wolfOrder', { t: 'push:' + x }); act(0, 'wolfOrder', { t: 'fake:' + m }); assert(S.order.push === x && S.order.fake === m && orderReplies().length === 2, '指示要記下');
    kill(x); play(() => S.voteLog.length);
    if (S.voteLog.length && P(x).deathDay !== 1 || P(x).deathCause === 'vote') {
      const v = S.voteLog[0], ai = S.ps.filter(p => p.role === 'wolf' && p.id !== 0 && v.voters[p.id] != null);
      n++; push += S.log.some(e => e.day === 1 && P(e.speaker)?.role === 'wolf' && e.speaker !== 0 && e.bubble.includes(nm(x))) || ai.length < 2 || ai.some(p => S.claims.some(c => c.t === p.id && c.isWolf)); fake += S.claims.some(c => c.by === m && c.role === 'seer' && c.day === 1) || ['poison', 'hunter', 'duel'].includes(P(m).deathCause);
    }
    for (const k of ['none', '0']) { night1('fake:' + k); kill(); play(() => S.voteLog.length); assert(!S.claims.some(c => c.role === 'seer' && c.by !== 0 && c.day === 1 && P(c.by).role === 'wolf'), '說好不冒充 ' + k); }
  }
  assert(n > 90 && push === n && fake === n, '照指示 ' + [n, push, fake]);
  night1('push:0', 'push:99', 'fake:__proto__', 'mate:x', '__proto__:1', () => 'fake:' + S.ps.find(good).id); assert(Object.values(S.order).every(v => v == null), '偽造指示 ' + JSON.stringify(S.order));
  night1('mate:cut', 'mate:cut'); assert(S.order.mate == null, '再點一次取消'); act(0, 'wolfSay', { text: '嗨' }); assert(!S.log.some(e => e.chat), '沒有真人隊友不能打字');
  // 隊友保不住：切割多半投他，力保一定不投
  for (const [k, want] of [['cut', [25, 59]], ['save', [0, 0]]]) {
    let hit = 0;
    for (let i = 0; i < 60; i++) {
      setup(); S.voteLog = []; S.ps.forEach((p, j) => { p.role = ['wolf', 'wolf', 'vil', 'wolf', 'seer', 'witch', 'vil', 'hunter'][j]; }); S.order = { mate: k };
      addClaim({ by: 4, role: 'seer', t: 1, isWolf: true, day: 2, kind: 'check' }); [2, 5, 6].forEach(j => addStance(j, 1, 1)); if (!doomedMate(3)) throw new Error('場面不對');
      S.phase = 'vote'; castVote({}); hit += S.voteLog[0].voters[3] === 1;
    }
    assert(hit >= want[0] && hit <= want[1], k + ' ' + hit);
  }
  // 真人狼人私聊：只有狼人看得到，不算公開發言
  start('std9', 'wolf', [0, 1, 2]); S.ps.forEach((p, j) => { p.role = ['wolf', 'wolf', 'vil', 'wolf', 'seer', 'witch', 'hunter', 'vil', 'vil'][j]; }); S.phase = 'wolf';
  act(0, 'wolfSay', { text: ' 今晚殺@小美 ⟦99⟧ ' }); act(2, 'wolfSay', { text: '偷聽' }); const c = S.log.filter(e => e.chat);
  assert(c.length === 1 && sees(c[0], 1) && !sees(c[0], 2) && sees(c[0], -1) && c[0].speaker == null && c[0].bubble == null && !c[0].t.includes('⟦99⟧'), '私聊');
}
console.log('ok');`;
vm.runInNewContext(src + run, { assert, console, NET: {}, document: { getElementById: () => null } });
