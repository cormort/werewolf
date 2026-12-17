# 狼人殺 3D

單人 3D 狼人殺網頁遊戲：你和 7～8 位性格各異的電腦村民圍著燭光圓桌，夜晚襲擊、查驗、用藥，白天互動發言、平票 PK 與投票放逐。

**線上玩**：https://cormort.github.io/werewolf/

## 特色功能

- **多板子與身分體驗**：支援 `8人經典（預女獵）`、`8人純粹（預女）`、`9人標準（3狼·預女獵）`、`9人騎士（3狼·預女騎）`、`9人守衛（3狼·預女守）`，可隨機發牌或指定想體驗的身分
- **完整規則與混合式 AI（選配 WebLLM / WebGPU）**：內建動態懷疑度矩陣確保 100% 合法規則（獵人開槍、騎士白天決鬥、守衛守護與同守同救、女巫首夜可自救＆次夜不可自救、平票 PK（台上不投票）、遺言、票型推理、自由打字發言）；可於工具列一鍵啟用 **WebLLM（Qwen2.5 1.5B / 0.5B / Qwen3 1.7B）**，於瀏覽器本機 WebGPU 即時生成自然繁中對話與回應，免 API Key、不上傳資料
- **升級 3D 村莊與角色**：Blender 程序化低多邊形角色（含雙臂手勢骨架、5 款髮型、多款帽飾／眼鏡／鬍鬚／圍巾與狼人頭）、三支燭台圓桌、路燈與螢火蟲粒子，支援 3D 頭頂對話氣泡與日／夜／黃昏投票光影
- **多情緒配樂與音效**：夜晚懸疑、白天村莊、投票緊張三首配樂由 Google Gemini「創作音樂」生成（`audio/*.mp3`，循環時首尾交疊淡入淡出）；音檔載入前或失敗時改用 Web Audio 即時合成配樂。音效為即時合成，配樂／音效可分別開關
- **角色語音（TTS）**：旁白（天黑、天亮、出局、獵人開槍、騎士決鬥、平票、勝負）是小紅書 [FireRedTTS3](https://huggingface.co/FireRedTeam/FireRedTTS3)-Instruct 依文字描述設計的說書人聲線，預先錄好（`audio/narrator.mp3`）；電腦玩家發言（含 WebLLM 即時台詞）用瀏覽器內建語音合成念出，每個角色不同聲線與音高，念的時候配樂自動壓低；可於工具列「🗣️ 語音」關閉。聲音取決於系統裝的中文語音（macOS 有多種台灣中文語音）
- 原始 2D 版：[src/game-2d.html](src/game-2d.html)

## 重新產生

```bash
blender -b -P build_models.py   # 模型與動畫 → models/village.glb & models/village.json
python3 src/build.py            # src/ 模組組裝 → index.html
```

旁白錄音：在 Colab（GPU 執行階段）開 [tools/narrator_tts.ipynb](tools/narrator_tts.ipynb) 全部執行，下載 `narrator_clips.zip` 解壓後打包。預設只補錄線上 `narrator.json` 還沒有的句子，聲線沿用 `tools/narrator_voice.wav`；新句子跟原本那批 wav 一起打包：

```bash
python3 tools/pack_narrator.py <原本那批> <補錄這批>   # → audio/narrator.mp3 & audio/narrator.json
```
