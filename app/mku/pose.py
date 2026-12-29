"""MediaPipe Pose Landmarker sarmalayıcı (VIDEO modu, 1–2 kişi, tamamen yerel/çevrimdışı)."""
from __future__ import annotations

import sys
import types
from pathlib import Path

import numpy as np

from .paths import MODEL_DIR

MODELS = {"lite": "pose_landmarker_lite.task", "full": "pose_landmarker_full.task", "heavy": "pose_landmarker_heavy.task"}


def _stub_sounddevice():
    # mediapipe içe aktarılırken sounddevice/PortAudio ses aygıtlarını tarar ve bazı
    # sistemlerde kilitlenir. Ses özelliği kullanılmadığından boş modülle değiştirilir.
    if "sounddevice" not in sys.modules:
        sys.modules["sounddevice"] = types.ModuleType("sounddevice")


def _stub_matplotlib():
    # mediapipe.tasks.python.vision içe aktarılırken drawing_utils "matplotlib.pyplot" ister; yalnızca
    # çizim yardımcılarında kullanılır. Paket boyutu için matplotlib EXE'ye konmadığından boş modül verilir.
    import importlib.util
    try:
        if importlib.util.find_spec("matplotlib") is not None:
            return
    except Exception:
        pass
    mpl = types.ModuleType("matplotlib")
    plt = types.ModuleType("matplotlib.pyplot")
    mpl.pyplot = plt
    sys.modules.setdefault("matplotlib", mpl)
    sys.modules.setdefault("matplotlib.pyplot", plt)


class PoseEstimator:
    def __init__(self, model: str = "full", num_poses: int = 2, model_dir: Path | None = None, conf: float = 0.5):
        _stub_sounddevice()
        _stub_matplotlib()
        import mediapipe as mp
        from mediapipe.tasks.python import BaseOptions, vision
        self.mp = mp
        path = Path(model_dir or MODEL_DIR) / MODELS.get(model, MODELS["full"])
        if not path.exists():
            raise FileNotFoundError(f"Poz modeli bulunamadı: {path}")
        opts = vision.PoseLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=str(path)),
            running_mode=vision.RunningMode.VIDEO, num_poses=num_poses,
            min_pose_detection_confidence=conf, min_pose_presence_confidence=conf, min_tracking_confidence=conf)
        self.lm = vision.PoseLandmarker.create_from_options(opts)
        self.model = model
        self.last_ts = 0

    def detect(self, bgr: np.ndarray, ts_ms: int) -> list[np.ndarray]:
        """BGR kare -> kişi başına (33,4) dizi: x, y (normalize), z, güven."""
        rgb = np.ascontiguousarray(bgr[:, :, ::-1])
        img = self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=rgb)
        ts = max(int(ts_ms), self.last_ts + 1)
        self.last_ts = ts
        res = self.lm.detect_for_video(img, ts)
        out = []
        for pose in res.pose_landmarks:
            out.append(np.array([[p.x, p.y, p.z, float(p.visibility or 0.0) * float(p.presence if p.presence is not None else 1.0)] for p in pose], float))
        return out

    def close(self):
        try:
            self.lm.close()
        except Exception:
            pass
