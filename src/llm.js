// ── WebLLM（WebGPU）本地瀏覽器語言模型引擎：混合式 AI 語意生成 ──
const LLM_MODELS = [
  {
    key: 'qwen25-1.5b',
    label: 'Qwen2.5 1.5B（推薦）',
    size: '約 1.0 GB',
    desc: '繁中自然度與速度最均衡，無思考延遲。',
    f16: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    f32: 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC',
    qwen3: false,
  },
  {
    key: 'qwen25-0.5b',
    label: 'Qwen2.5 0.5B（極速輕量）',
    size: '約 380 MB',
    desc: '下載最快、顯示記憶體需求最低，適合快速體驗。',
    f16: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    f32: 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC',
    qwen3: false,
  },
  {
    key: 'qwen3-1.7b',
    label: 'Qwen3 1.7B（進階推理）',
    size: '約 1.1 GB',
    desc: '新一代 Qwen3 權重，語氣更細膩（自動精簡輸出）。',
    f16: 'Qwen3-1.7B-q4f16_1-MLC',
    f32: 'Qwen3-1.7B-q4f32_1-MLC',
    qwen3: true,
  },
];

const WEBLLM_URL = 'https://esm.run/@mlc-ai/web-llm@0.2.89';

const LLM = {
  enabled: false,
  status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  selectedKey: 'qwen25-1.5b',
  loadedId: null,
  engine: null,
  webllmMod: null,
  gpu: { checked: false, ok: false, f16: false, reason: '' },
  gpuProbe: null,
  loading: null,
  progress: 0,
  progressText: '尚未載入模型（目前使用內建規則引擎）',
  queue: [],
  running: false,

  // 記住選了哪個模型、是否開著、下載過哪些；更新版本或重新打開後直接接回，不用再選再按
  saved() {
    try { return { got: [], ...JSON.parse(localStorage.getItem('ww-llm') || '{}') }; } catch (e) { return { got: [] }; }
  },
  save(d) {
    try { localStorage.setItem('ww-llm', JSON.stringify({ ...this.saved(), ...d })); } catch (e) {}
  },
  async resume() {
    const { key, on } = this.saved(), modelObj = LLM_MODELS.find(m => m.key === key);
    if (!modelObj) return;
    this.selectedKey = key;
    updateLlmUI();
    if (!on || !(await this.detectGPU()).ok) return;
    try {
      this.webllmMod ||= await import(WEBLLM_URL);
      const cached = await this.webllmMod.hasModelInCache(this.pickModelId(modelObj, this.webllmMod));
      if (this.loading || this.engine || this.selectedKey !== key) return; // 玩家已經自己動手了
      if (!cached) { // 檔案被瀏覽器清掉：不偷偷下載 1 GB，等玩家自己按
        this.save({ on: false, got: this.saved().got.filter(k => k !== key) });
        this.progressText = '瀏覽器清掉了之前下載的模型，要用的話需再下載一次。';
        updateLlmUI();
        return;
      }
      this.save({ on: false }); // 載入成功才會再設回 true：萬一記憶體不足當掉，下次打開不會又當一次
      await this.load(key);
    } catch (e) {} // 離線時抓不到引擎：維持內建規則引擎，下次連網再接回
  },

  isReady() {
    return this.enabled && this.status === 'ready' && !!this.engine;
  },

  async detectGPU() {
    if (this.gpu.checked) return this.gpu;
    if (this.gpuProbe) return this.gpuProbe; // 同時開啟設定視窗與按載入時共用同一次偵測
    this.gpuProbe = (async () => {
      if (typeof navigator === 'undefined' || !navigator.gpu) {
        this.gpu = { checked: true, ok: false, f16: false, reason: '此瀏覽器不支援 WebGPU（請使用 Chrome / Edge 113+ 或 Safari 26+）' };
        return this.gpu;
      }
      try {
        const adapter = await navigator.gpu.requestAdapter();
        if (!adapter) {
          this.gpu = { checked: true, ok: false, f16: false, reason: '找不到可用的 WebGPU 裝置（請確認瀏覽器已開啟硬體加速）' };
          return this.gpu;
        }
        const f16 = !!(adapter.features && adapter.features.has('shader-f16'));
        this.gpu = { checked: true, ok: true, f16, reason: f16 ? '支援 WebGPU（FP16 加速）' : '支援 WebGPU（FP32 相容模式）' };
      } catch (err) {
        this.gpu = { checked: true, ok: false, f16: false, reason: 'WebGPU 偵測失敗：' + (err?.message || err) };
      }
      return this.gpu;
    })().finally(() => { this.gpuProbe = null; });
    return this.gpuProbe;
  },

  pickModelId(modelObj, mod) {
    const prefer = this.gpu.f16 ? modelObj.f16 : modelObj.f32;
    const list = mod?.prebuiltAppConfig?.model_list;
    if (Array.isArray(list)) {
      if (list.some(m => m.model_id === prefer)) return prefer;
      if (list.some(m => m.model_id === modelObj.f16)) return modelObj.f16;
      if (list.some(m => m.model_id === modelObj.f32)) return modelObj.f32;
    }
    return prefer;
  },

  async load(modelKey) {
    if (this.loading) return this.loading;
    this.loading = this._load(modelKey);
    try { return await this.loading; } finally { this.loading = null; }
  },

  async _load(modelKey) {
    if (modelKey) this.selectedKey = modelKey;
    const modelObj = LLM_MODELS.find(m => m.key === this.selectedKey) || LLM_MODELS[0];
    await this.detectGPU();
    if (!this.gpu.ok) {
      this.status = 'error';
      this.enabled = false;
      this.progressText = this.gpu.reason;
      updateLlmUI();
      return false;
    }

    // 若已載入相同模型，直接啟用
    const wantId = this.pickModelId(modelObj, this.webllmMod);
    if (this.engine && this.loadedId === wantId) {
      this.enabled = true;
      this.status = 'ready';
      this.progress = 1;
      this.progressText = `已就緒：${modelObj.label}（快取啟用）`;
      this.save({ key: modelObj.key, on: true });
      updateLlmUI();
      return true;
    }

    try { navigator.storage?.persist?.().catch(() => {}); } catch (e) {} // 請瀏覽器別自動清掉下載好的模型
    this.status = 'loading';
    this.enabled = false;
    this.progress = 0.02;
    this.progressText = '正在從 CDN 載入 WebLLM 引擎…';
    updateLlmUI();

    try {
      if (!this.webllmMod) {
        this.webllmMod = await import(WEBLLM_URL);
      }
      const targetId = this.pickModelId(modelObj, this.webllmMod);
      if (this.engine) {
        try { await this.engine.unload(); } catch (e) {}
        this.engine = null;
        this.loadedId = null;
      }

      this.engine = await this.webllmMod.CreateMLCEngine(targetId, {
        initProgressCallback: report => {
          this.progress = typeof report.progress === 'number' ? report.progress : this.progress;
          const pct = Math.round(this.progress * 100);
          this.progressText = /^Loading model from cache/.test(report.text) ? `從已下載的檔案載入 ${pct}%（不會重新下載）`
            : /^Fetching param/.test(report.text) ? `下載模型中 ${pct}%（只需下載一次）`
            : report.text || `模型載入中 ${pct}%`;
          updateLlmUI();
        },
      });
      this.loadedId = targetId;
      this.save({ key: modelObj.key, on: true, got: [...new Set([...this.saved().got, modelObj.key])] });
      this.status = 'ready';
      this.enabled = true;
      this.progress = 1;
      this.progressText = `✅ 已就緒：${modelObj.label}（本機 WebGPU 推論中）`;
      updateLlmUI();
      return true;
    } catch (err) {
      this.status = 'error';
      this.enabled = false;
      this.progressText = '載入失敗：' + (err?.message || String(err));
      updateLlmUI();
      return false;
    }
  },

  disable() {
    this.enabled = false;
    this.save({ on: false });
    this.clearQueue();
    if (this.status === 'ready') {
      this.progressText = '已暫停本機 AI（可一鍵重新啟用，無須重新下載）';
    }
    updateLlmUI();
    this.syncClients();
  },

  // queue 裡的 pendingLlm 被清掉後要通知多人連線的玩家，否則他們會停在那一句等
  syncClients() {
    if (typeof netSync === 'function') netSync();
  },

  async unload() {
    this.enabled = false;
    this.save({ on: false });
    this.clearQueue();
    if (this.engine) {
      try { await this.engine.unload(); } catch (e) {}
      this.engine = null;
      this.loadedId = null;
    }
    this.status = 'idle';
    this.progress = 0;
    this.progressText = '已釋放顯示記憶體並切回內建規則引擎。';
    updateLlmUI();
    this.syncClients();
  },

  clearQueue() {
    this.queue.forEach(j => { j.entry.pendingLlm = false; });
    this.queue.length = 0;
  },

  enqueueSpeech(entry, ctx) {
    if (!this.isReady() || !entry || !ctx) return;
    this.queue.push({ entry, ctx, gameId: S.gameId });
    this.drain();
  },

  async drain() {
    if (this.running) return;
    this.running = true;
    try {
      while (this.queue.length) {
        const job = this.queue.shift();
        try {
          if (this.isReady() && job.gameId === S.gameId) await this.runSpeechJob(job);
        } catch (e) {}
        job.entry.pendingLlm = false; // 多人連線的玩家等這個旗標才播這句
        try { netSync(); } catch (e) {}
      }
    } finally {
      this.running = false;
    }
  },

  sanitize(raw, speakerName) {
    if (!raw) return '';
    let txt = String(raw)
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/^[\s\S]*<\/think>/i, '') // 只剩結尾標籤：前面都是思考
      .replace(/<think>[\s\S]*/gi, '')
      .replace(/<\/?[a-z]*$/i, '') // 串流到一半的標籤
      .replace(/[\r\n]+/g, ' ')
      .replace(/^[「『"'\s]+|[」』"'\s]+$/g, '')
      .trim();
    // 沒加標籤的思考（在討論題目而不是講台詞）：整段不用，改回規則引擎的台詞
    if (/用[戶户]|使用者|(核心|發言|发言)意[圖图]|本次[發发]言|[字句][數数]|提示[詞词]|\b(the user|okay|i need to|let me)\b/i.test(txt)) return '';
    if (speakerName) {
      const safeName = String(speakerName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const prefixRe = new RegExp(`^(${safeName}|我)\\s*[：:]\\s*`);
      txt = txt.replace(prefixRe, '').trim();
    }
    if (txt.length > 68) {
      const cut = txt.slice(0, 68);
      const lastPunc = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('！'), cut.lastIndexOf('？'));
      txt = lastPunc >= 18 ? cut.slice(0, lastPunc + 1) : cut + '…';
    }
    return txt;
  },

  buildMessages(ctx) {
    const traitDesc = {
      calm: '冷靜理性、語氣沉穩',
      sharp: '敏銳犀利、重視邏輯與投票紀錄',
      keen: '直覺敏銳、語氣帶點神祕感',
      elder: '村中長老、口吻老成穩重',
      bold: '熱血直率、說話果斷有力',
      warm: '溫和友善、語氣誠懇',
      skeptic: '多疑謹慎、喜歡質疑細節',
      witty: '幽默機智、帶點調侃口吻',
    }[ctx.trait] || '自然口語';

    const sys = [
      '你正在參與一場繁體中文「狼人殺」圓桌對話。',
      '規則：全程只使用台灣繁體中文與台灣用語（如：資訊、品質、影片，不用信息、質量、視頻），用第一人稱口語發言，嚴格控制在 1 到 2 句（20～48 字）。',
      '禁止加上角色名前綴、禁止用引號或括號動作描寫、禁止承認自己是狼人（除非你是好人、公開自己的身分）。',
      '必須嚴格忠實傳達「本次發言核心意圖」裡的人名與查驗結果／女巫救人／立場，不可編造不存在的人名。不要用中國狼人殺術語（如表水、過麥、悍跳、對跳、金水、查殺、銀水、奶穿、狼坑、底牌、站邊、壓槍、帶節奏、倒鉤、出他、明牌），一律改用自然台灣口語白話。',
    ].join('');

    // 各身分的發言原則（只影響語氣與重點，內容仍以本次意圖為準）
    const roleTip = {
      村民: '先讓大家相信你是平民，再說出懷疑誰和理由；沒把握就請預言家幫忙查驗。',
      預言家: '清楚報出查驗對象、結果與驗他的理由，並帶大家投票。',
      女巫: '還沒公開身分前像平民一樣說話；公開後說明用藥對象與理由，態度強勢。',
      獵人: '還沒公開身分前像平民一樣低調；公開後強勢帶隊，提醒出局會開槍。',
      守衛: '還沒公開身分前像平民一樣說話；公開後交代守人的順序與理由。',
      騎士: '還沒翻牌前像平民一樣說話；決定決鬥時要果斷並說出理由。',
      共犯: '你幫狼人但不知道誰是狼；裝成好人或照你冒充的身分說話，絕不承認自己是共犯。',
      狼人: '模仿平民或你假冒的身分，理由要合乎邏輯，前後發言一致，不要急著替隊友辯護。',
    }[ctx.roleName];

    const user = [
      `你的名字：${ctx.name}（${ctx.title}，性格：${traitDesc}）`,
      `你的真實身分：${ctx.roleName}${ctx.wolfMates ? `（狼隊友：${ctx.wolfMates}，通常互相掩護，除非本次發言意圖明確要假裝跟著好人懷疑隊友）` : ''}`,
      roleTip ? `這個身分的發言原則：${roleTip}` : '',
      `目前場況：第 ${ctx.day} 天，存活玩家：${ctx.aliveNames}`,
      ctx.recent ? `近期關鍵紀錄：${ctx.recent}` : '',
      `本次發言核心意圖（請用你的性格自然說出來）：${ctx.intent}`,
    ].filter(Boolean).join('\n');

    return [
      { role: 'system', content: sys },
      { role: 'user', content: user },
    ];
  },

  async runSpeechJob(job) {
    const { entry, ctx, gameId } = job;
    const pid = ctx.id;
    try {
      // 等天亮／出局旁白播完再開始串流，避免氣泡與音效蓋過旁白
      if (typeof getTalkWaitMs === 'function') {
        const waitMs = Math.min(getTalkWaitMs(), 6500);
        if (waitMs > 120) {
          await new Promise(r => setTimeout(r, waitMs));
          if (!this.isReady() || gameId !== S.gameId) return;
        }
      }
      if (typeof showBubble === 'function') {
        showBubble(pid, '💭 思考發言中…', 8000);
      }
      const messages = this.buildMessages(ctx);
      const stream = await this.engine.chat.completions.create({
        messages,
        stream: true,
        temperature: 0.78,
        max_tokens: 90,
        // 只有 Qwen3 會思考；其他模型不能帶這個，會被塞進多餘的標籤
        ...(LLM_MODELS.some(m => m.qwen3 && [m.f16, m.f32].includes(this.loadedId)) && { extra_body: { enable_thinking: false } }),
      });

      let acc = '';
      let lastPaint = 0;
      for await (const chunk of stream) {
        if (!this.isReady() || gameId !== S.gameId) return;
        const delta = chunk.choices?.[0]?.delta?.content || '';
        if (delta) {
          acc += delta;
          const now = performance.now();
          if (now - lastPaint >= 90) {
            const partial = this.sanitize(acc, ctx.name);
            if (partial && partial.length >= 4 && typeof showBubble === 'function') {
              showBubble(pid, txt(partial), 4200);
              lastPaint = now;
            }
          }
        }
      }

      const finalText = this.sanitize(acc, ctx.name);
      if (gameId !== S.gameId) return;
      if (finalText.length < 4) throw new Error('沒有可用的台詞');

      const prefix = ctx.prefix || '';
      const fullText = prefix ? `${prefix}${finalText}` : finalText;
      entry.t = `${nm(pid)}：${fullText}`;
      entry.bubble = fullText;
      entry.llm = true;

      if (typeof playAnim === 'function') playAnim(pid, 'Talk', 1500);
      if (typeof showBubble === 'function') showBubble(pid, txt(fullText), 3400);
      if (typeof sfx === 'function') sfx('talk', (CHARS[pid] && CHARS[pid].pitch) || 1);
      if (typeof renderLog === 'function') renderLog(true);
    } catch (err) {
      // 推論失敗時無縫保留規則引擎生成的原台詞
      if (typeof showBubble === 'function' && entry.bubble) {
        showBubble(pid, txt(entry.bubble), 2600);
      }
    }
  },
};

function updateLlmUI() {
  const btn = document.getElementById('btn-llm');
  if (btn) {
    if (LLM.status === 'loading') {
      btn.textContent = `🤖 載入中 ${Math.round(LLM.progress * 100)}%`;
      btn.classList.remove('off', 'active');
    } else if (LLM.isReady()) {
      const m = LLM_MODELS.find(x => x.f16 === LLM.loadedId || x.f32 === LLM.loadedId)
        || LLM_MODELS.find(x => x.key === LLM.selectedKey);
      btn.textContent = `🤖 AI：${m ? m.label.split('（')[0] : '已啟用'}`;
      btn.classList.add('active');
      btn.classList.remove('off');
    } else {
      btn.textContent = '🤖 本機AI：關';
      btn.classList.remove('active');
      btn.classList.add('off');
    }
  }

  const gpuEl = document.getElementById('llm-gpu');
  if (gpuEl) {
    gpuEl.textContent = LLM.gpu.checked
      ? (LLM.gpu.ok ? `✅ ${LLM.gpu.reason}` : `⚠️ ${LLM.gpu.reason}`)
      : '正在偵測 WebGPU 環境…';
    gpuEl.className = 'llm-gpu ' + (LLM.gpu.ok ? 'ok' : (LLM.gpu.checked ? 'warn' : ''));
  }

  const barEl = document.getElementById('llm-bar');
  const txtEl = document.getElementById('llm-status');
  if (barEl) barEl.style.width = `${Math.round(Math.max(0, Math.min(1, LLM.progress)) * 100)}%`;
  if (txtEl) txtEl.textContent = LLM.progressText;

  document.querySelectorAll('[data-llm-model]').forEach(el => {
    el.classList.toggle('on', el.dataset.llmModel === LLM.selectedKey);
    el.disabled = LLM.status === 'loading';
  });

  const loadBtn = document.getElementById('llm-load');
  const disableBtn = document.getElementById('llm-disable');
  const unloadBtn = document.getElementById('llm-unload');
  if (loadBtn) {
    loadBtn.disabled = LLM.status === 'loading' || (LLM.gpu.checked && !LLM.gpu.ok);
    loadBtn.textContent = LLM.status === 'loading'
      ? `載入中 ${Math.round(LLM.progress * 100)}%…`
      : (LLM.isReady() ? '✅ 重新載入所選模型' : LLM.saved().got.includes(LLM.selectedKey) ? '🚀 啟用（已下載過）' : '🚀 下載並啟用 WebLLM');
  }
  if (disableBtn) disableBtn.hidden = !LLM.isReady();
  if (unloadBtn) unloadBtn.hidden = !LLM.engine || LLM.status === 'loading';
}

function bindLlmModal() {
  const modal = document.getElementById('llm-modal');
  const openBtn = document.getElementById('btn-llm');
  const closeBtn = document.getElementById('llm-close');
  const listEl = document.getElementById('llm-models');

  if (listEl) {
    listEl.innerHTML = LLM_MODELS.map(m => `
      <button class="chip${m.key === LLM.selectedKey ? ' on' : ''}" data-llm-model="${m.key}">
        <strong>${m.label} <span class="msize">${m.size}</span></strong>
        <small>${m.desc}</small>
      </button>
    `).join('');
    listEl.querySelectorAll('[data-llm-model]').forEach(el => {
      el.onclick = () => {
        LLM.selectedKey = el.dataset.llmModel;
        updateLlmUI();
      };
    });
  }

  if (openBtn && modal) {
    openBtn.onclick = async () => {
      modal.hidden = false;
      updateLlmUI();
      await LLM.detectGPU();
      updateLlmUI();
    };
  }
  if (closeBtn && modal) closeBtn.onclick = () => { modal.hidden = true; };
  if (modal) {
    modal.addEventListener('click', e => { if (e.target === modal) modal.hidden = true; });
  }
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && modal && !modal.hidden) modal.hidden = true;
  });

  const loadBtn = document.getElementById('llm-load');
  const disableBtn = document.getElementById('llm-disable');
  const unloadBtn = document.getElementById('llm-unload');
  if (loadBtn) loadBtn.onclick = () => LLM.load(LLM.selectedKey);
  if (disableBtn) disableBtn.onclick = () => LLM.disable();
  if (unloadBtn) unloadBtn.onclick = () => LLM.unload();

  updateLlmUI();
  LLM.resume();
}
