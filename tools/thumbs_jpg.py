"""thumbs.cjs'in yazdığı PNG'leri panelin kullandığı 480x270 JPG'lere çevirir ve PNG'leri siler.
Kullanım: .venv/Scripts/python.exe tools/thumbs_jpg.py
"""
from pathlib import Path

from PIL import Image

THUMBS = Path(__file__).resolve().parent.parent / "app" / "web" / "assets" / "thumbs"

for png in sorted(THUMBS.glob("*.png")):
    im = Image.open(png).convert("RGB").resize((480, 270), Image.LANCZOS)
    jpg = png.with_suffix(".jpg")
    im.save(jpg, quality=84, optimize=True)
    png.unlink()
    print(f"{jpg.name} {jpg.stat().st_size // 1024} KB")
