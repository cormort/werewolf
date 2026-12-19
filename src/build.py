# 潔淨組裝 index.html：src/head.html + src/words.js + src/game.js + src/llm.js + src/audio.js + src/tts.js + src/net.js + src/three.js + src/pwa.js
# 並產生離線用的 sw.js（src/sw.js + 檔案清單）；音檔、模型、圖示有換也要重跑
import hashlib
import json
import pathlib

d = pathlib.Path(__file__).parent
parts = [
    (d / "words.js").read_text(encoding="utf-8"),
    (d / "game.js").read_text(encoding="utf-8"),
    (d / "llm.js").read_text(encoding="utf-8"),
    (d / "audio.js").read_text(encoding="utf-8"),
    (d / "tts.js").read_text(encoding="utf-8"),
    (d / "net.js").read_text(encoding="utf-8"),
    (d / "three.js").read_text(encoding="utf-8"),
    (d / "pwa.js").read_text(encoding="utf-8"),
]
script = (
    "<script type=\"module\">\n"
    "import * as THREE from 'three';\n"
    "import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';\n"
    "import {OrbitControls} from 'three/addons/controls/OrbitControls.js';\n"
    "{\n" + "\n".join(parts) + "\n}\n"
    "</script>\n</body>\n</html>\n"
)
out = (d / "head.html").read_text(encoding="utf-8") + script
target = d.parent / "index.html"
target.write_text(out, encoding="utf-8")
print("ok", target.name, len(out), "bytes")

root = d.parent
files = [target, root / "manifest.webmanifest", root / "models/village.json", root / "audio/narrator.json",
         *sorted(root.glob("icons/*.png")), *sorted(root.glob("audio/**/*.mp3"))]
hashes = {f.relative_to(root).as_posix(): hashlib.sha256(f.read_bytes()).hexdigest()[:12] for f in files}
three = "https://cdn.jsdelivr.net/npm/three@0.170.0/"
assert three in out, "three 版本與 head.html 的 importmap 不一致"
libs = [three + p for p in ("build/three.module.js", "examples/jsm/loaders/GLTFLoader.js",
                            "examples/jsm/utils/BufferGeometryUtils.js", "examples/jsm/controls/OrbitControls.js")]
sw = (d / "sw.js").read_text(encoding="utf-8")
sw = sw.replace("/*FILES*/{}", json.dumps(hashes, indent=2)).replace("/*LIBS*/[]", json.dumps(libs, indent=2))
(root / "sw.js").write_text(sw, encoding="utf-8")
print("ok sw.js", len(files) + len(libs), "files")
