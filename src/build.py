# 組出 index.html：src/head.html + v1 的遊戲邏輯（拿掉 2D face/render）+ src/three.js
import re, pathlib
d = pathlib.Path(__file__).parent
v1 = (d / "game-2d.html").read_text()
js = v1[v1.index("<script>\n{") + 10: v1.rindex("}\n</script>")]
js = re.sub(r"\nfunction face\(.*?\n}\n", "\n", js, count=1, flags=re.S)
js = re.sub(r"\nfunction render\(\)\{.*?\n}\n", "\n" + (d / "three.js").read_text() + (d / "audio.js").read_text() + "\n", js, count=1, flags=re.S)
assert "function face" not in js and js.count("function render()") == 1
out = (d / "head.html").read_text() + (
    "<script type=\"module\">\nimport * as THREE from 'three';\n"
    "import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';\n"
    "import {OrbitControls} from 'three/addons/controls/OrbitControls.js';\n{"
    + js + "}\n</script>\n</body>\n</html>\n")
(d.parent / "index.html").write_text(out)
print("ok", len(out))
