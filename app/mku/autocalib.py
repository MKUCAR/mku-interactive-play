"""Otomatik projeksiyon kalibrasyonu: projektör sırayla beyaz noktalar yansıtır, kamera
siyah referans ile fark görüntüsünden nokta merkezini bulur. Görüntü yalnız bellekte işlenir.
"""
from __future__ import annotations

import numpy as np

try:
    import cv2
except ImportError:  # pragma: no cover
    cv2 = None


def to_gray(img: np.ndarray) -> np.ndarray:
    if img.ndim == 2:
        return img.astype(np.float32)
    return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)


def average(frames: list[np.ndarray]) -> np.ndarray:
    return np.mean([to_gray(f) for f in frames], axis=0)


def detect_blob(ref: np.ndarray, lit: np.ndarray, min_area_frac: float = 2e-5, max_area_frac: float = 0.06,
                min_contrast: float = 18.0) -> dict | None:
    """ref/lit: gri (float) ortalama kareler. Dönüş: normalize merkez + güven ölçüleri veya None."""
    h, w = ref.shape[:2]
    diff = np.clip(lit - ref, 0, 255).astype(np.float32)
    diff = cv2.GaussianBlur(diff, (0, 0), 2.0)
    peak = float(diff.max())
    if peak < min_contrast:
        return None
    thr = max(min_contrast * 0.6, peak * 0.45)
    mask = (diff >= thr).astype(np.uint8)
    n, labels, stats, cents = cv2.connectedComponentsWithStats(mask, 8)
    best, best_score = None, -1.0
    for i in range(1, n):
        area = stats[i, cv2.CC_STAT_AREA]
        if area < min_area_frac * w * h or area > max_area_frac * w * h:
            continue
        bw, bh = stats[i, cv2.CC_STAT_WIDTH], stats[i, cv2.CC_STAT_HEIGHT]
        fill = area / max(1, bw * bh)
        aspect = min(bw, bh) / max(1, max(bw, bh))
        m = labels == i
        energy = float(diff[m].sum())
        score = energy * (0.4 + fill) * (0.3 + aspect)
        if score > best_score:
            ys, xs = np.nonzero(m)
            wts = diff[ys, xs]
            cx = float((xs * wts).sum() / wts.sum())
            cy = float((ys * wts).sum() / wts.sum())
            best_score = score
            best = {"x": (cx + 0.5) / w, "y": (cy + 0.5) / h, "area": int(area), "peak": peak, "fill": round(float(fill), 3),
                    "aspect": round(float(aspect), 3)}
    if best is None:
        return None
    # ikinci en güçlü bileşen yarışıyorsa (yansıma, ışık değişimi) belirsiz say
    best["components"] = int(n - 1)
    return best


def synth_scene(w: int, h: int, H_game_to_cam: np.ndarray, blob: tuple[float, float] | None, r_game: float = 18,
                noise: float = 4.0, ambient: float = 40.0, rng: np.random.Generator | None = None) -> np.ndarray:
    """Test amaçlı sentetik kamera karesi: oyun noktasını perspektifle kameraya yansıtır."""
    rng = rng or np.random.default_rng(0)
    img = np.full((h, w), ambient, np.float32)
    # projeksiyon alanı hafif aydınlık (siyah görüntü bile tam siyah değildir)
    quad = np.array([[0, 0], [1280, 0], [1280, 720], [0, 720]], float)
    cam = _apply(H_game_to_cam, quad)
    cv2.fillConvexPoly(img, (cam * [w, h]).astype(np.int32), ambient + 12)
    if blob is not None:
        c = _apply(H_game_to_cam, [blob])[0] * [w, h]
        e = _apply(H_game_to_cam, [(blob[0] + r_game, blob[1])])[0] * [w, h]
        rad = max(1.5, float(np.hypot(*(e - c))))
        cv2.circle(img, (int(round(c[0])), int(round(c[1]))), int(round(rad)), 230, -1, lineType=cv2.LINE_AA)
    img += rng.normal(0, noise, img.shape).astype(np.float32)
    return np.clip(img, 0, 255).astype(np.uint8)


def _apply(H, pts):
    p = np.asarray(pts, float)
    q = np.c_[p, np.ones(len(p))] @ np.asarray(H, float).T
    return q[:, :2] / q[:, 2:3]
