"""PyInstaller çıktısından çalışma zamanında gerekmeyen dosyaları siler (yalnız build/dist içinde).
Kullanım: python packaging/prune.py build/dist/MKUInteractivePlay"""
import shutil, sys
from pathlib import Path

root = Path(sys.argv[1]).resolve() / "_internal"
assert root.is_dir() and "dist" in root.parts, root
qt = root / "PySide6"
removed = 0

def rm(p: Path):
    global removed
    if p.is_dir():
        removed += sum(f.stat().st_size for f in p.rglob("*") if f.is_file()); shutil.rmtree(p)
    elif p.exists():
        removed += p.stat().st_size; p.unlink()

for p in (qt / "resources").glob("*debug*"): rm(p)
for p in (qt / "resources").glob("qtwebengine_devtools_resources*"): rm(p)
rm(qt / "qml")
for p in (qt / "translations").glob("*.qm"):
    if not (p.stem.endswith("_tr") or p.stem.endswith("_en")): rm(p)
for p in (qt / "translations" / "qtwebengine_locales").glob("*.pak"):
    if p.stem not in ("tr", "en-US"): rm(p)
for p in (root / "cv2").glob("opencv_videoio_ffmpeg*.dll"): rm(p)
# Visual C++ çalışma zamanı kurulu olmayan bilgisayarlar için: kopyaları DLL arama köküne koy
for p in qt.glob("MSVCP140*.dll"): shutil.copy2(p, root / p.name)
print(f"silinen: {removed / 1e6:.0f} MB")
