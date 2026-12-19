# 狼人殺 3D

單人 3D 狼人殺網頁遊戲：你和 7～8 位性格各異的電腦村民圍著燭光圓桌，夜晚襲擊、查驗、用藥，白天互動發言、平票 PK 與投票放逐。

**線上玩**：https://cormort.github.io/werewolf/

## 特色功能

- **多板子與身分體驗**：支援 `8人經典（預女獵）`、`8人純粹（預女）`、`9人標準（3狼·預女獵）`、`9人騎士（3狼·預女騎）`、`9人守衛（3狼·預女守）`，可隨機發牌或指定想體驗的身分；開局可選「首夜不殺人」（第一晚只有預言家查驗，第二晚才開始襲擊）
- **完整規則與混合式 AI（選配 WebLLM / WebGPU）**：電腦會列舉「誰是狼」的所有組合，依查驗、對跳、票型、夜裡死人、決鬥與自己知道的事算出每人是狼的機率來投票、用藥、開槍；狼人會跟風衝票、刀威脅最大的人、謹慎悍跳。發言也會影響判斷：好人較願意跟信得過的神職投票、預言家會參考別人請他驗誰、說要投 A 卻投了 B 會被記上一筆。真人打字的發言另有關鍵字信任度（`SPEECH_RULES`，測試：`node tools/test_speech.js`）。100% 合法規則（獵人開槍、騎士白天決鬥、守衛守護與同守同救、女巫首夜可自救＆次夜不可自救、平票 PK（台上不投票）、遺言、票型推理、自由打字發言與 @ 點名（被點名的電腦會回應））；可於工具列一鍵啟用 **WebLLM（Qwen2.5 1.5B / 0.5B / Qwen3 1.7B）**，於瀏覽器本機 WebGPU 即時生成自然繁中對話與回應，免 API Key、不上傳資料
- **多人連線**：開房的人按「🌐 建立房間」，把邀請連結（`?room=代碼`）傳給朋友即可加入，空位由電腦補上；開房者可選「只當主持人」（不上座、看得到所有身分與夜晚行動）。房主的瀏覽器跑遊戲，透過 [PeerJS](https://peerjs.com/)（WebRTC）只傳給每位玩家他看得到的資訊；玩家斷線時改由電腦接手。語音聊天請另開 LINE／Discord。嚴格的公司／公部門網路可能擋 WebRTC 而連不上
- **升級 3D 村莊與角色**：Blender 程序化低多邊形角色（含雙臂手勢骨架、5 款髮型、多款帽飾／眼鏡／鬍鬚／圍巾與狼人頭）、三支燭台圓桌、路燈與螢火蟲粒子，支援 3D 頭頂對話氣泡與日／夜／黃昏投票光影
- **多情緒配樂與音效**：夜晚懸疑、白天村莊、投票緊張三首配樂由 Google Gemini「創作音樂」生成（`audio/*.mp3`，循環時首尾交疊淡入淡出）；音檔載入前或失敗時改用 Web Audio 即時合成配樂。音效為即時合成，配樂／音效可分別開關
- **旁白語音**：天黑、天亮、出局、獵人開槍、騎士決鬥、平票、勝負由說書人念出——小紅書 [FireRedTTS3](https://huggingface.co/FireRedTeam/FireRedTTS3)-Instruct 依文字描述設計的聲線，預先錄好（`audio/narrator.mp3`），念的時候配樂自動壓低；角色發言只顯示文字不念；可於工具列「🗣️ 旁白」關閉
- 原始 2D 版：[src/game-2d.html](src/game-2d.html)

## 重新產生

```bash
blender -b -P build_models.py   # 模型與動畫 → models/village.glb & models/village.json
python3 src/build.py            # src/ 模組組裝 → index.html
```

旁白錄音：在 Colab（GPU 執行階段）開 [tools/narrator_tts.ipynb](tools/narrator_tts.ipynb) 全部執行，下載 `narrator_clips.zip` 解壓後打包。預設只補錄線上 `narrator.json` 還沒有的句子，聲線沿用 `tools/narrator_voice.wav`；新句子跟原本那批 wav 一起打包：

```bash
python3 tools/pack_narrator.py <原本那批> <補錄這批>   # → audio/narrator.mp3 & audio/narrator.json
# 目前共四批（依序）：原始 67 句、騎士決鬥 27 句、不開槍 9 句、多人連線「阿遠」8 句
```
