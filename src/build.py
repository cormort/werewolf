# 潔淨組裝 index.html：src/head.html + src/words.js + src/game.js + src/llm.js + src/audio.js + src/tts.js + src/net.js + src/three.js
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
