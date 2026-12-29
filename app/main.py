"""MKU Interactive Play giriş noktası."""
import os
import sys

# Chromium: ses otomatik oynatma, GPU rasterleştirme; dış ağ kullanılmaz
os.environ.setdefault("QTWEBENGINE_CHROMIUM_FLAGS", "--autoplay-policy=no-user-gesture-required --enable-gpu-rasterization --ignore-gpu-blocklist --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows")

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mku.app import main  # noqa: E402

if __name__ == "__main__":
    if "--kontrol" in sys.argv:
        from mku.kontrol import run
        sys.exit(run(sys.argv))
    sys.exit(main())
