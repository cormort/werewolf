// ── 多人連線：房主的瀏覽器跑遊戲引擎，其他人用 PeerJS（WebRTC）連進來 ──
// PeerJS 公用伺服器只負責牽線；房主只把「這個座位看得到的」狀態傳給各玩家，玩家只回傳操作。
// ponytail: 只有 STUN、沒有 TURN，嚴格的公司／公部門網路可能連不上；要更穩再加 TURN 伺服器
const NET = { role: null, peer: null, conn: null, conns: new Map(), code: '', modOnly: false, allRandom: false, busy: false, err: '', lobby: null, copied: false, copyTimer: null, qr: '' };
const ROOM_PREFIX = 'werewolf3d-room-';
const seatName = i => CHARS[i].name;
const roomLink = () => `${location.origin}${location.pathname}?room=${NET.code}`;

function loadLib(src, get) {
  if (get()) return Promise.resolve(get());
  return new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/' + src;
    s.onload = () => ok(get());
    s.onerror = () => no(new Error('load'));
    document.head.append(s);
  });
}
const loadPeer = () => loadLib('peerjs@1.5.4/dist/peerjs.min.js', () => window.Peer || (window.peerjs && window.peerjs.Peer));

// 邀請連結的 QR code，在本機產生；元件載不到就不顯示，連結和代碼照樣能用
async function makeQr() {
  if (NET.qr) return; // 斷線重連會再觸發一次
  const code = NET.code;
  try {
    const q = (await loadLib('qrcode-generator@1.4.4/qrcode.js', () => window.qrcode))(0, 'M');
    q.addData(roomLink());
    q.make();
    if (NET.code !== code) return;
    NET.qr = q.createSvgTag({ scalable: true, margin: 4 });
    render();
    const el = document.querySelector('.room-qr');
    if (el) el.scrollIntoView({ block: 'center' });
  } catch (e) {}
}

const genCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');

function netReset(msg) {
  const wasClient = NET.role === 'client';
  clearTimeout(NET.copyTimer);
  try { NET.peer && NET.peer.destroy(); } catch (e) {}
  Object.assign(NET, { role: null, peer: null, conn: null, code: wasClient ? NET.code : '', busy: false, err: msg || '', lobby: null, copied: false, copyTimer: null, qr: '' });
  NET.conns.clear();
  ME = 0;
  if (wasClient) {
    S = { gameId: Date.now() + Math.random(), phase: 'start', mode: 'classic8', rolePref: 'random', logFilter: 'all' };
    history.replaceState(null, '', location.pathname);
  }
  render();
}

// ── 房主 ──
async function netHost() {
  Object.assign(NET, { busy: true, err: '' });
  render();
  let Peer;
  try { Peer = await loadPeer(); } catch (e) { return netReset('載入連線元件失敗，請檢查網路'); }
  const open = left => {
    NET.code = genCode();
    const peer = new Peer(ROOM_PREFIX + NET.code);
    NET.peer = peer;
    peer.on('open', () => { // 斷線重連成功也會再觸發一次，順便清掉錯誤訊息
      Object.assign(NET, { busy: false, role: 'host', err: '' });
      ME = NET.modOnly ? -1 : 0;
      render();
      makeQr();
    });
    peer.on('connection', onConnect);
    peer.on('disconnected', () => { if (NET.peer === peer && !peer.destroyed) peer.reconnect(); });
    peer.on('error', e => {
      if (NET.peer !== peer) return;
      if (e.type === 'unavailable-id' && left > 0) { peer.destroy(); return open(left - 1); }
      if (NET.role === 'host') { NET.err = '連線伺服器出了問題，新玩家可能暫時加不進來'; render(); return; }
      netReset('建立房間失敗：' + e.type);
    });
  };
  open(3);
}

function freeSeat() {
  const n = MODES[S.mode].roles.length;
  const taken = new Set(NET.conns.values());
  if (!NET.modOnly) taken.add(0);
  return [1, 2, 3, 4, 5, 6, 7, 8, 0].find(s => s < n && !taken.has(s)) ?? null;
}

function onConnect(conn) {
  conn.on('open', () => {
    const seat = S.phase === 'start' ? freeSeat() : null;
    if (seat == null) {
      conn.send({ k: 'full', msg: S.phase === 'start' ? '房間已滿' : '遊戲進行中，請等房主回到大廳再加入' });
      setTimeout(() => conn.close(), 800);
      return;
    }
    conn.lastSeen = Date.now();
    NET.conns.set(conn, seat);
    render();
  });
  conn.on('data', m => onHostData(conn, m));
  conn.on('close', () => onLeave(conn));
  conn.on('error', () => onLeave(conn));
}

function onHostData(conn, m) {
  conn.lastSeen = Date.now();
  if (m && m.k === 'bye') return onLeave(conn);
  const seat = NET.conns.get(conn);
  if (m && m.k === 'pref') { conn.pref = String(m.v); return; }
  if (seat == null || !m || m.k !== 'act' || typeof m.a !== 'string' || m.a === 'start' || m.a === 'lobby') return;
  act(seat, m.a, {
    sel: Number.isInteger(m.sel) ? m.sel : null,
    t: m.t,
    text: typeof m.text === 'string' ? m.text.slice(0, 120) : '',
  });
  render();
}

function onLeave(conn) {
  const seat = NET.conns.get(conn);
  if (seat == null) return;
  NET.conns.delete(conn);
  if (S.ps && isHuman(seat)) {
    S.humans = S.humans.filter(h => h !== seat);
    if (S.phase !== 'end') {
      say(`${nm(seat)} 斷線了，改由電腦接手。`, 'd', { key: true });
      aiTakeOver(seat);
    }
  }
  render();
}

// 開局時的真人座位（單機回傳 null）
function netHumans() {
  if (NET.role !== 'host') return null;
  return [...(NET.modOnly ? [] : [0]), ...NET.conns.values()].sort((a, b) => a - b);
}

// 各座位想玩的身分；亂填的值發牌時配不到牌，等於隨機
function netPrefs() {
  if (NET.allRandom) return {};
  return Object.fromEntries([...(NET.modOnly ? [] : [[0, S.rolePref]]), ...[...NET.conns].map(([c, seat]) => [seat, c.pref])]);
}

// 只留這個座位看得到的資訊：別人的身分、預言家查驗、女巫藥水、狼刀、守衛、AI 內部計畫與未公開的票都拿掉
function viewFor(k) {
  const v = JSON.parse(JSON.stringify({ ...S, suspicion: null, rolePref: null, sel: null, hook: {}, knightWarn: null, seerPlan: {}, plan: null, styles: [], planLog: [], shifted: {}, marks: {} }));
  if (!v.ps) return v;
  const mine = S.ps[k], end = S.phase === 'end';
  v.ps.forEach(p => {
    if (!(end || p.id === k || (mine.role === 'wolf' && p.role === 'wolf'))) p.role = 'unknown';
    if (!end && ['wolf', 'poison', 'both'].includes(p.deathCause)) p.deathCause = 'night';
  });
  if (!end) {
    if (mine.role !== 'seer') v.checks = {};
    if (mine.role !== 'witch') Object.assign(v, { pot: { save: 0, poison: 0 }, savedTarget: {}, poisonT: null });
    if (!(mine.alive && (mine.role === 'wolf' || (mine.role === 'witch' && canUseSave())))) v.kill = null;
    if (mine.role !== 'guard') Object.assign(v, { guardT: null, lastGuard: null, guardHistory: {} });
    if (!(mine.alive && mine.role === 'wolf')) Object.assign(v, { wolfSuggest: null, wolfIdeas: [], order: {} });
    v.doubleSaveDays = {};
  }
  v.votes = k in S.votes ? { [k]: S.votes[k] } : {};
  v.log = v.log.filter(e => sees(e, k));
  return v;
}

function netSync() {
  if (NET.role !== 'host') return;
  const lobby = { code: NET.code, mode: S.mode, safeFirst: !!S.safeFirst, noSave1: !!S.noSave1, randName: !!S.randName, modOnly: NET.modOnly, allRandom: NET.allRandom, seats: netHumans() };
  NET.conns.forEach((seat, conn) => {
    if (!conn.open) return;
    const msg = { k: 'state', seat, S: viewFor(seat), lobby };
    const sig = JSON.stringify(msg);
    if (conn._lastSync === sig) return;
    conn._lastSync = sig;
    conn.send(msg);
  });
}

// ── 玩家 ──
async function netJoin(code) {
  Object.assign(NET, { busy: true, err: '', code });
  render();
  let Peer;
  try { Peer = await loadPeer(); } catch (e) { return netReset('載入連線元件失敗，請檢查網路'); }
  const peer = new Peer();
  NET.peer = peer;
  // 直連打不通時 PeerJS 不會報錯，會一直停在「連線中」
  setTimeout(() => { if (NET.peer === peer && NET.busy) netReset('連不上房主的裝置。請重新整理再試，或換個網路（例如手機熱點）'); }, 20000);
  peer.on('open', () => {
    const conn = peer.connect(ROOM_PREFIX + code, { reliable: true });
    NET.conn = conn;
    conn.on('open', () => {
      Object.assign(NET, { busy: false, role: 'client', lastSeen: Date.now() });
      history.replaceState(null, '', `${location.pathname}?room=${code}`);
      conn.send({ k: 'pref', v: S.rolePref });
    });
    conn.on('data', onClientData);
    conn.on('close', () => { if (NET.conn === conn) netReset(NET.err || '與房主的連線中斷了'); });
  });
  peer.on('error', e => {
    if (NET.peer !== peer) return;
    netReset(e.type === 'peer-unavailable' ? `找不到房間 ${code}，請確認代碼` : '連線失敗：' + e.type);
  });
}

// 房主傳來的狀態：名字只收本機名字庫裡有的，避免把對方給的字串直接塞進畫面
function onClientData(m) {
  NET.lastSeen = Date.now();
  if (!m || typeof m !== 'object') return;
  if (m.k === 'bye') return netReset('房主關閉了房間');
  if (m.k === 'full') { NET.err = String(m.msg || '無法加入'); return; }
  if (m.k !== 'state' || !m.S || !Number.isInteger(m.seat) || !CHARS[m.seat] || !MODES[m.S.mode]) return;
  if (m.S.ps && (!Array.isArray(m.S.ps) || m.S.ps.length > CHARS.length)) return;
  const fresh = m.S.gameId !== S.gameId || m.S.phase !== S.phase;
  const keep = { sel: fresh ? null : S.sel, logFilter: S.logFilter || 'all', rolePref: S.rolePref };
  ME = m.seat;
  NET.lobby = m.lobby || {};
  S = Object.assign(m.S, keep);
  S.day = Number(S.day) || 0;
  (S.ps || []).forEach((p, i) => { p.id = i; p.name = namesOf(i).includes(p.name) ? p.name : CHARS[i].name; p.title = CHARS[i].title; });
  if (S.sel != null && !(S.ps && S.ps[S.sel] && pickable(S.ps[S.sel]))) S.sel = null;
  render();
}

function fallbackCopy(text, onOk) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (ok && onOk) onOk();
  } catch (e) {}
}

// ── 按鈕分派：連線操作在本機處理；遊戲操作單機直接跑、玩家送給房主 ──
const NET_ACT = {
  netHost() { netHost(); },
  netJoin() {
    const v = ((document.getElementById('room-in') || {}).value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (v.length === 4) netJoin(v);
    else { NET.err = '房間代碼是 4 個英數字'; render(); }
  },
  netMod() {
    if (NET.modOnly && [...NET.conns.values()].includes(0)) return;
    NET.modOnly = !NET.modOnly;
    ME = NET.modOnly ? -1 : 0;
    render();
  },
  netRandom() { NET.allRandom = !NET.allRandom; render(); },
  netCopy() {
    const url = roomLink();
    const done = () => {
      NET.copied = true;
      render();
      clearTimeout(NET.copyTimer);
      NET.copyTimer = setTimeout(() => { if (NET.copied) { NET.copied = false; render(); } }, 2200);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(done, () => fallbackCopy(url, done));
    } else {
      fallbackCopy(url, done);
    }
  },
  netClose() {
    const peer = NET.peer;
    NET.conns.forEach((_, conn) => { if (conn.open) conn.send({ k: 'bye' }); });
    NET.peer = null; // 晚半秒再斷線，讓「房主關閉了房間」送得到
    netReset('');
    setTimeout(() => peer && peer.destroy(), 500);
  },
  netLeave() { netReset(''); },
};

function doAct(a, d = {}) {
  if (Object.hasOwn(NET_ACT, a)) return NET_ACT[a](d);
  if (NET.role === 'client') {
    if (a !== 'start' && a !== 'lobby' && NET.conn && NET.conn.open) {
      NET.conn.send({ k: 'act', a, sel: S.sel, t: d.t ?? null, text: d.text || '' });
    }
    return;
  }
  act(ME, a, d);
  render();
}

// ── 大廳畫面 ──
function netLobbyBox() {
  const err = NET.err ? `<p class="net-err">${esc(NET.err)}</p>` : '';
  if (NET.role === 'host') {
    const seats = [...NET.conns.values()].sort((a, b) => a - b);
    const who = [NET.modOnly ? '' : '阿遠（你，房主）', ...seats.map(s => `${seatName(s)}（玩家）`)].filter(Boolean);
    return fold('net', '多人連線 · 房間代碼', `<b class="room-code">${NET.code}</b>`, `
        ${NET.qr ? `<div class="room-qr"><div role="img" aria-label="加入房間的 QR code">${NET.qr}</div><p>用手機相機掃一下就能加入</p></div>` : ''}
        <p>邀請連結：<span class="room-link">${roomLink()}</span><br>入座：${who.join('、') || '（還沒有人）'}。空位由電腦補上。${NET.modOnly ? '<br>🎙️ 你只當主持人：不上座、看得到所有身分與夜晚行動。' : ''}</p>
        <div class="btns">
          ${btn('netCopy', NET.copied ? '✅ 已複製' : '📋 複製邀請連結', false, 'alt')}
          ${btn('netMod', `🎙️ 只當主持人：${NET.modOnly ? '開' : '關'}`, NET.modOnly && seats.includes(0), 'alt')}
          ${btn('netRandom', `🎲 全部隨機分配身分：${NET.allRandom ? '開' : '關'}`, false, 'alt')}
          ${btn('netClose', '關閉房間', false, 'alt')}
        </div>${err}`, !!NET.err);
  }
  if (NET.busy) return `<div class="grp"><label>多人連線</label><p>連線中…</p></div>`;
  return fold('net', '多人連線', '和朋友一起玩', `
        <p>空位由電腦補上。</p>
        <div class="free-chat">
          <input id="room-in" type="text" maxlength="4" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="輸入 4 碼房間代碼" autocomplete="off" value="${NET.code}">
          ${btn('netJoin', '🚪 加入房間', false, 'alt')}
          ${btn('netHost', '🌐 建立房間', false, 'alt')}
        </div>${err}`, !!(NET.err || NET.code));
}

function netClientLobby() {
  const L = NET.lobby || {};
  const seats = (L.seats || []).filter(Number.isInteger).filter(i => CHARS[i]);
  return `
      <div class="phead"><span class="badge night">🌐 房間 ${NET.code}</span><h2>已加入，等待房主開始</h2></div>
      <p>你的座位：<b>${seatName(ME)}</b>（${CHARS[ME].title}）。角色配置：${MODES[L.mode] ? MODES[L.mode].short : ''}${L.safeFirst ? '，首夜不殺人' : ''}${L.randName ? '，姓名每局隨機抽' : ''}${L.noSave1 ? '，首夜女巫不能用解藥' : ''}${L.modOnly ? '，房主擔任主持人' : ''}。<br>玩家：${seats.map(seatName).join('、')}。空位由電腦補上。</p>
      ${prefBox()}
      <div class="btns">${btn('netLeave', '離開房間', false, 'alt')}</div>`;
}

// 斷線偵測：關分頁時 WebRTC 不一定會通知對方，所以離開時主動說再見，平常每 5 秒互相打招呼；
// 75 秒沒消息就當斷線（背景分頁的計時器可能被瀏覽器放慢到一分鐘一次，不能設太短）
addEventListener('pagehide', () => {
  if (NET.role === 'client' && NET.conn && NET.conn.open) NET.conn.send({ k: 'bye' });
  if (NET.role === 'host') NET.conns.forEach((_, conn) => { if (conn.open) conn.send({ k: 'bye' }); });
});
setInterval(() => {
  const now = Date.now();
  if (NET.role === 'host') {
    NET.conns.forEach((_, conn) => {
      if (now - conn.lastSeen > 75000) { try { conn.close(); } catch (e) {} onLeave(conn); }
      else if (conn.open) conn.send({ k: 'ping' });
    });
  }
  if (NET.role === 'client' && NET.conn) {
    if (now - NET.lastSeen > 75000) netReset('與房主的連線中斷了');
    else if (NET.conn.open) NET.conn.send({ k: 'ping' });
  }
}, 5000);

// 從邀請連結（?room=XXXX）打開就自動加入；等畫面初始化完再連
{
  const c = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length === 4) setTimeout(() => netJoin(c), 0);
}
