"""Assemble Frostlight Watch from the engine, game modules and static assets."""
import base64
import gzip
import json
from runpy import run_path
import tempfile
import sys
from pathlib import Path

DEST = Path(__file__).resolve().parent
SRC = DEST / "src"
ENGINE = DEST / "engine"
SCENES = SRC / "stages"
HEROES = SRC / "heroes.js"
START = "if (HASH.manual || HASH.ff) start(); else requestAnimationFrame(() => setTimeout(start, 0));"


def source(file):
    return file.read_text(encoding="utf-8")

def media_uri(file, mime):
    return "data:" + mime + ";base64," + base64.b64encode(file.read_bytes()).decode("ascii")


def build(output):
    engine = run_path(str(ENGINE / "tools/build.py"))
    three, native = engine["three_classic"](), engine["game"]()
    assert native.count(START) == 1, "Original launch hook has changed"
    scenes = json.loads(source(SCENES / "scenes.json"))
    assets = DEST / "assets"
    art = {s["id"]: media_uri(assets / (s["id"] + ".webp"), "image/webp") for s in scenes}
    rigs = {f.stem:base64.b64encode(gzip.compress(f.read_bytes(),compresslevel=9,mtime=0)).decode('ascii')
            for f in sorted((assets / "champions").glob("*.glb"))}
    assert len(rigs)==6, "Expected six champion models"
    modules = [HEROES, SCENES / "layout.js", SCENES / "kit.js"]
    modules += [SCENES / (s["file"] + ".js") for s in scenes]
    modules += [SRC / f for f in ("scenery-north.js","scenery-instruments.js","scenery-motion.js","live-preview.js",
        "champions.js","ui.js","fighters.js","runtime-loader.js","champion-actors.js","navigation.js","arena.js","kit-ranged.js","kit-fighters.js","kit-blades.js","combat.js","spell-fx-ranged.js","spell-fx-fighters.js","spell-fx-blades.js","feedback.js","controller.js")]
    payload = "\n".join(["window.duoArtwork="+json.dumps(art)+";",
        "const DUO_SCENES="+json.dumps(scenes,ensure_ascii=False)+";",
        "const duoRigData="+json.dumps(rigs)+";",
        *(source(f) for f in modules)])
    assert "</script" not in payload
    game = native.replace(START,payload)
    page = """<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta id="vp" name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>霜光守望 · 三英雄守城</title><meta name="theme-color" content="#0c1719">
<meta name="description" content="先选微缩战场，再从六位英雄中挑选三人。接管一位英雄，与两名队友守住八波敌军。">
<link rel="icon" href="data:,">
<!-- NATIVE-HUD-STYLES --></head><body><canvas id="gl" aria-label="战场，左键选择英雄，右键移动或攻击，QWER 施法"></canvas><canvas id="hud" hidden></canvas><canvas id="duo-effects" aria-hidden="true"></canvas><div id="safe"></div>"""
    font_css = "@font-face{font-family:CinderHUD;src:url(" + media_uri(assets/"hud/hud-latin.ttf","font/ttf") + ") format('truetype')}\n"
    font_css += "@font-face{font-family:FusionHUD;src:url(" + media_uri(assets/"hud/fusion-zh.woff2","font/woff2") + ") format('woff2')}\n"
    styles = font_css + "\n".join(source(SRC/f) for f in ("native-hud.css","menu-hud.css","battle-hud.css"))
    page = page.replace("<!-- NATIVE-HUD-STYLES -->", "<style>" + styles + "</style>")
    page += source(SRC / "shell.html").replace("<!-- NATIVE-HUD-SPRITES -->",source(assets/"hud/sprites.svg"))
    page += '<div id="duo-loading" hidden role="status"><strong class="cw-plate"></strong></div>'
    license_text = source(assets/"hud/FONT-LICENSES.txt") + "\n" + source(ENGINE/"LICENSE") + "\n" + source(ENGINE/"vendor/LICENSE-three.txt")
    page += '\n<!--\n'+license_text.replace("--","—")+'\n-->\n'
    page += "<script>"+three+"</script>\n<script>"+game+"</script></body></html>\n"
    with tempfile.NamedTemporaryFile(dir=output.parent, suffix=".building", delete=False) as buffer:
        temporary = Path(buffer.name)
        try:
            buffer.write(page.encode("utf-8"))
            buffer.close()
            temporary.replace(output)
        finally:
            if temporary.exists():
                temporary.unlink()
    print(f"{len(page.encode()):,} bytes · {len(scenes)} maps")


if __name__ == "__main__":
    build(Path(sys.argv[1]).resolve() if len(sys.argv)>1 else DEST / "index.html")
