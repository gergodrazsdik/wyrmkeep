"""Put the prototype's sources and pictures into one page: docs/prototype/index.html."""
import base64
import json
from pathlib import Path

SRC = Path(__file__).resolve().parent


def text(name):
    return (SRC / name).read_text().rstrip()


def picture(name):
    data = (SRC / "carve" / f"{name}.webp").read_bytes()
    return "data:image/webp;base64," + base64.b64encode(data).decode()


carving = json.loads(text("carve/frame.json"))
names = ["frame", "leaves", *carving["parts"], "stone", "wraith"]
carving["img"] = {name: picture(name) for name in names}

page = text("page.html")
for slot, code in {
    "ENGINE": text("engine.js"),
    "WYRM3D": text("wyrm3d.js"),
    "CARVING": "/* ---------- the carved frame, drawn ahead of time: pictures, ivy leaves, lit windows ---------- */\n"
    + "const CARVING = "
    + json.dumps(carving, separators=(",", ":"))
    + ";",
    "FX": text("fx.js"),
}.items():
    page = page.replace(f"/*{slot}*/", code)
(SRC.parent / "index.html").write_text(page + "\n")
