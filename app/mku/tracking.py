"""Poz tabanlı oyuncu izleme: kişi kimliği, ayak tabanı, temas durumu, Neon Run
jestleri ve dans hareketleri.

Bu modül görüntü işlemez; MediaPipe (veya testte sentetik) landmark dizileri alır.
Landmark: (33, 4) dizi -> x, y normalize kamera, z, güven (visibility*presence).
"""
from __future__ import annotations

import math
import time
from collections import deque
from dataclasses import dataclass, field

import numpy as np

try:
    from scipy.optimize import linear_sum_assignment
except Exception:  # pragma: no cover
    linear_sum_assignment = None

from .filters import OneEuro2D
from .calib import apply_h, GAME_W, GAME_H

# MediaPipe Pose indeksleri
NOSE = 0
L_SH, R_SH = 11, 12
L_EL, R_EL = 13, 14
L_WR, R_WR = 15, 16
L_HIP, R_HIP = 23, 24
L_KNEE, R_KNEE = 25, 26
L_ANK, R_ANK = 27, 28
L_HEEL, R_HEEL = 29, 30
L_FOOT, R_FOOT = 31, 32

MIN_CONF = 0.5

DANCE_MOVES = ["ARMS_UP", "LEFT_UP", "RIGHT_UP", "T_POSE", "SQUAT", "JUMP", "STEP_LEFT", "STEP_RIGHT"]


def _pt(lm, i):
    return np.array([lm[i][0], lm[i][1]], float)


def _conf(lm, *idx):
    return float(min(lm[i][3] for i in idx))


def bbox_of(lm) -> tuple[float, float, float, float]:
    a = np.asarray(lm, float)
    vis = a[a[:, 3] > 0.3]
    if len(vis) == 0:
        vis = a
    return (float(vis[:, 0].min()), float(vis[:, 1].min()), float(vis[:, 0].max()), float(vis[:, 1].max()))


def iou(a, b) -> float:
    ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy
    ua = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / ua if ua > 1e-9 else 0.0


def foot_sole(lm, side: str):
    """Ayak tabanı tahmini: topuk ve ayak ucunun ağırlıklı ortalaması (ayak bileği yedek)."""
    heel, toe, ank = (L_HEEL, L_FOOT, L_ANK) if side == "L" else (R_HEEL, R_FOOT, R_ANK)
    pts, ws = [], []
    for i, w in ((heel, 0.45), (toe, 0.45), (ank, 0.10)):
        c = lm[i][3]
        if c >= 0.3:
            pts.append(_pt(lm, i))
            ws.append(w * c)
    if not ws:
        return None, 0.0
    p = np.average(np.array(pts), axis=0, weights=ws)
    conf = _conf(lm, heel, toe) if lm[heel][3] >= 0.3 and lm[toe][3] >= 0.3 else _conf(lm, ank) * 0.8
    return p, float(conf)


def hip_center(lm):
    return (_pt(lm, L_HIP) + _pt(lm, R_HIP)) / 2


def shoulder_center(lm):
    return (_pt(lm, L_SH) + _pt(lm, R_SH)) / 2


def torso_len(lm) -> float:
    return float(np.linalg.norm(shoulder_center(lm) - hip_center(lm)))


def shoulder_width(lm) -> float:
    return float(np.linalg.norm(_pt(lm, L_SH) - _pt(lm, R_SH)))


def knee_angle(lm, side: str) -> float:
    h, k, a = (L_HIP, L_KNEE, L_ANK) if side == "L" else (R_HIP, R_KNEE, R_ANK)
    v1 = _pt(lm, h) - _pt(lm, k)
    v2 = _pt(lm, a) - _pt(lm, k)
    c = np.dot(v1, v2) / (np.linalg.norm(v1) * np.linalg.norm(v2) + 1e-9)
    return math.degrees(math.acos(max(-1.0, min(1.0, c))))


# --------------------------------------------------------------------------- kişiler
@dataclass
class FootState:
    filt: OneEuro2D = field(default_factory=lambda: OneEuro2D(min_cutoff=1.5, beta=12.0, d_cutoff=4.0))
    pos: np.ndarray | None = None
    ground_y: float | None = None  # yerdeyken ayak tabanı yüksekliği (normalize)
    speed: float = 0.0
    grounded: bool = False
    still_since: float | None = None
    land_seq: int = 0
    conf: float = 0.0


@dataclass
class Track:
    tid: int
    slot: int                      # 1 = P1 (mavi), 2 = P2 (turuncu)
    hip: np.ndarray
    bbox: tuple
    last_seen: float
    hits: int = 1
    lm: np.ndarray | None = None
    feet: dict = field(default_factory=lambda: {"L": FootState(), "R": FootState()})
    baseline: dict | None = None   # nötr duruş
    hip_hist: deque = field(default_factory=lambda: deque(maxlen=90))
    jump_seq: int = 0
    last_jump: float = -9.0
    duck: bool = False
    lane: int = 0
    moves: set = field(default_factory=set)
    move_seq: dict = field(default_factory=dict)
    ambiguous: bool = False


class PersonTracker:
    """Liste sırasından bağımsız kişi kimliği (Hungarian + mesafe/IoU, TTL)."""

    def __init__(self, ttl: float = 0.6, max_dist: float = 0.25, max_people: int = 2):
        self.ttl, self.max_dist, self.max_people = ttl, max_dist, max_people
        self.tracks: list[Track] = []
        self._next = 1

    def _free_slot(self) -> int:
        used = {t.slot for t in self.tracks}
        for s in range(1, self.max_people + 1):
            if s not in used:
                return s
        return 0

    def update(self, detections: list[np.ndarray], t: float) -> list[Track]:
        dets = [d for d in detections if _conf(d, L_HIP, R_HIP) >= 0.3][: self.max_people]
        hips = [hip_center(d) for d in dets]
        boxes = [bbox_of(d) for d in dets]
        assigned_t, assigned_d = set(), set()
        if self.tracks and dets:
            cost = np.zeros((len(self.tracks), len(dets)))
            for i, tr in enumerate(self.tracks):
                for j in range(len(dets)):
                    dist = float(np.linalg.norm(tr.hip - hips[j]))
                    cost[i, j] = dist + 0.15 * (1 - iou(tr.bbox, boxes[j]))
            if linear_sum_assignment is not None:
                rows, cols = linear_sum_assignment(cost)
            else:  # greedy yedek
                rows, cols, used = [], [], set()
                for i in range(len(self.tracks)):
                    j = min((j for j in range(len(dets)) if j not in used), key=lambda j: cost[i, j], default=None)
                    if j is not None:
                        rows.append(i); cols.append(j); used.add(j)
            for i, j in zip(rows, cols):
                if cost[i, j] <= self.max_dist:
                    tr = self.tracks[i]
                    tr.hip, tr.bbox, tr.last_seen, tr.lm = hips[j], boxes[j], t, dets[j]
                    tr.hits += 1
                    assigned_t.add(i); assigned_d.add(j)
        for j, d in enumerate(dets):
            if j in assigned_d:
                continue
            slot = self._free_slot()
            if slot == 0:
                continue
            tr = Track(tid=self._next, slot=slot, hip=hips[j], bbox=boxes[j], last_seen=t, lm=d)
            self._next += 1
            self.tracks.append(tr)
        # kayıp izler
        for i, tr in enumerate(self.tracks):
            if i not in assigned_t and tr.last_seen < t:
                tr.lm = None
        self.tracks = [tr for tr in self.tracks if t - tr.last_seen <= self.ttl]
        # örtüşme/kesişme belirsizliği: iki kişi çok yakınsa skor dondurulur
        for tr in self.tracks:
            tr.ambiguous = False
        live = [tr for tr in self.tracks if tr.lm is not None]
        for a in range(len(live)):
            for b in range(a + 1, len(live)):
                if iou(live[a].bbox, live[b].bbox) > 0.25 or np.linalg.norm(live[a].hip - live[b].hip) < 0.06:
                    live[a].ambiguous = live[b].ambiguous = True
        return self.tracks


# --------------------------------------------------------------------------- jestler
@dataclass
class GestureConfig:
    mirror: bool = True            # kamera oyuncuya bakıyorsa oyuncunun sağı görüntüde soldadır
    lane_enter: float = 0.85       # omuz genişliği cinsinden
    lane_exit: float = 0.55
    jump_rise: float = 0.16        # gövde uzunluğu cinsinden kalça yükselmesi
    jump_cooldown: float = 0.55
    duck_enter: float = 0.30
    duck_exit: float = 0.17
    step: float = 0.75
    floor_lanes: bool = False      # zemin kalibrasyonu varsa şerit ayak konumundan


def neutral_from(lm) -> dict:
    return {"hip": hip_center(lm).tolist(), "sh": shoulder_center(lm).tolist(),
            "torso": max(1e-3, torso_len(lm)), "shw": max(1e-3, shoulder_width(lm))}


def update_gestures(tr: Track, t: float, cfg: GestureConfig, lane_from_floor: int | None = None):
    lm = tr.lm
    if lm is None:
        tr.duck = False
        tr.moves = set()
        return
    if _conf(lm, L_SH, R_SH, L_HIP, R_HIP) < MIN_CONF:
        return
    hip = hip_center(lm)
    sh = shoulder_center(lm)
    tl = max(1e-3, torso_len(lm))
    tr.hip_hist.append((t, float(hip[1]), float(hip[0])))
    if tr.baseline is None:
        # hareketsiz ~0.8 sn sonra otomatik nötr al
        recent = [h for h in tr.hip_hist if t - h[0] < 0.8]
        if len(recent) >= 8 and np.std([h[1] for h in recent]) < 0.012 and np.std([h[2] for h in recent]) < 0.015:
            tr.baseline = neutral_from(lm)
        else:
            return
    b = tr.baseline
    btorso, bshw = b["torso"], b["shw"]
    sign = -1.0 if cfg.mirror else 1.0
    dx = sign * (hip[0] - b["hip"][0]) / bshw
    # şerit (histerezis)
    if lane_from_floor is not None:
        tr.lane = lane_from_floor
    else:
        if tr.lane == 0:
            if dx > cfg.lane_enter:
                tr.lane = 1
            elif dx < -cfg.lane_enter:
                tr.lane = -1
        elif tr.lane == 1 and dx < cfg.lane_exit:
            tr.lane = 0 if dx > -cfg.lane_enter else -1
        elif tr.lane == -1 and dx > -cfg.lane_exit:
            tr.lane = 0 if dx < cfg.lane_enter else 1
    # zıplama: kalça nötrden yukarı (y küçülür) + ayak bilekleri de yükselir; yükselen kenar
    rise = (b["hip"][1] - hip[1]) / btorso
    ank_y = (lm[L_ANK][1] + lm[R_ANK][1]) / 2
    if rise > cfg.jump_rise and t - tr.last_jump > cfg.jump_cooldown:
        # çömelmeden kalkışı zıplama saymamak için omuz da yükselmiş olmalı
        if (b["sh"][1] - sh[1]) / btorso > cfg.jump_rise * 0.7:
            tr.jump_seq += 1
            tr.last_jump = t
    # eğilme: omuz merkezi aşağı iner
    drop = (sh[1] - b["sh"][1]) / btorso
    if not tr.duck and drop > cfg.duck_enter:
        tr.duck = True
    elif tr.duck and drop < cfg.duck_exit:
        tr.duck = False
    # dans hareketleri
    moves = set()
    nose_y = lm[NOSE][1]
    lw, rw = _pt(lm, L_WR), _pt(lm, R_WR)
    lsh, rsh = _pt(lm, L_SH), _pt(lm, R_SH)
    wr_ok = _conf(lm, L_WR, R_WR) >= MIN_CONF
    if wr_ok:
        l_up = lw[1] < lsh[1] - 0.25 * btorso
        r_up = rw[1] < rsh[1] - 0.25 * btorso
        # kişinin kendi sol/sağ kolu; mirror yalnız ekran yönü içindir
        if l_up and r_up and lw[1] < nose_y and rw[1] < nose_y:
            moves.add("ARMS_UP")
        elif l_up and not r_up:
            moves.add("LEFT_UP")
        elif r_up and not l_up:
            moves.add("RIGHT_UP")
        shw = abs(lsh[0] - rsh[0]) + 1e-6
        if (abs(lw[1] - lsh[1]) < 0.22 * btorso and abs(rw[1] - rsh[1]) < 0.22 * btorso
                and abs(lw[0] - rw[0]) > 2.6 * shw):
            moves.add("T_POSE")
    if drop > cfg.duck_enter * 0.8 or (_conf(lm, L_KNEE, R_KNEE, L_ANK, R_ANK) >= MIN_CONF
                                       and knee_angle(lm, "L") < 125 and knee_angle(lm, "R") < 125):
        moves.add("SQUAT")
    if t - tr.last_jump < 0.35:
        moves.add("JUMP")
    if dx > cfg.step:
        moves.add("STEP_RIGHT")
    elif dx < -cfg.step:
        moves.add("STEP_LEFT")
    for m in moves - tr.moves:
        tr.move_seq[m] = tr.move_seq.get(m, 0) + 1
    tr.moves = moves


def update_feet(tr: Track, t: float, H: np.ndarray | None, lift_on: float = 0.10, lift_off: float = 0.05,
                speed_still: float = 1.2, dwell: float = 0.05):
    """Ayak tabanı filtreleme + 'yere basıyor' durumu (vücut ölçeğine göre).

    Eşikler gövde uzunluğu (omuz-kalça) cinsindendir; kameraya uzak/yakın oyuncu aynı davranır.
    lift_on: ayak, kendi yer seviyesinden bu kadar kalkınca havada sayılır.
    lift_off + speed_still + dwell: yer seviyesine dönüp durunca iniş (land_seq++) olur.
    """
    tl = max(1e-3, torso_len(tr.lm)) if tr.lm is not None else 0.25
    for side in ("L", "R"):
        fs: FootState = tr.feet[side]
        if tr.lm is None:
            fs.pos, fs.grounded, fs.still_since, fs.conf = None, False, None, 0.0
            continue
        p, conf = foot_sole(tr.lm, side)
        if p is None or conf < 0.35:
            fs.pos, fs.grounded, fs.still_since, fs.conf = None, False, None, conf
            continue
        x, y = fs.filt(float(p[0]), float(p[1]), t)
        fs.pos = np.array([x, y])
        fs.conf = conf
        fs.speed = fs.filt.speed / tl
        raw_y = float(p[1])
        if fs.ground_y is None:
            fs.ground_y = raw_y
        height = (fs.ground_y - raw_y) / tl          # + yukarı
        if fs.grounded:
            # yer seviyesi yavaşça uyum sağlar (oyuncu ileri/geri yürüyünce görüntüde y değişir)
            if height < lift_on:
                fs.ground_y += (raw_y - fs.ground_y) * 0.25
            if height > lift_on:
                fs.grounded = False
                fs.still_since = None
        else:
            if height < lift_off or raw_y > fs.ground_y:
                if fs.speed < speed_still:
                    if fs.still_since is None:
                        fs.still_since = t
                    if t - fs.still_since >= dwell:
                        fs.grounded = True
                        fs.land_seq += 1
                        fs.ground_y = raw_y
                else:
                    fs.still_since = None
            else:
                fs.still_since = None
                # ayak havada uzun süre kalırsa (ör. oyuncu yer seviyesini değiştirdi) seviyeyi güncelle
                if fs.speed < 0.3 and height < lift_on * 2:
                    fs.ground_y += (raw_y - fs.ground_y) * 0.05


def snapshot(tracks: list[Track], H: np.ndarray | None, t: float, frame_ts: float) -> dict:
    """Sahneye gönderilen sürümlü durum (görüntü içermez)."""
    persons, feet = [], []
    for tr in tracks:
        if tr.lm is None:
            continue
        pfeet = []
        for side in ("L", "R"):
            fs = tr.feet[side]
            if fs.pos is None:
                continue
            g = None
            if H is not None:
                q = apply_h(H, [fs.pos])[0]
                if np.all(np.isfinite(q)):
                    g = [float(q[0]), float(q[1])]
            f = {"id": f"p{tr.slot}-{'left' if side == 'L' else 'right'}", "player": tr.slot,
                 "x": float(fs.pos[0]), "y": float(fs.pos[1]), "game": g,
                 "grounded": bool(fs.grounded), "land": fs.land_seq, "conf": round(fs.conf, 2)}
            pfeet.append(f)
            feet.append(f)
        hip_game = None
        if H is not None:
            hq = apply_h(H, [hip_center(tr.lm)])[0]
            hip_game = [float(hq[0]), float(hq[1])] if np.all(np.isfinite(hq)) else None
        persons.append({"player": tr.slot, "tid": tr.tid, "bbox": [round(v, 4) for v in tr.bbox],
                        "hip_game": hip_game, "calibrated": tr.baseline is not None,
                        "lane": tr.lane, "duck": tr.duck, "jump_seq": tr.jump_seq,
                        "moves": sorted(tr.moves), "move_seq": dict(tr.move_seq),
                        "ambiguous": tr.ambiguous, "feet": pfeet})
    persons.sort(key=lambda p: p["player"])
    main = persons[0] if persons else None
    return {
        "schema": 2, "t": t, "frame_age_ms": round((t - frame_ts) * 1000, 1) if frame_ts else None,
        "present": bool(persons), "persons": persons, "feet": feet,
        # v0.5 API uyumluluğu
        "lane": main["lane"] if main else 0, "duck": main["duck"] if main else False,
        "jump_seq": main["jump_seq"] if main else 0,
        "calibrated": bool(main and main["calibrated"]),
    }


class PoseTracker:
    """Landmark listelerini kişi/ayak/jest durumuna dönüştüren durum makinesi."""

    def __init__(self, cfg: GestureConfig | None = None):
        self.cfg = cfg or GestureConfig()
        self.people = PersonTracker()
        self.H: np.ndarray | None = None

    def recalibrate_neutral(self):
        for tr in self.people.tracks:
            tr.baseline = neutral_from(tr.lm) if tr.lm is not None else None
            tr.lane = 0
            tr.duck = False
        return sum(1 for tr in self.people.tracks if tr.baseline is not None)

    def process(self, landmark_sets: list, t: float | None = None, frame_ts: float | None = None) -> dict:
        t = time.monotonic() if t is None else t
        tracks = self.people.update([np.asarray(l, float) for l in landmark_sets], t)
        for tr in tracks:
            update_feet(tr, t, self.H)
            lane_floor = None
            if self.cfg.floor_lanes and self.H is not None and tr.lm is not None:
                q = apply_h(self.H, [hip_center(tr.lm)])[0]
                if np.all(np.isfinite(q)):
                    lane_floor = -1 if q[0] < GAME_W / 3 else (1 if q[0] > 2 * GAME_W / 3 else 0)
            update_gestures(tr, t, self.cfg, lane_floor)
        return snapshot(tracks, self.H, t, frame_ts or t)
