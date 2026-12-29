"""Zemin dokunma algılaması (projeksiyon tahmini ile ön plan).

Fikir: Projektörün o anda ne yansıttığını biliyoruz (sahne küçük kareleri). Fotometrik model
(siyah ve beyaz referans kareleri) ile kameranın "boş zeminde" görmesi gereken görüntü tahmin
edilir; gerçek kareden farkı büyük olan bölgeler ayak/bacaktır. Yalnızca ayaklar görünse de
çalışır; iskelet modeline gerek yoktur. Gecikme için son birkaç sahne karesinin en iyi eşleşeni
kullanılır, böylece hareketli balonlar "ayak" sanılmaz.

Koordinatlar: kamera normalize (0..1), oyun pikseli (W=1280, H=720). H: kamera_norm -> oyun.
Görüntü KAYDETMEZ; yalnız bellekte çalışır.
"""
from __future__ import annotations

import base64
import time
from collections import deque
from dataclasses import dataclass, field

import numpy as np

try:
    import cv2
except Exception:  # pragma: no cover
    cv2 = None

GW, GH = 1280, 720          # oyun koordinatları
CW, CH = 320, 240           # işleme çözünürlüğü (kamera uzayı)
SW, SH = 160, 90            # sahne küçük karesi
GAMMA = 2.2


def to_small_gray(bgr_or_gray: np.ndarray) -> np.ndarray:
    g = bgr_or_gray if bgr_or_gray.ndim == 2 else cv2.cvtColor(bgr_or_gray, cv2.COLOR_BGR2GRAY)
    return cv2.resize(g, (CW, CH), interpolation=cv2.INTER_AREA).astype(np.float32)


def decode_stage(b64: str) -> np.ndarray | None:
    try:
        raw = np.frombuffer(base64.b64decode(b64), np.uint8)
    except Exception:
        return None
    if raw.size != SW * SH:
        return None
    return raw.reshape(SH, SW).astype(np.float32)


def game_to_cam_map(H: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Her kamera (CW×CH) pikseli için sahne küçük karesindeki örnekleme koordinatları ve alan maskesi."""
    xs = (np.arange(CW) + 0.5) / CW
    ys = (np.arange(CH) + 0.5) / CH
    X, Y = np.meshgrid(xs, ys)
    P = np.stack([X.ravel(), Y.ravel(), np.ones(X.size)], 0)
    Q = np.asarray(H, float) @ P
    gx, gy = Q[0] / Q[2], Q[1] / Q[2]
    mx = (gx / GW * SW - 0.5).reshape(CH, CW).astype(np.float32)
    my = (gy / GH * SH - 0.5).reshape(CH, CW).astype(np.float32)
    inside = ((gx > 6) & (gx < GW - 6) & (gy > 6) & (gy < GH - 6)).reshape(CH, CW)
    return mx, my, inside


@dataclass
class Photometric:
    """Kamera uzayında piksel başına: kamera = b + a * (sahne/255)^gamma."""
    black: np.ndarray        # CH×CW
    white: np.ndarray        # CH×CW

    @property
    def a(self):
        return np.clip(self.white - self.black, 0, 255)

    def to_json(self) -> dict:
        enc = lambda m: base64.b64encode(np.clip(m, 0, 255).astype(np.uint8).tobytes()).decode()
        return {"w": CW, "h": CH, "black": enc(self.black), "white": enc(self.white)}

    @classmethod
    def from_json(cls, d: dict | None):
        if not d or d.get("w") != CW or d.get("h") != CH:
            return None
        dec = lambda s: np.frombuffer(base64.b64decode(s), np.uint8).reshape(CH, CW).astype(np.float32)
        return cls(dec(d["black"]), dec(d["white"]))


@dataclass
class OccFoot:
    id: int
    pos: np.ndarray            # oyun koordinatı
    cam: np.ndarray            # kamera normalize
    first: float
    last: float
    still_since: float
    grounded: bool = False
    land_seq: int = 0
    anchor: np.ndarray | None = None
    land_pos: np.ndarray | None = None
    hist: deque = field(default_factory=lambda: deque(maxlen=6))


class OcclusionDetector:
    def __init__(self, H: np.ndarray, photo: Photometric, *, k_frames: int = 6, thr_abs: float = 16.0, thr_rel: float = 0.15,
                 min_area: int = 30, max_area_frac: float = 0.35, dwell: float = 0.10, still_px: float = 90.0,
                 match_px: float = 140.0, adapt: float = 0.01):
        self.H = np.asarray(H, float)
        self.mx, self.my, self.inside = game_to_cam_map(self.H)
        self.photo = photo
        self.b = photo.black.copy()
        self.a = photo.a
        self.valid = self.inside & (self.a > 12)
        self.stage = deque(maxlen=k_frames)     # (t, CH×CW lineer ışık)
        self.thr_abs, self.thr_rel = thr_abs, thr_rel
        self.min_area, self.max_area = min_area, int(max_area_frac * self.valid.sum())
        self.dwell, self.still_px, self.match_px, self.adapt = dwell, still_px, match_px, adapt
        self.feet: list[OccFoot] = []
        self.next_id = 1
        self.mask = np.zeros((CH, CW), np.uint8)
        self.coverage = 0.0
        self.last_stage_t = 0.0

    # ---------------------------------------------------------------- sahne karesi
    def push_stage(self, small: np.ndarray, t: float | None = None):
        """small: SH×SW gri sahne (0..255, sRGB). Kamera uzayına çevirip lineer ışık olarak saklar."""
        warped = cv2.remap(small.astype(np.float32), self.mx, self.my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        lin = (np.clip(warped, 0, 255) / 255.0) ** GAMMA
        self.last_stage_t = t if t is not None else time.monotonic()
        self.stage.append((self.last_stage_t, lin.astype(np.float32)))

    def has_stage(self, now: float, max_age: float = 1.0) -> bool:
        return bool(self.stage) and now - self.last_stage_t < max_age

    # ---------------------------------------------------------------- algılama
    def residual(self, cam_small: np.ndarray) -> np.ndarray:
        best = None
        for _, lin in list(self.stage):   # sahne kareleri başka thread'den eklenir
            pred = self.b + self.a * lin
            r = np.abs(cam_small - pred)
            best = r if best is None else np.minimum(best, r)
        return best if best is not None else np.zeros_like(cam_small)

    def process(self, cam_small: np.ndarray, now: float) -> list[dict]:
        """cam_small: CH×CW gri kamera karesi. Dönüş: input.js ile uyumlu ayak listesi."""
        if not self.stage:
            return self._feet_out([], now)
        r = self.residual(cam_small)
        thr = np.maximum(self.thr_abs, self.thr_rel * self.a)
        m = ((r > thr) & self.valid).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
        self.mask = m
        self.coverage = float(m.sum()) / max(1, int(self.valid.sum()))
        # arka plan (ortam ışığı) yavaş uyarlama: yalnız ön plan olmayan ve sahnenin karanlık olduğu yerde
        frames = list(self.stage)
        if frames:
            lin = frames[-1][1]
            bg = (r < 0.5 * thr) & self.valid & (lin < 0.02) & (cv2.dilate(m, np.ones((5, 5), np.uint8)) == 0)
            self.b[bg] += self.adapt * (cam_small[bg] - self.b[bg])
        pts = []
        if self.coverage < 0.6:       # ışık değişimi/kamera oynaması: tüm alan değiştiyse ayak arama
            # aynı bacağın kopuk parçalarını dikeyde birleştirerek grupla; temas için özgün maske pikselleri
            grp = cv2.dilate(m, np.ones((9, 3), np.uint8))
            n, lab, st, _ = cv2.connectedComponentsWithStats(grp, 8)
            for i in range(1, n):
                sel = (lab == i) & (m > 0)
                area = int(sel.sum())
                if area < self.min_area or area > self.max_area:
                    continue
                ys, xs = np.nonzero(sel)
                pts.extend(self._contacts(xs, ys))
            # aynı bacağın üst parçası: altında (kameraya daha yakın) aynı hizada başka temas varsa at
            below = pts + [f.cam for f in self.feet if now - f.last < 0.3]
            pts = [p for p in pts if not any(abs(q[0] - p[0]) < 0.035 and q[1] > p[1] + 0.012 for q in below)]
        return self._feet_out(pts, now)

    def _contacts(self, xs: np.ndarray, ys: np.ndarray) -> list[np.ndarray]:
        """Bileşenin kameraya en yakın (alt) kenarı = zemine temas. İki ayak ayrıksa iki nokta."""
        ymax = ys.max()
        h = ys.max() - ys.min() + 1
        band = ys >= ymax - max(2, int(0.25 * h))
        bx, by = xs[band], ys[band]
        out = []
        order = np.sort(np.unique(bx))
        gaps = np.nonzero(np.diff(order) > 3)[0]
        groups = np.split(order, gaps + 1) if len(order) else []
        for g in groups[:2]:
            sel = np.isin(bx, g)
            if sel.sum() < 2:
                continue
            cx = (bx[sel].mean() + 0.5) / CW
            cy = (by[sel].max() - 0.5 + 0.5) / CH
            out.append(np.array([cx, cy]))
        return out

    def _feet_out(self, cam_pts: list[np.ndarray], now: float) -> list[dict]:
        game = []
        for c in cam_pts:
            q = self.H @ np.array([c[0], c[1], 1.0])
            if abs(q[2]) < 1e-9:
                continue
            g = q[:2] / q[2]
            if -40 <= g[0] <= GW + 40 and -40 <= g[1] <= GH + 40:
                game.append((g, c))
        # en yakın komşu eşleştirme
        used = set()
        for f in self.feet:
            best, bd = None, self.match_px
            for j, (g, c) in enumerate(game):
                if j in used:
                    continue
                d = float(np.hypot(*(g - f.pos)))
                if d < bd:
                    best, bd = j, d
            if best is not None:
                used.add(best)
                g, c = game[best]
                f.pos = 0.6 * f.pos + 0.4 * g if bd < self.still_px else g
                ref = f.land_pos if f.grounded else f.anchor
                if ref is None or np.hypot(*(f.pos - ref)) > self.still_px:
                    # yeni yere kaydı: yerleşince yeniden tetiklensin
                    f.anchor = f.pos.copy()
                    f.still_since = now
                    f.grounded = False
                f.cam = c
                f.last = now
        for j, (g, c) in enumerate(game):
            if j not in used:
                self.feet.append(OccFoot(self.next_id, g, c, now, now, now))
                self.next_id += 1
        self.feet = [f for f in self.feet if now - f.last < 0.4]
        out = []
        for f in self.feet:
            if f.anchor is None:
                f.anchor = f.pos.copy()
            if not f.grounded and now - f.still_since >= self.dwell and now - f.last < 1e-6:
                f.grounded = True
                f.land_seq += 1
                f.land_pos = f.pos.copy()
            if now - f.last > 0.2:        # kısa kayıplarda (üstünden nesne geçmesi) ayak yerde sayılır
                f.grounded = False
            if now - f.last > 0.2:
                continue
            player = 1 if f.pos[0] < GW / 2 else 2
            out.append({"id": f"z{f.id}", "player": player, "x": float(f.cam[0]), "y": float(f.cam[1]),
                        "game": [float(f.pos[0]), float(f.pos[1])], "grounded": f.grounded, "land": f.land_seq,
                        "conf": 0.8, "source": "floor"})
        return out
