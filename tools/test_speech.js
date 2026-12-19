// 發言解析與信任度自我檢查：node tools/test_speech.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/../src/game.js', 'utf8');
const run = `
function setup() {
  start('classic8', 'random', [0, 2]); ME = 0; S.day = 2; S.phase = 'speak'; S.log = [];
  S.ps.forEach(p => { p.alive = true; p.deathDay = p.deathCause = null; });
  S.voteLog = [{ day: 1, voters: { 0: 3, 1: 2, 3: 1 } }]; S.suspicion = initSuspicion(8);
}
const say1 = t => { scoreSpeech(t, analyzeFreeText(t).sentiments); return +(S.trust[0] || 0).toFixed(2); };
const one = t => { setup(); return say1(t); };
// @ 點名
setup();
let r = analyzeFreeText('@阿明，你昨天很可疑。我信任 @小美').sentiments;
assert(r[1] === 'neg' && r[2] === 'pos');
r = analyzeFreeText('@阿珍 你很可疑 @阿杰 我相信你').sentiments;
assert(r[4] === 'neg' && r[7] === 'pos');
assert.strictEqual(atIds('@小美 和 ＠阿明 還有老王').join(), '2,1');
assert.strictEqual(atTokens('⟦99⟧@小美 你好'), '99@⟦2⟧ 你好');
assert.strictEqual(txt(atTokens('@小美 你好'), 2), '@你 你好');
// 信任度：方向
assert(one('我懷疑阿明，因為他第 1 天投了小美') === 1.5);      // 理由＋紀錄正確，單次封頂
assert(one('阿明昨天投了老王') < 0);                            // 紀錄錯
assert(one('我第一天投了老王') > 0);
assert(one('我今天要投阿明') > 0);                              // 打算，不是紀錄
assert(one('過') < 0);
assert(one('阿明你這個白痴') < 0);
assert(one('我是狼') === -1.5 && one('我們昨晚殺了小美') < 0);
for (const t of ['你憑什麼說我是狼', '如果我是狼我才不會這樣投', '阿明懷疑我是狼？', '我不是狼']) assert(one(t) >= 0, t);
assert(one('大家好') === 0);
// 累積、重複、改口、單日上限、總封頂
setup(); const a = say1('我懷疑阿明，因為他很安靜'); assert(say1('我懷疑阿明，因為他很安靜！') === a, '重複不加分');
const b = say1('阿明是好人'); assert(b < a, '沒理由就改口');
setup(); for (let i = 0; i < 4; i++) say1('我懷疑阿明，因為他第 1 天投了小美' + i); assert(S.trust[0] === 1.5, '單日正分上限');
setup(); for (let d = 2; d <= 5; d++) { S.day = d; say1('我懷疑阿明，因為他第 1 天投了小美' + d); } assert(S.trust[0] === 4, '總上限');
assert(sway() === 1.5);
// 本次 review 修正的誤判案例
for (const t of ['我隊友阿明是好人', '我的隊友很可疑', '難道我是狼', '就算我是狼也不會這樣投', '你誣賴我是狼', '你指控我是狼', '他咬定我是狼']) assert(one(t) >= 0, t);
assert(one('我沒理由') === 0 && one('說不出原因') === 0 && one('沒根據') === 0, '否定理由不加分');
setup(); say1('我懷疑阿明'); assert(say1('阿明是好人，我沒理由') < 0.4, '否定理由不能免除改口扣分');
setup(); assert(analyzeFreeText('阿明不是好人').sentiments[1] === 'neg', '不是好人');
setup(); assert(analyzeFreeText('阿明假裝好人，一定是狼').sentiments[1] === 'neg', '假裝好人');
setup(); assert(analyzeFreeText('阿明是假預言家，不要保他').sentiments[1] === 'neg', '不要保他');
setup(); assert(one('老王說阿明第 1 天投了小美') > 0 && one('小美說阿明第 1 天投了老王') < 0, '轉述句正確抓主詞');
setup(); assert(one('阿明昨天想投老王') >= 0 && one('我第 1 天說要投小美') >= 0 && one('如果阿明第 1 天投了小美') >= 0, '意圖與假設不誤扣');
setup(); S.ps.forEach(p => { if (p.role === 'wolf') p.role = 'vil'; });
const susBefore = S.suspicion[5][1]; const p = analyzeFreeText('我是狼，阿明很可疑', false); scoreSpeech('我是狼，阿明很可疑', p.sentiments); p.apply();
assert(Math.abs((S.suspicion[5][1] - susBefore) - 1.8 * (1 - 1.5 / 8)) < 1e-9, '先計分再套用新 sway');
// 懷疑度真的跟著動，而且只有自己看得到分數
setup(); S.ps.forEach(p => { if (p.role === 'wolf') p.role = 'vil'; }); const was = S.suspicion[5][0]; say1('我懷疑阿明，因為他第 1 天投了小美');
assert(Math.abs(was - S.suspicion[5][0] - 1.5) < 1e-9);
const e = S.log[S.log.length - 1]; assert(sees(e, 0) && !sees(e, 2));
console.log('ok');`;
vm.runInNewContext(src + run, { assert, console, document: { getElementById: () => null } });
