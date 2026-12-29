"""Kamera -> oyun uzayı geometrik kalibrasyonu.

Koordinat sözleşmesi (tek yerde tanımlı):
  * Kamera noktaları normalize [0,1] (x sağa, y aşağı), aynalama YOK. Önizleme ve
    izleme aynı ham kamera karesini kullanır; aynalama sadece operatör önizlemesinde
    görsel tercih olarak uygulanabilir ve tıklanan nokta geri çevrilir.
  * Oyun uzayı 1280x720 mantıksal piksel. Projektör viewport'u letterbox ise sahne
    bunu kendi içinde çözer; kalibrasyon her zaman mantıksal oyun uzayına yapılır.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field, asdict
from typing import Iterable, Sequence

import numpy as np

try:  # OpenCV opsiyonel: testler saf numpy ile de çalışır
    import cv2  # type: ignore
except Exception:  # pragma: no cover
    cv2 = None

GAME_W, GAME_H = 1280, 720
LEGACY_INSET = 12  # v0.5 demo köşe işaretleri 12 px içeride


class CalibrationError(ValueError):
    pass


def legacy_corner_targets() -> list[tuple[float, float]]:
    i = LEGACY_INSET
    return [(i, i), (GAME_W - i, i), (GAME_W - i, GAME_H - i), (i, GAME_H - i)]


def grid_points(nx: int, ny: int, margin_x: float = 90, margin_y: float = 80) -> list[tuple[float, float]]:
    xs = np.linspace(margin_x, GAME_W - margin_x, nx)
    ys = np.linspace(margin_y, GAME_H - margin_y, ny)
    return [(float(x), float(y)) for y in ys for x in xs]


def verification_points() -> list[tuple[float, float]]:
    """Kalibrasyon ızgarasından FARKLI 9+ nokta (kenarlar + merkez, kaydırılmış)."""
    pts = [(640, 360), (230, 170), (1050, 170), (1050, 550), (230, 550),
           (640, 140), (640, 600), (150, 360), (1130, 360), (420, 300), (860, 430)]
    return [(float(x), float(y)) for x, y in pts]


def _signed_turns(p: np.ndarray) -> np.ndarray:
    n = len(p)
    out = []
    for i in range(n):
        a, b, c = p[i], p[(i + 1) % n], p[(i + 2) % n]
        out.append((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]))
    return np.array(out)


def polygon_area(p: Sequence[Sequence[float]]) -> float:
    a = np.asarray(p, float)
    x, y = a[:, 0], a[:, 1]
    return float(0.5 * (np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1))))


def valid_quad(points: Sequence[Sequence[float]], min_area: float = 0.01) -> bool:
    """Dört köşe sıra (sol üst, sağ üst, sağ alt, sol alt) ve dışbükeylik kontrolü.

    Normalize kamera koordinatı için min_area görüntü alanının oranıdır.
    Saat yönü (y aşağı) ile tutarlı sıra şarttır; çapraz/karışık sıra reddedilir.
    """
    p = np.asarray(points, float)
    if p.shape != (4, 2) or not np.all(np.isfinite(p)):
        return False
    turns = _signed_turns(p)
    eps = 1e-6 * max(1.0, float(np.abs(p).max()) ** 2)
    if not (np.all(turns > eps) or np.all(turns < -eps)):
        return False
    # Kamera ters/aynalı monte edilebilir; yön serbest, ama çapraz (karışık) sıra
    # dışbükeylik testinde zaten reddedilir. Alan çok küçükse ret.
    return abs(polygon_area(p)) >= min_area


def _normalize_pts(p: np.ndarray):
    c = p.mean(axis=0)
    d = np.sqrt(((p - c) ** 2).sum(axis=1)).mean()
    s = math.sqrt(2) / d if d > 1e-12 else 1.0
    T = np.array([[s, 0, -s * c[0]], [0, s, -s * c[1]], [0, 0, 1]])
    ph = np.c_[p, np.ones(len(p))] @ T.T
    return ph, T


def dlt_homography(src: Sequence[Sequence[float]], dst: Sequence[Sequence[float]]) -> np.ndarray:
    """Normalize DLT (Hartley). >=4 nokta. Sonuç H[2,2]=1."""
    s = np.asarray(src, float)
    d = np.asarray(dst, float)
    if len(s) < 4 or len(s) != len(d):
        raise CalibrationError("En az dört eşleşen nokta gerekir")
    sh, Ts = _normalize_pts(s)
    dh, Td = _normalize_pts(d)
    A = []
    for (x, y, _), (u, v, _) in zip(sh, dh):
        A.append([-x, -y, -1, 0, 0, 0, u * x, u * y, u])
        A.append([0, 0, 0, -x, -y, -1, v * x, v * y, v])
    _, sv, Vt = np.linalg.svd(np.asarray(A))
    Hn = Vt[-1].reshape(3, 3)
    H = np.linalg.inv(Td) @ Hn @ Ts
    if abs(H[2, 2]) < 1e-12:
        raise CalibrationError("Dejenere homografi")
    return H / H[2, 2]


def apply_h(H: np.ndarray, pts: Iterable[Sequence[float]]) -> np.ndarray:
    p = np.asarray(list(pts), float).reshape(-1, 2)
    ph = np.c_[p, np.ones(len(p))] @ np.asarray(H, float).T
    w = ph[:, 2:3]
    with np.errstate(divide="ignore", invalid="ignore"):
        out = ph[:, :2] / w
    out[np.abs(w[:, 0]) < 1e-12] = np.nan
    return out


def condition_ok(H: np.ndarray, max_cond: float = 1e7) -> bool:
    H = np.asarray(H, float)
    if not np.all(np.isfinite(H)) or abs(np.linalg.det(H)) < 1e-12:
        return False
    return float(np.linalg.cond(H)) < max_cond


def error_stats(errors: Sequence[float]) -> dict:
    e = np.asarray(errors, float)
    if e.size == 0:
        return {"n": 0}
    return {
        "n": int(e.size),
        "median": float(np.median(e)),
        "rms": float(np.sqrt(np.mean(e ** 2))),
        "p95": float(np.percentile(e, 95)),
        "max": float(e.max()),
    }


@dataclass
class FloorCalibration:
    """Kaydedilen zemin/duvar profili."""
    H: list                         # kamera_norm -> oyun 3x3
    camera_id: str = ""
    camera_res: tuple = (0, 0)
    screen_id: str = ""
    screen_res: tuple = (0, 0)
    method: str = "manual4"
    cam_points: list = field(default_factory=list)
    game_points: list = field(default_factory=list)
    reproj: dict = field(default_factory=dict)
    verification: dict = field(default_factory=dict)
    floor_cm: tuple = (0.0, 0.0)    # kullanıcının metreyle ölçtüğü projeksiyon genişlik/yükseklik
    created: str = ""
    version: int = 1

    def to_json(self) -> dict:
        d = asdict(self)
        d["camera_res"] = list(self.camera_res)
        d["screen_res"] = list(self.screen_res)
        d["floor_cm"] = list(self.floor_cm)
        return d

    @classmethod
    def from_json(cls, d: dict) -> "FloorCalibration":
        H = np.asarray(d.get("H"), float)
        if H.shape != (3, 3) or not condition_ok(H):
            raise CalibrationError("Kayıtlı kalibrasyon bozuk")
        kw = {k: d[k] for k in cls.__dataclass_fields__ if k in d}
        kw["camera_res"] = tuple(kw.get("camera_res", (0, 0)))
        kw["screen_res"] = tuple(kw.get("screen_res", (0, 0)))
        kw["floor_cm"] = tuple(kw.get("floor_cm", (0.0, 0.0)))
        return cls(**kw)

    def matches(self, camera_id: str, camera_res, screen_id: str, screen_res) -> bool:
        return (self.camera_id == camera_id and tuple(self.camera_res) == tuple(camera_res)
                and self.screen_id == screen_id and tuple(self.screen_res) == tuple(screen_res))

    def cm_per_game_px(self) -> float | None:
        if self.floor_cm and self.floor_cm[0] > 0:
            return self.floor_cm[0] / GAME_W
        return None


def solve(cam_points: Sequence[Sequence[float]], game_points: Sequence[Sequence[float]],
          ransac_px: float = 20.0) -> tuple[np.ndarray, dict]:
    """Kamera normalize noktalarından oyun uzayına H çöz, doğrula ve hata raporla."""
    cam = np.asarray(cam_points, float)
    game = np.asarray(game_points, float)
    if len(cam) != len(game) or len(cam) < 4:
        raise CalibrationError("En az dört eşleşen nokta gerekir")
    if not np.all(np.isfinite(cam)) or not np.all(np.isfinite(game)):
        raise CalibrationError("Geçersiz nokta değeri")
    if len(cam) == 4 and not valid_quad(cam, min_area=0.004):
        raise CalibrationError("Köşe sırası veya alan geçersiz (sol üst, sağ üst, sağ alt, sol alt)")
    # Doğrusal (collinear) kontrol: noktaların kapsadığı alan
    hull_area = _hull_area(cam)
    if hull_area < 0.004:
        raise CalibrationError("Noktalar çok küçük bir alana veya bir çizgiye yığılmış")
    inliers = np.ones(len(cam), bool)
    if len(cam) > 4 and cv2 is not None:
        H, mask = cv2.findHomography(cam.astype(np.float32), game.astype(np.float32), cv2.RANSAC, ransac_px)
        if H is None:
            raise CalibrationError("Homografi çözülemedi")
        inliers = mask.ravel().astype(bool)
        H = dlt_homography(cam[inliers], game[inliers])
    else:
        H = dlt_homography(cam, game)
    if not condition_ok(H):
        raise CalibrationError("Homografi koşul sayısı kötü (dejenere)")
    proj = apply_h(H, cam)
    err = np.linalg.norm(proj - game, axis=1)
    stats = error_stats(err[inliers])
    stats["inlier_ratio"] = float(inliers.mean())
    stats["errors"] = [float(x) for x in err]
    # Yön koruması: kamera dörtgeni oyun dörtgenine ayna olmadan eşlenmeli değil; ayna serbest
    return H, stats


def _hull_area(p: np.ndarray) -> float:
    pts = sorted(map(tuple, p))
    if len(pts) < 3:
        return 0.0

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lower, upper = [], []
    for q in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], q) <= 0:
            lower.pop()
        lower.append(q)
    for q in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], q) <= 0:
            upper.pop()
        upper.append(q)
    hull = lower[:-1] + upper[:-1]
    return abs(polygon_area(hull))


def verify(H: np.ndarray, cam_points: Sequence[Sequence[float]], game_points: Sequence[Sequence[float]],
           cm_per_px: float | None = None) -> dict:
    """Bağımsız doğrulama noktalarında hata (oyun pikseli ve varsa cm)."""
    proj = apply_h(H, cam_points)
    err = np.linalg.norm(proj - np.asarray(game_points, float), axis=1)
    rep = error_stats(err)
    rep["errors"] = [float(x) for x in err]
    rep["p95_pct_width"] = rep.get("p95", 0) / GAME_W * 100 if rep.get("n") else None
    rep["pass_geom"] = bool(rep.get("n", 0) >= 9 and rep["p95_pct_width"] <= 2.0)
    if cm_per_px:
        rep["p95_cm"] = rep["p95"] * cm_per_px
        rep["max_cm"] = rep["max"] * cm_per_px
    return rep
