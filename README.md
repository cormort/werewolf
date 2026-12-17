# 狼人殺 3D

單人狼人殺網頁遊戲：你和七位電腦村民圍著燭光圓桌，夜晚襲擊、查驗、用藥，白天發言投票。

**線上玩**：https://cormort.github.io/werewolf/

- 8 人局：2 狼人、預言家、女巫、4 村民
- three.js 3D 場景，可拖曳旋轉；角色動作（待機、說話、投票、倒地、狼嚎、歡呼）
- Web Audio 即時合成的日夜配樂與音效
- 原始 2D 版：[src/game-2d.html](src/game-2d.html)

## 重新產生

```bash
blender -b -P build_models.py   # 模型與動畫 → models/village.json
python3 src/build.py            # src/ 組成 index.html
```
