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
// 累積、重複、改口、封頂
setup(); const a = say1('我懷疑阿明，因為他很安靜'); assert(say1('我懷疑阿明，因為他很安靜！') === a, '重複不加分');
const b = say1('阿明是好人'); assert(b < a, '沒理由就改口');
setup(); for (let i = 0; i < 9; i++) say1('我懷疑阿明，因為他第 1 天投了小美' + i); assert(S.trust[0] === 4);
assert(sway() === 1.5);
// 懷疑度真的跟著動，而且只有自己看得到分數
setup(); S.ps.forEach(p => { if (p.role === 'wolf') p.role = 'vil'; }); const was = S.suspicion[5][0]; say1('我懷疑阿明，因為他第 1 天投了小美');
assert(Math.abs(was - S.suspicion[5][0] - 1.5) < 1e-9);
const e = S.log[S.log.length - 1]; assert(sees(e, 0) && !sees(e, 2));
console.log('ok');`;
vm.runInNewContext(src + run, { assert, console, document: { getElementById: () => null } });
