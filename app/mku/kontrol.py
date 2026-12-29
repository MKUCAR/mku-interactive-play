"""Kurulum kontrolü: MKUInteractivePlay.exe --kontrol [sonuç.json]

Kamera ve pencere açmadan paketin eksiksiz olduğunu sınar: web dosyaları, poz modelleri ve
hareket algılama kütüphanesi. Sonuç JSON olarak yazılır; çıkış kodu 0 = sorun yok.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from .paths import APP_VERSION, MODEL_DIR, WEB_DIR, data_dir


def run(argv: list[str]) -> int:
    i = argv.index("--kontrol")
    out = Path(argv[i + 1]) if len(argv) > i + 1 else data_dir() / "kontrol.json"
    res: dict = {"surum": APP_VERSION, "paketli": bool(getattr(sys, "frozen", False))}

    def step(name, fn):
        try:
            res[name] = {"tamam": True, "bilgi": fn()}
        except Exception as e:
            res[name] = {"tamam": False, "hata": f"{type(e).__name__}: {e}"}

    def web():
        for f in ("panel.html", "stage.html"):
            if not (WEB_DIR / f).exists():
                raise FileNotFoundError(f)
        return sum(1 for p in WEB_DIR.rglob("*") if p.is_file())

    def pose():
        import numpy as np
        from .pose import MODELS, PoseEstimator
        for m in MODELS:
            if not (MODEL_DIR / MODELS[m]).exists():
                raise FileNotFoundError(MODELS[m])
            PoseEstimator(m).detect(np.zeros((480, 640, 3), np.uint8), 1)
        return list(MODELS)

    def camera_api():
        from .wincam import list_cameras      # yalnız listeler, kamera açılmaz
        return len(list_cameras())

    step("web", web)
    step("hareket_algilama", pose)
    step("kamera_listesi", camera_api)
    ok = all(v["tamam"] for v in res.values() if isinstance(v, dict))
    res["sonuc"] = "TAMAM" if ok else "SORUN VAR"
    out.write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0 if ok else 1
