"""Ayak hizalama: oyuncu projeksiyondaki yıldızlara basar, ölçülen ayak noktası ile
hedef arasındaki fark alana yayılmış bir düzeltme olarak (öteleme veya afin) hesaplanır.

İskelet modelinin ayak tahmini kameraya göre yön/uzaklığa bağlı sapabilir; tek noktadan
öteleme alanın ortasını düzeltir ama kenarlarda hata bırakır. 3+ noktada afin düzeltme
(ölçek + eğim + öteleme) bu hatayı azaltır."""
from __future__ import annotations

import numpy as np

# oyun koordinatları (1280x720); kenarlardan içeride, çocuğun rahat basabileceği yerler
TARGETS = [(640.0, 400.0), (300.0, 220.0), (980.0, 220.0), (980.0, 560.0), (300.0, 560.0)]
IDENTITY = [1.0, 0.0, 0.0, 0.0, 1.0, 0.0]


def fit(measured, targets, max_scale_dev=0.35, max_shift=300.0):
    """measured -> targets eşlemesi. 1–2 nokta: öteleme; 3+: afin (en küçük kareler).
    Döndürür: 6 elemanlı [a, b, c, d, e, f]  x' = a x + b y + c, y' = d x + e y + f.
    Makul olmayan sonuç (aşırı ölçek/öteleme) için öteleme düzeltmesine düşer."""
    m = np.asarray(measured, float).reshape(-1, 2)
    t = np.asarray(targets, float).reshape(-1, 2)
    if len(m) == 0:
        return list(IDENTITY)
    shift = np.median(t - m, axis=0)
    trans = [1.0, 0.0, float(shift[0]), 0.0, 1.0, float(shift[1])]
    if len(m) < 3:
        return trans
    A = np.hstack([m, np.ones((len(m), 1))])
    sol, *_ = np.linalg.lstsq(A, t, rcond=None)       # 3x2
    aff = [float(sol[0, 0]), float(sol[1, 0]), float(sol[2, 0]), float(sol[0, 1]), float(sol[1, 1]), float(sol[2, 1])]
    M = np.array([[aff[0], aff[1]], [aff[3], aff[4]]])
    sv = np.linalg.svd(M, compute_uv=False)
    centre = apply(aff, (640.0, 360.0))
    if (np.any(np.abs(sv - 1.0) > max_scale_dev) or np.linalg.det(M) <= 0
            or np.hypot(centre[0] - 640.0, centre[1] - 360.0) > max_shift):
        return trans
    return aff


def apply(c, p):
    x, y = float(p[0]), float(p[1])
    return [c[0] * x + c[1] * y + c[2], c[3] * x + c[4] * y + c[5]]


def residuals(c, measured, targets):
    return [float(np.hypot(*(np.subtract(apply(c, mp), tp)))) for mp, tp in zip(measured, targets)]


def from_settings(settings) -> list:
    c = settings.get("foot_corr")
    if isinstance(c, (list, tuple)) and len(c) == 6:
        return [float(v) for v in c]
    off = settings.get("foot_offset", [0.0, 0.0]) or [0.0, 0.0]
    return [1.0, 0.0, float(off[0]), 0.0, 1.0, float(off[1])]
