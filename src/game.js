// ── 遊戲核心引擎：角色設定、規則（預女獵/女巫自救/平票PK/遺言/白天發言）與推理 AI ──
const ROLES = {
  wolf:   { name: '狼人',   icon: '🐺', side: 'wolf', desc: '夜晚與隊友襲擊一名玩家；白天偽裝身分，混淆視聽。' },
  seer:   { name: '預言家', icon: '🔮', side: 'good', desc: '每夜查驗一名玩家的陣營（好人／狼人），白天引導村莊投票。' },
  witch:  { name: '女巫',   icon: '🧪', side: 'good', desc: '擁有一瓶解藥與一瓶毒藥，每夜限用一瓶；首夜可自救，次夜起不可自救。解藥用盡後無法再得知夜襲目標。' },
  hunter: { name: '獵人',   icon: '🏹', side: 'good', desc: '被狼人襲擊或白天投票放逐時，可開槍帶走一名存活玩家（被女巫毒殺則無法開槍）。' },
  knight: { name: '騎士',   icon: '⚔️', side: 'good', desc: '白天發言時可翻牌與一名玩家決鬥（每局一次）：對方是狼人則狼人出局、跳過投票直接入夜；對方是好人則騎士以死謝罪。' },
  guard:  { name: '守衛',   icon: '🪖', side: 'good', desc: '每夜（狼人行動前）守護一名玩家免於狼人襲擊，可守自己、也可以不守，不能連續兩晚守同一人；擋不住毒藥。同一晚被守又被女巫救的人反而會死（同守同救）。' },
  mad:    { name: '共犯',   icon: '🎭', side: 'wolf', desc: '你站在狼人那邊，但你不是狼人：預言家驗你會是「好人」，你不知道誰是狼，狼人也不知道你是誰。沒有夜晚行動，白天冒充身分、誤導投票，狼人獲勝就算你贏。' },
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
  mad9: {
    id: 'mad9', label: '9人共犯（2狼1共犯·預女獵）', short: '9人·2狼1共犯',
    roles: ['wolf', 'wolf', 'mad', 'seer', 'witch', 'hunter', 'vil', 'vil', 'vil'],
    summary: '2 狼人 · 共犯 · 預言家 · 女巫 · 獵人 · 3 村民'
  },
};

const CHARS = [
  { name: '阿遠', alt: ['阿凱', '志豪', '小宇'], title: '旅人',     trait: 'calm',    cloak: '#982c38', trim: '#e6be6c', hairColor: '#251710', skin: '#efc5a2', hair: 'HairShort', acc: ['AccScarf'],               hatColor: '#2c1f1a', scarfColor: '#d49a3a', pitch: 1.00 },
  { name: '阿明', alt: ['文彬', '阿哲', '書恆'], title: '學者',     trait: 'sharp',   cloak: '#2a5f54', trim: '#c9b37c', hairColor: '#3a2214', skin: '#ecc09d', hair: 'HairShort', acc: ['AccGlasses'],             hatColor: '#283c36', scarfColor: '#5c8f7d', pitch: 0.94 },
  { name: '小美', alt: ['小雨', '阿琪', '詩涵'], title: '占星少女', trait: 'keen',    cloak: '#554082', trim: '#d7b2ff', hairColor: '#171522', skin: '#f4cfb3', hair: 'HairLong',  acc: ['AccWitchHat'],            hatColor: '#352659', scarfColor: '#a67ce0', pitch: 1.24 },
  { name: '老王', alt: ['老陳', '老李', '老張'], title: '村中長老', trait: 'elder',   cloak: '#7b5528', trim: '#d8b46e', hairColor: '#c8c4bc', skin: '#e1b08c', hair: 'HairShort', acc: ['AccBeard', 'AccHat'],     hatColor: '#4c341d', scarfColor: '#9c6e38', pitch: 0.78 },
  { name: '阿珍', alt: ['淑芬', '阿霞', '美玲'], title: '守望者',   trait: 'calm',    cloak: '#284a78', trim: '#9bc4f0', hairColor: '#3b254f', skin: '#f0c6a4', hair: 'HairBun',   acc: ['AccScarf'],               hatColor: '#233b5c', scarfColor: '#c97c4b', pitch: 1.16 },
  { name: '大雄', alt: ['阿虎', '阿強', '大剛'], title: '鐵匠學徒', trait: 'bold',    cloak: '#7c3248', trim: '#e09a68', hairColor: '#9b5822', skin: '#e5b38c', hair: 'HairSpiky', acc: ['AccCap'],                 hatColor: '#4e2431', scarfColor: '#c95c5c', pitch: 0.88 },
  { name: '小芳', alt: ['阿蓮', '小蘭', '雅婷'], title: '藥草師',   trait: 'warm',    cloak: '#3c6e3c', trim: '#c7df8d', hairColor: '#5e2220', skin: '#f2ccb0', hair: 'HairBob',   acc: ['AccHeadband'],            hatColor: '#2e512e', scarfColor: '#e0a94c', pitch: 1.28 },
  { name: '阿杰', alt: ['阿森', '阿楓', '俊傑'], title: '巡林客',   trait: 'skeptic', cloak: '#4d5364', trim: '#b8c0d4', hairColor: '#2d2d34', skin: '#e6b895', hair: 'HairShort', acc: ['AccHat', 'AccScarf'],     hatColor: '#2e313d', scarfColor: '#7a3b3b', pitch: 0.90 },
  { name: '林伯', alt: ['財伯', '旺伯', '福伯'], title: '老旅商',   trait: 'witty',   cloak: '#265c66', trim: '#dfb86c', hairColor: '#b7b3ab', skin: '#dfa985', hair: 'HairShort', acc: ['AccBeard', 'AccGlasses', 'AccCap'], hatColor: '#243d44', scarfColor: '#c9974c', pitch: 0.82 },
];

// 隨機姓名：每個角色從自己的名字庫抽（原名也在裡面）。改名單要重錄旁白（tools/narrator_tts.ipynb 的 NAMES 順序要一致）
const namesOf = i => [CHARS[i].name, ...CHARS[i].alt];

const TRAIT_LINES = {
  calm:    ['先別急著跟著投，仔細看看前後矛盾的人。', '資訊還不夠多，我傾向穩一點再投。', '把邏輯理清楚再投，別被風向帶著走。', '我先把今天聽到的整理一下，晚點再說我的結論。', '越吵的時候越要慢下來，狼人就等我們急。', '目前沒有誰讓我特別放心，我再聽一輪。', '我習慣先聽完再開口，不過誰講得含糊我都記著。', '投票之前先問自己：這個結論是我想的，還是別人塞給我的？', '今天不求一次找出全部的狼，先投對一個就好。', '講理由比講大聲有用，我想聽的是理由。', '我不排除任何人，包括看起來最無辜的那幾位。', '先把確定的事和猜的事分開，再來談要投誰。', '線索不夠的時候，承認不知道也是一種誠實。'],
  sharp:   ['我一直在記誰投給誰，待會投票就看得出誰是狼。', '剛才的發言藏著破綻，大家多留個心眼。', '好人要集中票，分票只會讓狼人漁翁得利。', '與其猜誰是狼，不如想想誰的說法對狼最有利。', '每個人都講理由，只有狼人要編理由，差別聽得出來。', '等一下投票請大家記得自己說過的話，我會一個一個對。', '狼人最怕的不是被懷疑，是被問細節。', '我只問一件事：你投票的理由，隔天還說得出口嗎？', '票型不會騙人，會騙人的是解釋票型的人。', '誰在幫誰擋話，仔細聽就聽得出來。', '少講感覺，多講根據，這樣狼人才混不下去。', '話可以重講，票投出去就收不回來，我看的是票。', '如果有人一直勸你別想太多，你就該多想一點。'],
  keen:    ['我有種不太好的預感，今晚的氣氛太安靜了。', '某幾個人的眼神一直在躲，真的沒問題嗎？', '聽完預言家和大家的發言再決定吧。', '燭火晃了一下，有人的手也跟著抖了一下，我看到了。', '星星說今天會有人說謊……好啦，不用星星說也知道。', '我心裡有個名字，可是還差一點點，先不說。', '風停了，連狗都不叫，你們不覺得奇怪嗎？', '我昨晚沒睡好，總覺得有人在窗外走來走去。', '有人笑的時候，眼睛沒有跟著笑。', '我的直覺不一定準，但它現在很吵。', '桌上的影子好像比人數多了一個……開玩笑的，大概吧。', '月亮偏紅的日子，總是有人回不了家。', '別問我怎麼知道的，我只是覺得答案離我們很近。'],
  elder:   ['老夫在村裡待了這麼多年，狼人最愛混在沉默裡。', '沉住氣，年輕人，看清楚誰在刻意轉移焦點。', '這局有技能的角色很關鍵，大家保護好資訊來源。', '我吃過的鹽比你們吃過的米多，急著定罪的往往最心虛。', '當年村裡鬧狼，也是大家互相猜疑才吃了大虧。', '話不用多，一句真話就夠了，我在等那一句。', '老夫年紀大，記性可不差，誰說過什麼都在這裡。', '狼披上羊皮還是狼，走路的樣子改不了。', '年輕人衝動投錯，老夫見多了，今天慢慢來。', '村子能撐到今天，靠的是互相說實話。', '老夫不怕狼，怕的是好人自己先亂了陣腳。', '爐火快滅的時候最冷，天快亮的時候最容易大意。', '聽老夫一句勸，別把票投給自己的脾氣。'],
  bold:    ['別囉嗦了，誰最像狼，今天就直接投他！', '我百分之百是好人，有懷疑儘管查驗我！', '躲在後面不表態的最可疑，亮明立場吧！', '要吵就大聲吵，小聲講話的我都當他心虛！', '我這人講話直，等一下得罪誰先說聲抱歉！', '狼人有種就站出來跟我對質，躲著算什麼！', '有話就說，有票就投，扭扭捏捏的最討厭！', '今天誰敢裝死不講話，我第一個找他！', '我不會分析，但我敢負責，投錯了算我的！', '怕什麼，狼也才幾隻，我們人比較多！', '誰要保誰、誰要投誰，現在就大聲講出來！', '再這樣拖下去，天都要黑了，快決定啦！', '我最受不了兩邊都討好的人，選一邊站好！'],
  warm:    ['昨晚大家都辛苦了，我們要互相照應。', '希望大家理性討論，別冤枉了好人呀。', '我只是個普通村民，會全力配合真預言家。', '有想法的人慢慢講，我們都會聽完的。', '就算懷疑錯了也沒關係，說出來大家一起想。', '我不想隨便點名傷了誰，再讓我聽一下好嗎？', '大家先喝口熱茶，慢慢說，不要吵架好不好？', '如果有人害怕不敢講，可以先說一點點就好。', '我相信大多數的人都是真心想保護村子的。', '每次投票我都很難過，所以更想投得準一點。', '被懷疑的人也請不要生氣，好好說明就好了。', '謝謝願意先開口的人，這真的需要勇氣。', '我們少一點責怪，多一點線索，好不好？'],
  skeptic: ['嘴上說自己是好人的，往往最不能輕信。', '這場發言太工整了，反而像是提前編好的劇本。', '先別急著選邊站，等兩邊都說完再判斷。', '大家都點頭的時候，我反而想問一句：憑什麼？', '到目前為止，沒有一個說法是完全站得住腳的。', '你們信得太快了，我一個都還沒信。', '每個人都說自己是好人，那狼是自己走進來的嗎？', '越是完美的解釋，我越想再問一遍。', '我連自己的第一印象都不相信，何況是你們的。', '突然變得很熱心的人，我通常會多看兩眼。', '沒有證據的信任，跟沒有證據的懷疑一樣危險。', '大家講得頭頭是道，可是有誰真的提出證據？', '別急著謝我，也別急著恨我，我對誰都一樣不放心。'],
  witty:   ['嘿，看誰笑得最僵硬，八成就是披著羊皮的！', '這桌氣氛比寒風還冷，我看狼人早就坐不住了。', '我先在旁邊看戲——當然，該投票時我絕不手軟。', '我做生意幾十年，誰在喊假價我一聽就知道。', '要是說謊會長鼻子，這張桌子早就不夠坐了。', '別看我笑嘻嘻的，帳我可是一筆一筆記著。', '我賣過假酒……不是，我是說我看得出誰在賣假酒。', '今天的茶不錯，可惜有人喝得滿頭大汗。', '投票打折不打折？不打折的話，我得想清楚。', '狼人要是跟我一樣會說笑，我可就麻煩了。', '這齣戲演員都很賣力，就是有人忘了臺詞。', '各位別客氣，誰是狼自己舉手，我請他喝一杯。', '我的算盤打了三遍，總覺得這桌少算了一筆帳。'],
};

// 點名懷疑人時各有各的口氣：hard 很有把握、mid 相當懷疑、soft 半信半疑。{n} 是名字、{w} 是理由（「他…」）、{y} 是當面質問版（「你…」）
// 句子裡寫到「投他」就算公開說要投他（見 aiTurn），soft 的句子不要寫
const TRAIT_ACCUSE = {
  calm: {
    hard: ['我把前後的事對過一遍，答案都指向 {n}：{w}。這輪我投他。', '我想了很久才說這句話：{n} 就是狼。{w}。', '該對的我都對過了，{n} 是狼的可能性最高，{w}，今天請投他。', '這不是一時衝動，我從頭想到尾，還是 {n}，{w}。'],
    mid:  ['不急著下定論，但照目前的線索排，{n} 排在最前面，{w}。', '我一個一個排除之後，剩下最說不通的是 {n}，{w}。', '目前最需要解釋的人是 {n}，{w}。', '我把每個人都放在天平上，{n} 那邊沉得最明顯，{w}。'],
    soft: ['我先把 {n} 記在心裡，{w}。還不到定論，再觀察。', '如果要列名單，我會先寫 {n}，{w}，但我保留改變的空間。', '我對 {n} 有一點保留，{w}，先聽他怎麼說。', '{n} 還在我的觀察名單上，{w}，現在下結論太早。'],
  },
  sharp: {
    hard: ['證據擺在這裡：{w}。{n}，你不用再解釋了，我投他。', '把線索串起來只有一種解釋，{n} 是狼，{w}。', '{n}，我只說一次：{y}。這樣還不是狼，我想不到誰是了。', '別再繞圈子，問題就出在 {n}，{w}，我投他。'],
    mid:  ['有個地方一直說不通：{w}。{n}，請你正面回答。', '我抓到一個破綻，就在 {n} 身上，{w}。', '我想請 {n} 解釋一件事，{w}，這要怎麼說？', '{n} 的說法經不起追問，{w}。'],
    soft: ['我的筆記上圈了一個名字，{n}，{w}。還缺一塊拼圖。', '有個疑點先提出來，{n} 等一下可以回應：{w}。', '{n} 這邊我先打個星號，{w}，等一下再回頭看。', '線索還接不起來，不過 {n} 值得追問，{w}。'],
  },
  keen: {
    hard: ['我的預感從來沒這麼強過，就是 {n}，{w}，我投他。', '你們感覺不到嗎？狼的味道就在 {n} 那邊，{w}。', '我閉上眼睛想狼的樣子，看到的就是 {n}，{w}。', '這次不只是預感，{n} 就是狼，{w}，我投他。'],
    mid:  ['我越看越覺得毛毛的，{n} 不對勁，{w}。', '每次看向 {n}，我心裡就一沉，{w}。', '{n} 身上有股說不出的寒意，{w}。', '我的手一指向 {n} 就發冷，{w}。'],
    soft: ['我心裡有個小小的聲音在說 {n}，{w}，希望是我想太多。', '說不上來為什麼，我的目光一直飄向 {n}，{w}。', '{n} 給我的感覺忽明忽暗，{w}，我還抓不準。', '我做了個夢，夢裡有 {n}，{w}……也許只是夢。'],
  },
  elder: {
    hard: ['老夫把話放在這裡，{n} 就是狼，{w}，今天非投他不可。', '活到這把年紀，這種事騙不了我，{n}，{w}。', '老夫用這根柺杖擔保，{n} 就是狼，{w}。', '不必再議了，{n}，{w}，老夫這一票投他。'],
    mid:  ['年輕人聽我一句，多留意 {n}，{w}。', '老夫看人很少看走眼，{n} 這個人，{w}。', '老夫想請 {n} 把話說明白，{w}。', '村裡的規矩是有疑問就要問，{n}，{w}。'],
    soft: ['老夫不敢把話說死，只是 {n} 讓我多看了兩眼，{w}。', '先記著 {n} 這個名字，{w}，日久見人心。', '{n} 這孩子，老夫還看不準，{w}。', '老夫只是提醒一聲，{n} 那邊多看著點，{w}。'],
  },
  bold: {
    hard: ['不用再吵了！就是 {n}！{w}，我投他，誰要跟？', '我拿鐵鎚保證，{n} 是狼！{w}！', '{n}，別裝了！{y}，大家跟我一起投他！', '我把話撂在這，{n} 不是狼我把帽子吃下去！{w}！'],
    mid:  ['我就直說了，{n} 有問題！{w}！', '敢不敢跟我對質啊，{n}？{y}，你給我說清楚！', '{n}，站出來講清楚！{y}，別想混過去！', '我忍很久了，{n} 就是怪，{w}！'],
    soft: ['我講話直，{n} 你別介意，{y}，你最好解釋一下。', '總要有人先開口，那我先點 {n}，{w}。', '{n}，我先盯著你，{y}，別說我沒提醒。', '我不確定啦，但 {n} 讓我很不爽快，{w}！'],
  },
  warm: {
    hard: ['我真的很不想這樣說，可是 {n} 應該就是狼了，{w}，這次我投他。', '對不起，{n}，我想相信你，但是{y}，我沒辦法再幫你說話了。', '我想了又想，還是得說出來，{n} 是狼，{w}。', '為了大家的安全，這次我投他，{n}，{w}，真的很抱歉。'],
    mid:  ['我有點擔心 {n}，{y}，你願意跟大家說明一下嗎？', '{n}，我不想冤枉人，但{y}，我真的有點怕你。', '{n}，如果你是好人，請幫我們解開這個疑問：{y}。', '我心裡一直放不下 {n}，{w}。'],
    soft: ['我沒有惡意喔，只是 {n} 讓我有點在意，{w}。', '也許是我誤會了，不過 {n}，{y}，你能多說一點嗎？', '我只是輕輕提一下 {n}，{w}，說錯了我先道歉。', '{n}，你還好嗎？{y}，我有一點點擔心。'],
  },
  skeptic: {
    hard: ['我什麼都懷疑，唯獨這件事不懷疑：{n} 是狼，{w}。', '你們可以繼續幫他找藉口，我不會。{n}，{w}，我投他。', '難得我也有肯定的時候：{n} 是狼，{w}。', '給我一個不投 {n} 的理由？我想不到，{w}，我投他。'],
    mid:  ['大家都沒人提嗎？{n}，{w}。', '別人怎麼看我不管，{n} 我是不敢信的，{w}。', '{n} 要我相信他，可以，先解釋這個，{w}。', '我對 {n} 的懷疑不是今天才有理由，{w}。'],
    soft: ['我誰都不信，只是今天最不信 {n}，{w}。', '姑且先懷疑 {n}，{w}，反正懷疑又不用錢。', '{n} 也許是好人，也許不是，{w}，我先不買單。', '先別替 {n} 背書，{w}，我還有疑問。'],
  },
  witty: {
    hard: ['這筆生意我敢押全部身家：{n} 是狼，{w}，我投他。', '羊皮都快滑下來了，{n}，{y}，還要演到什麼時候？', '這張牌不用翻我都知道，{n} 是狼，{w}，我投他。', '{n}，戲該散場了，{y}，下台一鞠躬吧。'],
    mid:  ['貨比三家，最像假貨的就是 {n}，{w}。', '我走南闖北，{n} 這種我見多了，{w}。', '{n} 這筆帳怎麼算都對不攏，{w}。', '別人賣關子，{n} 賣的是破綻，{w}。'],
    soft: ['先賒個帳，懷疑 {n} 一下，{w}，說得清楚我就銷帳。', '我不敢打包票，不過{w}，{n}，這個價我得再殺一殺。', '{n} 的貨我先不收，{w}，等驗過再說。', '我跟 {n} 沒仇，只是{w}，不問一句對不起自己。'],
  },
};
// 發言分段組合：開場（open）＋ 重點 ＋ 收尾（firm 有把握、loose 沒把握）。開場不提誰說過什麼；loose 不能說死要投誰
// deny：小劇本裡被點名時的第一句，後面接 REBUT 針對理由的反駁
const TRAIT_PARTS = {
  calm: {
    open:  ['我慢慢說。', '我照順序講。', '先說我整理出來的東西。', '我想清楚了才開口。', '簡單講三句。', '我說一下我的判斷。'],
    firm:  ['我的結論就是這樣。', '有人能推翻這個推論，我願意聽。', '請大家自己再核對一次。', '這是目前最合理的答案。', '投票前請再想一遍這件事。'],
    loose: ['這只是暫時的想法。', '等線索多一點我再調整。', '我保留改變想法的權利。', '先放在這裡，大家參考。', '還需要更多資訊才能確定。'],
    deny:  ['我一件一件回答。', '這個問題問得好，我來說明。', '先冷靜，聽我講完。'],
  },
  sharp: {
    open:  ['我直接講重點。', '先看事實。', '我只講看得到的。', '注意聽這一點。', '有件事大家可能漏掉了。', '我翻了一下筆記。'],
    firm:  ['不服的話請拿出反證。', '這一點沒有第二種解釋。', '記住我今天說的話。', '等一下看誰替他說話，就知道誰有問題。', '線索已經夠清楚了。'],
    loose: ['這條線索我會繼續追。', '還差一個關鍵，我會找到。', '先記下來，晚點對照投票。', '誰有補充可以直接說。', '我要再多聽一輪才下結論。'],
    deny:  ['你的推論跳太快了。', '證據呢？', '你漏看了一件事。'],
  },
  keen: {
    open:  ['噓，先聽我說。', '有種感覺壓在我心裡很久了。', '燭光照過來的時候我就在想。', '不知道該不該講……', '我剛才起了雞皮疙瘩。', '你們也感覺到了嗎？'],
    firm:  ['這種感覺騙不了人。', '今晚的月亮會證明我是對的。', '我從來沒有這麼肯定過。', '請相信我這一次。', '再不處理，今晚會很難熬。'],
    loose: ['也可能是風聲太大，我聽錯了。', '希望只是我多心。', '我再靜下來感覺一下。', '說出來以後我反而更不確定了。', '讓我再看看他的眼睛。'],
    deny:  ['你看我的眼睛，我沒有說謊。', '我就知道會輪到我。', '這不是我的感覺，是你想錯了。'],
  },
  elder: {
    open:  ['咳，老夫說兩句。', '讓老人家先講。', '老夫想了一整晚。', '孩子們，聽好了。', '這話老夫本來不想說。', '老夫倚老賣老一次。'],
    firm:  ['老夫這雙老眼還沒花。', '信老夫一回，不會害你們。', '該下決心的時候就別猶豫。', '這把年紀了，沒必要騙你們。', '村子的安危就看今天了。'],
    loose: ['老夫也可能看走眼。', '你們年輕人眼睛好，幫老夫多看看。', '事緩則圓，再等等。', '老夫只是先把話放在心上。', '人老了，多疑也是有的。'],
    deny:  ['年輕人，話不能亂說。', '老夫活了一輩子，頭一次被這樣講。', '你先坐下，聽老夫說。'],
  },
  bold: {
    open:  ['都給我聽好！', '我不拐彎抹角！', '輪到我了是吧！', '好，我來講！', '我忍不住了！', '廢話不多說！'],
    firm:  ['就這麼決定！', '有意見現在就講！', '錯了我負責！', '別再拖拖拉拉了！', '敢投的跟我來！'],
    loose: ['好啦，我也不是百分之百確定！', '有更好的人選就講出來！', '反正我先把話講在前面！', '不對的話我再道歉！', '誰要幫他說話，現在說！'],
    deny:  ['喂，你講什麼！', '找我麻煩是吧？', '好啊，來對質！'],
  },
  warm: {
    open:  ['那個……我可以說一下嗎？', '大家先別緊張。', '我鼓起勇氣說一下。', '我說話比較慢，請聽我說完。', '希望我這樣說不會傷到人。', '我把心裡的話說出來喔。'],
    firm:  ['說出來我也很難過。', '請大家一起想想看，好嗎？', '我真的很希望是我錯了，但應該不是。', '為了還在的人，我們要勇敢一點。', '拜託大家認真考慮。'],
    loose: ['如果誤會了，我會好好道歉的。', '大家覺得呢？', '我也很想聽聽不同的意見。', '先不要急著怪他喔。', '我只是有點擔心而已。'],
    deny:  ['聽到你這樣說，我有點難過。', '沒關係，我願意解釋。', '我知道你也是為了大家好。'],
  },
  skeptic: {
    open:  ['我先潑個冷水。', '等等，沒人覺得奇怪嗎？', '我說點不中聽的。', '你們大概不愛聽這個。', '我有個疑問。', '別急著點頭。'],
    firm:  ['要我改變想法，請拿證據來。', '這次我難得站得這麼穩。', '不信的話，你們自己去想。', '別等到明天才後悔。', '我找不到替他開脫的理由。'],
    loose: ['當然，我連自己都懷疑。', '也許這正是狼要我這樣想的。', '別太相信我，自己判斷。', '目前就是懷疑，不多也不少。', '說不定明天我就換人懷疑了。'],
    deny:  ['你憑什麼這麼有把握？', '有意思，換我被懷疑了。', '你自己信這套說法嗎？'],
  },
  witty: {
    open:  ['來來來，聽我說一段。', '本店今天只賣真話。', '先把瓜子放下。', '各位客官，聽好了。', '我這個人平常愛開玩笑，這句不是。', '借大家一點時間，不收錢。'],
    firm:  ['這筆買賣穩賺不賠。', '貨真價實，童叟無欺。', '過了這個村就沒這個店了。', '不準的話，下次請大家喝茶。', '帳就算到這裡，請結帳。'],
    loose: ['以上僅供參考，恕不退換。', '這消息半買半送，信多少隨你。', '要是猜錯了，就當我說了個笑話。', '先試賣一下這個想法。', '誰有更好的貨色，拿出來比比。'],
    deny:  ['哎喲，這頂帽子我戴不下。', '冤枉啊，大人！', '這價碼開得太離譜了吧。'],
  },
};

// 開局先抽策略：狼隊一種（WOLF_PLANS），每個人各一種打法（STYLES）；台詞和行為都跟著走
// hit／clear：真預言家報狼／報好人時出來假冒的機率；hook：公開踩保不住的隊友；blend：默默跟投隊友；split：保不住隊友時各投各的；tone：第一天／之後的把握程度
// 四種抽中的機會相同，hit、clear、hook、blend、split 的平均要維持在 SEER.hit、SEER.clear、0.3、WOLF_BLEND、0.35 附近，好人的推理和勝率才不會跑掉
const WOLF_PLANS = {
  seer: { name: '搶當預言家', desc: '真預言家一開口就出來搶身分，讓好人分不清誰真誰假', style: 'talk', hit: 1, clear: 0.9, hook: 0.15, blend: 0.4, split: 0.45, tone: [[6, 3.5], [8, 6, 3.5]] },
  hide: { name: '全員潛伏', desc: '盡量不搶身分、少出鋒頭，跟著大家的意見走', style: 'team', hit: 0.6, clear: 0, hook: 0.15, blend: 0.6, split: 0.45, tone: [[6, 3.5, 3.5], [6, 3.5, 3.5]] },
  cut:  { name: '切割隊友', desc: '隊友保不住就跟著一起懷疑、一起投，換好人的信任', style: 'vote', hit: 0.9, clear: 0.15, hook: 0.75, blend: 0.7, split: 0.45, tone: [[6, 3.5], [8, 6, 3.5]] },
  push: { name: '集中推人', desc: '挑一個好人，全隊口徑一致把他推出去', style: 'lead', hit: 0.9, clear: 0.15, hook: 0.15, blend: 0.3, split: 0, tone: [[6], [8, 8, 6]] },
};
const wolfPlan = () => WOLF_PLANS[S.plan] || WOLF_PLANS.seer;
// 打法：fit 是跟這種打法對得上的理由種類（見 rebutKind，null = 都行）；open 接在點名前，idle 是沒點名時說的。狼人也用同一套，光看台詞分不出來
const STYLES = {
  vote:  { name: '對票', fit: ['vote'],
    open: ['我是看票的。', '票不會說謊，我從票開始講。', '我把每個人的票排了一遍。', '話可以編，票改不了。', '我昨晚一直在對票。'],
    idle: ['我只看票，等一下誰投誰我都會記下來。', '發言我先聽，真正要看的是等一下的票。', '想知道誰是狼，把每天的票攤開來對就有答案。', '請大家投票時想清楚，我會一張一張對。'] },
  talk:  { name: '聽發言', fit: ['talk'],
    open: ['我專心聽了每個人講的話。', '我比較在意大家怎麼說話。', '話裡有沒有破綻，仔細聽就知道。', '我把聽到的話又想了一遍。', '光聽語氣就能聽出不少東西。'],
    idle: ['我習慣從說話的方式找線索，請大家多講一點。', '話說得多自然就會露餡，我不急。', '我在聽誰的說法前後對不上。', '每個人把理由說完整，狼人就難混了。'] },
  press: { name: '逼問沉默的人', fit: ['quiet'],
    open: ['我要點沒講話的人。', '不說話的人也要負責任。', '今天不能再讓人躲過去。', '狼人最愛躲在安靜的地方。', '有人一直沒出聲，我不放心。'],
    idle: ['還沒講話的人，請至少說一下你懷疑誰。', '不要讓安靜的人躲到最後，那對好人很不利。', '每個人都講一句，不講的我就先記下來。', '我不怕說錯話的人，我怕不說話的人。'] },
  team:  { name: '跟著神職', fit: ['called'],
    open: ['有查驗就先看查驗。', '有人拿出查驗結果，我就先參考。', '好人要跟著有資訊的人走。', '我自己沒把握，所以先看查驗。', '查驗比我的感覺可靠。'],
    idle: ['我沒什麼資訊，會跟著信得過的神職投票。', '好人的票要集中，我不會自己亂投。', '有查驗結果的人請說清楚，我會照著走。', '與其各猜各的，不如跟著有線索的人。'] },
  lead:  { name: '帶頭', fit: null,
    open: ['我來帶個方向。', '總要有人先開頭，那就我來。', '大家先聽我的提議。', '今天的目標我來提。', '我先表態，免得大家亂投。'],
    idle: ['今天我們要有共識，不要一人一個答案。', '等一下請大家把票集中，分散了只有狼開心。', '我希望每個人都講出一個名字，再一起決定。', '沒有人帶頭就會亂，大家把想法拿出來整理。'] },
};
const styleOf = id => STYLES[(S.styles || [])[id]] || STYLES.talk;
const styleFits = (id, why) => { const f = styleOf(id).fit; return !f || f.includes(/驗出/.test(why) ? 'called' : rebutKind(why)); };
// 好人依打法多注意某類人（只用公開資訊，分量很小，不會蓋過真正的線索）
const styleBias = (id, t) => {
  const s = (S.styles || [])[id];
  if (s === 'press') {
    if (S.day <= 1) return 0;
    const cnt = x => S.log.filter(e => e.speaker === x && e.bubble && !e.to).length;
    const minTalks = Math.min(...alive().filter(p => p.id !== id).map(p => cnt(p.id)));
    return cnt(t) <= minTalks ? 0.5 : 0;
  }
  if (s === 'vote') {
    const susVote = S.voteLog.some(v => (v.flip || []).includes(t)
      || (v.voters[t] != null && Object.values(v.voters).filter(x => x === v.voters[t]).length === 1));
    return susVote ? 0.55 : 0;
  }
  if (s === 'talk') {
    if (slipSum(t) > 0) return 0.5;
    const talks = S.log.filter(e => e.speaker === t && e.bubble && !e.to).length;
    return S.day > 1 && talks >= 2 ? 0.35 : 0;
  }
  if (s === 'lead') {
    const traction = S.stances.filter(x => x.day === S.day && x.dir > 0 && x.t === t && x.by !== id).length;
    return traction ? 0.35 : 0;
  }
  return s === 'team' ? leadBonus(id, t) / 2 : 0;
};

// 被懷疑就換策略：每天發言前檢查一次，只看公開資訊（昨天的票、大家眼中誰最像狼）
// 個人：昨天被兩票以上，就換一種打法（好人和狼人一樣會換，換了不代表是狼）
// 狼隊：隊友快保不住改切割；自己人被盯上就集中推人反擊，或先潛伏避風頭
const SHIFT = { style: 0.7, cut: 0.35, wolf: 0.5 };
const SHIFT_LINES = {
  vote:  ['昨天大家懷疑我，那我今天換個方式，直接拿票來對。', '光靠嘴巴講你們不信，今天我改用票說話。'],
  talk:  ['昨天被懷疑之後我想了一下，今天我先好好聽大家講。', '昨天是我太急了，今天我一句一句聽清楚再說。'],
  press: ['昨天票都往我這裡來，今天我要換個方向，問問都沒出聲的人。', '大家只顧著看我，反而沒人去問安靜的那幾位。'],
  team:  ['昨天我自己判斷，反而惹人懷疑，今天我先看有沒有查驗可以參考。', '既然你們不信我，那我改成跟著有資訊的人走。'],
  lead:  ['昨天我沒把話說清楚才被懷疑，今天我先站出來講。', '被懷疑了還躲就太沒用了，今天換我帶頭。'],
};
const underFire = id => {
  const v = S.voteLog[S.voteLog.length - 1];
  return !!v && v.day === S.day - 1 && Object.values(v.voters).filter(t => t === id).length >= 2;
};
const shiftLine = id => (S.shifted[id] && Math.random() < 0.7 ? fresh(SHIFT_LINES[S.styles[id]]) : '');
function shiftPlans() {
  S.shifted = {};
  alive().filter(p => !isHuman(p.id) && underFire(p.id) && Math.random() < SHIFT.style).forEach(p => {
    S.styles[p.id] = rnd(Object.keys(STYLES).filter(k => k !== S.styles[p.id]));
    S.shifted[p.id] = true;
  });
  const wolves = alive().filter(p => p.role === 'wolf'), ai = wolves.filter(p => !isHuman(p.id));
  if (!ai.length) return;
  const fakeSeerDead = S.plan === 'seer' && S.claims.some(c => c.role === 'seer' && P(c.by).role === 'wolf' && !P(c.by).alive);
  const next = wolves.length > 1 && doomedMate(-1) ? (Math.random() < SHIFT.cut ? 'cut' : null)
    : fakeSeerDead ? rnd(['push', 'hide'])
    : wolves.some(p => underFire(p.id)) && Math.random() < SHIFT.wolf ? rnd(['push', 'hide']) : null;
  if (!next || next === S.plan) return;
  S.plan = next;
  S.planLog.push({ day: S.day, plan: next });
  wolves.filter(p => isHuman(p.id)).forEach(p => say(`電腦隊友改變策略：${wolfPlan().name}（${wolfPlan().desc}）`, 's', { key: true, to: [p.id] }));
}

// 小劇本：A 點名 B → B 針對理由反駁 → A 回應 → 旁人插話。所有身分用同一套說法，只用公開資訊，也不留下立場（不影響投票判斷）
const REBUT = {
  vote:  ['那一票是我當時的判斷，投錯和當狼是兩回事。', '拿一張票就定我的罪，那這桌沒幾個人是清白的。', '我投的每一票都攤在桌上，要藏的話我就不會那樣投了。', '那天線索就那麼多，我只能投我最懷疑的人。', '你只看那一票，怎麼不看看其他人投了誰？'],
  quiet: ['我話少是因為還在聽，不是在躲。', '安靜也有錯？我不想沒把握就亂說。', '我現在開口了，有什麼想問的就問。', '還沒講話就要被定罪，這也太快了。', '狼人才怕冷場，我只是在想事情。'],
  gut:   ['直覺也能拿來定罪嗎？', '你自己都說是直覺了，那我也沒辦法反駁。', '憑感覺點名，下一個可能就輪到你。', '第一印象不準的，你再多看我一會兒。', '沒有根據的話，聽聽就好。'],
  seer:  ['預言家太早站出來會先沒命，太晚又被說可疑，你要我怎麼做？', '查驗結果我已經報了，信不信由你，但請你記住。', '懷疑我之前，先想想是誰最希望預言家消失。', '你可以不信我，等後面的查驗出來再回頭看。'],
  talk:  ['我哪一句話有問題，你直接指出來。', '我講得不夠清楚是我的錯，但這不代表我是狼。', '你聽到的跟我說的好像不是同一段話。', '不會講話的好人多的是，我就是其中一個。', '要挑毛病，誰的話都挑得出來。'],
};
const rebutKind = why => (/驗出|假冒|冒充/.test(why) ? null : /直覺|線索還少|說不準/.test(why) ? 'gut' : /預言家/.test(why) ? 'seer' : /第 \d+ 天|把票投給/.test(why) ? 'vote' : /安靜|還沒表態|沒說過|旁邊看|坐在這裡/.test(why) ? 'quiet' : 'talk');
const SCENE = {
  press:  b => [`${b}，你還是沒有回答到我的問題。`, `我聽完了，但我的想法沒有變。`, `這個解釋我聽過很多次了，${b}，換一個吧。`, `話說得漂亮，可是疑點還在。`, `我不是針對你，${b}，我是針對那件事。`, `那你說說看，如果不是你，會是誰？`, `越解釋我越覺得不對。`, `好，你說的我記下了，等一下看投票。`],
  ease:   b => [`好吧，${b}，這樣說我比較能理解。`, `我只是提出來問問，你有回應就好。`, `嗯，我先把這個問號放小一點。`, `${b} 肯正面回答，我給一點分數。`, `我沒有要逼你，${b}，只是想弄清楚。`, `行，那我再多觀察一下。`, `聽起來說得通，不過我還是會留意。`, `謝謝你願意說明，我再想想。`],
  aside:  (a, b) => [`${a} 跟 ${b} 先各退一步，讓其他人也講講。`, `你們吵得越兇，躲在旁邊的狼越開心。`, `兩邊我都聽到了，投票的時候我會自己判斷。`, `我插一句，光吵架是吵不出狼的。`, `${b} 的回答大家都聽到了，自己評評看吧。`, `${a} 敢問，${b} 敢答，至少比不說話的人好。`, `好了好了，天黑之前還有正事要做。`, `我在旁邊聽，兩個人都不像在演，真傷腦筋。`],
  join:   (a, b) => [`${a} 問的也是我想問的，${b} 的回答我不太滿意。`, `不只 ${a} 這樣想，${b}，我也在等你說清楚。`, `${b}，兩個人都問你了，總有個原因吧。`],
  detour: (a, b, x) => [`你們兩個慢慢吵，我還是比較在意 ${x}。`, `${a} 和 ${b} 吵成這樣，${x} 倒是很輕鬆嘛。`, `先別只看他們兩個，別忘了還有 ${x}。`],
  duelAsk: b => [`${b}，你既然說自己是預言家，敢不敢說今晚要驗誰？`, `我當面問你，${b}，你今晚打算驗誰？`, `真的預言家不怕被問。${b}，下一個要驗誰，說來聽聽。`, `${b}，大家都在聽，今晚的查驗對象是誰？`],
  duelEnd: b => [`好，大家都聽到了，明天看誰的說法先破功。`, `我記住了，${b}，明天我們再對一次。`, `隨你說，假的查驗遲早會對不起來。`, `你演得很好，可惜遇到真的預言家。`],
  duelAside: (a, b) => [`${a} 和 ${b}，你們一定有一個在說謊。`, `兩個預言家面對面，今晚狼人大概也很緊張。`, `請大家記住 ${a} 和 ${b} 今天說的每一句話。`, `真的只有一個，我寧可多聽幾句再選。`],
};
const toYou = w => w.replace(/他/g, '你');
const accuseLines = (trait, tier, n, w) => (TRAIT_ACCUSE[trait] || TRAIT_ACCUSE.calm)[tier].map(x => x.replace('{n}', n).replace('{w}', w).replace('{y}', toYou(w)));

const rnd = a => a[Math.floor(Math.random() * a.length)];
// 這局有人講過的說法先避開，免得大家像在複誦；都講過了，就挑最久沒講的那句
const fresh = a => {
  const key = x => {
    const parts = x.split(/⟦\d+⟧/).map(p => p.trim()).filter(p => p.length > 1);
    return parts.reduce((best, p) => (p.length > best.length ? p : best), '') || x;
  };
  const at = x => {
    const k = key(x);
    for (let i = S.log.length - 1; i >= 0; i--) {
      if ((S.log[i].bubble || '').includes(k)) return i;
    }
    return -1;
  };
  const scored = a.map(x => [at(x), x]);
  const unused = scored.filter(([idx]) => idx < 0);
  if (unused.length) return rnd(unused)[1];
  let best = scored[0];
  for (let i = 1; i < scored.length; i++) if (scored[i][0] < best[0]) best = scored[i];
  return best[1];
};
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
const good = p => p.role !== 'wolf'; // 「不是狼人」：共犯也算，狼人認不出他
const evil = p => p.role === 'wolf' || p.role === 'mad'; // 狼人陣營
const hasMad = () => MODES[S.mode].roles.includes('mad');
// 名字先存成座位記號，顯示時換成角色名；提到自己也用名字，不寫「你」
const nm = i => `⟦${i}⟧`;
const txt = s => String(s)
  .replace(/⟦(\d+)⟧/g, (_, i) => S.ps?.[+i]?.name ?? ''); // 玩家可能自己打出 ⟦99⟧ 之類的記號，不能讓它中斷遊戲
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
  };
  S.log.push(entry);
  return entry;
}

function speakLine(id, text, cls = '', key = false) {
  return say(`${nm(id)}：${text}`, cls, { speaker: id, bubble: text, key });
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

// 公開發言的立場：真人打字、按鈕和電腦發言共用，wolfProb 把它當成比較弱的一票
function addStance(by, t, dir) {
  if (t == null || t === by) return;
  S.stances = S.stances.filter(x => !(x.by === by && x.t === t && x.day === S.day)); // 同一天對同一人以最後說的為準
  S.stances.push({ by, t, dir, day: S.day });
  S.talkRev++;
}
// hit：好人懷疑到好人的折扣；mate：狼人懷疑隊友的折扣；shield：好人力保到狼的折扣；slip：發言出包每分的加權
// 都比投票（0.6／0.15）輕；連同 VOTE_WOBBLE 用全電腦對局調過，好人勝率維持五成五上下
const STANCE = { hit: 0.7, mate: 0.5, shield: 0.7, slip: 0.35 };
const ABSTAIN = 0.75; // 棄票的人是狼的折扣；1 = 不補（第二天起被放逐率約為一般人兩倍），低於 0.7 狼人一直棄票會佔便宜
const VOTE_WOBBLE = 1; // 電腦選可疑對象時的猶豫（懷疑度 ±一半）；越大越不準，好人越難贏
const WOLF_BLEND = 0.5; // 隊友保不住時，狼人沒公開說過也跟著投他的機率；和 VOTE_WOBBLE 一起調，兩邊都變強、勝率不變
// 整理成 wolfProb 要的形式：同一天也投了他就只算投票；一天點名很多人，總份量不變（洗版沒用）
function stanceEvidence(aiId) {
  const perDay = new Map(); // 同一天點名多少人，總份量就分給多少人
  S.stances.forEach(x => {
    const k = `${x.by}:${x.day}`;
    perDay.set(k, (perDay.get(k) || 0) + 1);
  });
  const list = S.stances.filter(x => x.by !== aiId && !(x.dir > 0 && S.voteLog.some(v => v.day === x.day && v.voters[x.by] === x.t)));
  return list.map(x => {
    const w = 1 / perDay.get(`${x.by}:${x.day}`);
    return { by: x.by, t: x.t, sus: x.dir > 0, hit: STANCE.hit ** w, mate: STANCE.mate ** w, shield: STANCE.shield ** w };
  });
}
const slipSum = id => Math.min(3, Object.values(S.marks[id] || {}).reduce((a, b) => a + b, 0)); // 封頂，蓋不過查驗和票型

// ── AI 推理：列舉「誰是狼」的每一種組合，用公開資訊與自己知道的事加權，算出每人是狼的機率 ──
// 只用玩家看得到的資訊（夜裡死因不公開；女巫知道自己救過誰、毒過誰）。
const WP = new Map(); // 快取：同樣的局面不重算
function combos(a, k, from = 0, cur = [], out = []) {
  if (cur.length === k) { out.push(cur.slice()); return out; }
  for (let i = from; i <= a.length - (k - cur.length); i++) { cur.push(a[i]); combos(a, k, i + 1, cur, out); cur.pop(); }
  return out;
}
// 第一次報查驗，就說昨晚剛好驗到先跳出來跟他搶預言家的人：真預言家要碰巧才會這樣，假的卻常這樣咬人
function luckyCheck(id) {
  const cs = S.claims.filter(c => c.role === 'seer'), f = cs.find(c => c.by === id && c.kind === 'check');
  const foe = f && f.t !== id && cs.find(c => c.by === f.t); // 對方第一次跳預言家
  return !!foe && foe.day === f.day && cs.indexOf(foe) < cs.indexOf(f);
}
function wolfProb(aiId) {
  const settled = S.phase !== 'speak'; // 今天大家都講過話了
  const ai = P(aiId) || { role: 'vil' }, n = S.ps.length; // aiId = -1：只看公開資訊的旁觀者
  const claims = ai.role === 'mad' ? S.claims.filter(c => c.by !== aiId) : S.claims; // 共犯知道自己說的是假的
  const madLies = hasMad() && ai.role !== 'mad'; // 可能有一個不是狼的人在說謊，矛盾就不能算死
  const LIE = madLies ? 0.35 : 0.03;
  if (ai.role === 'wolf') return S.ps.map(p => +(p.role === 'wolf'));
  const key = JSON.stringify([S.gameId, S.day, aiId, settled, S.claims.length, S.voteLog.length, S.talkRev, S.ps.map(p => p.alive), S.suspicion[aiId], ai.role === 'seer' ? S.checks : null, ai.role === 'witch' ? S.savedTarget : null, ai.role === 'guard' ? S.guardHistory : null]);
  if (WP.has(key)) return WP.get(key);
  const k = S.ps.filter(p => p.role === 'wolf').length; // 狼數是板子公開的
  const nightDead = S.ps.filter(p => ['wolf', 'poison', 'both'].includes(p.deathCause));
  const sameNight = p => nightDead.filter(q => q.deathDay === p.deathDay).length;
  const seerClaims = claims.filter(c => c.role === 'seer');
  const claimants = [...new Set(seerClaims.map(c => c.by))];
  // 只有一個人跳預言家、大家也都有機會反駁過了
  const solo = claimants.length === 1 && seerClaims.some(c => settled || c.day < S.day) ? claimants[0] : null;
  const lucky = claimants.filter(luckyCheck);
  const prob = Array(n).fill(0);
  const talk = stanceEvidence(aiId), slips = Object.keys(S.marks).map(id => [+id, Math.exp(STANCE.slip * slipSum(id))]);
  let total = 0;
  combos(S.ps.map(p => p.id).filter(id => id !== aiId), k).forEach(W => {
    const w = new Set(W), bad = id => w.has(id);
    let L = Math.exp(0.35 * W.reduce((s, t) => s + (S.suspicion[aiId] ? S.suspicion[aiId][t] : 0), 0)); // 初始印象與跳身分的影響
    // 自己知道的事（女巫與守衛改採極低係數而非硬歸零，避免狼人自刀後與騎士決鬥矛盾導致整局推理失效）
    if (ai.role === 'seer') for (const t in S.checks) if (bad(+t) !== S.checks[t]) return;
    if (ai.role === 'witch') Object.values(S.savedTarget).forEach(t => { if (bad(t)) L *= 0.04; });
    if (ai.role === 'guard' && S.guardHistory) {
      Object.entries(S.guardHistory).forEach(([d, t]) => {
        const dayNum = +d;
        if (t == null || t === aiId || !bad(t)) return;
        const nightHadDeath = nightDead.some(p => p.deathDay === dayNum);
        const witchClaimedDay = claims.some(c => c.role === 'witch' && c.day === dayNum);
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
    claims.forEach(c => {
      if (c.kind === 'duel') { if (bad(c.by) || bad(c.t) !== c.isWolf) L = 0; }
      else if (c.role === 'hunter') {
        if (c.kind === 'shot') { if (bad(c.by)) L = 0; }
        else if (!seenRole.has(`h:${c.by}`)) { seenRole.add(`h:${c.by}`); if (ai.role !== 'hunter' && bad(c.by)) L *= 0.2; }
      } else if (c.role === 'guard') {
        if (!seenRole.has(`g:${c.by}`)) {
          seenRole.add(`g:${c.by}`);
          if (ai.role !== 'guard' && bad(c.by)) L *= 0.3;
        }
      } else if (c.role === 'witch') {
        if (!seenRole.has(`w:${c.by}`)) {
          seenRole.add(`w:${c.by}`);
          if (ai.role !== 'witch' && bad(c.by)) L *= 0.15;
        }
        if (c.kind === 'silver' && !bad(c.by) && bad(c.t) && !(ai.role === 'witch' && c.by === aiId)) L *= madLies ? 0.35 : 0.02;
      }
    });
    // 女巫、守衛、獵人也都只有一位：好人不會冒充，兩個人搶同一張牌時至少一個是狼
    ['witch', 'guard', 'hunter'].forEach(r => {
      const real = new Set(claims.filter(c => c.role === r && !bad(c.by)).map(c => c.by));
      if (ai.role === r) real.add(aiId);
      if (real.size > 1) L *= LIE ** (real.size - 1);
    });
    // 預言家只有一位：好人跳預言家就是真的，查驗一定對；狼悍跳通常把好人說成狼
    const realSeers = claimants.filter(c => !bad(c));
    if (ai.role === 'seer') {
      const otherRealSeers = realSeers.filter(c => c !== aiId);
      if (otherRealSeers.length) L *= LIE ** otherRealSeers.length; // 我才是真的，其他跳的都是狼
    } else if (realSeers.length > 1) {
      L *= LIE ** (realSeers.length - 1);
    }
    lucky.forEach(id => { if (!bad(id)) L *= SEER.lucky; });
    // 他要是假的，真預言家卻沒出來反駁，多半是已經死了：死的好人越少，越不可能是假的
    if (solo != null && solo !== aiId && bad(solo)) L *= SEER.solo + S.ps.filter(p => !p.alive && !bad(p.id)).length / (n - k);
    seerClaims.forEach(c => {
      if (c.t === c.by) return; // 只說自己是預言家、沒報驗了誰：不能當成他驗過自己
      if (!bad(c.by)) { if (bad(c.t) !== c.isWolf) L *= LIE; }
      else if (bad(c.t)) L *= 0.3;
    });
    // 票型：狼很少投隊友，好人投到狼的機會比亂投高；把沒人搶的預言家投出去的更像狼
    S.voteLog.forEach(v => Object.entries(v.voters).forEach(([a, t]) => {
      if (+a === aiId) return;
      if (bad(+a)) { if (bad(t)) L *= 0.15; else if (t === solo) L *= 1.6; } else if (!bad(t)) L *= 0.6;
    }));
    // 棄票沒有票型可以洗清自己，相對會被推成最可疑：補一點份量，讓棄票只算小扣分
    S.voteLog.forEach(v => (v.skip || []).forEach(a => { if (a !== aiId && bad(a)) L *= ABSTAIN; }));
    // 發言立場：懷疑誰、力保誰，跟票型同一個道理。誰越像狼，早就懷疑他的人越可信、一直保他的人越可疑；
    // 電腦越不信任說話的人，他的指控就越沒份量
    talk.forEach(x => {
      if (x.sus) { if (bad(x.by)) { if (bad(x.t)) L *= x.mate; } else if (!bad(x.t)) L *= x.hit; }
      else if (!bad(x.by) && bad(x.t)) L *= x.shield;
    });
    slips.forEach(([id, f]) => { if (id !== aiId && bad(id)) L *= f; });
    // 說一套投一套的人比較可能是狼
    S.voteLog.forEach(v => (v.flip || []).forEach(a => { if (a !== aiId && bad(a)) L *= SPEECH.flip; }));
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
  const parts = [before.length ? fresh(['繼續報查驗：', '我是預言家，今天的查驗：', '跟昨天一樣，我把驗到的告訴大家：', '又過了一晚，新的結果出來了：']) : rival != null ? fresh(['我才是真預言家！', '等一下，真正的預言家是我！', '預言家只有一個，就是我！', '我本來不想這麼早說，但我才是預言家！', '慢著，這件事我非說不可，我才是預言家！', '這個身分不能讓給別人，預言家是我！', '我不站出來不行了，真正的預言家在這裡！']) : fresh(['我是預言家。', '我直接說了，我是預言家。', '大家先聽我說，我是預言家。', '我不藏了，預言家在這裡。', '有件事要先講，我是預言家。', '請大家安靜一下，我是預言家，有結果要報。', '今天由我先開口，因為我是預言家。'])];
  parts.push(tAlive
    ? (isWolf ? fresh([`昨晚驗了 ${nm(t)}，他是狼人！`, `我昨晚查的是 ${nm(t)}，結果是狼人！`, `查驗結果出來了，${nm(t)} 是狼人！`, `${nm(t)}，別裝了，我昨晚驗出你是狼人！`, `狼人就在這張桌子上，${nm(t)}，我昨晚驗到你了！`])
      : fresh([`昨晚驗了 ${nm(t)}，他是好人。`, `我昨晚查的是 ${nm(t)}，結果是好人。`, `可以放心的是 ${nm(t)}，我昨晚驗過，是好人。`, `先跟大家說個好消息，我昨晚驗了 ${nm(t)}，他是好人。`, `${nm(t)} 是好人，這是我昨晚驗出來的。`, `昨晚我選了 ${nm(t)} 來驗，他是好人。`]))
    : `昨晚驗了 ${nm(t)}，他是${isWolf ? '狼人' : '好人'}，雖然他已經倒下了，大家照這個線索找剩下的狼。`);
  const gap = Math.abs(by - t), next2me = gap === 1 || gap === S.ps.length - 1;
  if (S.day === 1) parts.push(next2me ? fresh(['第一晚沒有線索，我習慣先驗坐我隔壁的。', '他就坐在我旁邊，先確認身邊的人我比較安心。', '第一晚我從隔壁開始驗，沒有別的理由。', '會先驗他，只是因為他坐得離我最近。']) : fresh(['第一晚沒人講過話，驗他純粹是直覺。', '第一晚沒有線索，我挑一個感覺會影響局面的人先驗。', '第一晚只能碰運氣，我就隨手挑了他。', '別問我為什麼先驗他，第一晚誰都沒有線索。', '第一晚沒得參考，我閉著眼睛選的。', '挑他沒有特別的原因，第一晚就是賭一把。', '第一晚驗誰都一樣，我就選了第一個想到的人。']));
  else if (Math.random() < 0.8 && !S.claims.some(c => c.by === t)) parts.push(`會驗他是因為${reasonFor(t, by, false)}。`); // 驗另位跳預言家者不用講理由（夜裡驗的時候他還沒跳）
  if (before.length) {
    const g = before.filter(c => !c.isWolf).map(c => nm(c.t)), k = before.filter(c => c.isWolf).map(c => nm(c.t));
    parts.push(`前面${g.length ? `驗過的好人是 ${g.join('、')}` : ''}${g.length && k.length ? '，' : ''}${k.length ? `驗出的狼人是 ${k.join('、')}` : ''}。`);
  }
  if (rival === t && !isWolf && hasMad()) parts.push('他不是狼，卻冒充預言家，那他就是狼人的共犯，他說的話別信。');
  const calledMe = rival != null && S.claims.some(c => c.by === rival && c.t === by && c.isWolf);
  if (rival != null && rival !== t) parts.push(calledMe
    ? fresh([`${nm(rival)} 說我是狼？真預言家不可能驗出我是狼，他就是假冒的。`, `先咬我一口就想蒙混過去？${nm(rival)} 根本沒驗過我，他是假冒的。`, `${nm(rival)} 直接指我是狼，擺明是狼隊派出來裝預言家的。`])
    : fresh([`${nm(rival)} 是假冒的預言家，別被他騙了。`, `一張桌子坐不下兩個預言家，說謊的是 ${nm(rival)}。`, `請大家仔細比較我和 ${nm(rival)}，看誰的說法經得起問。`, `${nm(rival)} 跟我搶預言家，大家比比看誰的查驗比較合理。`]));
  if (calledMe && (!isWolf || !tAlive)) next = rival; // 被另一位預言家指是狼，今天就投他
  parts.push(isWolf && tAlive ? fresh(['今天全票投他出去，別分票！', '好人集中票，今天就把他投出去。', '不用再猜了，今天的票都給他。', '機會難得，今天別讓他活到晚上。', '狼已經找到了，今天別再投別人。', '請大家今天跟我一起投他。', '不要給他翻盤的機會，票都投他。']) : next != null ? `${fresh([`今天我建議投 ${nm(next)}`, `今天的票我想投 ${nm(next)}`, `要投的話，我會選 ${nm(next)}`, `我今天的目標是 ${nm(next)}`, `大家可以先考慮投 ${nm(next)}`])}${[(S.why[by] = { day: S.day, t: next, why: reasonFor(next, by) }).why].map(w => (next === rival ? '' : `，${w}`))[0]}。` : '今天大家自己判斷，別亂分票。');
  if (isWolf && tAlive) S.why[by] = { day: S.day, t, why: '他是我驗出來的狼' };
  const vote = isWolf && tAlive ? t : next;
  if (vote != null) S.said[by] = vote;
  // 預告今晚驗誰（警徽流）：真預言家晚上照著驗，悍跳的隔天照著報，前後才對得上
  const pool = alive().filter(p => p.id !== by && p.id !== t && p.id !== next && !(P(by).role === 'seer' && p.id in S.checks)
    && !S.claims.some(c => (c.by === by && c.t === p.id) || (c.by === p.id && c.role === 'seer')));
  const choose = list => (P(by).role === 'mad' ? rnd(list) : foePick(P(by), list));
  const plan = pool.length && Math.random() < 0.4 ? choose(pool) : null;
  if (plan) {
    const rest = pool.filter(p => p.id !== plan.id);
    const then = rest.length && Math.random() < 0.5 ? choose(rest) : null;
    S.seerPlan[by] = [plan.id, ...(then ? [then.id] : [])];
    parts.push(then
      ? fresh([`接下來我會照順序驗 ${nm(plan.id)}、${nm(then.id)}，要是我倒了，大家先盯這兩個人。`, `我先把順序講好：今晚驗 ${nm(plan.id)}，再來是 ${nm(then.id)}。`, `今晚我想驗 ${nm(plan.id)}，明晚輪到 ${nm(then.id)}，我出事的話請從他們查起。`, `${nm(plan.id)} 和 ${nm(then.id)}，我接下來兩晚會依序驗你們。`])
      : rnd([`今晚我會驗 ${nm(plan.id)}，要是我倒了，大家先盯他。`, `我的驗人順序：今晚驗 ${nm(plan.id)}${S.log.some(e => e.speaker === plan.id) ? '，他的發言我看不透' : ''}。`,
        `接下來請 ${nm(plan.id)} 好好發言，說不清楚的話我今晚就驗你。`]));
  } else if (rival != null && Math.random() < 0.4) parts.push('不管大家信不信我，我都會繼續驗人、把結果報出來。');
  return parts.join('');
}

// 騎士決鬥證明是好人的人。好人不會冒充預言家，跟他搶預言家的就是假的
const duelGood = id => S.claims.some(c => c.kind === 'duel' && !c.isWolf && c.t === id);
// 這個人今天公開懷疑的對象：他報的查驗就不能再拿來當理由
const doubt = id => S.said[id] ?? (S.why[id]?.day === S.day ? S.why[id].t : null);
// 從公開資訊幫「懷疑某人」找一個說得出口的理由
function reasonFor(id, speaker = -1, own = true) { // own=false：在講昨晚為什麼驗他／毒他，不能拿查驗結果或今早才知道的事當理由
  const r = [], who = x => (x === speaker ? '我' : nm(x));
  // 自己公開驗出他是狼、或他跟自己報了同一個身分，這就是最硬的理由
  if (own && S.claims.some(c => c.role === 'seer' && c.by === speaker && c.t === id && c.isWolf)) return '他是我驗出來的狼';
  const stolen = S.claims.find(c => c.by === speaker && S.claims.some(x => x.by === id && x.role === c.role));
  if (stolen) return `他冒充${ROLES[stolen.role].name}，那是我的身分`;
  const trueSeer = S.claims.some(c => c.role === 'seer' && c.by === id) && S.claims.find(c => c.role === 'seer' && c.by !== id && duelGood(c.by));
  if (trueSeer) return `他是假冒的，騎士已經用決鬥證明 ${who(trueSeer.by)} 是好人`;
  S.claims.filter(c => c.role === 'seer' && c.t === id && c.isWolf && c.by !== id && c.by !== speaker && c.by !== doubt(speaker)).forEach(c => r.push(`他被 ${nm(c.by)} 驗出是狼`));
  if (S.claims.some(c => c.role === 'seer' && c.by === id) && S.claims.some(c => c.role === 'seer' && c.by !== id)) r.push(luckyCheck(id) ? '他說昨晚驗的剛好就是跟他搶預言家的人，哪有這麼巧' : fresh(['他跳預言家的時機太巧', '他說自己是預言家，我聽了還是半信半疑', '有兩個人說自己是預言家，我覺得他比較像假的']));
  S.voteLog.forEach(v => {
    const t = v.voters[id];
    if (t == null) return;
    const me2 = v.voters[speaker] === t; // 自己那天也投了同一個人，就不能拿這一票怪他
    if (!me2 && ['wolf', 'poison', 'both'].includes(P(t).deathCause) && P(t).deathDay === v.day + 1 && (own || P(t).deathDay < S.day)) r.push(`他第 ${v.day} 天投了 ${nm(t)}，結果 ${nm(t)} 當晚就倒了`);
    if (!me2 && S.claims.some(c => c.day <= v.day && ((c.role === 'seer' && !c.isWolf && c.t === t) || (c.role === 'witch' && c.kind === 'silver' && c.t === t)))) r.push(`他把票投給被保的 ${who(t)}`);
    if ((v.flip || []).includes(id)) r.push(`他第 ${v.day} 天嘴上說要投別人，最後卻投了 ${who(t)}`);
    const tally = Object.values(v.voters).filter(x => x === t).length;
    if (tally === 1 && !(v.voters[speaker] != null && Object.values(v.voters).filter(x => x === v.voters[speaker]).length === 1)) r.push( // 自己也一個人投，就別怪別人分票
      `他第 ${v.day} 天一個人把票投給 ${who(t)}，像在分票`);
  });
  // 今天已經有人拿同一件事講過他，就換個說法，免得三個人照念同一句（被驗出是狼不在此限）
  const left = r.filter(x => x.includes('驗出是狼') || !S.log.some(e => e.day === S.day && (e.bubble || '').includes(nm(id)) && e.bubble.includes(x.split('⟦')[0])));
  const fit = left.filter(x => styleFits(speaker, x)); // 理由先挑跟自己打法對得上的
  if (left.length) return rnd(fit.length ? fit : left);
  // 沒有具體線索時只講說得通的：他講過話才能挑他的發言，沒講過才說他安靜
  // 只講過一次就不能說他「一直」怎樣；第一天還沒輪到他，不能怪他安靜
  const lines = S.log.filter(e => e.speaker === id), said = lines.length;
  const when = said && lines[said - 1].day < S.day ? '昨天' : '剛才'; // 今天還沒輪到他，講的是昨天的發言
  const pro = proClaim(id), open = pro || S.stances.some(x => x.by === id) || S.voteLog.some(v => v.said?.[id] != null); // 報過身分或點過人的，就不能說他不敢表態
  return fresh(said > 1 ? [...(pro ? [] : ['他的發言一直在跟風，沒有自己的判斷']), '他講了半天都沒說清楚理由', '他講的話聽起來很順，仔細想卻沒有重點', '他比較在意自己有沒有被懷疑，不太在意誰是狼', '他每句話都替自己留了後路', '他一被問到重點就換話題', '他說話很用力，但沒有一句能拿來判斷', '他好像很怕大家停下來仔細想', '他講的都是大家已經知道的事',
    ...(open ? ['他講的理由說服不了我', '他挑人懷疑的方式像在找替死鬼', '他懷疑別人的時候理由給得很草率', '他意見很多，卻沒說到關鍵'] : ['他講話一直在打太極，不敢表態', '他說了這麼多，還是聽不出真正懷疑誰', '他不是沒講過話，立場卻還是一片模糊'])]
    : said ? [...(pro ? [] : [`他${when}的發言沒有自己的判斷`]), `他${when}沒把理由說清楚`, `他${when}那段話像是事先想好的`, `他${when}避重就輕，關鍵的地方都跳過`, `他${when}講的話我越想越不對勁`, `他${when}的語氣聽起來不太自然`, `他${when}講話繞了一大圈，沒有說到重點`, `他${when}說的都是場面話`,
      ...(open ? [`他${when}講的理由說服不了我`] : [`他${when}講得很保留，像是不想表態`, `他${when}誰也不得罪，看不出立場`])]
    : S.day > 1 ? ['他太安靜了，像在躲', '他到現在都還沒表態', '他一句話都沒說過，沒人知道他在想什麼', '他好像希望大家忘記他坐在這裡', '他從頭到尾都在旁邊看，什麼也不說', '他安靜到我差點忘了要問他']
    : ['他給我的感覺不太對，不過目前只是直覺', '他讓我有點不放心，只是現在線索還少', '他坐在那裡不太自在，當然這只是直覺', '他從天亮到現在表情都怪怪的，算是我的直覺', '他被我多看了一眼就轉頭，線索還少，只能先看這個', '他一坐下就一直搓手，算是我的直覺', '他打招呼的時候笑得有點僵，只是直覺而已', '他今天跟平常不太一樣，線索還少，我也說不準', '他天一亮就東張西望，也許只是我的直覺']);
}

// 幫「相信某人」找一個說得出口的理由（只用公開資訊）
function trustReason(id, doubt = -1) { // doubt：說話的人正在懷疑他，他報的查驗不能拿來當理由
  const r = [];
  S.claims.forEach(c => {
    if (c.t !== id || c.by === id || c.by === doubt) return;
    if (c.role === 'seer' && !c.isWolf) r.push(`${nm(c.by)} 驗他是好人`);
    if (c.kind === 'silver') r.push('女巫說救過他');
  });
  S.voteLog.forEach(v => {
    const t = v.voters[id];
    if (t != null && S.claims.some(c => c.kind === 'duel' && c.isWolf && c.t === t)) r.push(`他第 ${v.day} 天投的 ${nm(t)} 確定是狼`);
  });
  if (r.length) return rnd(r);
  return S.log.some(e => e.speaker === id) ? fresh(['他的發言有自己的判斷', '他講的理由前後說得通', '他願意把想法攤開來讓大家檢查', '他講話不像在替誰遮掩', '他講話有條有理，不像臨時編的', '他講話的語氣很平穩，不像心虛', '他說的話聽起來是真的在想事情']) : null;
}

// 比較兩位預言家：只講公開紀錄裡真的有的差別，沒有就承認是憑感覺
function sideReason(side, foe, speaker) {
  if (duelGood(side)) return `騎士已經用決鬥證明 ${nm(side)} 是好人，${nm(foe)} 就是假冒的。`;
  const of = id => S.claims.filter(c => c.by === id && c.role === 'seer'), r = [];
  const who = id => (id === speaker ? '我' : nm(id));
  const day = id => Math.min(...of(id).map(c => c.day));
  if (day(side) < day(foe)) r.push(`${nm(side)} 第 ${day(side)} 天就站出來報查驗，${nm(foe)} 到第 ${day(foe)} 天才跳。`);
  const checks = id => of(id).filter(c => c.t !== id).length; // 只說自己是預言家的不算報查驗
  if (checks(side) > checks(foe)) r.push(checks(foe) ? `${nm(side)} 報了 ${checks(side)} 次查驗，${nm(foe)} 只報了 ${checks(foe)} 次。` : `${nm(foe)} 說自己是預言家，卻沒講清楚驗了誰。`);
  const wrong = of(foe).find(c => S.claims.some(d => d.t === c.t && d.by !== foe && ((d.kind === 'silver' && c.isWolf) || (d.kind === 'duel' && d.isWolf !== c.isWolf))));
  if (wrong) r.push(`${nm(foe)} 說 ${who(wrong.t)} 是${wrong.isWolf ? '狼' : '好人'}，跟其他人公開的資訊對不起來。`);
  if (luckyCheck(foe) && !luckyCheck(side)) r.push(fresh([`${nm(foe)} 一跳出來，就說昨晚剛好驗到 ${nm(side)}，這也太巧了。`, `${nm(foe)} 驗誰不好，偏偏就驗到跟他搶身分的 ${nm(side)}，哪有這麼剛好。`, `${nm(foe)} 說昨晚驗的就是 ${nm(side)}，時間點未免太湊巧。`]));
  if (of(foe).some(c => c.t === speaker && c.isWolf)) r.push(`${nm(foe)} 說我是狼，我自己最清楚那是假的。`);
  return r.length ? rnd(r) : fresh([`兩邊的查驗都還沒辦法證實，我只是覺得 ${nm(side)} 講得比較順。`, `要我說理由也只有感覺，${nm(side)} 講話比較像真的看過結果。`, `老實說我也怕選錯，但真要賭，我賭 ${nm(foe)} 在說謊。`, `目前沒有鐵證，${nm(foe)} 的說法我比較不放心。`, `兩個人都說得很滿，我只是比較聽得進 ${nm(side)} 的話。`, `我沒有證據，純粹覺得 ${nm(foe)} 講話比較像在演。`]);
}

// 平民發言的後半段：再點一位覺得是好人的
function trustLine(p, suspectId) {
  const last = S.voteLog[S.voteLog.length - 1], voted = last && last.voters[p.id]; // 昨天才投他，今天就不說他像好人
  const doomed = p.role === 'wolf' ? doomedMate(p.id) : null;
  const pool = alive().filter(x => x.id !== p.id && x.id !== suspectId && x.id !== voted && (!doomed || x.id !== doomed.id));
  const goods = pool.filter(good), mates = pool.filter(x => !good(x));
  const b = p.role === 'wolf'
    ? (mates.length && S.plan !== 'cut' && S.order.mate !== 'cut' && Math.random() < 0.3 ? rnd(mates) : goods.length ? rnd(goods) : null)
    : pool.reduce((m, x) => (!m || (getAiSus(p.id, x.id) < getAiSus(p.id, m.id)) !== (p.role === 'mad') ? x : m), null); // 共犯替最像狼的人說話
  if (!b || (!evil(p) && getAiSus(p.id, b.id) > 2.5)) return '';
  const why = trustReason(b.id, suspectId);
  if (!why) return '';
  addStance(p.id, b.id, -1);
  return fresh([`我覺得 ${nm(b.id)} 比較像好人，${why}。`, `反過來說，我願意相信 ${nm(b.id)}，${why}。`, `至於 ${nm(b.id)}，我目前是放心的，${why}。`, `大家不用急著懷疑 ${nm(b.id)}，${why}。`, `如果要我保一個人，我會保 ${nm(b.id)}，${why}。`, `${nm(b.id)} 我覺得可以先放一邊，${why}。`, `我對 ${nm(b.id)} 的印象不錯，${why}。`]);
}

// 發言影響判斷：加權與似然比都用全電腦對局實測調過
// solo：沒人反駁的預言家是假的可能性（越小越信）；hit／clear：真預言家報狼／報好人時，狼隊出來反駁的機率
// 實測 solo 0.7 好人跟投約七到八成、9 人局好人勝率約 61%；調到 0.1 跟投近 100%、勝率超過七成，狼人太難玩
// lucky：真預言家碰巧驗到搶身分的人的折扣；risk：投票時多怕投掉真預言家（0 = 不怕；太高會變成誰跳都不敢投，好人勝率反而掉）
const SEER = { solo: 0.7, hit: 0.85, clear: 0.3, lucky: 0.35, risk: 0.7 };
const SPEECH = { lead: 1.5, keep: 2, flip: 1.5, ask: 1, trust: 1 };
const PRO_ROLES = ['seer', 'witch', 'hunter', 'guard', 'knight'];
const proClaim = id => S.claims.some(c => c.by === id && PRO_ROLES.includes(c.role));
// 自己信得過的神職（或幾乎確定是好人的人）今天說要投誰，就多一分理由跟票，免得好人分票
function leadBonus(aiId, targetId) {
  const keep = S.said[aiId] === targetId ? SPEECH.keep : 0; // 自己說過要投他，沒有更好的理由就不改
  return keep + (Object.entries(S.said).some(([by, t]) => t === targetId && +by !== aiId && P(+by).alive && getAiSus(aiId, +by) < (proClaim(+by) ? 2.5 : SPEECH.trust))
    ? SPEECH.lead : 0);
}
// 昨天有信得過的人請預言家驗他
const askBonus = (aiId, targetId) => Object.entries(S.askCheck).some(([by, a]) =>
  a.t === targetId && a.day === S.day - 1 && +by !== aiId && (!P(+by).alive || getAiSus(aiId, +by) < 4)) ? SPEECH.ask : 0;

// 投票投到他的風險：他越可能是真預言家，就要越有把握才投
function seerRisk(aiId, id) {
  if (P(aiId).role === 'seer') return 0; // 自己就是真的，別人一定是假的
  const cl = [...new Set(S.claims.filter(c => c.role === 'seer' && P(c.by).alive).map(c => c.by))];
  if (!cl.includes(id)) return 0;
  const real = x => 1 - wolfProb(aiId)[x];
  return 10 * SEER.risk * real(id) / Math.max(1, cl.reduce((s, x) => s + real(x), 0));
}

function topSuspectFor(aiId, candidates, bonus = null) {
  const list = candidates.filter(p => p.id !== aiId && p.alive);
  if (!list.length) return null;
  let best = list[0], bestS = -Infinity;
  list.forEach(p => {
    const sc = getAiSus(aiId, p.id) + (Math.random() - 0.5) * VOTE_WOBBLE + (bonus ? bonus(aiId, p.id) : 0);
    if (sc > bestS) { bestS = sc; best = p; }
  });
  return best;
}

// ── 開局與發牌 ──
// 依序（順序隨機）把想玩的身分換給各座位；已經給出去的不會再被換走，搶不到的人拿剩下的隨機身分
function dealPrefs(roles, prefs) {
  const taken = new Set();
  shuffle(Object.keys(prefs).map(Number)).forEach(seat => {
    const i = roles[seat] === prefs[seat] ? seat : roles.findIndex((r, k) => r === prefs[seat] && !taken.has(k));
    if (i < 0) return;
    [roles[seat], roles[i]] = [roles[i], roles[seat]];
    taken.add(seat);
  });
  return roles;
}

function start(modeOverride, prefOverride, humans, prefs) {
  const mp = !!humans;
  humans = humans || [0];
  const modeKey = modeOverride || S.mode || 'classic8';
  const mode = MODES[modeKey] || MODES.classic8;
  const pref = prefOverride !== undefined ? prefOverride : (S.rolePref || 'random');
  const roles = dealPrefs(shuffle(mode.roles), mp ? prefs || {} : { 0: pref });

  const n = roles.length;
  WP.clear();
  S = {
    gameId: Date.now() + Math.random(),
    phase: '',
    mode: modeKey,
    rolePref: pref,
    safeFirst: !!S.safeFirst, // 首夜不殺人
    randName: !!S.randName,   // 每局重抽姓名
    noSave1: !!S.noSave1,     // 首夜照常襲擊，但女巫不能用解藥（和 safeFirst 二選一）
    said: {},      // 今天誰說要投誰（公開發言）
    stances: [],   // 公開發言的立場 { by, t, dir: 1 懷疑／-1 相信, day }
    marks: {},     // 發言出包的扣分 { 座位: { 天:原因: 分數 } }（見 markSpeech）
    talkRev: 0,    // stances／marks 改過幾次（wolfProb 快取用）
    why: {},       // 今天誰懷疑誰、講了什麼理由 { 座位: { day, t, why } }，被追問時照著回答
    askCheck: {},  // 昨天誰請預言家驗誰
    logFilter: S.logFilter || 'all',
    day: 1,
    ps: roles.map((r, i) => ({
      id: i,
      name: S.randName ? rnd(namesOf(i)) : CHARS[i].name,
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
    suspicion: initSuspicion(n),
    pkList: [],
    hunterQueue: null,
    lwQueue: null,
    duelUsed: false,
    guardT: null,
    lastGuard: null,
    guardHistory: {},
    seerPlan: {},
    plan: null,
    styles: [],
    planLog: [],
    talk: { queue: [], had: [], spoken: [], left: 0 },
    order: {}, // 真人狼人給電腦隊友的指示：fake 誰冒充預言家（座位或 'none'）、push 主推誰、mate 隊友被懷疑時 save／cut
    wolfIdeas: [],
    shifted: {},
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
  S.plan = rnd(Object.keys(WOLF_PLANS));
  S.planLog = [{ day: 1, plan: S.plan }];
  S.styles = S.ps.map(p => (p.role === 'wolf' && Math.random() < 0.6 ? wolfPlan().style : rnd(Object.keys(STYLES))));
  if (S.ps.some(p => p.name === '小雨')) S.ps.forEach(p => { if (p.name === '小宇') p.name = CHARS[p.id].name; }); // 同音，旁白聽不出是誰

  say(`新局開始：${mode.label}（${mode.summary}）`, 'k', { key: true });
  humans.forEach(h => {
    const r = ROLES[P(h).role];
    say(`你的身分是【${r.icon} ${r.name}】——${r.desc}${S.ps[h].role === 'witch' && S.noSave1 ? '（這局首夜不能用解藥，也就不能自救）' : ''}`, 's', { key: true, to: [h] });
    if (P(h).role === 'wolf') {
      const mates = S.ps.filter(p => p.id !== h && p.role === 'wolf').map(p => nm(p.id));
      say(`你的狼隊友是：${mates.join('、')}${hasMad() ? '。場上還有一名共犯會幫你們，但你們和他互不相識' : ''}`, 's', { key: true, to: [h] });
      if (mates.length > humans.filter(x => x !== h && P(x).role === 'wolf').length) say(`電腦隊友這局的策略：${wolfPlan().name}（${wolfPlan().desc}）`, 's', { key: true, to: [h] });
    }
  });
  night();
}

// 狼人第一次襲擊是哪一夜（開「首夜不殺人」時是第 2 夜）：女巫自救、遺言等「首夜」規則都跟著它
const firstKillDay = () => (S.safeFirst ? 2 : 1);
// 女巫現在能不能用解藥（不能用時也不會知道誰被襲擊）
const canUseSave = () => !!S.pot.save && !(S.noSave1 && S.day === 1);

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
  S.wolfIdeas = [];
  S.nightDeaths = [];
  S.guardT = null;
  S.done = [];
  S.votes = {};
  S.said = {};

  say(`── 第 ${S.day} 夜 · 天黑請閉眼 ──`, 'n', { key: true });
  if (S.day < firstKillDay()) {
    say('今晚不殺人：狼人只認隊友，守衛與女巫不行動，只有預言家查驗。', 'n', { key: true });
    return toSeer();
  }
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
  if (S.day === firstKillDay()) return null; // 首夜空守，避免和女巫解藥「同守同救」奶穿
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
    S.order.push = null; // 主推的人每晚重新決定；另外兩項沿用到改掉為止
    if (S.order.fake != null && S.order.fake !== 'none' && !P(S.order.fake).alive) S.order.fake = null;
    S.wolfIdeas = wolvesAlive.filter(p => !isHuman(p.id)).map(p => ({ by: p.id, t: pickWolfTarget() })).filter(x => x.t != null);
    S.wolfIdeas.forEach((x, i) => {
      x.why = S.wolfIdeas.findIndex(y => y.t === x.t) < i ? '我也贊成' : killWhy(x.t);
      say(`（狼隊密語）${ideaLine(x)}`, 's', { key: true, to: humanWolves });
    });
    S.wolfSuggest = S.wolfIdeas.length ? S.wolfIdeas[0].t : pickWolfTarget();
    return;
  }
  S.order = {}; // 真人狼人都不在了，電腦照自己的策略走
  S.kill = pickWolfTarget();
  if (S.kill != null) say(`🎙️ 狼人襲擊 ${nm(S.kill)}。`, 's', { to: [] });
  toSeer();
}

// ── 狼隊密談：電腦隊友說想殺誰和理由；真人狼人下指示，隊友隔天照做 ──
function killWhy(id) {
  const role = ['seer', 'witch', 'guard', 'knight'].find(r => S.claims.some(c => c.role === r && c.by === id));
  if (role) return role === 'seer' ? '他說自己是預言家，留著會一直驗我們' : `他說自己是${ROLES[role].name}，留著對我們不利`;
  const gold = S.claims.find(c => c.role === 'seer' && c.t === id && !c.isWolf && good(P(c.by)));
  if (gold) return `${nm(gold.by)} 驗過他是好人，白天很難推他出局`;
  const hit = S.voteLog.map(v => v.voters[id]).find(t => t != null && P(t).role === 'wolf');
  if (hit != null) return `他投過 ${nm(hit)}，會繼續找我們麻煩`;
  return S.voteLog.length ? '其他人對我們的威脅都差不多，先少一個好人' : '還沒線索，先挑一個';
}
const ideaLine = x => `${nm(x.by)}：我想殺 ${nm(x.t)}，${x.why}。`;
const aiMates = () => alive().filter(p => p.role === 'wolf' && !isHuman(p.id));
const wolfHumans = () => alive().filter(p => p.role === 'wolf' && isHuman(p.id)).map(p => p.id);
const wolfClaimer = () => alive().find(p => p.role === 'wolf' && S.claims.some(c => c.role === 'seer' && c.by === p.id)); // 已經在冒充的隊友，中途停下來會穿幫
const matePlan = () => (S.order.mate === 'cut' ? WOLF_PLANS.cut : wolfPlan());
// 推得動才整隊投：今天有狼隊以外的人也點他，而且跟最好推的好人差不多可疑。硬投會整隊露餡（實測九人局好人勝率多 15%）
const pushWorks = (t, cands) => cands.some(c => c.id === t) && (crowdSus(t) >= crowdSus(wolfPick(cands).id) - 1.8 && S.stances.some(x => x.day === S.day && x.dir > 0 && x.t === t && good(P(x.by))));
const cleared = (by, t) => S.claims.some(c => c.by === by && c.t === t && !c.isWolf);
// 這位電腦狼人今天該推誰（自己說過是好人的不能改口；白天只由一位帶頭點名，免得整隊口徑一致太明顯）
const pushOrder = p => {
  const t = S.order.push;
  const led = S.phase === 'speak' && aiMates().some(m => m.id !== p.id && S.why[m.id]?.day === S.day && S.why[m.id].t === t);
  return p.role === 'wolf' && t != null && P(t).alive && !cleared(p.id, t) && !led ? t : null;
};
// 隊友對目前指示的回話，也是紀錄裡的摘要
function orderReplies() {
  const m = aiMates(), o = S.order, r = [];
  if (!m.length) return r;
  if (o.fake != null && !wolfClaimer()) r.push(o.fake === 'none' ? [m[0].id, '好，我們都不說自己是預言家'] : isHuman(o.fake) ? [m[0].id, `好，由 ${nm(o.fake)} 說自己是預言家，我們不搶`] : [o.fake, '好，明天我說自己是預言家']);
  if (o.push != null) {
    const p = m.find(x => !cleared(x.id, o.push));
    r.push(p ? [p.id, `好，明天我點 ${nm(o.push)}，有好人跟就一起投`] : [m[0].id, `我說過 ${nm(o.push)} 是好人，改口會穿幫，這次不推他`]);
  }
  if (o.mate) r.push([m[m.length - 1].id, o.mate === 'save' ? '好，我們幫他說話，也不投他' : '好，隊友保不住時，我們多半跟著投他']);
  return r;
}

// 狼人眼中某位好人的威脅（只看公開資訊）：跳出來的神職、真預言家的金水、常投或常踩到狼的人
function threat(id) {
  const mine = c => c.by === id && good(P(c.by));
  let t = Math.random();
  // 有狼悍跳還活著時，刀真預言家等於幫大家證明誰是假的，但留著他會一直驗下去：想刀，只是沒那麼急
  const faking = S.claims.some(c => c.role === 'seer' && P(c.by).role === 'wolf' && P(c.by).alive);
  if (S.claims.some(c => c.role === 'seer' && mine(c))) t += faking ? 2 : (S.plan === 'hide' ? 7.5 : 6);
  if (S.claims.some(c => c.role === 'witch' && mine(c))) t += S.plan === 'hide' ? 5 : 4;
  if (S.claims.some(c => c.role === 'guard' && mine(c))) t += 3;
  if (S.claims.some(c => c.role === 'seer' && c.t === id && !c.isWolf && good(P(c.by)))) t += 2;
  if (P(id).role === 'knight' && S.claims.some(c => c.role === 'knight' && c.by === id)) t += 1;
  // 搶預言家策略下，會多提防公開打壓狼悍跳的好人
  if (faking && S.plan === 'seer' && S.stances.some(x => x.by === id && x.dir > 0 && P(x.t)?.role === 'wolf' && S.claims.some(c => c.role === 'seer' && c.by === x.t))) t += 1.2;
  S.voteLog.forEach(v => { if (v.voters[id] != null && P(v.voters[id]).role === 'wolf') t += 1.5; });
  // 說自己是預言家卻把狼和好人講反：狼人知道他是來幫忙的共犯，別刀
  if (hasMad() && S.claims.some(c => c.by === id && c.kind === 'check' && c.isWolf !== !good(P(c.t)))) t -= 8;
  if (S.claims.some(c => c.role === 'hunter' && c.by === id)) t -= 8; // 刀亮牌獵人會被帶走一隻狼
  return t;
}

// 狼人推測大家多懷疑某人：只用公開資訊，不讀好人心裡的想法，真人和電腦用同一把尺
const crowdSus = id => 10 * wolfProb(-1)[id];

// 狼人白天的目標：跟著好人最懷疑的那位好人衝票（票型像在跟風）；差不多時挑威脅大的
function wolfPick(candidates) {
  const goodCands = candidates.filter(good);
  if (!goodCands.length) return candidates[0] || null;
  const voters = Math.max(1, alive().filter(good).length);
  // 每位候選人只算一次分數（threat 含隨機值，重複計算會讓比較不穩定也較慢）
  const pull = g => crowdSus(g.id) * voters + threat(g.id) / 2;
  let best = goodCands[0], bestS = pull(best);
  for (let i = 1; i < goodCands.length; i++) {
    const sc = pull(goodCands[i]);
    if (sc > bestS) { best = goodCands[i]; bestS = sc; }
  }
  return best;
}

// 共犯不知道誰是狼：挑自己覺得最不像狼的人下手，已經有人說要投他就順水推舟
function madPick(p, candidates) {
  const list = candidates.filter(x => x.id !== p.id && x.alive);
  const score = x => -getAiSus(p.id, x.id) + Object.entries(S.said).filter(([by, t]) => +by !== p.id && t === x.id).length + (S.said[p.id] === x.id ? 6 : 0) + (Math.random() - 0.5) * VOTE_WOBBLE;
  return list.map(x => [score(x), x]).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
}
// 這位電腦今天想推誰出局（各依自己的立場與所知）
const foePick = (p, candidates) => (p.role === 'wolf' ? pushTarget(p, candidates) || wolfPick(candidates.filter(x => x.id !== p.id)) : p.role === 'mad' ? madPick(p, candidates) : topSuspectFor(p.id, candidates, styleBias));
// 「集中推人」：隊友今天點過哪個好人，就跟著點同一個
function pushTarget(p, candidates) {
  const told = pushOrder(p);
  if (told != null) return candidates.find(c => c.id === told) || null;
  if (S.plan !== 'push') return null;
  return candidates.find(c => good(c) && S.ps.some(m => m.role === 'wolf' && m.id !== p.id && m.alive && S.why[m.id]?.day === S.day && S.why[m.id].t === c.id)) || null;
}

// 保不住的隊友：從公開資訊看，大家最該懷疑的就是他，而且已經過半像狼。狼人這時會倒鉤踩他、投他，換取好人信任
function doomedMate(exclude, cands = alive()) {
  const prob = wolfProb(-1), top = alive().reduce((b, x) => (prob[x.id] > prob[b.id] ? x : b));
  return top.role === 'wolf' && top.id !== exclude && prob[top.id] > 0.5 && cands.includes(top) ? top : null;
}

function pickWolfTarget() {
  const goods = alive().filter(p => good(p));
  if (!goods.length) return null;
  let best = goods[0], bestT = threat(best.id);
  for (let i = 1; i < goods.length; i++) {
    const th = threat(goods[i].id);
    if (th > bestT) { best = goods[i]; bestT = th; }
  }
  return best.id;
}

// 照預告的順序取出下一位還能驗的人（真預言家晚上用、冒充的隔天報結果用）
function nextPlanned(by, pool) {
  const q = S.seerPlan[by] || [];
  while (q.length) {
    const id = q.shift(), hit = pool.find(p => p.id === id);
    if (hit) return hit;
  }
  return null;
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
      const planned = nextPlanned(seer.id, pool);
      const pick = planned || topSuspectFor(seer.id, pool, askBonus) || rnd(pool);
      S.checks[pick.id] = pick.role === 'wolf';
      say(`🎙️ 預言家 ${nm(seer.id)} 查驗 ${nm(pick.id)}：${pick.role === 'wolf' ? '狼人' : '好人'}。`, 's', { to: [] });
    }
  }
  toWitch();
}

function canWitchSelfSave() {
  return S.day === firstKillDay();
}

function canPlayerWitchSave() {
  if (!canUseSave() || S.kill == null) return false;
  const w = S.ps.find(p => p.role === 'witch');
  if (w && S.kill === w.id && !canWitchSelfSave()) return false;
  return true;
}

function toWitch() {
  if (S.day < firstKillDay()) return dawn();
  S.phase = 'witch';
  S.sel = null;
  const witch = S.ps.find(p => p.role === 'witch');
  if (!witch) return dawn();
  if (witch.alive && isHuman(witch.id)) return;

  if (witch.alive) {
    const canSaveTarget = canUseSave() && S.kill != null && (S.kill !== witch.id || canWitchSelfSave());
    // AI 女巫首夜一半機率救人（太高的話狼人首夜幾乎都白忙）；次夜起一定救，藥留著沒用就浪費了
    const hasGuard = S.ps.some(p => p.role === 'guard');
    const victimClaimedSeer = !hasGuard && S.kill != null && S.claims.some(c => c.role === 'seer' && c.by === S.kill);
    if (canSaveTarget && (victimClaimedSeer || S.day > firstKillDay() || Math.random() < 0.5)) {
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
  const attacked = saved != null ? saved : S.kill;
  if (S.guardT != null) {
    if (S.kill === S.guardT) S.kill = null;
    else if (saved != null && saved === S.guardT) {
      S.kill = saved;
      S.doubleSaveDays[S.day] = saved;
    }
  }
  const deadIds = [...new Set([S.kill, S.poisonT].filter(x => x != null))];
  S.nightDeaths = shuffle(deadIds); // 打亂順序，不讓夜死名單（會同步給玩家）洩露誰是刀死誰是毒死
  say(`── 第 ${S.day} 天 · 天亮了 ──`, 'd', { key: true });

  const wolfSeats = alive().filter(p => p.role === 'wolf' && isHuman(p.id)).map(p => p.id);
  if (attacked != null && !deadIds.includes(attacked) && wolfSeats.length) {
    say(`🛡️ 你們昨晚襲擊了 ${nm(attacked)}，但他被救下來了。`, 's', { key: true, to: wolfSeats });
  }

  if (!deadIds.length) {
    say('昨晚是平安夜，無人出局。', 'd', { key: true });
  } else {
    S.nightDeaths.forEach(i => {
      const p = P(i);
      p.alive = false;
      p.deathDay = S.day;
      p.deathCause = (i === S.kill && i === S.poisonT) ? 'both' : (i === S.poisonT ? 'poison' : 'wolf');
      say(`${nm(i)} 昨晚倒下了。`, 'x', { key: true });
    });

    // 首夜死亡有遺言
    if (S.day === firstKillDay()) {
      S.nightDeaths.forEach(i => {
        if (!isHuman(i)) leaveLastWords(i, 'night');
      });
      const humanDead = S.nightDeaths.filter(isHuman);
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
  const poisonedHunter = deadIds.find(i => P(i).role === 'hunter' && ['poison', 'both'].includes(P(i).deathCause));
  if (poisonedHunter != null && isHuman(poisonedHunter)) {
    say('你遭到女巫毒殺，獵槍無法擊發！', 'x', { key: true, to: [poisonedHunter] });
  }
  afterDawn();
}

function afterDawn() {
  if (win()) return;
  S.done = [];
  S.votes = {};
  S.sel = null;
  S.phase = 'speak';
  startTalk();
  advanceDay();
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
// 平民遺言（裝平民的狼共用）：交代身分、請大家跟好神職，再點名最懷疑的人
function civilLastWords(id, t) {
  const role = ['vil', 'wolf', 'mad'].includes(P(id).role) ? '平民' : '好人';
  const pro = S.claims.map(c => c.by).find(b => b !== id && b !== t && P(b).alive && proClaim(b) && (P(id).role === 'wolf' || getAiSus(id, b) < 3));
  const rest = alive().filter(x => x.id !== id && x.id !== t && x.id !== pro), restGood = rest.filter(good);
  const t2 = P(id).role === 'wolf' ? (restGood.length && Math.random() < 0.4 ? wolfPick(restGood) : null)
    : P(id).role === 'mad' ? null : rest.filter(x => getAiSus(id, x.id) >= 4).sort((a, b) => getAiSus(id, b.id) - getAiSus(id, a.id))[0];
  const why = reasonFor(t, id);
  const open = role === '平民' ? fresh([`我是平民，少我一個影響不大，`, `我只是個平民，能做的就到這裡了，`, `可惜了，我真的是平民，`, `你們之後會知道我是平民，`, `我是平民，走得不甘心，`, `我的身分沒什麼特別，就是平民，`, `我是平民，希望我是最後一個倒下的好人，`, `再見了各位，我就是個平民，`, `平民也有平民的骨氣，`]) : fresh(['我是好人，', '我到最後都是好人，', '相信我，我是好人，', '好人又少一個了，']);
  return `【遺言】${open}${pro != null ? fresh([`大家跟著 ${nm(pro)} 走，`, `之後的事請聽 ${nm(pro)} 的，`, `我選擇相信 ${nm(pro)}，`, `${nm(pro)} 的話請聽進去，`, `請好好保護 ${nm(pro)}，`]) : ''}${fresh([`接下來請重點盯緊 ${nm(t)}，${why}。`, `最後一句話留給 ${nm(t)}：我懷疑的就是你，${why.replace(/^他/, '你')}。`, `我走了以後別放過 ${nm(t)}，${why}。`, `如果只能記得一件事，請記得 ${nm(t)}，${why}。`, `我最後想提醒大家注意 ${nm(t)}，${why}。`, `剩下的就靠你們了，先從 ${nm(t)} 查起，${why}。`, `我最放不下的是 ${nm(t)}，${why}。`])}${t2 ? fresh([`${nm(t2.id)} 我也覺得有問題。`, `還有 ${nm(t2.id)}，也請多留意。`, `第二個要看的是 ${nm(t2.id)}。`, `另外，${nm(t2.id)} 我一直不太放心。`, `有空也查查 ${nm(t2.id)}。`]) : ''}`;
}

// 預言家遺言：把報過的查驗再整理一次（真假預言家共用）
function checkRecap(id) {
  const mine = S.claims.filter(c => c.by === id && c.role === 'seer');
  const list = w => [...new Set(mine.filter(c => c.isWolf === w).map(c => nm(c.t)))].join('、');
  const g = list(false), k = list(true);
  return `我報的查驗都是真的：${[k && `狼人是 ${k}`, g && `好人是 ${g}`].filter(Boolean).join('，')}。`;
}

// 守衛交代守人的順序
const guardOrder = id => Object.entries(S.guardHistory).filter(([, t]) => t != null)
  .map(([d, t]) => `第 ${d} 晚守 ${t === id ? '自己' : nm(t)}`).join('、');

function leaveLastWords(id, reason) {
  const p = P(id);
  if (p.role === 'seer') {
    const unrepAll = Object.keys(S.checks).map(Number).filter(k => !S.announcedChecks[k]);
    const unrep = unrepAll.find(k => P(k).alive && S.checks[k]) ?? unrepAll.find(k => P(k).alive) ?? unrepAll[0];
    if (unrep != null) {
      S.announcedChecks[unrep] = true;
      addClaim({ by: id, role: 'seer', t: unrep, isWolf: !!S.checks[unrep], day: S.day, kind: 'check' });
      const res = S.checks[unrep] ? '狼人' : '好人';
      speakLine(id, `【遺言】${fresh(['我是真預言家！', '該說的一定要說完，我是真預言家！', '我真的是預言家，聽好了！'])}我查驗過 ${nm(unrep)}，他是${res}${P(unrep).alive ? '，好人別投錯！' : '，雖然他已倒下，大家照這個線索找剩下的狼！'}`, 'k', true);
      return;
    }
    speakLine(id, `【遺言】我是預言家，${checkRecap(id)}大家照著走！`, 'k', true);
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
    const pz = S.ps.find(x => ['poison', 'both'].includes(x.deathCause)), top = S.day > 1 && topSuspectFor(id, alive()); // 第一晚就倒下，沒聽過任何人發言，不亂指人
    addClaim({ by: id, role: 'witch', t: id, isWolf: false, day: S.day, kind: 'claim' });
    speakLine(id, `【遺言】我是女巫，${pz ? `第 ${pz.deathDay} 晚毒的是 ${nm(pz.id)}，` : S.pot.poison ? '毒藥還沒用就要走了，' : ''}之後再有人說自己是女巫都別信。${top ? `我最懷疑 ${nm(top.id)}，大家盯緊他。` : ''}`, 'k', true);
    if (top) addStance(id, top.id, 1);
    return;
  }
  if (p.role === 'guard') {
    const seerC = S.claims.find(c => c.role === 'seer' && P(c.by).alive && getAiSus(id, c.by) < 3);
    const top = !seerC && S.day > 1 && topSuspectFor(id, alive());
    addClaim({ by: id, role: 'guard', t: id, isWolf: false, day: S.day, kind: 'claim' });
    if (top) addStance(id, top.id, 1);
    speakLine(id, `【遺言】我是守衛，${guardOrder(id) ? `${guardOrder(id)}。` : '還沒守過人，之後再有人說自己是守衛都別信。'}我走了晚上就沒人守了。${seerC ? `${nm(seerC.by)} 是我信的預言家，好人跟著他走。` : top ? `我最懷疑 ${nm(top.id)}，大家盯緊他。` : '好人要更小心夜裡的刀。'}`, 'k', true);
    return;
  }
  if (evil(p) && S.claims.some(c => c.role === 'seer' && c.by === id)) {
    const real = S.claims.find(c => c.role === 'seer' && c.by !== id && P(c.by).alive);
    speakLine(id, real ? fresh([`【遺言】我才是真預言家！${nm(real.by)} 是假冒的狼，好人千萬別跟錯！`, `【遺言】等我走了你們就會明白，真預言家是我，${nm(real.by)} 是狼！`, `【遺言】別聽 ${nm(real.by)} 的，他是假冒的，我才是真預言家！`, `【遺言】真預言家就這樣被趕走了，${nm(real.by)} 現在一定很得意，請把他找出來！`]) : `【遺言】我是預言家，${checkRecap(id)}大家照著走！`, 'k', true);
    return;
  }
  if (p.role === 'wolf') {
    const goods = alive().filter(good);
    if (goods.length) {
      const scapegoat = wolfPick(goods); // 跟好人用同一句遺言，把大家的懷疑引到最像狼的好人身上
      speakLine(id, civilLastWords(id, scapegoat.id), '', false);
      addStance(id, scapegoat.id, 1);
      return;
    }
  }
  const top = foePick(p, alive());
  if (top) {
    speakLine(id, civilLastWords(id, top.id), '', false);
    addStance(id, top.id, 1);
  } else {
    speakLine(id, reason === 'night' ? '【遺言】沒想到首夜就倒了，祝好人順利贏下這局！' : '【遺言】你們投錯好人了，加油找出真狼吧！', '', false);
  }
}

// 接前面的人今天講過的話：有人懷疑我就先回嘴，有人跟我想的一樣就附和，不一樣就說為什麼不跟
function echo(id, t = null) {
  const today = S.stances.filter(x => x.day === S.day && x.dir > 0 && x.by !== id && P(x.by).alive);
  const at = today.find(x => x.t === id), same = today.filter(x => x.t === t), other = today.find(x => x.t !== t && x.t !== id && x.by !== t && P(x.t).alive);
  if (at) return fresh([`剛才 ${nm(at.by)} 點我的名，我聽到了，但你找錯人了。`, `先回 ${nm(at.by)} 一句：懷疑我可以，別因為這樣放過真正的狼。`, `被 ${nm(at.by)} 懷疑我不意外，我照樣把我的想法講完。`, `我不怕 ${nm(at.by)} 盯著我，我講的每句話都經得起檢查。`, `${nm(at.by)}，你懷疑我沒關係，我還是要把話說完。`, `${nm(at.by)} 的懷疑我收下了，我用接下來的投票回答你。`, `我知道 ${nm(at.by)} 不相信我，不過請先聽聽我的看法。`]);
  if (t == null) return '';
  if (same.length > 1) return fresh(['看來不只我這樣想。', '前面好幾位都講到重點了，我也補一句。', '我跟前面幾位不是約好的，但看法一樣。', '這個名字今天出現好幾次了，我也有同感。', '本來想講別的，但前面的人說中我的想法。']);
  if (same.length) return fresh([`我跟 ${nm(same[0].by)} 想的一樣。`, `剛才 ${nm(same[0].by)} 說的我認同。`, `${nm(same[0].by)} 先講了，那我接著說。`, `${nm(same[0].by)} 說出我想說的了。`, `我同意 ${nm(same[0].by)}，再多說兩句。`]);
  if (other) return fresh([`我知道 ${nm(other.by)} 懷疑的是 ${nm(other.t)}，但我看的是另一個人。`, `關於 ${nm(other.t)}，我跟 ${nm(other.by)} 看法不同。`, `先別全部盯著 ${nm(other.t)}。`, `${nm(other.by)} 說的我聽到了，不過我的看法不一樣。`, `${nm(other.t)} 的事先放一邊，我想講另一個人。`]);
  return '';
}

// ── 白天 AI 發言（動態上下文推理）──
// 發言輪完後演一段小劇本：兩位預言家當面質問，或被點名的人和點名的人一來一往，旁人插話。只有電腦玩家會被安排台詞
function playScene() {
  const ai = id => P(id).alive && !isHuman(id);
  const others = (...ids) => shuffle(alive().filter(p => !isHuman(p.id) && !ids.includes(p.id)));
  const seers = [...new Set(S.claims.filter(c => c.role === 'seer').map(c => c.by))].filter(id => P(id).alive);
  if (seers.length === 2 && seers.every(ai) && Math.random() < 0.6) {
    const [a, b] = shuffle(seers), plan = (S.seerPlan[b] || []).find(id => P(id).alive && id !== b);
    speakLine(a, fresh(SCENE.duelAsk(nm(b))));
    speakLine(b, (plan != null ? fresh(['問得好。', '這有什麼好怕的。', '好，我當著大家的面說。', '當然敢。']) + fresh([`我今晚打算驗 ${nm(plan)}。`, `今晚就驗 ${nm(plan)}，說出來也不怕。`]) : fresh(['我還沒決定，聽完大家今天的發言再選。', '我不會現在說，免得狼先有準備。'])));
    speakLine(a, fresh(SCENE.duelEnd(nm(b))));
    const c = others(a, b)[0];
    if (c && Math.random() < 0.6) speakLine(c.id, fresh(SCENE.duelAside(nm(a), nm(b))));
    return;
  }
  // 今天點過名、理由說得出口，而且對方還沒回應的
  const last = id => S.log.map(e => e.speaker).lastIndexOf(id);
  const pairs = Object.entries(S.why).map(([a, w]) => ({ a: +a, b: w.t, kind: w.day === S.day && rebutKind(w.why) }))
    .filter(x => x.kind && x.a !== x.b && ai(x.a) && ai(x.b) && last(x.a) >= 0 && last(x.b) < last(x.a) && (x.kind !== 'seer' || proClaim(x.b)));
  if (!pairs.length || Math.random() > 0.8) return;
  const { a, b, kind } = rnd(pairs);
  speakLine(b, `${nm(a)}，${fresh(TRAIT_PARTS[P(b).trait].deny)}${fresh(REBUT[kind])}`);
  speakLine(a, fresh(S.said[a] === b ? SCENE.press(nm(b)) : SCENE.ease(nm(b))));
  const c = others(a, b)[0];
  if (!c || Math.random() > 0.65) return;
  const w = S.why[c.id]?.day === S.day ? S.why[c.id].t : null; // 插話的人今天懷疑誰，說法要一致
  speakLine(c.id, fresh(w === b ? SCENE.join(nm(a), nm(b)) : w != null && w !== a && P(w).alive ? SCENE.detour(nm(a), nm(b), nm(w)) : SCENE.aside(nm(a), nm(b))));
}

// ── 白天輪流發言：每天隨機抽一位開始，照座位順序輪一圈，輪到真人就停下來等 ──
const TALKERS = 3; // 除了要報身分、報查驗的人，每天大約再有幾位電腦開口
function startTalk() {
  shiftPlans();
  const ids = alive().map(p => p.id), at = Math.floor(Math.random() * ids.length);
  S.talk = { queue: [...ids.slice(at), ...ids.slice(0, at)], had: [], spoken: [], left: TALKERS };
  say(`今天抽到從 ${nm(ids[at])} 開始，照座位輪流發言。`, '', { key: true });
}
const calledToday = id => S.claims.some(c => c.role === 'seer' && c.t === id && c.isWolf && c.day === S.day && c.by !== id && P(c.by).alive);
// 已經輪過、後來才被說是狼的電腦可以馬上回一次；他在那之後已經開過口就不用
function lateReply() {
  const last = id => S.log.map(e => e.speaker).lastIndexOf(id);
  return S.talk.had.find(id => P(id).alive && !isHuman(id) && !S.claims.some(c => c.role === 'seer' && c.by === id)
    && S.claims.some(c => c.role === 'seer' && c.t === id && c.isWolf && c.day === S.day && P(c.by).alive && last(c.by) > last(id)));
}
// 往下輪；回傳 true 表示騎士決鬥已經結束這一天
function nextTalk() {
  const q = S.talk.queue;
  while (q.length) {
    const p = P(q[0]);
    if (p.alive && isHuman(p.id) && !S.done.includes(p.id)) return false;
    q.shift();
    if (p.alive && !isHuman(p.id) && aiTurn(p.id)) return true;
    S.talk.had.push(p.id);
    const late = lateReply();
    if (late != null) {
      S.talk.spoken = S.talk.spoken.filter(x => x !== late);
      if (aiTurn(late)) return true;
    }
  }
  playScene();
  return false;
}

// 輪到這位電腦：有身分、查驗要報就報，不然看名額決定要不要開口
function aiTurn(seat) {
  const spoken = { has: id => S.talk.spoken.includes(id), add: id => { if (!S.talk.spoken.includes(id)) S.talk.spoken.push(id); } };

  // 1. 存活 AI 預言家報查驗（優先報存活查殺 → 存活金水 → 昨晚已倒下的查驗）
  const seer = S.ps.find(p => p.role === 'seer');
  if (seer && seer.id === seat) {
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
      const wolfAlreadyClaimed = S.claims.some(c => c.role === 'seer' && evil(P(c.by)));
      const fakeWolves = S.order.fake != null ? [] : aiMates().filter(p => !spoken.has(p.id)); // 有指示誰冒充就不自己搶
      if (!wolfAlreadyClaimed && fakeWolves.length && Math.random() < (isWolf ? wolfPlan().hit : wolfPlan().clear)) {
        // 被查殺的狼自己起跳最自然；假查驗多半發金水，亂報查殺容易被拆穿
        const fw = fakeWolves.find(p => isWolf && p.id === targetId) || rnd(fakeWolves);
        if (fakeSeer(fw, seer.id)) spoken.add(fw.id);
      }
    }
  }

  // 1.2 真人狼人指定由這位隊友冒充預言家：不等真預言家，今天就說
  const told = aiMates().find(p => p.id === seat && p.id === S.order.fake && !spoken.has(p.id));
  if (told && !wolfClaimer()) {
    const real = S.claims.find(c => c.role === 'seer' && c.by !== told.id && P(c.by).alive);
    if (fakeSeer(told, real ? real.by : null, true)) spoken.add(told.id);
  }

  // 1.4 共犯：還沒有人冒充預言家時，常常搶著冒充，替狼人擋刀、把水攪混
  const mad = P(seat).role === 'mad' ? P(seat) : null;
  if (mad && !proClaim(mad.id) && !S.claims.some(c => c.role === 'seer' && evil(P(c.by))) && Math.random() < 0.5) {
    const real = S.claims.find(c => c.role === 'seer' && P(c.by).alive);
    const pool = alive().filter(p => p.id !== mad.id && !S.claims.some(c => c.t === p.id || c.by === p.id));
    const isWolf = !pool.length || Math.random() < (real ? 0.5 : 0.35);
    const t = isWolf && real ? P(real.by) : pool.length ? (isWolf ? madPick(mad, pool) : rnd(pool)) : null;
    if (t) {
      addClaim({ by: mad.id, role: 'seer', t: t.id, isWolf, day: S.day, kind: 'check' });
      const nx = isWolf ? null : madPick(mad, alive().filter(p => p.id !== t.id));
      speakLine(mad.id, seerSpeech(mad.id, t.id, isWolf, nx ? nx.id : null), 'k', true);
      spoken.add(mad.id);
    }
  }

  // 1.5 悍跳的狼人像真預言家一樣每天報一個新查驗：多半發金水，偶爾查殺大家已經在懷疑的好人
  const fake = [P(seat)].find(p => evil(p) && !spoken.has(p.id)
    && S.claims.some(c => c.role === 'seer' && c.by === p.id) && !S.claims.some(c => c.by === p.id && c.day === S.day));
  if (fake) {
    const told = new Set(S.claims.filter(c => c.by === fake.id).map(c => c.t));
    const pool = alive().filter(p => p.id !== fake.id && !told.has(p.id) && !S.claims.some(c => c.by === p.id));
    const goods = fake.role === 'mad' ? pool : pool.filter(good), mates = fake.role === 'mad' ? [] : pool.filter(p => p.role === 'wolf'); // 共犯分不出誰是狼
    const sus = g => crowdSus(g.id);
    const rival = S.claims.find(c => c.role === 'seer' && c.by !== fake.id && P(c.by).alive && !told.has(c.by));
    let t = null, isWolf = false;
    const planned = nextPlanned(fake.id, pool);
    if (rival && Math.random() < 0.6) { t = P(rival.by); isWolf = true; } // 查殺對跳的預言家
    else if (planned) t = planned; // 昨天預告要驗的人，今天照著報（發金水）
    else if (mates.length && Math.random() < 0.15) t = rnd(mates); // 偶爾給隊友發金水保他
    else if (goods.length) t = goods.reduce((b, g) => (sus(g) > sus(b) ? g : b)); // 給大家最懷疑的好人發金水，看起來像在幫好人澄清
    if (t) {
      addClaim({ by: fake.id, role: 'seer', t: t.id, isWolf, day: S.day, kind: 'check' });
      const nx = isWolf ? null : foePick(fake, alive().filter(p => p.id !== t.id));
      speakLine(fake.id, seerSpeech(fake.id, t.id, isWolf, nx ? nx.id : null), 'k', true);
      spoken.add(fake.id);
    }
  }

  // 2. 存活 AI 女巫報救人資訊（若救過的人還活著且尚未公布，或被懷疑）
  const witch = S.ps.find(p => p.role === 'witch');
  if (witch && witch.id === seat && !spoken.has(witch.id)) {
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
      S.said[witch.id] = caller;
      S.why[witch.id] = { day: S.day, t: caller, why: `他把我救下來的 ${nm(t)} 硬說成狼` };
      addStance(witch.id, caller, 1);
    }
    const savedId = S.savedTarget[S.day];
    if (!spoken.has(witch.id) && savedId != null && P(savedId).alive && savedId !== witch.id && Math.random() < 0.55) {
      addClaim({ by: witch.id, role: 'witch', t: savedId, isWolf: false, day: S.day, kind: 'silver' });
      speakLine(witch.id, rnd([
        `我是女巫。昨晚被狼襲擊的是 ${nm(savedId)}，我用解藥救了他，狼不會殺自己人，他應該是好人。`,
        `我先亮女巫身分：昨晚平安夜是我救的，被襲擊的是 ${nm(savedId)}，他可以先當好人看。`,
        ...(S.pot.poison ? [`我是女巫，昨晚救了 ${nm(savedId)}。他多半是好人，不過還是請他好好發言；我手上還有毒藥，狼人最好安分一點。`] : []),
      ]), 'k', true);
      spoken.add(witch.id);
      adjustSus(savedId, -2.6);
    }
    const poisoned = S.ps.find(p => ['poison', 'both'].includes(p.deathCause) && p.deathDay === S.day);
    if (!spoken.has(witch.id) && poisoned && Math.random() < 0.5) {
      addClaim({ by: witch.id, role: 'witch', t: poisoned.id, isWolf: true, day: S.day, kind: 'poison' });
      speakLine(witch.id, `我是女巫，昨晚 ${nm(poisoned.id)} 是我毒的——${reasonFor(poisoned.id, witch.id, false)}，我判斷他是狼。我的毒已經用掉了。`, 'k', true);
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
  if (guard && guard.id === seat && !spoken.has(guard.id) && !S.nightDeaths.length && gT != null && gT !== guard.id && P(gT).alive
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
  if (gDead && guard.id === seat && !spoken.has(guard.id) && Math.random() < 0.5) {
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
  if (liar && knight.id === seat && !S.duelUsed) {
    spoken.add(knight.id);
    if (duel(knight.id, liar.by, rnd([
      `${nm(liar.by)} 說我是狼？我是騎士，我自己是不是狼我最清楚——你一定是假冒預言家，我現在就跟你決鬥！`,
      `騎士翻牌！${nm(liar.by)} 拿我開刀，真預言家不可能驗出我是狼，我跟你決鬥！`,
    ]))) return true;
  }
  const kOk = knight && knight.id === seat && !S.duelUsed;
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

  // 3. 其他存活 AI 發言：狼人和好人用同一套說法，不會因為台詞露餡
  if (!P(seat).alive || spoken.has(seat)) return false; // 決鬥失手倒下，或剛才已經說過了
  const claimants = [...new Set(S.claims.filter(c => c.role === 'seer').map(c => c.by))].filter(id => P(id).alive);
  // 已經亮身分的女巫、獵人、守衛：不用再裝平民，站出來帶隊
  const leads = p => ['witch', 'hunter', 'guard'].includes(p.role) && proClaim(p.id);
  // 今天被查殺的人一定會站出來回應；有指示要推人或保人時，至少要有一位電腦狼人開口；其餘看剩下的名額
  const later = S.talk.queue.filter(id => P(id).alive && !isHuman(id) && !spoken.has(id));
  const envoy = P(seat).role === 'wolf' && (S.order.push != null || S.order.mate === 'save')
    && (S.order.push == null || pushOrder(P(seat)) != null) // 沒人帶頭過，自己也能推
    && !aiMates().some(p => p.id !== seat && ((S.order.push == null && spoken.has(p.id)) || (later.includes(p.id) && p.id !== S.order.fake && !cleared(p.id, S.order.push))));
  if (!calledToday(seat) && !envoy) {
    const pull = S.talk.left / (later.length + 1) * (S.styles[seat] === 'lead' ? 1.3 : 1);
    if (S.talk.left <= 0 || (!leads(P(seat)) && Math.random() >= pull)) return false;
  }
  S.talk.left--;
  const speak = p => {
    spoken.add(p.id);
    const wolf = p.role === 'wolf', liar = evil(p);
    // 被查殺：喊冤、反咬對方是悍跳（好人說的是真心話，狼人照樣喊冤）
    const called = S.claims.find(c => c.role === 'seer' && c.t === p.id && c.isWolf && c.day === S.day && c.by !== p.id && P(c.by).alive);
    if (called && ['witch', 'hunter', 'guard'].includes(p.role)) {
      const silver = p.role === 'witch' && Object.values(S.savedTarget).find(i => P(i).alive && i !== p.id);
      addClaim({ by: p.id, role: p.role, t: p.id, isWolf: false, day: S.day, kind: 'claim' });
      speakLine(p.id, p.role === 'witch'
        ? `${nm(called.by)} 說我是狼？我是女巫！${silver != null ? `${nm(silver)} 就是我救的。` : ''}把神職說成狼的一定是假預言家，今天投 ${nm(called.by)}。`
        : p.role === 'guard'
          ? `${nm(called.by)} 說我是狼？我是守衛！${guardOrder(p.id) ? `${guardOrder(p.id)}。` : ''}把守衛說成狼，他一定是假預言家，投我出去晚上就沒人保護大家了。今天投 ${nm(called.by)}。`
          : `我是獵人，${nm(called.by)} 敢說我是狼就是假預言家。要投我也行，我出局一定帶走他。`, 'k', true);
      S.said[p.id] = called.by;
      addStance(p.id, called.by, 1);
      return;
    }
    if (called) {
      speakLine(p.id, fresh([
        `想把我推出去沒那麼容易！我是好人，${nm(called.by)} 編的查驗騙不了我，今天請投他。`,
        `我聽到都笑了，我是狼？${nm(called.by)}，真的預言家現在應該比我還生氣。大家投他。`,
        `要我怎麼證明都行，但請先問問 ${nm(called.by)}：你憑什麼說驗過我？我是好人，說謊的是你。`,
        `今天投我，明天你們就會後悔。${nm(called.by)} 在說謊，我是好人，請把票給他。`,
        `${nm(called.by)} 說我是狼？我自己是好人，我最清楚——他一定是假冒預言家的狼！今天請投 ${nm(called.by)}。`,
        `我是好人！${nm(called.by)} 拿我開刀，說明他根本不是預言家。大家別被他帶走。`,
        `${nm(called.by)} 你驗錯人了吧？我真的是好人，敢隨便指我是狼的才是狼，我今天一定投你。`, `我本來還在想誰是假預言家，現在不用想了，就是 ${nm(called.by)}。我是好人。`, `${nm(called.by)}，你選錯對象了。我是好人，你這樣一說，大家反而看清楚你了。`, `好，那就來比，我是好人，${nm(called.by)} 是騙子，請大家看清楚再投。`,
      ]), 'k');
      S.said[p.id] = called.by;
      addStance(p.id, called.by, 1);
      return;
    }
    if (leads(p)) {
      const t = topSuspectFor(p.id, alive());
      if (t && getAiSus(p.id, t.id) >= 4) {
        const why = reasonFor(t.id, p.id);
        S.said[p.id] = t.id;
        speakLine(p.id, p.role === 'witch'
          ? `我女巫的身分已經亮了，今天請大家跟我投 ${nm(t.id)}，${why}。${S.pot.poison ? '我還有毒藥，不肯投他又講不出理由的人，我晚上會特別考慮。' : ''}`
          : p.role === 'hunter'
            ? `我是獵人，今天請大家跟我一起投 ${nm(t.id)}，${why}。要是投成我，我出局就帶走他。`
            : `我是守衛，${guardOrder(p.id) ? `${guardOrder(p.id)}。` : ''}今天請大家跟我投 ${nm(t.id)}，${why}。`, 'k', true);
        addStance(p.id, t.id, 1);
        return;
      }
    }
    // 狼人棄保隊友：隊友已經保不住，乾脆跟著好人一起懷疑他，換取好人信任
    const doomed = wolf && doomedMate(p.id);
    const push = pushOrder(p), save = doomed && S.order.mate === 'save';
    if (save || (push != null && !(doomed && S.order.mate === 'cut'))) { // 照真人狼人的指示：保隊友、推指定的人
      const keep = save ? fresh([`大家先別急著投 ${nm(doomed.id)}，${trustReason(doomed.id) || '說他是狼的理由都還不夠'}。`, `${nm(doomed.id)} 我願意再相信他一天，${trustReason(doomed.id) || '目前沒有確定的證據'}。`]) : '';
      if (save) addStance(p.id, doomed.id, -1);
      if (push == null) return speakLine(p.id, keep);
      const why = reasonFor(push, p.id), sure = hunch(P(push)) ? 4 : 6;
      speakLine(p.id, composeSpeech(p, { line: fresh(accuseLines(p.trait, sure > 5 ? 'mid' : 'soft', nm(push), why)), why, sure, targetId: push, extra: keep, call: '', plain: true }));
      addStance(p.id, push, 1);
      S.said[p.id] = push;
      S.why[p.id] = { day: S.day, t: push, why };
      return;
    }
    if (doomed && Math.random() < matePlan().hook) {
      S.hook[p.id] = { day: S.day, t: doomed.id };
      S.said[p.id] = doomed.id;
      const crowd = new Set(S.stances.filter(x => x.t === doomed.id && x.dir > 0 && x.day === S.day).map(x => x.by)).size > 1; // 真的有好幾個人點過他，才說「大家」
      speakLine(p.id, rnd([
        ...(crowd ? [`${nm(doomed.id)} 我也覺得是狼，${reasonFor(doomed.id, p.id)}，今天我跟著大家投他。`,
          `說真的，大家講的我都同意，${nm(doomed.id)} 怎麼看都不像好人，這輪我投他。`] : []),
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
      speakLine(p.id, `先別急著推我，我手上還有東西。${top ? `${nm(top.id)} 我不太放心，我今晚會好好想想要不要處理他。` : ''}`);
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
    // 還沒亮身分的女巫、獵人、守衛、騎士也照平民的方式發言，不讓狼太早認出來
    const asVil = p.role !== 'seer' && !proClaim(p.id);
    if (asVil && votedMe >= 2 && Math.random() < 0.5) {
      const t = foePick(p, alive());
      const mine = lastV.voters[p.id];
      const led = mine != null && Object.entries(lastV.said || {}).find(([by, x]) => +by !== p.id && x === mine && proClaim(+by));
      const whyT = t ? reasonFor(t.id, p.id) : '';
      speakLine(p.id, rnd([
        ...(mine != null ? [`昨天有 ${votedMe} 票投給我，我解釋一下：我會投 ${nm(mine)}，${led ? `是因為聽了 ${nm(+led[0])} 的說法` : (lastV.said || {})[p.id] === mine ? '是因為我發言時就說了我懷疑他，前後是一致的' : '是聽完大家發言之後才決定的'}。${t ? `現在我比較懷疑 ${nm(t.id)}，${whyT}。` : ''}`] : []),
        `昨天有 ${votedMe} 票投給我？我是平民，沒技能也沒什麼好藏的，投我出去只是浪費一輪。${t ? `${nm(t.id)} 比我可疑多了，${whyT}。` : ''}`,
        `我就只是個普通平民，你們要投我我也擋不住，但投完就會發現投錯了。${t ? `我建議看 ${nm(t.id)}——${whyT}。` : ''}`,
      ]));
      if (t) {
        addStance(p.id, t.id, 1);
        S.why[p.id] = { day: S.day, t: t.id, why: whyT };
      }
      return;
    }
    // 推敲昨晚出局者：只看公開的夜死名單（排除女巫已公開認領毒殺的），不偷看祕密死因
    const publicNightPool = (S.nightDeaths || []).filter(id => !S.claims.some(c => c.role === 'witch' && c.kind === 'poison' && c.t === id && c.day === S.day));
    const victimId = publicNightPool.length === 1 ? publicNightPool[0] : (publicNightPool.length > 1 ? rnd(publicNightPool) : null);
    const victim = victimId != null ? P(victimId) : null;
    const lastVote = victim && S.voteLog.length ? S.voteLog[S.voteLog.length - 1].voters[victim.id] : null; // 沒投過票要給 null，給 0 會變成座位 0
    if (asVil && lastVote != null && lastVote !== p.id && P(lastVote).alive && (!wolf || good(P(lastVote))) && Math.random() < 0.35) {
      speakLine(p.id, rnd([
        `昨晚倒的是 ${nm(victim.id)}，他昨天投的是 ${nm(lastVote)}。狼挑他下手，會不會是怕他繼續懷疑 ${nm(lastVote)}？${nm(lastVote)} 要好好解釋。`,
        `我在想狼為什麼挑 ${nm(victim.id)} 下手——他前一天一直在針對 ${nm(lastVote)}。這條線我會跟。`,
      ]));
      addStance(p.id, lastVote, 1);
      return;
    }
    // 被預言家驗出是好人：表態相信哪一邊
    const gold = S.claims.find(c => c.role === 'seer' && c.t === p.id && !c.isWolf && c.day === S.day && P(c.by).alive);
    // 有兩位預言家時，好人只在自己也信對方時才跟，不然直說驗我是好人不代表你就是真預言家
    const rival = gold && claimants.find(id => id !== gold.by);
    if (gold && rival != null && !liar && getAiSus(p.id, gold.by) > getAiSus(p.id, rival)) {
      speakLine(p.id, fresh([
        `${nm(gold.by)} 說我是好人，但我是好人不代表他就是真預言家。兩邊比起來我還是比較信 ${nm(rival)}。`,
        `謝謝你幫我說好話，不過這招收買不了我，${nm(gold.by)}。我比較信 ${nm(rival)}。`,
        `猜我是好人誰都會猜，這不能證明 ${nm(gold.by)} 真的驗過。我站在 ${nm(rival)} 這邊。`, `${nm(gold.by)} 說對了我的身分，但說對一次不代表他是真的，我還是信 ${nm(rival)}。`, `被說是好人我當然高興，可是 ${nm(gold.by)} 的話我不敢全信，我選 ${nm(rival)}。`,
      ]));
      addStance(p.id, gold.by, 1);
      return;
    }
    if (gold && Math.random() < 0.6) {
      const t = foePick(p, alive().filter(x => x.id !== gold.by));
      const whyT = t ? reasonFor(t.id, p.id) : '';
      const goldLine = fresh([
        `${nm(gold.by)} 驗出我是好人，謝謝信任。${t ? `我跟著 ${nm(gold.by)} 走，今天我比較想投 ${nm(t.id)}。` : ''}`,
        `既然驗過我了，那我就放心講話。${t ? `我今天想投的是 ${nm(t.id)}，${whyT}。` : '我是好人，大家可以把懷疑留給別人。'}`,
        `有人替我證明清白，總算鬆一口氣。${t ? `那我也來出一份力，請大家看看 ${nm(t.id)}。` : ''}`,
        `我可以作證，${nm(gold.by)} 說的至少有一句是真的：我是好人。${t ? `接下來我想聽 ${nm(t.id)} 解釋。` : ''}`,
      ]);
      speakLine(p.id, goldLine);
      if (t) {
        addStance(p.id, t.id, 1);
        S.why[p.id] = { day: S.day, t: t.id, why: whyT };
        if (goldLine.includes('想投')) S.said[p.id] = t.id;
      }
      return;
    }
    // 兩位預言家時表態選邊：好人挺比較可信的；狼人多半挺假冒預言家的隊友，有時反過來挺真預言家騙信任
    if (claimants.length > 1 && !claimants.includes(p.id) && Math.random() < 0.5) {
      const mate = claimants.find(id => P(id).role === 'wolf');
      const side = wolf
        ? (mate != null && Math.random() < 0.65 ? mate : claimants.find(id => P(id).role !== 'wolf'))
        : claimants.reduce((b, id) => ((getAiSus(p.id, id) < getAiSus(p.id, b)) !== liar ? id : b)); // 共犯反過來挺比較像狼的那位
      if (side != null) {
        const foe = claimants.find(id => id !== side);
        speakLine(p.id, fresh([
          `兩個預言家一定有一個在說謊，我認為說謊的是 ${nm(foe)}。${sideReason(side, foe, p.id)}`,
          `總得選一邊，我選 ${nm(side)}。${sideReason(side, foe, p.id)}`,
          `別再拖了，這題的答案是相信 ${nm(side)}。${sideReason(side, foe, p.id)}今天票投 ${nm(foe)}。`,
          `兩個預言家我信 ${nm(side)}。${sideReason(side, foe, p.id)}`,
          `我先表態：我信 ${nm(side)}。${sideReason(side, foe, p.id)}`, `這兩個人我聽了又聽，最後還是偏向 ${nm(side)}。${sideReason(side, foe, p.id)}`, `與其兩邊都不得罪，不如說清楚：我信 ${nm(side)}。${sideReason(side, foe, p.id)}`, `${nm(side)} 和 ${nm(foe)} 只有一個是真的，我押 ${nm(side)}。${sideReason(side, foe, p.id)}`,
          `兩個預言家比起來我選 ${nm(side)} 這邊。${sideReason(side, foe, p.id)}今天先把 ${nm(foe)} 投出去。`,
        ]) + (S.ps.some(x => x.role === 'guard') && Math.random() < 0.3 ? `守衛還在的話，今晚記得守 ${nm(side)}。` : ''));
        S.said[p.id] = foe;
        addStance(p.id, foe, 1);
        addStance(p.id, side, -1);
        return;
      }
    }
    // 依把握程度說話：很有把握就直接點名；半信半疑就說「傾向」；沒頭緒就講性格台詞（狼人隨機挑一種語氣裝得一樣）
    const t = liar && Math.random() >= 0.75 ? null : foePick(p, alive());
    // 第一天對方還沒講過話時只有直覺，語氣不能太篤定
    const blind = t != null && hunch(t);
    const sure = t == null ? 0 : Math.min(blind ? 4 : 10, liar ? rnd((wolf ? wolfPlan() : WOLF_PLANS.seer).tone[S.day === 1 ? 0 : 1]) : getAiSus(p.id, t.id));
    if (t != null && sure > 3) {
      const why = reasonFor(t.id, p.id);
      // 沒把握又沒有夜裡的資訊：請預言家幫忙驗
      const ASK = `我沒有夜裡的資訊，我覺得 ${nm(t.id)} 有點問題，${why}。但這只是我自己的判斷，請預言家今晚幫忙驗他。`;
      const seers = S.claims.filter(c => c.role === 'seer'), seerGone = seers.length && !seers.some(c => P(c.by).alive); // 大家知道的預言家已經倒了，別再請他驗人
      const left = alive().length;
      const line = asVil && left <= 5 && sure >= 5 && Math.random() < 0.6 && !S.log.some(e => e.day === S.day && (e.bubble || '').includes('這輪投錯好人就很難贏了'))
        ? `剩 ${left} 個人，這輪投錯好人就很難贏了。${fresh(['', '我不想再保留了。', '到這一步沒什麼好藏的。', '每一票都很重要。'])}我把身分講清楚：我是${!wolf && ['witch', 'guard', 'hunter'].includes(p.role) ? ROLES[p.role].name : '平民'}。我認為狼是 ${nm(t.id)}，${why}，請大家想清楚再投。`
        : fresh(Math.random() < 0.65 ? accuseLines(p.trait, sure >= 7.5 ? 'hard' : sure >= 5 ? 'mid' : 'soft', nm(t.id), why) : sure >= 7.5 ? [
        `我很確定 ${nm(t.id)} 是狼，${why}，這輪我投他。`,
        `我幾乎可以確定 ${nm(t.id)} 是狼了，${why}，大家集中票。`,
        `不用再猶豫了，今天投 ${nm(t.id)}，${why}。`, `今天的答案很清楚，就是 ${nm(t.id)}，${why}。`, `${nm(t.id)} 今天不出去，我晚上睡不著，${why}。`,
      ] : sure >= 5 ? [
        `我最懷疑 ${nm(t.id)}，${why}，這輪我投他。`,
        `我覺得 ${nm(t.id)} 很可疑，${why}。`,
        `大家注意 ${nm(t.id)}——${why}。`, `我的懷疑集中在 ${nm(t.id)}，${why}。`, `${nm(t.id)} 需要好好交代一下，${why}。`,
      ] : [
        ...(asVil && !blind ? [`我這邊是平民視角，沒有夜裡的資訊，只能從發言判斷：${nm(t.id)}${why.replace(/^他/, '')}，我先投他。`] : []),
        ...(asVil && !seerGone ? [ASK] : []),
        `資訊還不多，硬要選的話我會投 ${nm(t.id)}，${why}。`,
        `我還沒很確定，目前比較在意 ${nm(t.id)}，${why}，有不同看法可以說服我。`,
        `${nm(t.id)} 我先打個問號，${why}，再聽聽其他人怎麼說。`, `我手上沒有什麼線索，只是對 ${nm(t.id)} 有點疑問，${why}。`, `先說我的初步想法：${nm(t.id)}，${why}，之後可能會改。`,
      ]);
      if (/我把身分講清楚：我是(?!平民)/.test(line)) addClaim({ by: p.id, role: p.role, t: p.id, isWolf: false, day: S.day, kind: 'claim' });
      if (line === ASK) S.askCheck[p.id] = { t: t.id, day: S.day };
      if (sure >= 5 || line.includes('投他') || (S.styles[p.id] === 'lead' && sure >= 4)) S.said[p.id] = t.id;
      const extra = asVil && sure < 7.5 && Math.random() < 0.4 ? trustLine(p, t.id) : '';
      const call = extra && !S.claims.some(c => c.day === S.day && PRO_ROLES.includes(c.role)) ? fresh(['有線索的神職可以出來帶大家。', '手上有資訊的人，現在可以說了。', '如果有神職在聽，請考慮站出來。', '誰有確定的消息，請告訴大家。']) : '';
      const plain = line !== ASK && !line.startsWith('剩 ');
      speakLine(p.id, composeSpeech(p, { line, why, sure, targetId: t.id, extra, call, plain }));
      addStance(p.id, t.id, 1);
      S.why[p.id] = { day: S.day, t: t.id, why };
      return;
    }
    const pool = TRAIT_LINES[p.trait] || TRAIT_LINES.calm;
    const dawnNote = dawnOpener();
    const head = shiftLine(p.id) || echo(p.id) || dawnNote || (Math.random() < 0.55 ? fresh(TRAIT_PARTS[p.trait].open) : '');
    speakLine(p.id, head + fresh(Math.random() < 0.5 ? styleOf(p.id).idle : pool));
  };
  speak(P(seat));
  return false;
}

// 依昨夜情況補一句自然開場（平安夜／雙死），同一天最多一位提一次，免得整桌覆誦
function dawnOpener() {
  if (S.day < firstKillDay()) return '';
  if (S.log.some(e => e.day === S.day && /平安夜|倒了兩個|一晚倒了兩/.test(e.bubble || ''))) return '';
  if (!S.nightDeaths.length && Math.random() < 0.45) {
    return fresh(S.ps.some(p => p.role === 'guard')
      ? ['昨晚是平安夜，不是女巫救了就是守衛守中了。', '平安夜是好消息，昨晚有神職建功。']
      : ['昨晚平安夜，多半是女巫用解藥救人了。', '平安夜代表好人多了一天線索。']);
  }
  if (S.nightDeaths.length >= 2 && Math.random() < 0.55) {
    return fresh(['昨晚一晚倒了兩個人，女巫大概用毒了。', '昨晚雙死，局勢變得更緊了。']);
  }
  return '';
}

const hunch = t => S.day === 1 && !S.claims.some(c => c.t === t.id || c.by === t.id) && !S.log.some(e => e.speaker === t.id);

// 結構化組合發言：控管節奏與長度、避免重複收尾與語氣打架
function composeSpeech(p, { line, why, sure, targetId, extra, call, plain }) {
  const parts = TRAIT_PARTS[p.trait] || TRAIT_PARTS.calm;
  const st = S.styles[p.id];
  const head = shiftLine(p.id) || (plain && Math.random() < 0.65 ? echo(p.id, targetId) : '') || (plain ? dawnOpener() : '');
  const styleOk = styleFits(p.id, why) && !(st === 'lead' && sure < 5);
  const open = head || (plain && line.length < 38 && Math.random() < 0.62 ? fresh(styleOk ? styleOf(p.id).open : parts.open) : '');
  const alreadyClosed = /(?:再觀察|再說|太早|保留|我投他|投他不可|誰要跟|下台|抱歉|問號|說服我|再聽|再想)[。！？?]?$/.test(line);
  let tail = '';
  if (extra) {
    tail = extra + (open.length + line.length + extra.length < 72 ? call : '');
  } else if (plain && !alreadyClosed && (open.length + line.length) < 46 && Math.random() < (head ? 0.35 : 0.58)) {
    tail = fresh(sure >= 7.5 ? parts.firm : parts.loose);
  }
  return open + line + tail;
}

// ── 玩家白天發言互動 ──
function playerSpeakSeer(targetId) {
  const isWolf = !!S.checks[targetId];
  const tAlive = P(targetId).alive;
  S.announcedChecks[targetId] = true;
  if (isWolf && tAlive) S.said[ME] = targetId;
  addClaim({ by: ME, role: 'seer', t: targetId, isWolf, day: S.day, kind: 'check' });
  const msg = tAlive
    ? (isWolf ? `我是預言家！昨晚查驗 ${nm(targetId)} 是狼人，請大家跟我投他出局！` : `我是預言家！昨晚查驗 ${nm(targetId)} 是好人，大家可以保他！`)
    : `我是預言家！我查驗過 ${nm(targetId)}，他是${isWolf ? '狼人' : '好人'}，雖然他已倒下，大家照這個線索找剩下的狼！`;
  speakLine(ME, msg, 'k', true);

  counterSeer(targetId, isWolf);
  finishPlayerSpeech();
}

// 好人跳預言家報查驗後，存活的 AI 狼人可能跳出來跟他對跳（被查殺的狼最常跳）
function counterSeer(targetId, isWolf) {
  const wolfAlreadyClaimed = S.claims.some(c => c.role === 'seer' && evil(P(c.by)));
  const fakeWolves = S.order.fake != null ? [] : aiMates();
  if (!wolfAlreadyClaimed && fakeWolves.length && Math.random() < (isWolf ? wolfPlan().hit : wolfPlan().clear)) {
    fakeSeer(fakeWolves.find(p => isWolf && p.id === targetId) || rnd(fakeWolves), ME);
  }
}

// 狼人第一次冒充預言家：一半說對方預言家是狼、一半報好人；calm（真人指示的）盡量報好人，撐得比較久
function fakeSeer(fw, seerId, calm = false) {
  const pool = alive().filter(p => good(p) && p.id !== seerId && !S.claims.some(c => c.t === p.id || c.by === p.id));
  const isWolf = seerId != null && (!pool.length || (!calm && Math.random() < 0.5));
  const t = isWolf ? seerId : pool.length ? rnd(pool).id : null;
  if (t == null) return false;
  addClaim({ by: fw.id, role: 'seer', t, isWolf, day: S.day, kind: 'check' });
  const nx = isWolf ? null : wolfPick(alive().filter(p => p.id !== fw.id && p.id !== t));
  speakLine(fw.id, seerSpeech(fw.id, t, isWolf, nx ? nx.id : null), 'k', true);
  return true;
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
  if (fakeIsWolf) S.said[ME] = targetId;
  addClaim({ by: ME, role: 'seer', t: targetId, isWolf: fakeIsWolf, day: S.day, kind: 'check' });
  const msg = fakeIsWolf
    ? `我是預言家！昨晚查驗 ${nm(targetId)} 是狼人，今天把他投出去！`
    : `我是預言家！昨晚查驗 ${nm(targetId)} 是好人，請大家信任我！`;
  speakLine(ME, msg, 'k', true);
  finishPlayerSpeech();
}

function playerSpeakAccuse(targetId) {
  S.said[ME] = targetId;
  speakLine(ME, `我覺得 ${nm(targetId)} 的發言和立場最可疑，建議大家今天重點關注他！`);
  addStance(ME, targetId, 1);
  finishPlayerSpeech();
}

function playerSpeakDefend(targetId) {
  speakLine(ME, `我聽起來覺得 ${nm(targetId)} 像是好人，今天建議先保他。`);
  addStance(ME, targetId, -1);
  finishPlayerSpeech();
}

// ── @ 點名：發言、PK 自辯、遺言都能用 ──
// 可點名的人（其他存活玩家）
const atPool = () => alive().filter(p => p.id !== ME);
// 內文裡 @ 到的人，依出現順序
function atIds(text) {
  return atPool().map(p => ({ p, i: Math.max(text.indexOf('@' + p.name), text.indexOf('＠' + p.name)) }))
    .filter(x => x.i >= 0).sort((a, b) => a.i - b.i).map(x => x.p.id);
}
// 「@阿明」存成座位記號；順便拿掉玩家自己打的記號字元
function atTokens(text) {
  return atPool().reduce((s, p) => s.split('@' + p.name).join('@' + nm(p.id)).split('＠' + p.name).join('@' + nm(p.id)),
    text.replace(/[⟦⟧]/g, ''));
}
const atBtn = () => '<button class="b alt" type="button" id="at-btn" aria-label="點名玩家">@</button>';
// 常用句：點了接在輸入框後面；@ 的位置會接著跳出名單選人
const phrases = () => (S.phase === 'lastWords' ? ['我是村民', '我最懷疑 @', '我相信 @', '大家看一下昨天的投票', '好人加油']
  : S.phase === 'pkSpeak' ? ['我是村民', '我是好人，別投我', '投錯好人就輸了', '我最懷疑 @', '請大家改投 @']
  : ['我是村民', '我是預言家，昨晚驗了 @', '是狼', '是好人', '我是女巫，我救過 @', '我懷疑 @', '我相信 @', '今天先投 @', '@ 你為什麼懷疑他？', '你覺得呢？', '別投我', '理由很奇怪', '我先聽大家怎麼說']);
const atBar = () => `<div id="at-list" class="pills" role="group" aria-label="選擇要點名的玩家" hidden>${
  atPool().map(p => `<button class="pill" type="button" data-at="${p.name}">@${p.name}</button>`).join('')}</div><div id="phrases" class="pills" role="group" aria-label="常用句">${
  phrases().map(t => `<button class="pill" type="button" data-say="${t}">${t.replace('@', '＿＿')}</button>`).join('')}</div><div id="chat-hint" aria-live="polite"></div>`;

// 追問理由：「你為什麼投他」「今天怎麼突然懷疑他」
const WHY_ASK = /(?:為什麼|為何|怎麼)(?:突然|忽然|會|又|就|都|要|想|還|這麼|那麼)*(?:懷疑|相?信|投|保|挺|踩)/;
// 被 @ 的電腦玩家（最多 3 位）逐一回應；leaving = 這是遺言
function replyToMentions(text, sentiments, leaving = false, named = []) {
  const whole = text;
  const at = atIds(text), ids = (at.length ? at : named).filter(id => !isHuman(id)).slice(0, 3);
  const isWhy = t => /為什麼|為何|憑什麼|理由|怎麼(?:會)?這麼/.test(t) || WHY_ASK.test(t), isAsk = t => /[你妳]們?(?:覺得|怎麼看|認為|怎麼想|呢|想投|懷疑誰|說說)|怎麼看|投誰[？?]|懷疑誰/.test(t);
  const NEG = () => fresh([...(/因為|昨天|第.{1,3}天/.test(whole) ? [] : ['我是好人，要投我請先拿出具體的理由。']), '可以啊，那請說清楚我哪一句話有問題。', '我沒什麼好躲的，大家可以回頭看我講過的話和投票。', '懷疑我沒關係，但請告訴我是哪裡讓你不放心。', '我是好人，你把力氣花在我身上，狼會很開心。']); // 一次點名好幾個人時，回答不要一模一樣
  const parts = at.length > 1 ? text.split(/(?=[@＠])/).reduce((a, x) => { if (a.length && atBare(a[a.length - 1])) a[a.length - 1] += x; else a.push(x); return a; }, []) : [];
  ids.forEach(id => {
    text = parts.find(x => atIds(x).includes(id)) || whole; // 一次點名好幾個人：各答各的那一段
    const why = isWhy(text), ask = isAsk(text);
    const about = (/信不信|相不相信|[你妳]們?(?:覺得|怎麼看|認為|相信)|怎麼看|(?:為什麼|為何|怎麼)(?:會)?(?:不|沒)?相?信/.test(text) && S.ps.find(p => (p.alive || S.claims.some(c => c.role === 'seer' && c.by === p.id)) && p.id !== id && p.id !== ME && text.includes(p.name) && !atIds(text).includes(p.id))) || null; // 「你信不信老王」問的是老王
    const dir = sentiments[id], mine = S.why[id]?.day === S.day ? S.why[id] : null;
    const v = [...S.voteLog].reverse().find(v => v.voters[id] != null && (v.voters[id] === ME ? /投[^，。]{0,3}我/ : new RegExp(`投[^，。]{0,3}(?:${P(v.voters[id]).name}|[他她])`)).test(text) && (v.voters[id] === ME || text.includes(P(v.voters[id]).name))); // 他講得出我投過誰，就正面回答
    const isSeer = x => S.claims.some(c => c.role === 'seer' && c.by === x);
    const asked = /(?:為什麼|為何|怎麼會)[^，。]{0,4}[驗挑查]/.test(text) && [...S.claims].reverse().find(c => c.kind === 'check' && c.by === id && c.t !== id); // 問他為什麼驗這個人
    // 已經亮身分的神職被問「救了誰、守了誰、驗了誰」：照實說；沒亮身分的不會因為被問就露餡
    const did = (text.match(/([救毒守驗])(?:了|過|的是)?(?:誰|哪)/) || [])[1], role = P(id).role, out = r => S.claims.some(c => c.by === id && c.role === r);
    const pz = S.ps.find(x => ['poison', 'both'].includes(x.deathCause)), sv = Object.entries(S.savedTarget);
    const nextUp = S.claims.some(c => c.by === id && c.kind === 'check') && /(?:下一[個位]|今晚|接下來|要|想|打算)[^，。]{0,4}驗誰/.test(text); // 問的是接下來，不是驗過誰
    const told = nextUp ? (S.seerPlan[id]?.length ? `我今晚打算驗 ${nm(S.seerPlan[id][0])}。` : '我還沒決定，聽完大家今天的發言再選。') : did === '驗' && S.claims.some(c => c.by === id && c.kind === 'check') ? checkRecap(id)
      : /[救毒]/.test(did || '') && role === 'witch' && out('witch') ? `${sv.length ? sv.map(([d, t]) => `第 ${d} 晚救了 ${t === id ? '自己' : nm(t)}`).join('，') : '我的解藥還沒救過人'}，${pz ? `第 ${pz.deathDay} 晚毒了 ${nm(pz.id)}` : '毒藥還沒用'}。`
      : did === '守' && role === 'guard' && out('guard') && guardOrder(id) ? `${guardOrder(id)}。` : '';
    let line;
    if (leaving) {
      line = dir === 'neg' ? `${nm(ME)} 臨走前還要懷疑我？我是好人，大家看我接下來的發言和投票就知道。`
        : dir === 'pos' ? `謝謝 ${nm(ME)} 最後還願意相信我，我會繼續把狼找出來。`
        : `${nm(ME)} 的話我記住了，接下來我會特別留意。`;
    } else if (v && (why || dir === 'neg') && !(why && mine?.t === v.voters[id])) line = dir === 'neg' ? `我第 ${v.day} 天是投了 ${nm(v.voters[id])}，${fresh([...(why ? [] : ['那是我當時的判斷，不能因為這樣就說我是狼。']), '當時我最懷疑的就是他，但投錯人不等於我是狼。', '那時候線索不多，我就是覺得他最可疑。'])}`
      : `我第 ${v.day} 天投 ${nm(v.voters[id])}，是因為我那時候最懷疑的就是他。`;
    else if (told) line = told;
    else if (/(?:為什麼|為何|怎麼)[^，。]{0,12}(?:不先|不早|沒先|沒早|現在才)[^，。]{0,4}[報說講跳]/.test(text) && proClaim(id)) line = '太早亮身分，晚上就會先被狼殺，所以我等到派得上用場才講。';
    else if (asked) line = asked.day === 1 ? `第一晚沒有線索，我就是憑感覺挑 ${nm(asked.t)} 來驗，沒有特別的理由。` : `我會驗 ${nm(asked.t)}，是因為${reasonFor(asked.t, id, false)}。`;
    else if (about && isSeer(about.id) && doubt(id) !== about.id && isSeer(doubt(id))) line = `兩個預言家比起來，我比較信 ${nm(about.id)}。`;
    else if (about && isSeer(about.id) && !S.claims.some(c => c.role === 'seer' && c.by !== about.id) && doubt(id) !== about.id) line = `${nm(about.id)} 說自己是預言家，到現在都沒有人跟他搶，${S.claims.some(c => c.by === about.id && c.t === id && !c.isWolf) ? '又驗出我是好人，' : ''}我先信他。`;
    else if (about) {
      const sus = P(id).role === 'wolf' ? crowdSus(about.id) : getAiSus(id, about.id), good = trustReason(about.id);
      line = sus >= 4.5 ? `${nm(about.id)} 我不太信，${reasonFor(about.id, id)}。` : sus < 3 ? `${nm(about.id)} 我目前是信的${good ? `，${good}` : ''}。` : `${nm(about.id)} 我還在看，現在沒辦法說信或不信。`;
    } else if (why && mine) {
      const again = S.log.some(e => e.day === S.day && e.speaker === id && (e.bubble || '').includes(`我懷疑 ${nm(mine.t)}，是因為`)); // 已經解釋過就不整句照念
      line = again ? `${mine.t === ME ? '' : `${nm(ME)}，`}我剛才說過了，我懷疑的是 ${nm(mine.t)}，目前就這個理由，沒有更多線索。` : /直覺|線索還少/.test(mine.why) ? `${mine.t === ME ? '' : `${nm(ME)}，`}老實說我懷疑 ${nm(mine.t)}，是因為直覺，現在還拿不出具體理由。`
        : `${mine.t === ME ? '' : `${nm(ME)} 要聽理由，`}我就說清楚：我懷疑 ${nm(mine.t)}，是因為${mine.why}。`;
    }
    else if (dir === 'neg') line = `${nm(ME)} 點名懷疑我？${NEG()}`;
    else if (dir === 'pos' && !ask && !why) line = `謝謝 ${nm(ME)} 願意相信我，我也會站在好人這邊！`;
    else {
      const pool = alive().filter(p => p.id !== id);
      const t = pool.find(p => p.id === S.said[id]) || foePick(P(id), pool); // 今天說過要投誰就不改口
      const r = t && (mine && mine.t === t.id ? mine.why : reasonFor(t.id, id));
      if (t) S.why[id] = { day: S.day, t: t.id, why: r };
      line = t && t.id === ME ? `老實說，我目前最在意的就是 ${nm(ME)}，${r}。`
        : t ? `${dir === 'pos' ? `謝謝 ${nm(ME)} 相信我。` : `${nm(ME)} 問我的話，`}我目前最在意的是 ${nm(t.id)}，${r}。` : `${nm(ME)} 問我的話，我還沒有頭緒。`;
    }
    speakLine(id, line);
  });
  return ids.length;
}

// 逐句解析自由發言中的正負面立場（先判否定詞與保人詞，避免「阿明不是狼」被反向當成踩人）
// ── 發言護欄：關鍵字只抓明顯出包的話，不加分（會加分就會變成背句型） ──
function isWolfSlip(text) {
  if (/我(的|們的)?狼隊友|(今晚|昨晚)我們(要)?(殺|刀|襲擊)|我們(今晚|昨晚)(要)?(殺|刀|襲擊)/.test(text)) {
    return !/(如果|假如|假設|就算)/.test(text);
  }
  const re = /我(們)?(就)?是狼/g;
  let m;
  while ((m = re.exec(text))) {
    const before = text.slice(Math.max(0, m.index - 8), m.index).split(/[，。！？；,.!?\n]/).pop();
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 4);
    if (/說|覺得|認為|懷疑|以為|如果|假如|假設|就算|難道|誣賴|指控|咬定|憑什麼|當|指|咬|不是|不像/.test(before)) continue;
    if (/嗎|的話/.test(after)) continue;
    return true;
  }
  return false;
}
const SPEECH_RULES = [
  { v: 0.5, why: '這句沒有表態，別人可能覺得你在躲', test: t => /^(過|跳過|不知道|隨便|沒(什麼)?(意見|想法|資訊|好說的?)|無)[。.!！～~]*$/.test(t) },
  { v: 0.8, why: '罵人只會讓大家更懷疑你', test: t => /閉嘴|白痴|白癡|智障|笨蛋|蠢|垃圾|去死|滾/.test(t) },
  { v: 1, why: '這句提到的投票和紀錄不符', test: t => checkVoteFacts(t) === false },
  { v: 1.5, why: '這句聽起來像承認自己是狼', test: isWolfSlip },
];
const CN_NUM = '零一二三四五六七八九';

// 「阿明第 1 天投了小美」這種話拿真的投票紀錄對：全對 true、有錯 false、沒提到 null
function checkVoteFacts(text) {
  const names = S.ps.map(p => p.name), who = '(我|' + names.join('|') + ')';
  const re = new RegExp(who.replace('我', '我|他|她') + '([^，。！？；,.!?\\n]{0,10}?)投(了|過|給|的是)?\\s*[@＠]?' + who, 'g');
  const id = n => (n === '我' ? ME : S.ps.findIndex(p => p.name === n));
  const segRe = /[^，。！？；,.!?\n說問提到]+/g;
  let ok = null, segM;
  while ((segM = segRe.exec(text))) {
    const seg = segM[0], segStart = segM.index;
    const prefix = text.slice(Math.max(0, segStart - 6), segStart);
    if (/如果|假如|假設|要是|以為/.test(prefix)) continue;
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(seg))) {
      const between = m[2];
      const day = m[0].match(/第\s*([\d一二三四五六七八九])\s*天/), yest = m[0].includes('昨天');
      if (!day && !yest && !['了', '過', '的是'].includes(m[3])) continue; // 「我投阿明」是打算，不是紀錄
      if (/沒|不|想|要|會|打算|準備|如果|假如|假設|要是|以為/.test(between) || /如果|假如|假設|要是|以為/.test(seg.slice(0, m.index))) continue;
      const d = day ? (+day[1] || CN_NUM.indexOf(day[1])) : yest ? S.day - 1 : null;
      // 「他」＝前面最後提到的那個人
      const before = text.slice(0, segStart + m.index);
      const last = /他|她/.test(m[1]) ? names.filter(n => before.includes(n)).sort((x, y) => before.lastIndexOf(y) - before.lastIndexOf(x))[0] : m[1];
      if (!last) continue;
      const a = id(last), b = id(m[4]);
      const hit = S.voteLog.some(v => (d == null || v.day === d) && v.voters[a] === b);
      ok = ok === false ? false : hit;
    }
  }
  return ok;
}

// 記下出包的地方（同一種一天只算一次），並告訴玩家別人聽到了什麼
function markSpeech(text, read) {
  const mine = (S.marks[ME] ||= {});
  const bad = SPEECH_RULES.filter(r => r.test(text));
  bad.forEach(r => { mine[`${S.day}:${r.why}`] = r.v; });
  if (bad.length) S.talkRev++;
  const got = speechSummary(read);
  const notes = [...(got ? [`電腦聽到你${got}，之後會用這句話判斷你可不可信`] : []), ...bad.map(r => r.why)];
  if (notes.length) say(`💬 ${notes.join('；')}。`, 's', { to: [ME] });
}

// ── 用字典讀一個分句（字典在 src/words.js）：找出立場詞、看有沒有被否定、再決定在講誰 ──
const WORD_OF = []; // 每個詞條一個 { re, kind, … }，長的先比
Object.values(WORDS).forEach(g => g.w.split(' ').forEach(w => WORD_OF.push({ w, kind: 'hit', dir: g.dir, obj: !!g.obj, vote: !!g.vote })));
WORDS_SKIP.forEach(w => WORD_OF.push({ w, kind: 'skip' }));
WORDS_NOT.near.forEach(w => WORD_OF.push({ w, kind: 'not', far: false }));
WORDS_NOT.far.forEach(w => WORD_OF.push({ w, kind: 'not', far: true }));
WORD_OF.forEach(e => { e.re = new RegExp(e.w, 'y'); });
const REPORT_RE = /^(?:昨天|今天|剛剛|剛才|剛|一直|也|都|就|還|又|可能|大概|真的|明明|居然|竟然|自己|他|她|要|在)*(?:說(?![得的完法話])|表示|講(?![得的完法話])|提到|認為|覺得|指出|指控|懷疑|相信)/;

function readClause(c, people, focus, mark) {
  // 斷詞：人名（「阿明和小美」算一組）、立場詞、否定詞
  const toks = [];
  for (let i = 0; i < c.length;) {
    const p = people.find(x => c.startsWith(x.name, i));
    if (p) {
      const last = toks[toks.length - 1];
      const gap = last ? c.slice(last.end, i) : '';
      const call = last && /[@＠]/.test(c[last.at - 1] || '') && /^\s*$/.test(gap); // 「@阿珍 老王是好人」是在跟阿珍講老王
      if (last && last.kind === 'who' && !call && /^[\s、和跟與及@＠]*$/.test(gap)) { last.ids.push(p.id); last.end = i + p.name.length; }
      else toks.push({ kind: 'who', ids: [p.id], at: i, end: i + p.name.length });
      i += p.name.length;
      continue;
    }
    let best = null;
    WORD_OF.forEach(e => { e.re.lastIndex = i; const m = e.re.exec(c); if (m && (!best || m[0].length > best.len)) best = { ...e, len: m[0].length }; });
    if (!best) { i++; continue; }
    if (best.kind !== 'skip') toks.push({ ...best, at: i, end: i + best.len });
    i += best.len;
  }
  const whos = toks.filter(t => t.kind === 'who');
  const next = whos.length ? whos[0].ids : focus;
  // 單純發問不算表態；反問（難道、不覺得…嗎）算
  const rhetoric = /難道|不覺得|還有人|還要|怎麼可能|誰信/.test(c);
  if (!rhetoric && (/嗎[？?]?$/.test(c) || /(誰|什麼|怎麼看).*[？?]$/.test(c))) return next;
  if (/[你妳][^我]{0,6}(?:說(?![話得的法謊])|驗)/.test(c) && !/我|騙|假|扯|矛盾|可疑|奇怪|很怪/.test(c)) return next; // 「你說投錯不等於狼」「你驗阿珍是好人」是在引述對方，不是自己的立場
  if (!rhetoric && (WHY_ASK.test(c) || /憑什麼|信不信|相不相信|投不投|哪裡|[在是]哪|哪一?[點句邊]/.test(c))) return next; // 質問、「沒講具體哪裡怪」都還不是立場
  const twist = !/難道只有我/.test(c) && /(難道|不覺得).*(嗎|[？?])/.test(c); // 反問：「難道他不可疑嗎」＝他可疑
  const asking = !rhetoric && /是不是|會不會/.test(c); // 「他是不是狼」是問，「他是不是想帶節奏」是懷疑
  const must = /不先|不把|不投|不出/.test(c) && /如果|說不過去|不行|輸|完蛋/.test(c); // 「不把他投出去說不過去」＝要投他
  const iff = !must && /如果|假如|假設|要是|萬一/.test(c);
  let who = null, nots = [], reported = false;
  toks.forEach((t, i) => {
    if (t.kind === 'who') {
      const gap = who ? c.slice(who.end, t.at) : '';
      if (who && /比(?!較)/.test(gap)) return; // 「阿明比小美可疑」是在講阿明
      who = t;
      if (REPORT_RE.test(c.slice(t.end)) && toks.slice(i + 1).some(x => x.kind === 'hit')) { // 「阿明說小美是狼」是轉述，不是在講阿明
        const m = c.slice(t.end).match(REPORT_RE);
        if (toks[i + 1] && (c.slice(t.end + m[0].length).match(/^\s*[我你他她]/) || toks.slice(i + 1).some(x => x.kind === 'who'))) { who = null; reported = true; }
      }
      return;
    }
    if (t.kind === 'not') { nots.push(t); return; }
    const told = t.dir > 0 && !t.obj && !(toks[i + 1] && toks[i + 1].kind === 'who'); // 「你別再裝了」是在唸他，不是幫他說話
    const flips = nots.filter(n => t.at - n.end <= (n.far ? 9 : 3) && !(told && /^(別|不要|先別|先不要)$/.test(n.w) && t.at - n.end <= 2));
    nots = WORDS_NOT.far.includes(t.w) || (flips.length % 2 && /^相?信/.test(t.w)) ? [{ ...t, far: true }] : []; // 「我不信阿明是好人」：不信也否定後面的好人
    if (asking && (t.vote || t.dir < 0)) return;
    const before = c.slice(0, t.at), after = c.slice(t.end);
    if (/沒有?(要|想|打算)[^，]{0,3}$/.test(before)) return; // 「沒有要保他」只是不表態
    if (iff) return; // 「如果阿明是狼」是假設
    if (t.obj && S.ps.some(p => !p.alive && after.slice(0, p.name.length + 3).includes(p.name))) return; // 「你昨天投阿楓」的阿楓已經出局，不是在講前面那位
    const dir = !must && (flips.length + twist) % 2 ? -t.dir : t.dir;
    const nx = toks[i + 1] && toks[i + 1].kind === 'who' ? toks[i + 1] : null;
    let ids = null;
    if (t.obj) {
      if (/^\s*(?:過|了)?[我咱誰]/.test(after) || /誰[^，]{0,2}$/.test(before)) return; // 「他一直踩我」「今天要投誰」「誰踩他」都不是我的立場
      if (nx && nx.at - t.end <= 4) {
        if (who && !/我/.test(c.slice(who.end, t.at)) && !/[把將]/.test(before) && t.at - who.end <= 5) return; // 「阿明懷疑小美」是阿明的立場
        if (/[他她]們?[^我把將]{0,4}$/.test(before)) return; // 「她跟著投小美」是她投的
        ids = nx.ids;
      }
    } else {
      if (nx && !who && /^就?在/.test(after)) return; // 「剩下的狼在阿明、老王裡面」不是在講前一句的人
      if (/我(?:自己|真的|就|才|也|們|都|不|絕對|當然)*(?:是|像|當|很|這個|一個)*(?:個|張)?$/.test(before)) return; // 「我是好人」
      if (nx && /^[的人就還應該也一定\s]*是?[的人就還應該也一定\s]*$/.test(c.slice(t.end, nx.at)) && (!who || /[的是]/.test(c.slice(t.end, nx.at)))) ids = nx.ids; // 「最可疑的是阿明」
    }
    ids ||= who ? who.ids : reported ? [] : focus;
    ids.forEach(id => mark(id, dir, t.vote));
  });
  return next;
}

const atBare = c => /^[\s和跟與、]*$/.test(atPool().reduce((s, p) => s.split(p.name).join(''), c).replace(/[@＠]/g, ''));
// 打字亮身分：「我是預言家，昨晚驗了小美是狼」「我是女巫，首夜救的是老王」。說謊也照收，跟按鈕一樣由大家自己判斷
const CLAIM_ROLE = { 預言家: 'seer', 女巫: 'witch', 守衛: 'guard', 獵人: 'hunter', 騎士: 'knight' };
function readClaims(text) {
  const others = S.ps.filter(p => p.id !== ME), names = others.map(p => p.name).join('|');
  text = text.replace(/(驗|查|救)(了|過|的是|到)?[你妳](?!們)/g, (m, v, x, i) => { // 「@阿珍 我昨晚驗你是好人」的你是阿珍
    const to = [...text.slice(0, i).matchAll(new RegExp(`[@＠](${names})`, 'g'))].pop();
    return to ? v + (x || '') + to[1] : m;
  });
  const NOT_YET = /(今晚|明晚|下一晚|會|要|想|打算|建議|請|麻煩|如果|假如|應該|沒|沒有|不)[^，]{0,3}$/;
  let now = null;
  for (const m of text.matchAll(/我(?:就|真的|其實|才|直接)*(?:是|跳)(?:真的?|唯一的?|這局的?|一個|一張|個|張)*(預言家|女巫|守衛|獵人|騎士)(?!嗎|的話|[？?])/g)) {
    const before = text.slice(0, m.index).split(/[，。！？；,.!?\n]/).pop();
    if (!new RegExp(`如果|假如|假設|要是|就算|以為|懷疑|猜|當|(?:[你妳他她們誰]|${names})[^，]{0,3}(?:說|覺得)`).test(before)) now = CLAIM_ROLE[m[1]];
  }
  if (now && !MODES[S.mode].roles.includes(now)) return []; // 這個板子沒有這張牌
  const mine = S.claims.filter(c => c.by === ME), is = r => now === r || mine.some(c => c.role === r);
  const out = [];
  // 動詞後面的第一個名字才是對象；「阿珍驗老王」「今晚驗老王」都不是我報的查驗
  const find = (verb, tail, f) => others.forEach(p => {
    const m = text.match(new RegExp(`${verb ? `(?:${verb})([^。！？!?\\n]{0,8}?)` : '()'}[@＠]?${p.name}\\s*${tail}`));
    if (!m || out.some(c => c.t === p.id)) return;
    const before = text.slice(0, m.index);
    if (NOT_YET.test(before) || (!verb && /[驗查](?:了|過|到|的是)?$/.test(before)) || new RegExp(`(?:[你妳他她]|${names})\\s*(?:說[他她]?)?(?:昨晚|首夜|第一晚)?$`).test(before) || new RegExp(`${names}|是不是|會不會|如果`).test(m[2])
      || (new RegExp(names).test(m[1]) && !/好人|金水|狼/.test(m[1]))) return; // 「救過老王，阿明很可疑」救的不是阿明
    f(p.id, m);
  });
  const check = (t, word) => out.push({ role: 'seer', t, isWolf: /^(狼|查殺)/.test(word), kind: 'check' });
  if (is('seer')) {
    find('驗|查(?!殺)', '([^。！？!?\\n]{0,8}?)(不是狼|好人|金水|狼|查殺)', (t, m) => check(t, m[3]));
    if (now === 'seer' && !out.length) find('', '(?:就|真的)?(?:是)?(?:我的|我昨晚的|個|張)?()(金水|查殺|好人|狼)', (t, m) => check(t, m[3]));
    out.splice(Math.max(0, S.day - mine.filter(c => c.kind === 'check').length)); // 一晚只能驗一個
  }
  if (is('witch') && !mine.some(c => c.kind === 'silver')) {
    find('救(?!我)|銀水', '()', t => out.push({ role: 'witch', t, isWolf: false, kind: 'silver' }));
    const firstSilver = out.findIndex(c => c.kind === 'silver');
    if (firstSilver >= 0) out.splice(firstSilver + 1); // 解藥只有一瓶
  }
  if (now && !out.length && !mine.some(c => c.role === now)) out.push({ role: now, t: ME, isWolf: false, kind: 'claim' });
  return out;
}
function applyClaims(claims) {
  claims.forEach(c => {
    addClaim({ by: ME, day: S.day, ...c });
    if (c.kind !== 'check') return;
    if (me().role === 'seer' && S.checks[c.t] === c.isWolf) S.announcedChecks[c.t] = true;
    if (c.isWolf && P(c.t).alive) S.said[ME] = c.t;
  });
}
// 有人打字亮身分後：狼可能跳出來跟預言家對跳；被冒充的女巫、守衛、獵人會站出來說自己才是
function reactClaims(claims) {
  const seen = claims.find(c => c.kind === 'check');
  if (seen && good(me())) counterSeer(seen.t, seen.isWolf);
  const role = claims[0] && claims[0].role, real = alive().find(p => p.role === role && p.id !== ME && !isHuman(p.id));
  if (!real || !['witch', 'guard', 'hunter'].includes(role)) return;
  const name = Object.keys(CLAIM_ROLE).find(k => CLAIM_ROLE[k] === role);
  addClaim({ by: real.id, role, t: real.id, isWolf: false, day: S.day, kind: 'claim' });
  addStance(real.id, ME, 1);
  S.said[real.id] = ME;
  speakLine(real.id, fresh([`等一下，我才是${name}，${nm(ME)} 是冒充的！今天先投 ${nm(ME)}。`, `你說你是${name}？那我是誰？${nm(ME)} 是冒充的，今天先投他！`]), 'k', true);
}
// 電腦怎麼理解這段話：送出前的預覽和送出後的提示共用
function speechSummary({ sentiments, claims }) {
  const of = dir => Object.keys(sentiments).filter(id => sentiments[id] === dir && !claims.some(c => c.t === +id)).map(id => nm(+id)).join('、');
  const neg = of('neg'), pos = of('pos'), r = claims[0] && Object.keys(CLAIM_ROLE).find(k => CLAIM_ROLE[k] === claims[0].role);
  return [r && `自稱${r}`, ...claims.filter(c => c.t !== ME).map(c => c.kind === 'silver' ? `救過 ${nm(c.t)}` : `驗出 ${nm(c.t)} 是${c.isWolf ? '狼人' : '好人'}`),
    neg && `懷疑 ${neg}`, pos && `相信 ${pos}`].filter(Boolean).join('，');
}
function speechPreview(text) {
  text = text.trim();
  if (!text) return '';
  const got = speechSummary(readSpeech(text)), bad = SPEECH_RULES.filter(r => r.test(text)).map(r => r.why);
  const at = atIds(text).map(nm).join('、'); // @ 是對他說，會回應；只打名字是提到他
  return [at && `對 ${at} 說`, got ? `電腦會聽成：${got}` : '電腦聽不出你懷疑誰或相信誰', ...bad].filter(Boolean).join('；');
}

// 只讀不記：送出前的預覽也會呼叫，不能改到局面
function readSpeech(text) {
  // 「別投我」是求情不是指控；「@阿珍 你很可疑 @阿杰 我相信你」沒打標點也要拆成兩句（「@阿珍 和 @阿杰 很可疑」不拆）
  const clauses = text.replace(/(別|不要|先別)再?投我/g, '').split(/(?<=[？?])|[，。！；,\.!\n]+|(?=但是|但我|可是|不過(?!去)|反而)/).filter(Boolean)
    .flatMap(c => (/^\s*[@＠]/.test(c) ? c.split(/(?=[@＠])/) : [c])
      .reduce((a, x) => { if (a.length && atBare(a[a.length - 1])) a[a.length - 1] += x; else a.push(x); return a; }, []));
  const mentioned = alive().filter(p => p.id !== ME && text.includes(p.name));
  const sentiments = {}, votes = new Set();
  mentioned.forEach(p => { sentiments[p.id] = 'neu'; });
  let called = []; // 用 @ 叫到的人：後面的「你」「這理由」講的是他，不是中間順口提到的別人
  let focus = []; // 沒提到名字的句子接著講前一句的人（「阿明很安靜，他一定有鬼」「@阿明，你很可疑」）
  clauses.forEach(c => {
    if (atIds(c).length) called = atIds(c);
    else if (called.length && !mentioned.some(p => c.includes(p.name)) && /[你妳](?!們)|這(?:個|種)?(?:理由|說法|解釋|講法|話)/.test(c)) focus = called;
    else if (S.ps.some(p => !p.alive && c.includes(p.name))) focus = []; // 這句在講已經出局的人，不是前面那位
    focus = readClause(c, mentioned, focus, (id, dir, vote) => {
    sentiments[id] = dir > 0 ? 'neg' : 'pos';
    votes[dir > 0 && vote ? 'add' : 'delete'](id);
  }); });
  return { mentioned, sentiments, votes, claims: readClaims(text) };
}
function analyzeFreeText(text) {
  const { mentioned, sentiments, votes, claims } = readSpeech(text);
  mentioned.forEach(p => { if (sentiments[p.id] !== 'neu' && !claims.some(c => c.t === p.id)) addStance(ME, p.id, sentiments[p.id] === 'neg' ? 1 : -1); });
  const neg = mentioned.filter(p => sentiments[p.id] === 'neg'), neu = mentioned.filter(p => sentiments[p.id] !== 'pos');
  if (neg.length === 1 && votes.has(neg[0].id)) S.said[ME] = neg[0].id; // 只算明講要投誰的
  if (/預言家.{0,8}(驗|查)/.test(text) && neu.length === 1) S.askCheck[ME] = { t: neu[0].id, day: S.day };
  applyClaims(claims);
  claims.forEach(c => { if (c.t !== ME) sentiments[c.t] = c.isWolf ? 'neg' : 'pos'; }); // 回應時以報出來的查驗為準
  return { mentioned, sentiments, claims };
}

function playerSpeakCustom(rawText) {
  const text = String(rawText || '').trim().slice(0, 120);
  if (!text) return;
  speakLine(ME, atTokens(text), '', false);

  const read = analyzeFreeText(text), { mentioned, sentiments, claims } = read;
  markSpeech(text, read);
  reactClaims(claims);
  // 沒用 @ 也聽得懂在講誰：先讓被懷疑的人回應，再來是被相信的、被問到的
  const ais = mentioned.filter(p => !isHuman(p.id)), by = d => ais.find(p => sentiments[p.id] === d);
  const named = by('neg') || by('pos') || (/[你妳]/.test(text) ? ais[0] : null);
  if (replyToMentions(text, sentiments, false, named ? [named.id] : []) || atIds(text).length) return finishPlayerSpeech();

  // 挑一位相關的存活 AI 即時回應你的發言
  const responder = mentioned.find(p => !isHuman(p.id)) || rnd(alive().filter(p => !isHuman(p.id)));
  if (responder) {
    const fallback = fresh([`我聽到 ${nm(ME)} 的觀點了，待會投票我會把這點算進去。`, `嗯，${nm(ME)} 這樣說我記下了，我再想想。`, `有意思，${nm(ME)} 的角度我剛才沒想到。`, `先不急著同意 ${nm(ME)}，但我會放在心上。`, `${nm(ME)} 說的有一點道理，我再對照看看。`, `謝謝 ${nm(ME)} 先把想法說出來，這樣大家比較好討論。`, `${nm(ME)} 的話我聽進去了，不過我還想聽聽別人怎麼說。`, `${nm(ME)} 這個說法，我先畫個問號。`]);
    speakLine(responder.id, fallback);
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
  if (S.phase === 'speak') return S.talk.queue.slice(0, 1).filter(id => P(id).alive && isHuman(id) && !S.done.includes(id)); // 一次一位，照順序
  if (!['vote', 'pk'].includes(S.phase)) return [];
  return alive()
    .filter(p => isHuman(p.id) && !S.done.includes(p.id) && !(S.phase === 'pk' && S.pkList.includes(p.id)))
    .map(p => p.id);
}
function advanceDay() {
  if (waitingOn().length) return;
  if (S.phase === 'speak') {
    if (nextTalk() || waitingOn().length) return;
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
  const lines = [], skip = [];

  // 狼隊協同集火目標（「集中推人」策略時，只要隊友公開推的人也有帶得動的空間，就集中票一起衝）
  const wolfGoal = (() => {
    const base = wolfPick(candidates);
    const pushed = S.plan === 'push' && candidates.find(c => good(c) && S.ps.some(m => m.role === 'wolf' && m.alive && S.why[m.id]?.day === S.day && S.why[m.id].t === c.id));
    const t = pushed && (!base || crowdSus(pushed.id) >= crowdSus(base.id) - 1.8) ? pushed : base;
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
      const own = d && Math.random() < wolfPlan().split && candidates.filter(good); // 隊友保不住時有時各投各的，免得每次都一起投同一個人而露餡（每次都分開投，好人勝率會多 3%）
      const push = pushOrder(p), mate = S.order.mate;
      if (push != null && !(d && mate === 'cut') && pushWorks(push, candidates)) t = push;
      else t = d && mate !== 'save' && (hooked === d.id || Math.random() < matePlan().blend) ? d.id : own && own.length ? (own.find(c => c.id === S.said[p.id]) || rnd(own)).id : candidates.some(c => c.id === S.said[p.id] && good(c)) && Math.random() < 0.7 ? S.said[p.id] : wolfGoal; // 說了倒鉤一定投隊友，沒說的有時也投（全員倒鉤太強，好人勝率曾掉到 36%）
    } else if (p.role === 'mad') {
      t = madPick(p, candidates)?.id ?? null;
    } else {
      const pool = candidates.filter(c => c.id !== p.id);
      const pick = topSuspectFor(p.id, pool, (a, t) => leadBonus(a, t) - seerRisk(a, t));
      t = pick ? pick.id : null;
    }

    if (t == null) {
      skip.push(p.id);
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
  // 說要投 A、A 也在名單上，結果投了別人：發言和投票對不起來
  const flip = Object.entries(S.said).filter(([by, t]) => voters[by] != null && voters[by] !== t && candidates.some(c => c.id === t)).map(([by]) => +by);
  S.voteLog.push({ day: S.day, voters, flip, skip, said: { ...S.said } });
  flip.filter(isHuman).forEach(id => say(`💬 你說要投 ${nm(S.said[id])}，最後投了 ${nm(voters[id])}，大家會記得。`, 's', { to: [id] }));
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
          const defense = S.claims.some(c => c.role === 'seer' && c.by === id) ? fresh(['我是真預言家，投我出局好人就完了！', '把預言家投出去，今晚狼人會笑著睡著！', '我報的每一個查驗都負責，你們真的要丟掉我這雙眼睛嗎？'])
            : p.role === 'witch' ? fresh(['我是女巫，千萬別投錯我！', '逼我說出來了，我是女巫，留著我比較有用！'])
            : p.role === 'hunter' ? fresh(['我是獵人，投我出局我就開槍！', '我是獵人，手上這把槍不是擺好看的，想清楚再投！'])
            : p.role === 'knight' && !S.duelUsed ? fresh(['我是騎士，留著我還能決鬥找狼！', '我是騎士，我的劍還沒出鞘，別先把我趕下桌！'])
            : p.role === 'guard' ? fresh(['我是守衛，投我出局，晚上就沒人保護大家了！', '我是守衛，每晚替你們擋刀的人就站在這裡！'])
            : fresh([`我真的是好人，請大家改投${pkRest()}！`, '投我出局只會少一個好人，請大家再想一下。', '我沒有身分可以證明自己，但我真的不是狼，別投錯了。', `請大家比一比我和${pkRest()}，誰從頭到尾都在認真找狼？`, '我知道現在講什麼都像狡辯，可是投錯了，今晚就換你們害怕。', '我不求大家相信我，只求大家投之前再想十秒鐘。', '我要是狼，早就把話說得更漂亮了。', '站在這裡我很不服氣，但我還是把話說清楚：我不是狼。', '請回想一下我說過的話，有哪一句是在害好人？', `票投給我，最高興的會是誰？答案就是${pkRest()}。`]); // 兩個人不講一樣的話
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

const pkRest = () => (S.pkList.length > 2 ? '其他人' : '另一位');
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
  const ais = S.ps.filter(p => !isHuman(p.id));
  if (ais.some(p => p.role === 'wolf')) say(`🎭 狼隊這局的策略：${S.planLog.map((x, i) => (i ? `第 ${x.day} 天改成「${WOLF_PLANS[x.plan].name}」` : `一開始「${WOLF_PLANS[x.plan].name}」`)).join('，')}。`, 'k', { key: true });
  say(`🎭 好人的打法：${ais.filter(p => !evil(p)).map(p => `${nm(p.id)} ${styleOf(p.id).name}`).join('、')}。`, 'k', { key: true });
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
    tags.push(`<em class="${evil(p) ? 'w' : 'g'}">${r.icon} ${r.name}</em>`);
  } else {
    if (p.id === ME) {
      const r = ROLES[p.role];
      tags.push(`<em class="${evil(p) ? 'w' : 'g'}">${r.icon} ${r.name}</em>`);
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

// 目標快選列：列出這個階段能選的人，單次點擊即選取，和點 3D 角色同步（three.js 綁 onclick）
function targetSelect() {
  const opts = S.ps.filter(pickable);
  if (!opts.length) return '';
  return `
      <div id="sel-target" class="target-picks" role="radiogroup" aria-label="選擇對象">
        ${opts.map(p => `<button type="button" class="tpick${S.sel === p.id ? ' on' : ''}" data-pick="${p.id}" role="radio" aria-checked="${S.sel === p.id}"><i class="dot" style="background:${(CHARS[p.id] || CHARS[0]).cloak}"></i><span>${p.name}</span></button>`).join('')}
      </div>`;
}

// 選獵物和密談分成兩頁，按鈕才不用捲動；wolfTab 記住哪一局哪一夜打開了密談，換一夜自動回到選獵物
let wolfTab = '';
const wolfNight = () => `${S.gameId}|${S.day}`;
const wolfTalkOn = () => wolfTab === wolfNight() && alive().some(p => p.role === 'wolf' && p.id !== ME);
const wolfTabs = () => (alive().some(p => p.role === 'wolf' && p.id !== ME) ? `<div class="pills wolf-tabs">${[['🩸 選獵物', false], ['🤫 狼隊密談', true]].map(([t, on]) =>
  `<button class="pill${on === wolfTalkOn() ? ' on' : ''}" data-wtab="${on ? 1 : 0}" aria-pressed="${on === wolfTalkOn()}">${t}</button>`).join('')}</div>` : '');

function wolfTalkPanel() {
  const o = S.order, mates = aiMates(), talker = wolfClaimer(), chat = wolfHumans().length > 1;
  const row = (label, k, opts) => `<div class="w-row"><b>${label}</b><div class="pills">${opts.map(([v, t]) =>
    `<button class="pill${o[k] === v ? ' on' : ''}" data-a="wolfOrder" data-t="${k}:${v}" aria-pressed="${o[k] === v}">${t}</button>`).join('')}</div></div>`;
  const orders = !mates.length ? '' : `
      ${talker ? `<p>${talker.id === ME ? '你' : nm(talker.id)}已經說自己是預言家，明天會繼續報查驗。</p>` : row('冒充預言家', 'fake', [...wolfHumans().map(i => [i, i === ME ? '我來' : nm(i)]), ...mates.map(p => [p.id, nm(p.id)]), ['none', '都不要']])}
      ${row('主推出局', 'push', alive().filter(good).map(p => [p.id, nm(p.id)]))}
      ${row('隊友被疑', 'mate', [['save', '力保他'], ['cut', '切割他']])}
      <p class="w-reply">${orderReplies().map(([by, t]) => `💬 ${nm(by)}：${t}。`).join('<br>') || '這些是交代隊友明天做的事，再點一次取消。'}</p>`;
  return `
      ${wolfTabs()}${orders}
      ${chat ? `<div class="free-chat"><input id="wolf-in" type="text" maxlength="100" enterkeyhint="send" autocomplete="off" aria-label="跟狼隊友說話" placeholder="只有狼隊友看得到…">${btn('wolfSay', '發送', false, 'alt')}</div>` : ''}`;
}

// 開局選項可收合：標題列一直顯示目前選了什麼；記住收起來的是哪幾組
const FOLDED = new Set();
try { JSON.parse(localStorage.getItem('ww-fold') || '[]').forEach(k => FOLDED.add(k)); } catch (e) {}
// force：有錯誤訊息之類一定要看到的內容時強制展開，不動記住的狀態
const fold = (key, title, now, body, force = false) => `<details class="grp" data-fold="${key}"${force ? ' data-force' : ''}${force || !FOLDED.has(key) ? ' open' : ''}><summary>${title}<span class="now">${now}</span></summary>${body}</details>`;

// 想玩的身分：單機、房主、連進來的玩家共用；多人時每個人只看得到自己選的
function prefBox() {
  if (NET.role === 'host' ? NET.allRandom : NET.role && NET.lobby && NET.lobby.allRandom) return '<p>🎲 房主設定：這個房間的身分全部隨機分配。</p>';
  const list = [
    ['random', '🎲 隨機身分'],
    ['wolf', '🐺 狼人'],
    ['seer', '🔮 預言家'],
    ['witch', '🧪 女巫'],
    ['hunter', '🏹 獵人'],
    ['knight', '⚔️ 騎士'],
    ['guard', '🪖 守衛'],
    ['mad', '🎭 共犯'],
    ['vil', '🛡️ 村民'],
  ].filter(([k]) => k === 'random' || MODES[S.mode].roles.includes(k));
  const cur = list.find(([k]) => k === S.rolePref) || list[0];
  return fold('pref', '體驗身分', cur[1], `${NET.role ? '<p>只有你看得到自己選的；和別人選到同一個時，隨機決定給誰。</p>' : ''}<div class="pills">${list.map(([k, lbl]) =>
    `<button class="pill${k === cur[0] ? ' on' : ''}" data-pref="${k}" aria-pressed="${k === cur[0]}">${lbl}</button>`).join('')}</div>`);
}

function panel() {
  const s = S.sel;
  const sn = s != null && S.ps ? P(s).name : '';

  if (S.phase === 'start' && NET.role === 'client') return netClientLobby();
  if (S.phase === 'start') {
    const modeOpts = Object.values(MODES).map(m =>
      `<button class="chip${S.mode === m.id ? ' on' : ''}" data-mode="${m.id}"><strong>${m.short}</strong><small>${m.summary}</small></button>`
    ).join('');
    const safeOpts = [['🗡️ 首夜就襲擊', !S.safeFirst && !S.noSave1], ['🕊️ 首夜不殺人', !!S.safeFirst], ['🩸 首夜襲擊，女巫不能救', !!S.noSave1]];

    return `
      <div class="phead"><span class="badge night">🌙 月下村莊</span><h2>準備入座</h2></div>
      <p>選擇角色配置與想玩的身分。夜晚依序：（守衛守護 →）狼人襲擊 → 預言家查驗 → 女巫用藥；白天發言推理、平票 PK 放逐。</p>
      ${fold('mode', '角色配置', MODES[S.mode].short, `<div class="chips">${modeOpts}</div>`)}
      ${ME < 0 ? '' : prefBox()}
      ${fold('safe', '首夜規則', safeOpts.find(o => o[1])[0], `<div class="pills">${safeOpts.map(([t, on], i) =>
        `<button class="pill${on ? ' on' : ''}" data-safe="${i}" aria-pressed="${on}">${t}</button>`).join('')}</div>`)}
      ${fold('name', '姓名', S.randName ? '🎲 每局隨機' : '📛 固定姓名', `<div class="pills">${[['📛 固定姓名', !S.randName], ['🎲 每局隨機', !!S.randName]].map(([t, on], i) =>
        `<button class="pill${on ? ' on' : ''}" data-rand="${i}" aria-pressed="${on}">${t}</button>`).join('')}</div>`)}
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
    const sugHint = S.wolfSuggest != null ? (S.wolfIdeas.length ? S.wolfIdeas.map(x => `💬 ${ideaLine(x)}<br>`).join('') : `建議目標：<b>${nm(S.wolfSuggest)}</b>。`) : '';
    if (wolfTalkOn()) return wolfTalkPanel();
    const multiHumanWolf = alive().filter(p => p.role === 'wolf' && isHuman(p.id)).length > 1 ? '任一位真人狼人按確認就定案。' : '';
    return `
      ${wolfTabs() || '<div class="phead"><span class="badge red">🐺 狼人睜眼</span><h2>選擇今晚的獵物</h2></div>'}
      <p>${sugHint}${s == null ? '點選今晚要襲擊的人。' : ''}${multiHumanWolf}${warnSelf}</p>
${targetSelect()}
      <div class="btns">${btn('kill', `🩸 確認襲擊${s != null ? ' ' + sn : ''}`, s == null, 'primary')}</div>`;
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
    const canSeeVictim = canUseSave();
    const selfBlocked = S.kill === ME && !canWitchSelfSave();
    const victimText = !canSeeVictim
      ? (S.pot.save ? '這局首夜不能用解藥，所以也不會知道今晚誰被襲擊。' : '解藥已用盡，無法得知今晚誰被襲擊。')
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
    if (evil(me())) {
      roleBtns.push(btn('fakeKill', `🎭 假裝驗出${sn || '他'}是狼`, s == null, 'alt'));
      roleBtns.push(btn('fakeGold', `🎭 假裝驗出${sn || '他'}是好人`, s == null, 'alt'));
    }

    return `
      <div class="phead"><span class="badge day">☀️ 第 ${S.day} 天 · 發言階段</span><h2>輪到你發言</h2></div>
      <p>點選下方對象（或 3D 角色）即可「懷疑」或「力保」他；也可直接打字發言，用 <b>@名字</b> 是對他說，他會回應你；只打名字是提到他。</p>
      ${targetSelect()}
      <div class="free-chat">
        <textarea id="chat-in" rows="1" enterkeyhint="send" aria-label="發言內容" maxlength="100" placeholder="例：@${atPool()[0]?.name} 你很可疑／我是女巫，我救過${atPool().at(-1)?.name}" autocomplete="off"></textarea>
        ${atBtn()}
        ${btn('customSpeak', '💬 發言', false, 'alt')}
      </div>
      ${atBar()}
      <div class="btns">
        ${roleBtns.join('')}
        ${btn('accuse', `👉 懷疑${sn ? '：' + sn : ''}`, s == null, 'alt')}
        ${btn('defend', `🤝 力保好人${sn ? '：' + sn : ''}`, s == null, 'alt')}
        ${btn('toVote', S.talk.queue.length > 1 ? '跳過發言' : '進入投票', false, 'primary')}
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
      <p>你與 ${S.pkList.filter(i => i !== ME).map(nm).join('、')} 平票！發表自辯演說說服大家改投${pkRest()}。</p>
      <div class="free-chat">
        <textarea id="chat-in" data-enter="pkCustom" rows="1" enterkeyhint="send" aria-label="發言內容" maxlength="100" placeholder="輸入 PK 自辯內容，打 @ 可點名…" autocomplete="off"></textarea>
        ${atBtn()}
        ${btn('pkCustom', '💬 送出辯論', false, 'primary')}
      </div>
      ${atBar()}
      <div class="btns">
        ${roleBtn}
        ${btn('pkDefend', `🛡️ 我是好人，請投${pkRest()}！`, false, 'alt')}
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
        <textarea id="chat-in" data-enter="lwSpeak" rows="1" enterkeyhint="send" aria-label="發言內容" maxlength="100" placeholder="輸入遺言，打 @ 可點名（如：@${atPool()[0]?.name} 很可疑）…" autocomplete="off"></textarea>
        ${atBtn()}
        ${btn('lwSpeak', '💬 留下遺言', false, 'primary')}
      </div>
      ${atBar()}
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
    const won = (S.winner === 'wolf') === evil(me());
    const r = ROLES[me().role];
    const wolves = S.ps.filter(p => p.role === 'wolf').map(p => nm(p.id)).join('、');
    const gods = S.ps.filter(p => !evil(p) && p.role !== 'vil')
      .map(p => `${ROLES[p.role].icon}${ROLES[p.role].name}：${nm(p.id)}`).join(' · ');
    const mads = S.ps.filter(p => p.role === 'mad').map(p => nm(p.id)).join('、');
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
        ${mads ? `<div class="recap-row"><span class="recap-k">🎭 共犯</span><span>${mads}</span></div>` : ''}
        <div class="recap-row"><span class="recap-k">✨ 神職</span><span>${gods}</span></div>
        ${fallen ? `<ul class="recap-list">${fallen}</ul>` : ''}
      </div>
      ${NET.role === 'client' ? prefBox() : ''}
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
  guard: 'guard', guardSkip: 'guard', kill: 'wolf', wolfOrder: 'wolf', wolfSay: 'wolf', check: 'seer', skip: 'seer', save: 'witch', poison: 'witch', pass: 'witch',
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
  start() { start(undefined, undefined, netHumans(), netPrefs()); },
  lobby() {
    S = { gameId: Date.now() + Math.random(), phase: 'start', mode: S.mode || 'classic8', rolePref: S.rolePref || 'random', safeFirst: !!S.safeFirst, noSave1: !!S.noSave1, randName: !!S.randName, logFilter: 'all' };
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
    if (S.order.push === S.kill) S.order.push = null; // 今晚就要殺他，明天不用推
    orderReplies().forEach(([by, t]) => say(`（狼隊密語）${nm(by)}：${t}。`, 's', { key: true, to: wolfHumans() }));
    say(`${nm(ME)} 決定今晚襲擊 ${nm(S.kill)}。`, 's', { key: true, to: alive().filter(p => p.role === 'wolf' && isHuman(p.id)).map(p => p.id) });
    toSeer();
  },
  wolfOrder(d) {
    const [k, raw] = String(d.t).split(':'), id = /^\d$/.test(raw) ? +raw : null, p = id != null && P(id);
    if (!aiMates().length) return;
    const ok = k === 'fake' ? !wolfClaimer() && (raw === 'none' || (p && p.alive && p.role === 'wolf'))
      : k === 'push' ? p && p.alive && good(p) : k === 'mate' && (raw === 'save' || raw === 'cut');
    if (!ok) return;
    const v = id != null ? id : raw;
    S.order[k] = S.order[k] === v ? null : v;
  },
  wolfSay(d) {
    const text = String(d.text || '').trim().slice(0, 100), to = wolfHumans();
    if (text && to.length > 1) say(`（狼隊密談）${nm(ME)}：${atTokens(text)}`, 's', { key: true, to }).chat = S.day;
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
  fakeKill() { if (evil(me())) playerSpeakFakeSeer(S.sel, true); },
  fakeGold() { if (evil(me())) playerSpeakFakeSeer(S.sel, false); },
  accuse() { if (S.sel != null) playerSpeakAccuse(S.sel); },
  defend() { if (S.sel != null) playerSpeakDefend(S.sel); },
  customSpeak(d) { if (typeof d.text === 'string' && d.text.trim()) playerSpeakCustom(d.text); },
  toVote() { finishPlayerSpeech(); },
  pkDefend() {
    speakLine(ME, `【PK 辯論】我真的是好人，請大家別投錯，改投${pkRest()}！`, '', false);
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
      if (['seer', 'witch', 'hunter', 'guard'].includes(r) || (r === 'knight' && !S.duelUsed)) {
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
    speakLine(ME, `【PK 辯論】${atTokens(text)}`, '', false);
    const read = analyzeFreeText(text);
    markSpeech(text, read);
    reactClaims(read.claims);
    replyToMentions(text, read.sentiments);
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
    speakLine(ME, `【遺言】${atTokens(text)}`, 'k', true);
    replyToMentions(text, analyzeFreeText(text).sentiments, true);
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
