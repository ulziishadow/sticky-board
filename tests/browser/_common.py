"""
Хөтөч дээрх тестүүдийн нийтлэг хэсэг.

- BASE: апп-ын хаяг (run.py нь `vite preview`-г асаагаад STICKY_URL-д тавина)
- OUT: зураг, татсан файл хадгалах хавтас (tests/browser/out/<suite>/)
- FIX: туршилтын зураг (tests/browser/fixtures/)
- launch(p): Chromium (эсвэл STICKY_BROWSER=webkit)
- Mac дээр товчлолыг өөрөө хөрвүүлнэ: Control → ⌘, Home/End → ⌘←/⌘→ (Linux-д бичсэн тестүүд Mac дээр ч ажиллана)
"""
import os
import re
import shutil
import sys

from playwright.sync_api import sync_playwright  # noqa: F401  (тестүүд эндээс авна)
from playwright.sync_api import Keyboard, Locator

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get("STICKY_URL", "http://localhost:4173")
SUITE = os.environ.get("STICKY_SUITE", "manual")
OUT = os.path.join(HERE, "out", SUITE) + "/"
os.makedirs(OUT, exist_ok=True)
FIX = os.path.join(HERE, "fixtures") + "/"
MAC = sys.platform == "darwin"


def launch(p, **kw):
    """Тест ажиллуулах хөтөч. STICKY_BROWSER=webkit бол Safari-ийн хөдөлгүүр (Tauri-тэй адил)."""
    name = os.environ.get("STICKY_BROWSER", "chromium")
    exe = os.environ.get("STICKY_CHROME")  # өөрийн Chrome ашиглах бол
    if name == "chromium" and exe:
        kw.setdefault("executable_path", exe)
    if name != "chromium":
        kw.pop("args", None)
    return getattr(p, name).launch(**kw)


def tool(name):
    """Нэмэлт программ (soffice, pdftoppm) суусан эсэх — байхгүй бол тэр алхмыг алгасна."""
    return shutil.which(name) is not None


def pdf_info(path):
    """PDF-ийн хуудасны тоо, эхний хуудасны хэмжээ (pt) — нэмэлт программгүйгээр."""
    data = open(path, "rb").read().decode("latin-1")
    pages = len(re.findall(r"/Type\s*/Page(?![s\w])", data))
    m = re.search(r"/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]", data)
    w, h = (float(m.group(1)), float(m.group(2))) if m else (0.0, 0.0)
    return {"pages": pages, "w": w, "h": h}


# ---------- Mac: товчлол хөрвүүлэх ----------

_MAC_KEYS = {
    "End": "Meta+ArrowRight",
    "Home": "Meta+ArrowLeft",
    "Shift+End": "Shift+Meta+ArrowRight",
    "Shift+Home": "Shift+Meta+ArrowLeft",
    "Control+End": "Meta+ArrowDown",
    "Control+Home": "Meta+ArrowUp",
}


def mac_key(key: str) -> str:
    if key in _MAC_KEYS:
        return _MAC_KEYS[key]
    # Апп ⌘ ба Ctrl-ыг адил хүлээж авдаг; бичих хэсгийн үйлдэл (бүгдийг сонгох, тод) Mac дээр ⌘
    return re.sub(r"(^|\+)Control(?=\+)", r"\1Meta", key)


if MAC:
    _kb_press = Keyboard.press
    _loc_press = Locator.press

    def _press(self, key, *a, **kw):
        return _kb_press(self, mac_key(key), *a, **kw)

    def _lpress(self, key, *a, **kw):
        return _loc_press(self, mac_key(key), *a, **kw)

    Keyboard.press = _press
    Locator.press = _lpress
