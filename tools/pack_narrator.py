# 把 Colab（tools/narrator_tts.ipynb）產生的旁白 wav 打包成 audio/narrator.mp3 + audio/narrator.json
# 用法：python3 tools/pack_narrator.py <解壓後的 narrator_clips 資料夾> [補錄資料夾 ...]（後面的資料夾補上／覆蓋同 id 的句子）
# 每句去頭尾靜音、接成一個檔（句間 0.25 秒空白），整體響度統一到 -16 LUFS；json 記每句 [起點秒, 長度秒]
import json, pathlib, subprocess, sys, tempfile, wave

SR, GAP = 24000, 0.25
out = pathlib.Path(__file__).resolve().parent.parent / 'audio'
manifest, src = {}, {}
for d in map(pathlib.Path, sys.argv[1:]):
    data = json.loads((d / 'manifest.json').read_text(encoding='utf-8'))
    for k in data.get('_drop', []):   # 補錄批標記的舊句（句子表已拿掉）；後面的資料夾仍可補回
        manifest.pop(k, None)
        src.pop(k, None)
    for k, v in data.items():
        if k != '_drop':
            manifest[k], src[k] = v, d
ids = [k for k in manifest if not k.startswith('_')]
trim = ('silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,'
        'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse')

clips, pcm, pos = {}, bytearray(), 0
gap = b'\0\0' * int(SR * GAP)
with tempfile.TemporaryDirectory() as tmp:
    for cid in ids:
        t = pathlib.Path(tmp) / f'{cid}.wav'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src[cid] / f'{cid}.wav'), '-af', trim,
                        '-ac', '1', '-ar', str(SR), '-sample_fmt', 's16', str(t)], check=True)
        with wave.open(str(t)) as w:
            frames = w.readframes(w.getnframes())
        n = len(frames) // 2
        assert n > SR * 0.3, f'{cid} 太短（{n / SR:.2f}s），可能是空白'
        clips[cid] = [round(pos / SR, 3), round(n / SR, 3)]
        pcm += frames + gap
        pos += n + len(gap) // 2
        if manifest[cid].get('cer', 0) > 0.1:
            print(f'注意 {cid}：Whisper 聽成「{manifest[cid]["asr"]}」（CER {manifest[cid]["cer"]}）')
    raw = pathlib.Path(tmp) / 'all.wav'
    with wave.open(str(raw), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(bytes(pcm))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11',
                    '-ar', str(SR), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', str(out / 'narrator.mp3')], check=True)

(out / 'narrator.json').write_text(json.dumps({'voice': manifest.get('_voice'), 'clips': clips},
                                              ensure_ascii=False, indent=1), encoding='utf-8')
print(f'{len(clips)} 句，共 {pos / SR:.1f} 秒 → audio/narrator.mp3（{(out / "narrator.mp3").stat().st_size // 1024} KB）')
