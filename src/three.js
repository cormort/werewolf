// ── 3D 場景與動畫控制（three.js + Blender 匯出 models/village.json）──
const stage = document.getElementById('stage');
const cv = document.getElementById('cv');
const loadEl = document.getElementById('load');

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(44, 1, 0.1, 220);
const DEFAULT_CAM = new THREE.Vector3(0.75, 5.45, 8.55);
const DEFAULT_TGT = new THREE.Vector3(0, 0.92, 0);
cam.position.copy(DEFAULT_CAM);

let ren = null;
try {
  ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  ren.setPixelRatio(Math.min(devicePixelRatio, 2));
  ren.shadowMap.enabled = true;
  ren.shadowMap.type = THREE.PCFSoftShadowMap;
  ren.toneMapping = THREE.ACESFilmicToneMapping;
  ren.toneMappingExposure = 1.08;
} catch (e) {
  loadEl.textContent = '此裝置不支援 WebGL，仍可使用名牌遊玩。';
}

const ctl = new OrbitControls(cam, cv);
Object.assign(ctl, {
  enablePan: false,
  minDistance: 4.8,
  maxDistance: 14.5,
  minPolarAngle: 0.35,
  maxPolarAngle: 1.32,
  enableDamping: true,
  dampingFactor: 0.08,
});
ctl.target.copy(DEFAULT_TGT);

// 燈光與天空元素
const hemi = new THREE.HemisphereLight(0x8899ff, 0x1e1624, 0.8);
const sun = new THREE.DirectionalLight(0x9fb4ff, 1.4);
sun.position.set(-8, 13, -7);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 });
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0005;

const candle = new THREE.PointLight(0xff8e36, 9, 11, 1.5);
candle.position.set(0, 1.55, 0);

const speakLight = new THREE.PointLight(0xffd480, 0, 5.5, 1.6);
speakLight.position.set(0, 2.8, 0);

scene.background = new THREE.Color(0x0b1024);
scene.fog = new THREE.Fog(0x0b1024, 14, 46);

// 草地與中央石板圓環
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(65, 48),
  new THREE.MeshStandardMaterial({ color: 0x2c3f26, roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;

const plaza = new THREE.Mesh(
  new THREE.CircleGeometry(4.3, 40),
  new THREE.MeshStandardMaterial({ color: 0x3a3b42, roughness: 0.92 })
);
plaza.rotation.x = -Math.PI / 2;
plaza.position.y = 0.008;
plaza.receiveShadow = true;

const plazaRim = new THREE.Mesh(
  new THREE.RingGeometry(4.15, 4.45, 40),
  new THREE.MeshStandardMaterial({ color: 0x262830, roughness: 0.95 })
);
plazaRim.rotation.x = -Math.PI / 2;
plazaRim.position.y = 0.012;

// 月亮／太陽與光暈
const orb = new THREE.Mesh(
  new THREE.SphereGeometry(2.5, 24, 16),
  new THREE.MeshBasicMaterial({ color: 0xf6eed6, fog: false })
);
orb.position.set(-15, 17, -32);

const orbHalo = new THREE.Mesh(
  new THREE.SphereGeometry(3.8, 24, 16),
  new THREE.MeshBasicMaterial({ color: 0xd7e4ff, fog: false, transparent: true, opacity: 0.16, depthWrite: false })
);
orbHalo.position.copy(orb.position);

// 星空
const starPos = [];
for (let i = 0; i < 800; i++) {
  const a = Math.random() * Math.PI * 2;
  const b = Math.random() * 1.25 + 0.05;
  const r = 95;
  starPos.push(r * Math.cos(b) * Math.sin(a), r * Math.sin(b) + 2, r * Math.cos(b) * Math.cos(a));
}
const stars = new THREE.Points(
  new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3)),
  new THREE.PointsMaterial({ size: 0.42, color: 0xffffff, fog: false, transparent: true, opacity: 1 })
);

// 漂浮螢火蟲／燭火星火粒子
const FF_COUNT = 55;
const ffBase = [];
const ffPos = new Float32Array(FF_COUNT * 3);
for (let i = 0; i < FF_COUNT; i++) {
  const ang = Math.random() * Math.PI * 2;
  const rad = 2.6 + Math.random() * 9.5;
  const y = 0.5 + Math.random() * 2.8;
  ffBase.push({ ang, rad, y, spd: 0.25 + Math.random() * 0.45, ph: Math.random() * 6.28 });
  ffPos[i * 3] = rad * Math.sin(ang);
  ffPos[i * 3 + 1] = y;
  ffPos[i * 3 + 2] = rad * Math.cos(ang);
}
const ffGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
const fireflies = new THREE.Points(
  ffGeo,
  new THREE.PointsMaterial({ size: 0.14, color: 0xffd275, transparent: true, opacity: 0.85, depthWrite: false })
);

scene.add(hemi, sun, candle, speakLight, ground, plaza, plazaRim, orb, orbHalo, stars, fireflies);

// 四種光影氛圍（夜／日／黃昏投票／結局）
const LOOK = {
  night: { bg: 0x0e1633, hemi: 0.95, sun: 1.65, sunC: 0x9cb4ff, candle: 9.5, star: 1.0, ff: 0.85, orb: 0xf4ecd6, halo: 0x9cb8ff, haloOp: 0.16, sunPos: [-10, 14, -8] },
  day:   { bg: 0x86bee8, hemi: 1.55, sun: 2.60, sunC: 0xffe8c2, candle: 0.4, star: 0.0, ff: 0.0,  orb: 0xffdc78, halo: 0xffe4a0, haloOp: 0.24, sunPos: [10, 18, 6] },
  vote:  { bg: 0x2b1d36, hemi: 1.15, sun: 2.15, sunC: 0xff9a5a, candle: 5.8, star: 0.35, ff: 0.45, orb: 0xff7e4a, halo: 0xff8a55, haloOp: 0.22, sunPos: [-12, 8, -4] },
};

const lanternLights = [];
let gltfCache = null;
let seatGroup = new THREE.Group();
scene.add(seatGroup);
let P3 = [];
let POS = [];
let seatRoots = [];
let seatDisposables = [];
let currentSeatCount = 0;
let hoveredPid = null;
let speakingPid = null;
let speakingUntil = 0;
let fastPace = false;
// 省電：平時 30 幀；操作視角與其後 1 秒（等慣性停下）、鏡頭滑動時 60 幀
let smoothUntil = 0, lastFrame = 0;
const smooth = () => { smoothUntil = performance.now() + 1000; };
let camResetting = false;
let camMode = 'overview'; // 'overview' | 'fp'
let fpYaw = 0;
let fpPitch = -0.13;
let fpTargetYaw = 0;
let fpTargetPitch = -0.13;
let fpFov = 68;
let fpLastSeat = -1;
let fpDragging = false;
let fpPointerId = null;
let fpLastPos = null;
let fpLastDragAt = -99;
const OVERVIEW_FOV = 44;
const FP_DEFAULT_FOV = 68;
const FP_DEFAULT_PITCH = -0.13;
const fpEyePos = new THREE.Vector3();
const fpLookPos = new THREE.Vector3();

const angleDiff = (a, b) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
const fpSeatId = () => (ME >= 0 && POS[ME] ? ME : 0);
const fpBaseYawFor = seat => (POS[seat] ? Math.atan2(POS[seat].x, POS[seat].z) : 0);

function updateViewUI() {
  const btn = document.getElementById('btn-view');
  const isFp = camMode === 'fp';
  if (btn) {
    btn.textContent = isFp ? '👁️ 第一人稱：開' : '👁️ 第一人稱';
    btn.setAttribute('aria-pressed', String(isFp));
    btn.classList.toggle('active', isFp);
  }
  const tip = document.getElementById('stage-tip');
  if (tip) {
    tip.textContent = isFp
      ? '第一人稱視角：拖曳環顧四周、滾輪調視野、點角色選目標；按 V 切回俯瞰。'
      : '拖曳旋轉視角、滾輪縮放；按 V 切換第一人稱；點選 3D 角色或名牌選擇目標。';
  }
}

function setCamMode(mode, save = true) {
  const next = mode === 'fp' ? 'fp' : 'overview';
  camMode = next;
  smooth();
  ctl.enabled = next === 'overview';
  fpDragging = false;
  fpPointerId = null;
  fpLastPos = null;
  if (next === 'fp') {
    camResetting = false;
    fpLastSeat = fpSeatId();
    const base = fpBaseYawFor(fpLastSeat);
    fpYaw = fpTargetYaw = base;
    fpPitch = fpTargetPitch = FP_DEFAULT_PITCH;
    fpFov = FP_DEFAULT_FOV;
    fpLastDragAt = -99;
  } else {
    camResetting = true;
  }
  if (save) {
    try { localStorage.setItem('ww-cam', camMode); } catch (e) {}
  }
  updateViewUI();
}

let seed = 11;
const rnd2 = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function recolor(obj, matName, hex, bag) {
  obj.traverse(m => {
    if (m.isMesh && m.material && m.material.name === matName) {
      m.material = m.material.clone();
      m.material.color.set(hex);
      if (bag) bag.push(m.material);
    }
  });
}

function libClone(name) {
  const src = gltfCache.scene.getObjectByName(name);
  if (!src) return null;
  const o = src.clone(true);
  o.traverse(m => {
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return o;
}

function computePositions(n) {
  const rad = n >= 9 ? 2.48 : 2.30;
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return new THREE.Vector3(rad * Math.sin(a), 0, rad * Math.cos(a));
  });
}

function rebuildSeats(n) {
  if (!gltfCache) { // 3D 模型還沒好或載入失敗：仍讓名牌依圓桌位置排好，2D 也能玩
    if (POS.length !== n) POS = computePositions(n);
    return;
  }
  if (currentSeatCount === n) return;
  currentSeatCount = n;
  // 清理舊座位並釋放克隆材質／光環幾何體，避免切換板子累積 GPU 記憶體
  while (seatGroup.children.length) seatGroup.remove(seatGroup.children[0]);
  seatDisposables.forEach(d => { try { d.dispose(); } catch (e) {} });
  seatDisposables = [];
  P3 = [];
  seatRoots = [];
  POS = computePositions(n);

  POS.forEach((p, i) => {
    const ch = CHARS[i] || CHARS[0];
    const root = new THREE.Group();
    const fig = new THREE.Group();
    root.position.copy(p);
    root.lookAt(0, 0, 0);

    const vil = libClone('Villager');
    recolor(vil, 'Cloak', ch.cloak, seatDisposables);
    recolor(vil, 'Trim', ch.trim, seatDisposables);
    recolor(vil, 'Skin', ch.skin, seatDisposables);

    const hp = vil.getObjectByName('HeadPivot');
    const headParts = [vil.getObjectByName('VHead')].filter(Boolean);

    // 髮型
    const hairMesh = libClone(ch.hair);
    if (hairMesh) {
      recolor(hairMesh, 'Hair', ch.hairColor, seatDisposables);
      recolor(hairMesh, 'Trim', ch.trim, seatDisposables);
      hairMesh.position.y -= 1.12;
      hp.add(hairMesh);
      headParts.push(hairMesh);
    }

    // 配件
    (ch.acc || []).forEach(accName => {
      const aObj = libClone(accName);
      if (!aObj) return;
      recolor(aObj, 'Hat', ch.hatColor, seatDisposables);
      recolor(aObj, 'Scarf', ch.scarfColor, seatDisposables);
      recolor(aObj, 'HatBand', ch.trim, seatDisposables);
      aObj.position.y -= 1.12;
      hp.add(aObj);
      headParts.push(aObj);
    });

    // 狼頭
    const wolf = libClone('WolfHead');
    if (wolf) {
      wolf.position.y -= 1.12;
      wolf.visible = false;
      hp.add(wolf);
    }

    fig.add(vil);

    // 動作混合器
    const mixer = new THREE.AnimationMixer(vil);
    const A = {};
    gltfCache.animations.forEach(clip => {
      A[clip.name] = mixer.clipAction(clip);
    });
    if (A.Vote) { A.Vote.setLoop(THREE.LoopOnce); A.Vote.clampWhenFinished = false; }
    if (A.Howl) { A.Howl.setLoop(THREE.LoopOnce); A.Howl.clampWhenFinished = false; }
    if (A.Die) { A.Die.setLoop(THREE.LoopOnce); A.Die.clampWhenFinished = true; }
    if (A.Idle) { A.Idle.play(); A.Idle.time = Math.random() * 2; }

    // 背後木凳
    const chair = libClone('Chair');
    if (chair) {
      chair.position.set(0, 0, -0.58);
      root.add(chair);
    }

    // 墓碑（初始埋於地下）
    const grave = libClone('Grave');
    if (grave) {
      grave.position.y = -1.35;
      grave.rotation.y = Math.PI;
      root.add(grave);
    }

    // 腳下選取光環
    const ringGeo = new THREE.RingGeometry(0.48, 0.65, 36);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf0c46a, transparent: true, opacity: 0, side: THREE.DoubleSide });
    seatDisposables.push(ringGeo, ringMat);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.032;

    root.add(fig, ring);
    root.traverse(o => { o.userData.pid = i; });
    seatGroup.add(root);
    seatRoots.push(root);

    P3[i] = { root, fig, vil, head: headParts, wolf, grave, ring, mixer, A, alive: true, deadAt: 0 };
  });
}

// 載入模型並布置靜態村莊場景
new GLTFLoader().load(
  'models/village.json',
  g => {
    gltfCache = g;
    const table = libClone('Table');
    if (table) scene.add(table);

    // 外圍中世紀小屋
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * Math.PI * 2 + 0.28;
      const r = 13.5 + (k % 3) * 2.4;
      const h = libClone('House');
      if (h) {
        h.position.set(r * Math.sin(a), 0, r * Math.cos(a));
        h.lookAt(0, 0, 0);
        h.scale.setScalar(1.0 + ((k * 7) % 3) * 0.14);
        scene.add(h);
      }
    }

    // 村莊路燈（4 盞圍繞石板廣場）
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const r = 5.6;
      const lp = libClone('Lantern');
      if (lp) {
        lp.position.set(r * Math.sin(a), 0, r * Math.cos(a));
        lp.lookAt(0, 0, 0);
        scene.add(lp);
        const pt = new THREE.PointLight(0xffa94d, 3.2, 7.5, 1.8);
        pt.position.set((r - 0.35) * Math.sin(a), 2.38, (r - 0.35) * Math.cos(a));
        scene.add(pt);
        lanternLights.push(pt);
      }
    }

    // 外圍松樹林
    for (let k = 0; k < 50; k++) {
      const a = rnd2() * Math.PI * 2;
      const r = 8.8 + rnd2() * 25;
      const t = libClone('Tree');
      if (t) {
        t.position.set(r * Math.sin(a), 0, r * Math.cos(a));
        t.scale.setScalar(0.82 + rnd2() * 0.85);
        t.rotation.y = rnd2() * 6.28;
        scene.add(t);
      }
    }

    const initCount = S.ps ? S.ps.length : MODES[S.mode || 'classic8'].roles.length;
    rebuildSeats(initCount);
    if (camMode === 'fp') {
      fpLastSeat = -1;
      const seat = fpSeatId();
      if (POS[seat]) {
        const base = fpBaseYawFor(seat);
        fpYaw = fpTargetYaw = base;
        fpPitch = fpTargetPitch = FP_DEFAULT_PITCH;
        fpLastSeat = seat;
        cam.position.set(POS[seat].x * 1.02, 1.68, POS[seat].z * 1.02);
        cam.fov = fpFov;
        cam.updateProjectionMatrix();
      }
    }
    seen = S.log ? S.log.length : 0;
    lastPhase = S.phase;
    loadEl.remove();
  },
  x => {
    if (x.loaded) loadEl.textContent = `載入 3D 村莊模型… ${Math.round(x.loaded / 1024)} KB`;
  },
  () => {
    loadEl.textContent = '3D 模型載入失敗，仍可使用名牌遊玩。';
    loadEl.classList.add('load-err');
  }
);

// ── 動畫與事件排程（完整定時器清理，防止重開局殘留）──
const pendingTimers = new Set();
function schedule(ms, fn) {
  const id = setTimeout(() => {
    pendingTimers.delete(id);
    fn();
  }, ms);
  pendingTimers.add(id);
  return id;
}
function clearScheduled() {
  pendingTimers.forEach(id => clearTimeout(id));
  pendingTimers.clear();
  clearBubbles();
  ttsStop();
  talkEnd = 0;
}
let talkEnd = 0;  // 上一批旁白預計念完的時間，下一批接在後面
function getTalkWaitMs() {
  return ttsOn() ? Math.max(0, talkEnd - performance.now()) : 0;
}

const want = { mood: 'night' };
let seen = 0;
let seenGame = null;
let lastPhase = '';

function playAnim(i, name, holdMs = 0) {
  const o = P3[i];
  const a = o?.A?.[name];
  if (!a) return;
  a.reset().setEffectiveWeight(1).fadeIn(0.14).play();
  if (holdMs > 0) {
    schedule(holdMs, () => a.fadeOut(0.3));
  } else if (name === 'Vote' || name === 'Howl') {
    const durMs = Math.max(800, (a.getClip().duration * 1000) - 180);
    schedule(durMs, () => a.fadeOut(0.28));
  }
}

function resetAllCharacters() {
  P3.forEach(o => {
    o.mixer.stopAllAction();
    o.vil.rotation.set(0, 0, 0);
    o.vil.position.set(0, 0, 0);
    o.fig.position.y = 0;
    if (o.grave) o.grave.position.y = -1.35;
    o.alive = true;
    o.deadAt = 0;
    if (o.A.Idle) o.A.Idle.reset().play();
  });
}

// ── 3D 頭頂對話氣泡（同座位原地更新，避免串流重建 DOM 閃爍）──
const activeBubbles = new Map();
function cancelBubbleTimers(rec) {
  if (!rec) return;
  if (rec.hideId) { clearTimeout(rec.hideId); pendingTimers.delete(rec.hideId); rec.hideId = null; }
  if (rec.fadeId) { clearTimeout(rec.fadeId); pendingTimers.delete(rec.fadeId); rec.fadeId = null; }
}
function clearBubbles() {
  activeBubbles.forEach(cancelBubbleTimers);
  const wrap = document.getElementById('bubbles');
  if (wrap) wrap.innerHTML = '';
  activeBubbles.clear();
  speakingPid = null;
}

function showBubble(pid, text, durationMs = 2400) {
  const wrap = document.getElementById('bubbles');
  if (!wrap || pid == null || !POS[pid]) return;
  const shortText = text.length > 44 ? text.slice(0, 43) + '…' : text;
  let rec = activeBubbles.get(pid);

  if (rec) {
    cancelBubbleTimers(rec);
    rec.el.classList.remove('fade');
    rec.el.innerHTML = pn(esc(shortText));
  } else {
    // 限制同時最多顯示 2 個氣泡，避免畫面擁擠重疊
    while (activeBubbles.size >= 2) {
      const oldestKey = activeBubbles.keys().next().value;
      const oldRec = activeBubbles.get(oldestKey);
      cancelBubbleTimers(oldRec);
      if (oldRec && oldRec.el) oldRec.el.remove();
      activeBubbles.delete(oldestKey);
    }
    const el = document.createElement('div');
    el.className = 'bubble';
    el.innerHTML = pn(esc(shortText));
    wrap.append(el);
    rec = { el, hideId: null, fadeId: null };
    activeBubbles.set(pid, rec);
  }

  speakingPid = pid;
  speakingUntil = clock.elapsedTime + durationMs / 1000;

  rec.hideId = schedule(durationMs, () => {
    if (activeBubbles.get(pid) === rec) {
      rec.el.classList.add('fade');
      rec.fadeId = schedule(260, () => {
        rec.el.remove();
        if (activeBubbles.get(pid) === rec) activeBubbles.delete(pid);
      });
    }
  });
}

function sync3d() {
  const targetCount = S.ps ? S.ps.length : MODES[S.mode || 'classic8'].roles.length;
  rebuildSeats(targetCount);

  if (S.phase === 'vote' || S.phase === 'pk' || S.phase === 'pkSpeak') want.mood = 'vote';
  else if (S.phase === 'speak' || S.phase === 'hunter' || S.phase === 'lastWords') want.mood = 'day';
  else if (S.phase === 'end') want.mood = S.winner === 'good' ? 'day' : 'night';
  else want.mood = 'night';

  setMusicMood(S.phase === 'end' ? 'end' : want.mood);
  handleEvents();
}

function handleEvents() {
  if (!S.log) {
    clearScheduled();
    seen = 0;
    lastPhase = S.phase;
    resetAllCharacters();
    return;
  }
  if (S.log.length < seen || S.gameId !== seenGame) {
    clearScheduled();
    seen = 0;
    seenGame = S.gameId;
    resetAllCharacters();
  }

  let delay = ttsOn() ? Math.max(0, talkEnd - performance.now()) : 0;
  const stepMs = fastPace ? 460 : 980;
  // 旁白：念出公開事件，並讓後面的事件等它念完
  const narrate = text => { text = txt(text); schedule(delay, () => ttsSay(text)); delay += ttsMs(text); };
  const bubbleMs = fastPace ? 1900 : 3200;

  for (; seen < S.log.length; seen++) {
    const entry = S.log[seen];
    const t = entry.t;
    if (!sees(entry) || entry.chat) continue; // 狼隊打字私聊不能觸發音效或旁白，會被旁邊的人聽到
    if (entry.speaker != null && entry.bubble) {
      const pid = entry.speaker;
      const pitch = (CHARS[pid] && CHARS[pid].pitch) || 1;
      schedule(delay, () => {
        playAnim(pid, 'Talk', fastPace ? 950 : 1550);
        showBubble(pid, txt(entry.bubble), bubbleMs);
        sfx('talk', pitch);
      });
      delay += stepMs;
    } else if (entry.votes) {
      schedule(delay, () => {
        sfx('drum');
        Object.values(entry.votes).flat().forEach(voterId => playAnim(voterId, 'Vote'));
      });
      delay += 420;
    } else if (t.includes('天黑請閉眼')) {
      schedule(delay, () => sfx('owl'));
      schedule(delay + 950, () => sfx('howl'));
      delay += 650;
      narrate(t);
    } else if (t.includes('天亮了')) {
      schedule(delay, () => sfx('dawn'));
      delay += 450;
      narrate(t);
    } else if (t.includes('查驗結果')) {
      schedule(delay, () => sfx('seer'));
    } else if (t.includes('解藥') || t.includes('毒藥')) {
      schedule(delay, () => sfx('potion'));
    } else if (t.includes('開槍帶走')) {
      schedule(delay, () => sfx('gunshot'));
      delay += 520;
      narrate(t);
    } else if (t.includes('進入平票 PK')) {
      schedule(delay, () => sfx('pk'));
      delay += 480;
      narrate(t);
    } else if (entry.c === 'x' && /倒下了|放逐|決鬥/.test(t)) {
      schedule(delay, () => sfx('bell'));
      delay += 460;
      narrate(t);
    } else if (t.includes('陣營勝利')) {
      schedule(delay, () => sfx(S.winner === 'wolf' ? 'wolf' : 'good'));
      narrate(t);
    } else if (/平安夜|無人放逐|不開槍/.test(t)) {
      narrate(t);
    }
  }
  talkEnd = performance.now() + delay;

  if (S.phase === lastPhase) return;
  lastPhase = S.phase;
  if (S.phase === 'wolf' && me().role === 'wolf') {
    S.ps.forEach((p, i) => { if (p.alive && p.role === 'wolf') playAnim(i, 'Howl'); });
  }
  if (S.phase === 'end') {
    S.ps.forEach((p, i) => {
      if (p.alive && evil(p) === (S.winner === 'wolf')) {
        playAnim(i, p.role === 'wolf' ? 'Howl' : 'Cheer');
      }
    });
  }
}

// ── 主渲染迴圈 ──
const lerp = (a, b, k) => a + (b - a) * k;
const cA = new THREE.Color();
const cB = new THREE.Color();
const cC = new THREE.Color();
const sunTargetPos = new THREE.Vector3();
const speakTargetPos = new THREE.Vector3();
const labelsEl = document.getElementById('labels');
const hudObstructions = [...document.querySelectorAll('.hud-title,.hud-menu,#role-card')];
const labels = [];
let pickableIds = new Set(); // 每次 render() 更新，供繪製迴圈使用
const v3 = new THREE.Vector3();
const clock = new THREE.Clock();

['pointerdown', 'pointermove', 'wheel'].forEach(n => cv.addEventListener(n, e => { if (n !== 'pointermove' || e.buttons) smooth(); }, { passive: true }));

(function loop(now = 0) {
  requestAnimationFrame(loop);
  if (camResetting) smooth();
  // 少等 4ms：螢幕更新時間會抖動，卡太準會漏掉一格
  if (now - lastFrame < 1000 / (now < smoothUntil ? 60 : 30) - 4) return;
  lastFrame = now;
  const dt = Math.min(clock.getDelta(), 0.1);
  const k = Math.min(1, dt * 3.2);
  const t = clock.elapsedTime;
  const L = LOOK[want.mood] || LOOK.night;

  // 天空、霧氣與燈光平滑漸變
  scene.background.lerp(cA.set(L.bg), k);
  scene.fog.color.copy(scene.background);
  hemi.intensity = lerp(hemi.intensity, L.hemi, k);
  sun.intensity = lerp(sun.intensity, L.sun, k);
  sun.color.lerp(cB.set(L.sunC), k);
  sunTargetPos.set(...L.sunPos);
  sun.position.lerp(sunTargetPos, k * 0.5);

  const flicker = 0.90 + 0.10 * Math.sin(t * 13.7) * Math.sin(t * 7.3);
  candle.intensity = lerp(candle.intensity, L.candle, k) * (L.candle > 1 ? flicker : 1);
  lanternLights.forEach((pt, idx) => {
    const fl = 0.92 + 0.08 * Math.sin(t * 9 + idx * 1.7);
    pt.intensity = lerp(pt.intensity, L.candle > 2 ? 3.2 : 0.25, k) * fl;
  });

  stars.material.opacity = lerp(stars.material.opacity, L.star, k);
  orb.material.color.lerp(cC.set(L.orb), k);
  orbHalo.material.color.lerp(cA.set(L.halo), k);
  orbHalo.material.opacity = lerp(orbHalo.material.opacity, L.haloOp, k);

  // 螢火蟲漂浮動畫
  fireflies.material.opacity = lerp(fireflies.material.opacity, L.ff, k);
  if (fireflies.material.opacity > 0.02) {
    const arr = ffGeo.attributes.position.array;
    for (let i = 0; i < FF_COUNT; i++) {
      const f = ffBase[i];
      const ang = f.ang + t * f.spd * 0.12;
      arr[i * 3] = f.rad * Math.sin(ang) + Math.sin(t * f.spd + f.ph) * 0.35;
      arr[i * 3 + 1] = f.y + Math.sin(t * f.spd * 1.4 + f.ph) * 0.42;
      arr[i * 3 + 2] = f.rad * Math.cos(ang) + Math.cos(t * f.spd + f.ph) * 0.35;
    }
    ffGeo.attributes.position.needsUpdate = true;
  }

  // 發言聚光燈跟隨
  if (speakingPid != null && t < speakingUntil && POS[speakingPid]) {
    speakTargetPos.set(POS[speakingPid].x, 2.7, POS[speakingPid].z);
    speakLight.position.lerp(speakTargetPos, k * 2);
    speakLight.intensity = lerp(speakLight.intensity, 5.2, k * 2);
  } else {
    speakLight.intensity = lerp(speakLight.intensity, 0, k * 1.5);
  }

  // 角色狀態更新（倒地入土、狼頭顯現、腳下光環；第一人稱隱藏自己座位避免擋視線）
  const fpSeat = camMode === 'fp' ? fpSeatId() : -1;
  P3.forEach((o, i) => {
    const p = S.ps && S.ps[i];
    const dead = p ? !p.alive : false;
    const showWolf = p && p.role === 'wolf' && (S.phase === 'end' || i === ME || ME < 0 || me().role === 'wolf');
    const hideSelf = i === fpSeat;

    if (dead && o.alive) {
      o.alive = false;
      o.deadAt = t;
      playAnim(i, 'Die');
    }
    if (!dead && !o.alive) {
      o.alive = true;
      if (o.A.Die) o.A.Die.stop();
    }

    const buried = dead && t - o.deadAt > 1.45;
    o.fig.position.y = lerp(o.fig.position.y, buried ? -1.95 : 0, k * 0.65);
    if (o.grave) o.grave.position.y = lerp(o.grave.position.y, buried ? 0 : -1.35, k * 0.65);

    o.fig.visible = !hideSelf;
    if (o.grave) o.grave.visible = !hideSelf;
    o.ring.visible = !hideSelf;

    o.head.forEach(h => { h.visible = !showWolf; });
    if (o.wolf) o.wolf.visible = !!showWolf;

    const pk = pickableIds.has(i);
    const sl = S.sel === i;
    const hov = hoveredPid === i && pk;
    const spk = speakingPid === i && t < speakingUntil;

    if (sl) {
      o.ring.material.color.set(0xe0414b);
      o.ring.material.opacity = 1;
    } else if (hov) {
      o.ring.material.color.set(0xffdf85);
      o.ring.material.opacity = 0.92;
    } else if (spk) {
      o.ring.material.color.set(0x74d4ff);
      o.ring.material.opacity = 0.72;
    } else if (pk) {
      o.ring.material.color.set(0xf0c46a);
      o.ring.material.opacity = 0.42 + 0.28 * Math.sin(t * 4.2 + i);
    } else {
      o.ring.material.opacity = lerp(o.ring.material.opacity, 0, k * 2);
    }
    o.mixer.update(dt);
  });

  // 攝影機更新（第一人稱坐席視角／俯瞰圓桌視角）
  if (camMode === 'fp' && POS.length) {
    const seat = fpSeat;
    if (seat !== fpLastSeat) {
      fpLastSeat = seat;
      const base = fpBaseYawFor(seat);
      fpYaw = fpTargetYaw = base;
      fpPitch = fpTargetPitch = FP_DEFAULT_PITCH;
    }
    const sp = POS[seat];
    const selfDead = S.ps && S.ps[seat] && !S.ps[seat].alive;
    const eyeY = (selfDead ? 1.88 : 1.68) + Math.sin(t * 1.4) * 0.012;
    fpEyePos.set(sp.x * 1.02, eyeY, sp.z * 1.02);

    if (camResetting) {
      const base = fpBaseYawFor(seat);
      fpTargetYaw = base;
      fpTargetPitch = FP_DEFAULT_PITCH;
      fpFov = lerp(fpFov, FP_DEFAULT_FOV, Math.min(1, dt * 8));
      if (Math.abs(angleDiff(fpYaw, base)) < 0.015 && Math.abs(fpPitch - FP_DEFAULT_PITCH) < 0.015 && Math.abs(fpFov - FP_DEFAULT_FOV) < 0.2) {
        fpFov = FP_DEFAULT_FOV;
        camResetting = false;
      }
    } else if (!fpDragging && speakingPid != null && t < speakingUntil && speakingPid !== seat && POS[speakingPid] && t - fpLastDragAt > 3.2) {
      // 有 AI 發言且玩家未手動拖曳時，視線自然微微轉向發言者
      const tp = POS[speakingPid];
      const spkYaw = Math.atan2(-(tp.x - fpEyePos.x), -(tp.z - fpEyePos.z));
      fpTargetYaw += angleDiff(fpTargetYaw, spkYaw) * Math.min(1, dt * 3.2);
      fpTargetPitch = lerp(fpTargetPitch, -0.11, Math.min(1, dt * 3.2));
    }

    const damp = Math.min(1, dt * 11);
    fpYaw += angleDiff(fpYaw, fpTargetYaw) * damp;
    fpPitch = lerp(fpPitch, fpTargetPitch, damp);

    const cp = Math.cos(fpPitch);
    fpLookPos.set(
      fpEyePos.x - Math.sin(fpYaw) * cp * 3,
      fpEyePos.y + Math.sin(fpPitch) * 3,
      fpEyePos.z - Math.cos(fpYaw) * cp * 3
    );

    const glide = Math.min(1, dt * 7.5);
    cam.position.lerp(fpEyePos, glide);
    ctl.target.lerp(fpLookPos, cam.position.distanceTo(fpEyePos) > 0.15 ? glide : 1);
    cam.lookAt(ctl.target);

    if (Math.abs(cam.fov - fpFov) > 0.05) {
      cam.fov = lerp(cam.fov, fpFov, glide);
      cam.updateProjectionMatrix();
    }
  } else {
    if (Math.abs(cam.fov - OVERVIEW_FOV) > 0.05) {
      cam.fov = lerp(cam.fov, OVERVIEW_FOV, Math.min(1, dt * 7.5));
      cam.updateProjectionMatrix();
    }
    // 重置視角平滑歸位
    if (camResetting) {
      cam.position.lerp(DEFAULT_CAM, k * 2.2);
      ctl.target.lerp(DEFAULT_TGT, k * 2.2);
      if (cam.position.distanceTo(DEFAULT_CAM) < 0.05) {
        cam.position.copy(DEFAULT_CAM);
        ctl.target.copy(DEFAULT_TGT);
        camResetting = false;
      }
    }
    ctl.update();
  }

  // 同時檢查寬度與高度變化，避免視窗縮放拉伸！
  // 以畫布本身為準：手機版 HUD 移到畫布上方時，名牌要加上畫布的位移
  const w = cv.clientWidth;
  const h = cv.clientHeight;
  const ox = cv.offsetLeft;
  const oy = cv.offsetTop;
  if (ren && w > 0 && h > 0) {
    const dpr = ren.getPixelRatio();
    const tw = Math.floor(w * dpr);
    const th = Math.floor(h * dpr);
    if (cv.width !== tw || cv.height !== th) {
      ren.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    }
    ren.render(scene, cam);
  } else if (w > 0 && h > 0) {
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  // 3D 名牌與對話氣泡投影（先批次讀取尺寸再寫入樣式，避免強制重排；第一人稱隱藏自己座位與視角外名牌）
  const o0 = labelsEl.getBoundingClientRect();
  const placed = [];
  for (let idx = 0; idx < hudObstructions.length; idx++) {
    const e = hudObstructions[idx];
    if (e.hidden) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const top = r.top - o0.top, bottom = r.bottom - o0.top;
    if (bottom <= oy || top >= oy + h) continue; // 手機／直向平板的靜態 HUD 與身分卡不在畫布內，不需閃避
    placed.push({ x: (r.left + r.right) / 2 - o0.left, y: bottom, pw: r.width, ph: r.height });
  }
  const plates = [];
  labels.forEach((el, i) => {
    if (!POS[i]) return;
    const hideSelf = i === fpSeat;
    const isDead = S.ps && S.ps[i] && !S.ps[i].alive;
    v3.copy(POS[i]);
    v3.y = isDead ? (camMode === 'fp' ? 1.02 : 1.25) : (camMode === 'fp' ? 1.78 : (i === ME ? 1.65 : 2.15));
    v3.project(cam);
    const visible = !hideSelf && v3.z < 1 && v3.z > -1 && Math.abs(v3.x) < 1.08 && Math.abs(v3.y) < 1.12;
    const pw = el.offsetWidth, ph = el.offsetHeight;
    const sx = ox + (v3.x + 1) * 0.5 * w;
    const sy = oy + (1 - v3.y) * 0.5 * h;
    const bubRec = activeBubbles.get(i);
    const bw = bubRec && bubRec.el ? bubRec.el.offsetWidth : 0;
    const bh = bubRec && bubRec.el ? bubRec.el.offsetHeight : 0;
    plates.push({ el, i, visible, z: v3.z, y: sy, ph, pw, x: Math.max(ox + pw / 2 + 4, Math.min(ox + w - pw / 2 - 4, sx)), bubRec, bw, bh });
  });
  // 名牌互相蓋住（或被標題、身分卡蓋住）時，近的留在原位，遠的移到最近的空位；真的沒空位就不動
  plates.sort((a, b) => a.z - b.z).forEach(p => {
    if (p.visible) {
      const free = (x, y) => x - p.pw / 2 >= ox && x + p.pw / 2 <= ox + w && y - p.ph >= oy && y <= oy + h
        && !placed.some(q => Math.abs(x - q.x) < (p.pw + q.pw) / 2 + 3 && y > q.y - q.ph - 3 && y - p.ph < q.y + 3);
      if (!free(p.x, p.y)) {
        const xs = [p.x, ...placed.flatMap(q => [-1, 1].map(d => q.x + d * ((p.pw + q.pw) / 2 + 4)))];
        const ys = [p.y, oy + p.ph + 4, ...placed.flatMap(q => [q.y - q.ph - 4, q.y + p.ph + 4])];
        let best = Infinity, to = null;
        for (const x of xs) for (const y of ys) {
          const d = Math.hypot(x - p.x, y - p.y);
          if (d < best && free(x, y)) { best = d; to = [x, y]; }
        }
        if (to) [p.x, p.y] = to;
      }
      placed.push(p);
    }
    const { el, visible, x: sx, y: sy, ph, bubRec, bw, bh } = p;
    el.style.visibility = visible ? '' : 'hidden';
    el.style.zIndex = String(Math.round((1 - p.z) * 1000));
    el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-100%)`;

    if (bubRec && bubRec.el) {
      bubRec.el.style.visibility = visible ? '' : 'hidden';
      // 名牌高度會隨標籤變，泡泡放在它正上方；長的泡泡不要超出畫面被裁掉
      const half = bw / 2 + 4;
      const by = Math.max(sy - ph - 8, oy + bh + 4);
      const bx = Math.max(ox + half, Math.min(ox + w - half, sx));
      bubRec.el.style.transform = `translate(${bx}px,${by}px) translate(-50%,-100%)`;
      bubRec.el.style.zIndex = String(Math.round((1 - p.z) * 1000) + 500);
    }
  });
})();

// ── 僅對角色群組做 Raycast（效能最佳化 + Hover 游標回饋）──
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

function hitSeatAt(clientX, clientY, any = false) { // any：不能選的人也算（點了看他的發言）
  if (!seatRoots.length || !S.ps) return null;
  const r = cv.getBoundingClientRect();
  pointerNDC.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(pointerNDC, cam);
  const skip = camMode === 'fp' ? fpSeatId() : -1;
  const targets = skip >= 0 ? seatRoots.filter((_, i) => i !== skip) : seatRoots;
  const hit = raycaster.intersectObjects(targets, true).find(h => {
    const pid = h.object.userData.pid;
    return pid != null && h.object.visible && S.ps[pid] && (any || S.ps[pid].alive && pickable(S.ps[pid]));
  });
  return hit ? hit.object.userData.pid : null;
}

let pointerDownPos = null;
cv.addEventListener('pointerdown', e => {
  pointerDownPos = [e.clientX, e.clientY];
  camResetting = false;
  if (camMode === 'fp') {
    fpDragging = true;
    fpPointerId = e.pointerId;
    fpLastPos = [e.clientX, e.clientY];
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  }
});
cv.addEventListener('pointermove', e => {
  if (camMode === 'fp' && fpDragging && fpPointerId === e.pointerId && fpLastPos) {
    const dx = e.clientX - fpLastPos[0];
    const dy = e.clientY - fpLastPos[1];
    fpLastPos = [e.clientX, e.clientY];
    const sens = 0.0046 * (fpFov / FP_DEFAULT_FOV);
    fpTargetYaw += dx * sens;
    fpTargetPitch = Math.max(-0.46, Math.min(0.52, fpTargetPitch + dy * sens));
    if (pointerDownPos && Math.hypot(e.clientX - pointerDownPos[0], e.clientY - pointerDownPos[1]) > 6) {
      fpLastDragAt = clock.elapsedTime;
    }
    cv.style.cursor = 'grabbing';
    return;
  }
  if (!S.ps) return;
  const pid = hitSeatAt(e.clientX, e.clientY);
  hoveredPid = pid;
  cv.style.cursor = pid != null && S.ps[pid] && pickable(S.ps[pid]) ? 'pointer' : 'grab';
});
cv.addEventListener('pointerleave', () => { hoveredPid = null; });
cv.addEventListener('pointercancel', e => {
  if (fpPointerId === e.pointerId) {
    fpDragging = false;
    fpPointerId = null;
    fpLastPos = null;
  }
});
cv.addEventListener('pointerup', e => {
  if (fpPointerId === e.pointerId) {
    fpDragging = false;
    fpPointerId = null;
    fpLastPos = null;
    try { cv.releasePointerCapture(e.pointerId); } catch (err) {}
    cv.style.cursor = 'grab';
  }
  if (!pointerDownPos || Math.hypot(e.clientX - pointerDownPos[0], e.clientY - pointerDownPos[1]) > 6 || !S.ps) return;
  const pid = hitSeatAt(e.clientX, e.clientY) ?? hitSeatAt(e.clientX, e.clientY, true);
  if (pid != null) clickSeat(pid);
});
cv.addEventListener('wheel', e => {
  if (camMode !== 'fp') return;
  e.preventDefault();
  fpFov = Math.max(46, Math.min(76, fpFov + Math.sign(e.deltaY) * 2.5));
}, { passive: false });

// ── UI 渲染函式 ──
function renderRoleCard() {
  const card = document.getElementById('role-card');
  if (!card) return;
  if (!S.ps || S.phase === 'start') {
    card.hidden = true;
    return;
  }
  card.hidden = false;
  const m = me();
  const r = ROLES[m.role];
  const extras = [];
  if (m.role === 'witch') {
    extras.push(`<span class="stat${S.pot.save ? ' ok' : ' used'}">💚 解藥 ${S.pot.save}</span>`);
    extras.push(`<span class="stat${S.pot.poison ? ' ok' : ' used'}">☠️ 毒藥 ${S.pot.poison}</span>`);
    const savedNames = [...new Set(Object.values(S.savedTarget || {}))].filter(id => P(id)).map(id => txt(nm(id)));
    if (savedNames.length) extras.push(`<span class="stat ok">已救：${savedNames.join('、')}</span>`);
  } else if (m.role === 'seer') {
    const entries = Object.entries(S.checks || {});
    if (!entries.length) {
      extras.push('<span class="stat">🔮 尚未查驗</span>');
    } else {
      entries.forEach(([id, isW]) => {
        extras.push(`<span class="stat ${isW ? 'wolf' : 'ok'}">${txt(nm(+id))}(${isW ? '狼' : '好'})</span>`);
      });
    }
  } else if (m.role === 'wolf') {
    const mates = S.ps.filter(p => p.id !== ME && p.role === 'wolf').map(p => p.name + (p.alive ? '' : '(亡)')).join('、');
    extras.push(`<span class="stat wolf">🐺 隊友：${mates}</span>`);
  } else if (m.role === 'mad') {
    extras.push('<span class="stat wolf">🎭 查驗結果是好人</span>');
  } else if (m.role === 'hunter') {
    extras.push(`<span class="stat ok">🏹 ${m.alive ? '獵槍就緒' : '已離場'}</span>`);
  } else if (m.role === 'guard') {
    extras.push(`<span class="stat ok">🪖 ${S.lastGuard != null ? '昨晚守：' + (S.lastGuard === ME ? '自己' : txt(nm(S.lastGuard))) : '昨晚沒守人'}</span>`);
  } else if (m.role === 'knight') {
    extras.push(`<span class="stat${S.duelUsed ? ' used' : ' ok'}">⚔️ ${S.duelUsed ? '決鬥已用' : '決鬥就緒'}</span>`);
  }
  if (!m.alive && ME >= 0) extras.push('<span class="stat used">💀 觀戰中</span>');

  card.className = 'role-card ' + r.side;
  card.innerHTML = `
    <div class="rc-top">
      <span class="rc-ico">${r.icon}</span>
      <div>
        <div class="rc-name">${r.name}${ME < 0 ? '' : `（${pn(m.name)}）`}</div>
        <div class="rc-sub">${r.side === 'wolf' ? '狼人陣營' : r.side === 'mod' ? '看得到所有身分' : '好人陣營'} · ${MODES[S.mode].short}</div>
      </div>
    </div>
    ${extras.length ? `<div class="rc-stats">${pn(extras.join(''))}</div>` : ''}
  `;
}

// 紀錄裡有玩家自由發言，一律當純文字顯示
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const NAMES = CHARS.flatMap((c, i) => namesOf(i)).join('|');
// 私名號：人名下方加底線（吃跳脫過的 HTML；後面的條件用來略過標籤屬性）。「你」不是人名，不加
const PN_RE = new RegExp(`(?:${NAMES})(?![^<>]*>)`, 'g');
const pn = html => html.replace(PN_RE, '<u class="pn">$&</u>');
const AT_RE = new RegExp(`@(你|${NAMES})`, 'g'); // 紀錄裡的 @ 點名標成金色

// ── 名牌上的發言次數；點開看這個人每天說了什麼、投給誰、被誰投（都是公開資訊） ──
let talkId = null;
const talksOf = id => (S.log || []).filter(e => e.speaker === id && e.bubble && !e.to);
// 這個人某一天的每輪投票：投給誰、被誰投
const votesOf = (id, d) => (S.voteLog || []).filter(v => v.day === d).map((v, i) => {
  const by = Object.keys(v.voters).filter(x => v.voters[x] === id);
  return `${i ? 'PK 投票' : '投票'}：${v.voters[id] != null ? `投給 ${nm(v.voters[id])}` : '沒投票'}；${by.length ? `被 ${by.map(x => nm(+x)).join('、')} 投` : '沒人投他'}`;
});
const isMobileLayout = () => window.matchMedia('(max-width: 679px)').matches;
const tabletPortrait = window.matchMedia('(min-width: 680px) and (max-width: 860px)');
const isTabletPortrait = () => tabletPortrait.matches;
tabletPortrait.onchange = () => renderLog(); // 轉向時右欄的投票列要跟著出現或收起
function renderTalk() {
  const el = document.getElementById('talk');
  const bg = document.getElementById('talk-backdrop');
  if (!S.ps || !P(talkId)) talkId = null;
  el.hidden = talkId == null;
  if (bg) bg.hidden = el.hidden || !isMobileLayout(); // 只有手機加遮罩；平板要能直接點別的角色換人看
  if (el.hidden) return;
  const id = talkId, talks = talksOf(id), who = x => esc(txt(nm(x)));
  const days = Array.from({ length: S.day }, (_, i) => i + 1).map(d => {
    const said = talks.filter(e => e.day === d).map(e => `<li>${esc(txt(e.bubble))}</li>`).join('');
    const votes = votesOf(id, d).map(t => `<p>${esc(txt(t))}</p>`).join('');
    return said || votes ? `<h4>第 ${d} 天</h4><ul>${said || '<li class="none">沒有發言</li>'}</ul>${votes}` : '';
  }).join('');
  el.innerHTML = pn(`<div class="talk-head"><b>${who(id)}</b> 發言 ${talks.length} 次<button type="button" class="tbtn" aria-label="關閉發言紀錄">✕</button></div>${days || '<p>還沒有發言。</p>'}`);
  el.querySelector('button').onclick = () => { talkId = null; renderTalk(); };
}

// ── 手機底部操作／紀錄分頁與未讀提示 ──
let mobileTab = 'act';
let logSeenCount = 0;
let lastTurnKey = '';
function setMobileTab(tab) {
  mobileTab = tab === 'log' ? 'log' : 'act';
  const side = document.getElementById('side');
  if (side) side.dataset.mtab = mobileTab;
  document.querySelectorAll('[data-mtab]').forEach(b => {
    if (b.tagName !== 'BUTTON') return;
    const on = b.dataset.mtab === mobileTab;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', String(on));
  });
  if (mobileTab === 'log') {
    logSeenCount = (S.log || []).filter(e => sees(e)).length;
    updateMobileBadge();
    const wrap = document.getElementById('log-wrap');
    if (wrap) wrap.scrollTop = wrap.scrollHeight;
  }
}
function updateMobileBadge() {
  const entries = (S.log || []).filter(e => sees(e));
  const badge = document.getElementById('log-badge');
  const ticker = document.getElementById('log-ticker');
  const tickerText = document.getElementById('log-ticker-text');
  if (mobileTab === 'log' || !S.ps) logSeenCount = entries.length;
  const unread = Math.max(0, entries.length - logSeenCount);
  if (badge) {
    badge.textContent = unread > 99 ? '99+' : String(unread);
    badge.hidden = unread === 0;
  }
  if (ticker && tickerText) {
    const latest = entries[entries.length - 1];
    ticker.hidden = !S.ps || !latest;
    if (latest) tickerText.textContent = txt(latest.t);
  }
}

// 點人物：圓桌紀錄只留他的發言（能選的時候同時選為目標），再點一次或按「全部」恢復
let logWho = null, logWhoAt = '';
const phaseKey = () => `${S.gameId}|${S.day}|${S.phase}`;
function clickSeat(id) {
  const canPick = pickable(P(id));
  if (canPick) S.sel = logWho = S.sel === id ? null : id;
  else logWho = logWho === id ? null : id;
  logWhoAt = phaseKey();
  if (talkId != null) talkId = id; // 左側發言視窗開著時，跟著換成點選的人
  if (!canPick && logWho != null && isMobileLayout()) setMobileTab('log');
  render();
}

let logRenderKey = '';
function renderLog(force = false) {
  renderTalk();
  const lg = document.getElementById('log');
  if (!lg) return;
  // 只有紀錄長度/視角/篩選真的變了才重建；否則每次點名牌都會重畫整份戰報（也讓螢幕閱讀器重複朗讀）
  if (!S.ps || logWhoAt !== phaseKey()) logWho = null; // 換階段就恢復，免得漏看死訊和投票結果
  document.getElementById('log-title').textContent = logWho == null ? '📜 圓桌紀錄' : `📜 ${P(logWho).name}的發言`;
  document.querySelectorAll('[data-filter]').forEach(t => t.classList.toggle('on', logWho == null && t.dataset.filter === (S.logFilter || 'all')));
  const key = `${S.gameId || ''}|${ME}|${logWho}|${S.logFilter || 'all'}|${S.log ? S.log.length : 0}|${isTabletPortrait()}`;
  if (!force && key === logRenderKey) return;
  logRenderKey = key;
  const entries = S.log || [{ t: '選擇角色配置並按下「開始遊戲」，為村莊發下身分牌。', c: '', key: true }];
  let filtered = entries.filter(e => sees(e) && (S.logFilter !== 'key' || e.key));
  if (logWho != null) {
    const said = talksOf(logWho);
    const votes = d => (isTabletPortrait() ? votesOf(logWho, d).map(t => ({ t: `🗳️ ${t}`, c: 's' })) : []); // 直式沒有發言視窗，投票列在這裡
    filtered = Array.from({ length: S.day + 1 }, (_, d) => [...said.filter(e => e.day === d), ...votes(d)])
      .flatMap((es, d) => (es.length ? [{ t: `── 第 ${d} 天 ──`, c: 'n' }, ...es] : []));
    if (!said.length) filtered.unshift({ t: '還沒有發言。', c: '' });
  }
  lg.innerHTML = pn(filtered.map(e => {
    if (e.votes) {
      const bars = Object.entries(e.votes)
        .sort((a, b) => b[1].length - a[1].length)
        .map(([tid, voters]) => `<span class="vpill"><b>${esc(txt(nm(+tid)))}</b> (${voters.length})：${esc(voters.map(v => txt(nm(v))).join('、'))}</span>`)
        .join('');
      return `<div class="vote-row"><div class="vt">${esc(txt(e.t))}</div><div class="vbars">${bars}</div></div>`;
    }
    // 主持人看私密紀錄時標出是誰的
    const who = ME < 0 && Array.isArray(e.to) && e.to.length ? `〔${e.to.map(i => P(i)?.name || '').join('、')}〕` : '';
    const cls = ['n', 'd', 'x', 's', 'k'].includes(e.c) ? e.c : ''; // 多人連線時不接受房主傳來的任意 class
    // 角色發言：名字加粗並配上斗篷顏色，掃一眼就知道是誰在說話
    const line = txt(e.t), spk = Number.isInteger(e.speaker) && CHARS[e.speaker] && S.ps?.[e.speaker] ? S.ps[e.speaker].name + '：' : '';
    const head = spk && line.startsWith(spk) ? `<b class="spk"><i class="dot" style="background:${CHARS[e.speaker].cloak}"></i>${esc(spk)}</b>` : '';
    return `<div class="${cls}">${esc(who)}${head}${esc(head ? line.slice(spk.length) : line).replace(AT_RE, '<b class="at">$&</b>')}</div>`;
  }).join(''));
  const logWrap = lg.closest('#log-wrap');
  logWrap.scrollTop = logWrap.scrollHeight;
  updateMobileBadge();
}

let lastActKey = '';

function render(forceLog = false) {
  const L = document.getElementById('labels');
  L.innerHTML = '';
  labels.length = 0;
  lastFrame = 0; // 名牌重建後下一格一定要定位，不然會在左上角閃一下
  pickableIds = new Set();

  if (S.ps) {
    S.ps.forEach((p, i) => {
      const el = document.createElement('button');
      const ch = CHARS[i] || CHARS[0];
      const canPick = pickable(p);
      if (canPick) pickableIds.add(i);
      el.className = 'seat'
        + (p.alive ? '' : ' dead')
        + (i === ME ? ' me' : '')
        + (canPick ? ' pick' : '')
        + (S.sel === i ? ' sel' : '');
      el.innerHTML = `<span class="sname"><i class="dot" style="background:${ch.cloak}"></i>${p.name}${i === ME ? '（你）' : ''}${p.alive ? '' : ' · 出局'}<em class="talk">💬${talksOf(i).length}</em></span>` + txt(tag(p));
      el.title = '點「💬」看各輪發言與投票';
      el.onclick = e => {
        if (e.target.closest('.talk') && isTabletPortrait()) { // 直式沒有發言視窗，改切右欄，不動投票目標
          logWho = logWho === i ? null : i;
          logWhoAt = phaseKey();
          renderLog();
        } else if (e.target.closest('.talk')) {
          talkId = talkId === i ? null : i;
          renderTalk();
        } else clickSeat(i);
      };
      L.append(el);
      labels.push(el);
    });
  } else {
    // 開始前也顯示預覽名牌
    const cnt = MODES[S.mode || 'classic8'].roles.length;
    for (let i = 0; i < cnt; i++) {
      const ch = CHARS[i];
      const el = document.createElement('div');
      el.className = 'seat preview' + (i === ME ? ' me' : '');
      const pname = ch.name + (i === ME ? '（你）' : '');
      el.innerHTML = `<span class="sname"><i class="dot" style="background:${ch.cloak}"></i>${pname}</span><span class="tags"><em class="c">${ch.title}</em></span>`;
      L.append(el);
      labels.push(el);
    }
  }

  const phaseEl = document.getElementById('phase');
  if (S.phase === 'start') {
    phaseEl.textContent = `🌙 月下村莊 · ${MODES[S.mode].short}`;
  } else if (S.phase === 'end') {
    phaseEl.textContent = S.winner === 'wolf' ? '🐺 狼人陣營勝利' : '✨ 好人陣營勝利';
  } else {
    const labelMap = { guard: '守衛守護', wolf: '狼人夜襲', seer: '預言家查驗', witch: '女巫用藥', hunter: '獵人開槍', speak: '白天發言', vote: '白天投票', pkSpeak: 'PK 辯論', pk: '平票 PK', lastWords: '遺言階段' };
    const isDay = ['speak', 'vote', 'pk', 'pkSpeak', 'hunter', 'lastWords'].includes(S.phase);
    const wolvesLeft = alive().filter(p => p.role === 'wolf').length;
    const label = !isDay && ME >= 0 && !myTurn() ? '夜晚行動' : labelMap[S.phase] || '';
    phaseEl.textContent = `${isDay ? '☀️' : '🌙'} 第 ${S.day} ${isDay ? '天' : '夜'} · ${label} · 存活 ${alive().length} 人${me().role === 'wolf' ? `（${wolvesLeft}狼）` : ''}`;
  }

  const actEl = document.getElementById('act');
  const actKey = `${S.gameId || ''}:${S.phase}:${S.day || 0}`;
  const prevScroll = actKey === lastActKey ? actEl.scrollTop : 0;
  let draft = null;
  if (actKey === lastActKey) {
    const prevIn = actEl.querySelector('#chat-in, #room-in, #wolf-in');
    if (prevIn && (prevIn.value || document.activeElement === prevIn)) {
      draft = {
        id: prevIn.id,
        val: prevIn.value,
        focused: document.activeElement === prevIn,
        start: prevIn.selectionStart,
        end: prevIn.selectionEnd,
      };
    }
  }
  const turnKey = `${actKey}:${myTurn()}`;
  if (turnKey !== lastTurnKey) {
    lastTurnKey = turnKey;
    if (isMobileLayout() && (myTurn() || S.phase === 'end' || S.phase === 'start')) setMobileTab('act');
  }
  lastActKey = actKey;
  actEl.innerHTML = pn(txt(panel()));
  if (prevScroll > 0) actEl.scrollTop = prevScroll;
  const phrasesEl = document.getElementById('phrases');
  if (phrasesEl) phrasesEl.addEventListener('wheel', e => {
    if (phrasesEl.scrollWidth <= phrasesEl.clientWidth || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    const before = phrasesEl.scrollLeft;
    phrasesEl.scrollLeft += e.deltaY;
    if (phrasesEl.scrollLeft !== before) e.preventDefault();
  }, { passive: false });
  if (draft) {
    const nextIn = document.getElementById(draft.id);
    if (nextIn) {
      nextIn.value = draft.val;
      if (draft.focused) {
        nextIn.focus();
        try { if (draft.start != null) nextIn.setSelectionRange(draft.start, draft.end); } catch (e) {}
      }
    }
  }
  actEl.querySelectorAll('[data-fold]').forEach(el => {
    el.ontoggle = () => {
      if (el.open && 'force' in el.dataset) return;
      FOLDED[el.open ? 'delete' : 'add'](el.dataset.fold);
      try { localStorage.setItem('ww-fold', JSON.stringify([...FOLDED])); } catch (e) {}
    };
  });
  const chatVal = () => (document.getElementById('chat-in') || {}).value || '';
  document.querySelectorAll('[data-a]').forEach(el => {
    el.onclick = () => doAct(el.dataset.a, { t: el.dataset.t, text: chatVal() });
  });
  document.querySelectorAll('[data-pick]').forEach(el => {
    el.onclick = () => {
      const id = Number(el.dataset.pick);
      S.sel = S.sel === id ? null : id;
      render();
    };
  });
  const chatIn = document.getElementById('chat-in');
  const atList = document.getElementById('at-list');
  if (chatIn && atList) {
    // 游標前是「@」或「@名字的一部分」時列出可點名的人
    const part = () => chatIn.value.slice(0, chatIn.selectionStart).match(/[@＠]([^\s@＠]*)$/);
    const upd = () => {
      const m = part();
      let first = true, any = false;
      atList.querySelectorAll('[data-at]').forEach(b => {
        b.hidden = !(m && b.dataset.at.startsWith(m[1]) && b.dataset.at !== m[1]);
        b.classList.toggle('on', !b.hidden && first);
        if (!b.hidden) { first = false; any = true; }
      });
      atList.hidden = !any;
    };
    const insert = (s, from) => {
      const end = chatIn.selectionStart;
      if (chatIn.value.length - (end - from) + s.length > chatIn.maxLength) return;
      chatIn.setRangeText(s, from, end, 'end');
      chatIn.focus();
      chatIn.dispatchEvent(new Event('input'));
    };
    chatIn.addEventListener('input', e => { if (!e.isComposing) upd(); });
    chatIn.addEventListener('compositionend', upd);
    chatIn.addEventListener('click', upd);
    atList.querySelectorAll('[data-at]').forEach(b => {
      b.onclick = () => { const m = part(); insert(`@${b.dataset.at} `, m ? m.index : chatIn.selectionStart); };
    });
    document.querySelectorAll('[data-say]').forEach(b => {
      b.onclick = () => {
        const s = b.dataset.say, v = chatIn.value, cut = s.indexOf('@') + 1;
        const at = v.trimEnd().length, pre = at && !/[，。！？!?]$/.test(v.slice(0, at)) && !/^[你是]/.test(s) ? '，' : '';
        if (v.length + pre.length + s.length > chatIn.maxLength) return;
        chatIn.setRangeText(pre + s, at, v.length, 'end');
        if (cut) chatIn.setSelectionRange(at + pre.length + cut, at + pre.length + cut);
        chatIn.focus();
        chatIn.dispatchEvent(new Event('input')); // 更新點名名單和預覽
      };
    });
    document.getElementById('at-btn').onclick = () => { if (part()) { chatIn.focus(); upd(); } else insert('@', chatIn.selectionStart); };
    if (document.activeElement === chatIn) upd();
  }
  if (chatIn) {
    // 送出前先看電腦會怎麼理解；不支援 field-sizing 的瀏覽器用高度撐開
    const hint = document.getElementById('chat-hint');
    const show = () => {
      hint.textContent = txt(speechPreview(chatIn.value));
      if (!CSS.supports('field-sizing', 'content')) { chatIn.style.height = 'auto'; chatIn.style.height = chatIn.scrollHeight + 3 + 'px'; }
    };
    chatIn.addEventListener('input', show);
    if (chatIn.value) show();
    chatIn.addEventListener('keydown', e => {
      if (e.isComposing || e.keyCode === 229) return;
      if (atList && !atList.hidden) {
        if (e.key === 'Enter') { e.preventDefault(); atList.querySelector('[data-at]:not([hidden])').click(); return; }
        if (e.key === 'Escape') { atList.hidden = true; return; }
      }
      if (e.key === 'Enter' && !e.shiftKey) e.preventDefault(); // Shift+Enter 才換行
      if (e.key === 'Enter' && !e.shiftKey && chatIn.value.trim()) doAct(chatIn.dataset.enter || 'customSpeak', { text: chatIn.value });
    });
  }
  document.querySelectorAll('[data-wtab]').forEach(el => {
    el.onclick = () => { wolfTab = el.dataset.wtab === '1' ? wolfNight() : ''; render(); };
  });
  const wolfIn = document.getElementById('wolf-in');
  if (wolfIn) {
    const send = () => { const text = wolfIn.value; wolfIn.value = ''; if (text.trim()) doAct('wolfSay', { text }); };
    wolfIn.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) send(); });
    actEl.querySelector('[data-a="wolfSay"]').onclick = send;
  }
  const roomIn = document.getElementById('room-in');
  if (roomIn) {
    roomIn.addEventListener('keydown', e => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Enter' && roomIn.value.trim()) doAct('netJoin');
    });
  }
  document.querySelectorAll('[data-mode]').forEach(el => {
    el.onclick = () => {
      // 已經有玩家坐在 9 號位時不能換成 8 人配置
      if ([...NET.conns.values()].some(s => s >= MODES[el.dataset.mode].roles.length)) return;
      S.mode = el.dataset.mode;
      if (S.rolePref !== 'random' && !MODES[S.mode].roles.includes(S.rolePref)) S.rolePref = 'random';
      render();
    };
  });
  document.querySelectorAll('[data-pref]').forEach(el => {
    el.onclick = () => {
      S.rolePref = el.dataset.pref;
      if (NET.role === 'client' && NET.conn && NET.conn.open) NET.conn.send({ k: 'pref', v: S.rolePref });
      render();
    };
  });

  document.querySelectorAll('[data-rand]').forEach(el => {
    el.onclick = () => { S.randName = el.dataset.rand === '1'; render(); };
  });
  document.querySelectorAll('[data-safe]').forEach(el => {
    el.onclick = () => {
      S.safeFirst = el.dataset.safe === '1';
      S.noSave1 = el.dataset.safe === '2';
      render();
    };
  });

  renderRoleCard();
  renderLog(forceLog);
  sync3d();
  netSync();
}

// ── 工具列與規則視窗綁定 ──
function bindStageUI() {
  bindAudioControls();

  // 設定按鈕列可收合，記住上次的選擇；點擊外部自動收起（避免在平板／手機遮擋畫面）
  const settings = document.getElementById('settings');
  try { settings.open = localStorage.getItem('ww-settings') === 'on'; } catch (e) {}
  settings.ontoggle = () => { try { localStorage.setItem('ww-settings', settings.open ? 'on' : 'off'); } catch (e) {} };
  document.addEventListener('pointerdown', e => {
    if (settings && settings.open && !settings.contains(e.target)) settings.open = false;
  });

  // 手機／直向平板：切換 3D 圓桌高度（標準 → 縮小 → 放大）
  const mainEl = document.querySelector('main');
  const stageSizeBtn = document.getElementById('btn-stage-size');
  const stageModes = ['', 'stage-compact', 'stage-tall'];
  const stageLabels = ['↕️ 圓桌', '🔼 展開圓桌', '🔽 縮小圓桌'];
  let stageModeIdx = 0;
  if (stageSizeBtn && mainEl) {
    stageSizeBtn.onclick = () => {
      stageModes.forEach(c => { if (c) mainEl.classList.remove(c); });
      stageModeIdx = (stageModeIdx + 1) % stageModes.length;
      if (stageModes[stageModeIdx]) mainEl.classList.add(stageModes[stageModeIdx]);
      stageSizeBtn.textContent = stageLabels[stageModeIdx];
      smooth();
      lastFrame = 0;
    };
  }

  // 桌機／iPad 橫向：單鍵放大／還原圓桌紀錄區
  const sideEl = document.getElementById('side');
  const logExpandBtn = document.getElementById('btn-log-expand');
  if (logExpandBtn && sideEl) {
    logExpandBtn.onclick = () => {
      const expanded = sideEl.classList.toggle('log-expanded');
      logExpandBtn.textContent = expanded ? '⤡' : '⤢';
      logExpandBtn.setAttribute('aria-pressed', String(expanded));
      logExpandBtn.classList.toggle('on', expanded);
    };
  }

  // 手機操作／紀錄分頁與最新戰報跳轉
  document.querySelectorAll('#mobile-tabs [data-mtab]').forEach(b => {
    b.onclick = () => setMobileTab(b.dataset.mtab);
  });
  const ticker = document.getElementById('log-ticker');
  if (ticker) ticker.onclick = () => setMobileTab('log');

  // 對話紀錄彈層點擊背景關閉
  const talkBg = document.getElementById('talk-backdrop');
  if (talkBg) talkBg.onclick = () => { talkId = null; renderTalk(); };

  const viewBtn = document.getElementById('btn-view');
  if (viewBtn) viewBtn.onclick = () => setCamMode(camMode === 'fp' ? 'overview' : 'fp');
  try {
    if (localStorage.getItem('ww-cam') === 'fp') setCamMode('fp', false);
    else updateViewUI();
  } catch (e) {
    updateViewUI();
  }

  const camBtn = document.getElementById('btn-cam');
  if (camBtn) camBtn.onclick = () => { camResetting = true; };

  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.key !== 'v' && e.key !== 'V') return;
    const tagName = (document.activeElement && document.activeElement.tagName) || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tagName)) return;
    const rModal = document.getElementById('rules-modal');
    if (rModal && !rModal.hidden) return;
    setCamMode(camMode === 'fp' ? 'overview' : 'fp');
  });

  const paceBtn = document.getElementById('btn-pace');
  if (paceBtn) {
    paceBtn.onclick = () => {
      fastPace = !fastPace;
      paceBtn.textContent = fastPace ? '⏩ 語速：快' : '⏩ 語速：正常';
      paceBtn.setAttribute('aria-pressed', String(fastPace));
    };
  }

  const modal = document.getElementById('rules-modal');
  const openRules = document.getElementById('btn-rules');
  const closeRules = document.getElementById('rules-close');
  if (openRules && modal) openRules.onclick = () => { modal.hidden = false; };
  if (closeRules && modal) closeRules.onclick = () => { modal.hidden = true; };
  if (modal) {
    modal.addEventListener('click', e => { if (e.target === modal) modal.hidden = true; });
  }
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && modal && !modal.hidden) modal.hidden = true;
  });

  document.querySelectorAll('[data-filter]').forEach(el => {
    el.onclick = () => {
      S.logFilter = el.dataset.filter;
      logWho = null;
      renderLog();
    };
  });
}

bindStageUI();
render();
