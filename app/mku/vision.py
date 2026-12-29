"""Kamera + poz + izleme + kalibrasyon işçisi (ayrı thread).

Kamera görüntüsü yalnız bellekte işlenir; diske yazılmaz, ağa gönderilmez. Yetişkin paneline
küçük bir önizleme (JPEG, yalnız panel açıkken) gönderilir. Yüz tanıma yapılmaz.
"""
from __future__ import annotations

import base64
import json
import threading
import time
import logging
import os
import traceback
from dataclasses import asdict

import numpy as np

try:
    import cv2
except ImportError:  # pragma: no cover
    cv2 = None

from . import autocalib, footalign, occlusion
from .calib import (CalibrationError, FloorCalibration, apply_h, grid_points, legacy_corner_targets, solve,
                    verification_points, verify)
from .tracking import GestureConfig, PoseTracker

log = logging.getLogger("mku")

SKELETON = [(11, 12), (11, 13), (13, 15), (12, 14), (14, 16), (11, 23), (12, 24), (23, 24), (23, 25), (25, 27),
            (24, 26), (26, 28), (27, 29), (29, 31), (27, 31), (28, 30), (30, 32), (28, 32)]
PCOL = {1: (255, 168, 63), 2: (60, 154, 255)}       # BGR: mavi, turuncu


class CameraOpenError(RuntimeError):
    pass


def open_camera(cam: dict, w: int, h: int, fps: int = 30, timeout: float = 12.0, exposure=None):
    """WinRT ile aç; olmazsa OpenCV MSMF/DSHOW (zaman aşımlı thread içinde) dene."""
    errors = []
    if cam.get("id", "").startswith("\\\\?\\") or cam.get("backend") == "winrt":
        from .wincam import WinRTCamera
        c = WinRTCamera(cam["id"], w, h, fps, fixed_fps=exposure is not None)
        if exposure is not None:
            c.exposure = float(exposure)
        if c.start(timeout):
            return c
        errors.append("WinRT: " + (c.error or "zaman aşımı (Windows kamerayı açmadı)"))
        c.stop(0.5)
    if cv2 is not None and cam.get("index") is not None:
        c = CvCamera(cam["index"], w, h, fps)
        if c.start(timeout):
            return c
        errors.append("OpenCV: " + (c.error or "zaman aşımı"))
        c.stop(0.5)
    raise CameraOpenError("; ".join(errors) or "Kamera açılamadı")


class CvCamera:
    """OpenCV yedek arka uç (aynı read() arayüzü)."""

    def __init__(self, index: int, w: int, h: int, fps: int):
        self.index, self.req = index, (w, h, fps)
        self.latest, self.latest_ts, self.seq, self.error, self.fmt = None, 0.0, 0, None, None
        self.opened, self.stop_evt = threading.Event(), threading.Event()
        self._t = threading.Thread(target=self._run, daemon=True, name="CvCamera")
        self._hist: list[float] = []

    def start(self, timeout):
        self._t.start()
        self.opened.wait(timeout)
        return self.opened.is_set() and self.error is None

    def stop(self, timeout=2.0):
        self.stop_evt.set()
        self._t.join(timeout)

    def read(self):
        return self.latest, self.latest_ts, self.seq

    @property
    def fps(self):
        h = self._hist
        return 0.0 if len(h) < 2 else (len(h) - 1) / max(1e-6, h[-1] - h[0])

    def _run(self):
        try:
            cap = cv2.VideoCapture(self.index, cv2.CAP_MSMF)
            if not cap.isOpened():
                cap = cv2.VideoCapture(self.index, cv2.CAP_DSHOW)
            if not cap.isOpened():
                raise RuntimeError("açılamadı")
            w, h, fps = self.req
            cap.set(cv2.CAP_PROP_FRAME_WIDTH, w)
            cap.set(cv2.CAP_PROP_FRAME_HEIGHT, h)
            cap.set(cv2.CAP_PROP_FPS, fps)
            ok, f = cap.read()
            if not ok:
                raise RuntimeError("görüntü yok")
            self.fmt = {"w": f.shape[1], "h": f.shape[0], "fps": cap.get(cv2.CAP_PROP_FPS)}
            self.opened.set()
            while not self.stop_evt.is_set():
                ok, f = cap.read()
                if not ok:
                    self.error = "Kamera görüntü vermiyor"
                    time.sleep(0.05)
                    continue
                self.error = None
                now = time.monotonic()
                self.latest, self.latest_ts, self.seq = f, now, self.seq + 1
                self._hist.append(now)
                self._hist = self._hist[-30:]
            cap.release()
        except Exception as e:
            self.error = str(e)
            self.opened.set()


class Vision:
    """Qt'den bağımsız işçi; geri çağrılar ana thread'e Qt sinyalleriyle taşınır."""

    def __init__(self, settings, on_tracking, on_preview, on_status, on_stage):
        self.settings = settings
        self.on_tracking, self.on_preview, self.on_status, self.on_stage = on_tracking, on_preview, on_status, on_stage
        self.cam = None
        self.cam_info: dict = {}
        self.pose = None
        self.tracker = PoseTracker(GestureConfig(mirror=bool(settings.get("mirror", True))))
        self.calib: FloorCalibration | None = None
        self.screen_id = ""
        self.screen_res = (0, 0)
        self.preview_on = True
        self.running = False
        self.thread: threading.Thread | None = None
        self.task = None                  # çalışan kalibrasyon görevi
        self.last_task: dict | None = None
        self.clicks: list = []            # elle kalibrasyon tıklamaları
        self.last_landmarks: list = []
        self.last_snapshot: dict | None = None
        self.stats = {"cam_fps": 0.0, "pose_ms": 0.0, "loop_fps": 0.0, "persons": 0}
        self.motion_log = MotionLog()
        self.occ = None
        self.floor_info = {}
        self.foot_corr = footalign.from_settings(settings)
        self.error: str | None = None
        self.state = "kapalı"
        self._lock = threading.Lock()
        self._stop = threading.Event()

    # ------------------------------------------------------------------ yaşam döngüsü
    def open(self, cam: dict):
        self.close()
        self._stop.clear()
        self.cam_info = cam
        self.state = "açılıyor"
        self.error = None
        self._status()
        self.thread = threading.Thread(target=self._run, args=(cam,), daemon=True, name="Vision")
        self.thread.start()

    def close(self):
        self._stop.set()
        if self.thread and self.thread.is_alive():
            self.thread.join(3.0)
        self.thread = None
        if self.cam:
            try:
                self.cam.stop(1.0)
            except Exception:
                pass
        self.cam = None
        self.state = "kapalı"

    def set_screen(self, screen_id: str, res):
        self.screen_id, self.screen_res = screen_id, tuple(res)
        self._load_calibration()

    def calib_key(self):
        return f"{self.cam_info.get('id', '')}|{self.screen_id}"

    def _photo_path(self):
        import hashlib
        from .paths import data_dir
        d = data_dir() / "photometric"
        d.mkdir(parents=True, exist_ok=True)
        return d / (hashlib.sha1(self.calib_key().encode()).hexdigest()[:16] + ".npz")

    def save_photometric(self, photo):
        try:
            np.savez_compressed(self._photo_path(), black=photo.black.astype(np.float32), white=photo.white.astype(np.float32))
            self._make_occ(photo)
        except Exception as e:
            log.error("fotometrik model kaydedilemedi: %s", e)

    def _make_occ(self, photo=None):
        self.occ = None
        if self.calib is None:
            return
        try:
            if photo is None:
                p = self._photo_path()
                if not p.exists():
                    return
                z = np.load(p)
                if z["black"].shape != (occlusion.CH, occlusion.CW):
                    return
                photo = occlusion.Photometric(z["black"], z["white"])
            self.occ = occlusion.OcclusionDetector(np.asarray(self.calib.H, float), photo)
        except Exception as e:
            log.error("zemin algılama hazırlanamadı: %s", e)

    def _floor(self, snap, frame, now):
        occ = self.occ
        mode = self.settings.get("floor_detect", "auto")
        if occ is None or mode == "pose" or not occ.has_stage(now):
            self.floor_info = {"ready": occ is not None, "active": False}
            return
        ofeet = occ.process(occlusion.to_small_gray(frame), now)
        src = _merge_floor(snap, ofeet, mode)
        self.floor_info = {"ready": True, "active": src == "floor", "coverage": round(occ.coverage, 3), "n": len(ofeet)}
        snap["floor"] = self.floor_info

    def push_stage_frame(self, b64: str):
        occ = self.occ
        if occ is None:
            return
        small = occlusion.decode_stage(b64)
        if small is not None:
            occ.push_stage(small, time.monotonic())

    def _load_calibration(self):
        self.calib = None
        self.occ = None
        self.tracker.H = None
        d = self.settings.get("calibrations", {}).get(self.calib_key())
        if d:
            try:
                c = FloorCalibration.from_json(d)
                if c.matches(self.cam_info.get("id", ""), tuple(c.camera_res), self.screen_id, tuple(self.screen_res)):
                    self.calib = c
                    self.tracker.H = np.asarray(c.H, float)
                    self._make_occ()
            except CalibrationError as e:
                self.error = str(e)

    # ------------------------------------------------------------------ ana döngü
    def _run(self, cam):
        try:
            w, h = self.settings.get("camera_res", [640, 480])
            exp = self.settings.get("camera_exposure", -6.0)
            self.cam = open_camera(cam, w, h, 30, exposure=None if exp in (None, "auto") else exp)
            fmt = getattr(self.cam, "fmt", None) or {}
            self.cam_info = {**cam, "res": [fmt.get("w", w), fmt.get("h", h)], "fmt": fmt}
            self._load_calibration()
            self.state = "poz modeli yükleniyor"
            self._status()
            if self.pose is None:
                from .pose import PoseEstimator
                self.pose = PoseEstimator(self.settings.get("model", "full"), int(self.settings.get("num_poses", 2)))
            self.state = "çalışıyor"
            self._status()
        except Exception as e:
            self.error = f"{e}"
            self.state = "hata"
            self._status()
            return
        last_seq, last_prev, loop_hist, last_status = -1, 0.0, [], 0.0
        while not self._stop.is_set():
            frame, ts, seq = self.cam.read()
            if frame is None or seq == last_seq:
                if getattr(self.cam, "error", None):
                    self.error = self.cam.error
                time.sleep(0.003)
                if time.monotonic() - last_status > 1.0:
                    last_status = time.monotonic()
                    self._status()
                continue
            last_seq = seq
            now = time.monotonic()
            loop_hist.append(now)
            loop_hist = loop_hist[-30:]
            try:
                if self.task is not None:
                    self.task.feed(frame, ts)
                    if self.task.done:
                        self.last_task = self.task.describe()
                        self.task = None
                    lms = []
                else:
                    t0 = time.perf_counter()
                    lms = self.pose.detect(frame, int(ts * 1000))
                    self.stats["pose_ms"] = self.stats["pose_ms"] * 0.9 + (time.perf_counter() - t0) * 1000 * 0.1
                    snap = self.tracker.process(lms, now, ts)
                    snap["camera_ok"] = True
                    corr = self.foot_corr
                    if corr != footalign.IDENTITY:      # ayak hizalama düzeltmesi (iskelet ayakları)
                        for f in snap.get("feet", []):
                            if f.get("game"):
                                f["game"] = footalign.apply(corr, f["game"])
                    self._floor(snap, frame, now)
                    self.motion_log.feed(snap, self.stats)
                    snap["calibrated_floor"] = self.tracker.H is not None
                    self.last_snapshot = snap
                    self.last_landmarks = lms
                    self.stats["persons"] = len(snap["persons"])
                    self.on_tracking(json.dumps(snap, separators=(",", ":")))
                if self.preview_on and now - last_prev > 0.12:
                    last_prev = now
                    self.on_preview(self._preview(frame, lms))
            except Exception:
                self.error = traceback.format_exc(limit=2)
                log.error("vision döngü hatası: %s", self.error)
                if self.task is not None and self.task.done:
                    self.task = None
            self.stats["cam_fps"] = round(getattr(self.cam, "fps", 0.0), 1)
            self.stats["loop_fps"] = round((len(loop_hist) - 1) / max(1e-6, loop_hist[-1] - loop_hist[0]), 1) if len(loop_hist) > 1 else 0
            if now - last_status > 1.0:
                last_status = now
                self._status()
        self.state = "kapalı"

    # ------------------------------------------------------------------ önizleme
    def _preview(self, frame, lms) -> str:
        h, w = frame.shape[:2]
        sc = 480.0 / w
        img = cv2.resize(frame, (480, int(h * sc)), interpolation=cv2.INTER_AREA)
        ih, iw = img.shape[:2]
        if self.tracker.H is not None:
            try:
                Hi = np.linalg.inv(np.asarray(self.tracker.H, float))
                quad = apply_h(Hi, [(0, 0), (1280, 0), (1280, 720), (0, 720)])
                cv2.polylines(img, [(quad * [iw, ih]).astype(np.int32)], True, (255, 220, 60), 2, cv2.LINE_AA)
            except Exception:
                pass
        occ = self.occ
        if occ is not None and self.floor_info.get("active") is not None and occ.mask is not None and occ.mask.any():
            m = cv2.resize(occ.mask, (iw, ih), interpolation=cv2.INTER_NEAREST).astype(bool)
            img[m] = (0.45 * img[m] + 0.55 * np.array([60, 60, 255])).astype(np.uint8)   # zemin algılama: kırmızımsı
        snap = self.last_snapshot or {}
        slot_of = {}
        for p in snap.get("persons", []):
            slot_of[p["tid"]] = p["player"]
        for i, lm in enumerate(lms):
            col = PCOL.get(i + 1, (200, 200, 200))
            pts = (lm[:, :2] * [iw, ih]).astype(np.int32)
            for a, b in SKELETON:
                if lm[a, 3] > 0.4 and lm[b, 3] > 0.4:
                    cv2.line(img, tuple(pts[a]), tuple(pts[b]), col, 2, cv2.LINE_AA)
        for f in snap.get("feet", []):
            c = (int(f["x"] * iw), int(f["y"] * ih))
            col = PCOL.get(f["player"], (255, 255, 255))
            cv2.circle(img, c, 9 if f["grounded"] else 5, col, -1 if f["grounded"] else 2, cv2.LINE_AA)
        if self.task is not None:
            for d in self.task.found:
                if d:
                    cv2.drawMarker(img, (int(d["x"] * iw), int(d["y"] * ih)), (60, 255, 60), cv2.MARKER_CROSS, 14, 2)
        for c in self.clicks:
            cv2.drawMarker(img, (int(c[0] * iw), int(c[1] * ih)), (60, 200, 255), cv2.MARKER_TILTED_CROSS, 14, 2)
        ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 72])
        return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("ascii") if ok else ""

    def _status(self):
        c = self.calib
        self.on_status(json.dumps({
            "state": self.state, "error": self.error, "camera": {k: self.cam_info.get(k) for k in ("id", "name", "res", "fmt")},
            "stats": self.stats, "model": getattr(self.pose, "model", None),
            "calibration": None if c is None else {"method": c.method, "created": c.created, "reproj": {k: v for k, v in c.reproj.items() if k != "errors"},
                                                   "verification": {k: v for k, v in (c.verification or {}).items() if k != "errors"}},
            "task": self.last_task if self.task is None else self.task.describe(),
        }, ensure_ascii=False, default=float))

    # ------------------------------------------------------------------ kalibrasyon
    def neutral(self) -> int:
        return self.tracker.recalibrate_neutral()

    def set_mirror(self, on: bool):
        self.tracker.cfg.mirror = bool(on)

    def start_autocalib(self, nx=4, ny=3):
        if self.cam is None or self.state != "çalışıyor":
            raise RuntimeError("Önce kamerayı açın")
        self.last_task = None
        self.task = AutoCalibTask(self, grid_points(nx, ny), verification_points())
        self._status()

    def cancel_task(self):
        self.task = None
        self.on_stage({"type": "calibEnd"})
        self._status()

    def save_calibration(self, H, method, cam_pts, game_pts, reproj, verification):
        res = tuple(self.cam_info.get("res") or (0, 0))
        c = FloorCalibration(H=np.asarray(H, float).tolist(), camera_id=self.cam_info.get("id", ""), camera_res=res,
                             screen_id=self.screen_id, screen_res=tuple(self.screen_res), method=method,
                             cam_points=[list(map(float, p)) for p in cam_pts], game_points=[list(map(float, p)) for p in game_pts],
                             reproj=reproj, verification=verification or {}, floor_cm=tuple(self.settings.get("floor_cm", [0, 0])),
                             created=time.strftime("%Y-%m-%d %H:%M:%S"))
        cals = dict(self.settings.get("calibrations", {}))
        cals[self.calib_key()] = c.to_json()
        self.settings.set("calibrations", cals)
        self.calib = c
        self.tracker.H = np.asarray(H, float)
        self._make_occ()
        self._status()
        return c

    def manual_solve(self, cam_pts, game_pts=None):
        game_pts = game_pts or legacy_corner_targets()
        H, stats = solve(cam_pts, game_pts)
        return self.save_calibration(H, "manual4" if len(cam_pts) == 4 else f"manual{len(cam_pts)}", cam_pts, game_pts, stats, {})

    def manual_verify(self, cam_pts, game_pts):
        if self.calib is None:
            raise CalibrationError("Önce kalibrasyon yapın")
        rep = verify(np.asarray(self.calib.H, float), cam_pts, game_pts, self.calib.cm_per_game_px())
        rep["method"] = "manual-click"
        self.calib.verification = rep
        cals = dict(self.settings.get("calibrations", {}))
        cals[self.calib_key()] = self.calib.to_json()
        self.settings.set("calibrations", cals)
        self._status()
        return rep


def _merge_floor(snap: dict, ofeet: list, mode: str) -> str:
    """İskelet ayakları ile zemin (gölge) ayaklarını birleştirir. Dönüş: kullanılan kaynak."""
    pose_feet = [f for f in snap.get("feet", []) if f.get("game")]
    if mode == "pose" or (mode == "auto" and pose_feet):
        return "pose"
    snap["feet"] = ofeet
    snap["present"] = snap.get("present") or bool(ofeet)
    return "floor"


class MotionLog:
    """Hareket olaylarını (görüntü değil) JSONL günlüğe yazar: ayak basma, zıplama, eğilme, şerit, dans hareketi.
    Gerçek donanım testlerinin kanıtı içindir; kişi kimliği/yüz/görüntü içermez."""

    def __init__(self):
        from .paths import data_dir
        d = data_dir() / "logs"
        d.mkdir(parents=True, exist_ok=True)
        self.path = d / time.strftime("hareket_%Y%m%d.jsonl")
        self.prev: dict = {}
        self.last_stat = 0.0
        self.n_persons = -1

    def _w(self, ev: dict):
        ev["ts"] = round(time.time(), 3)
        try:
            with open(self.path, "a", encoding="utf-8") as f:
                f.write(json.dumps(ev, ensure_ascii=False) + "\n")
        except OSError:
            pass

    def feed(self, snap: dict, stats: dict):
        now = time.monotonic()
        ps = snap.get("persons", [])
        if len(ps) != self.n_persons:
            self.n_persons = len(ps)
            self._w({"ev": "persons", "n": len(ps)})
        for p in ps:
            k = p["player"]
            old = self.prev.get(k)
            if old:
                if p["jump_seq"] != old["jump_seq"]:
                    self._w({"ev": "jump", "player": k})
                if p["duck"] != old["duck"]:
                    self._w({"ev": "duck", "player": k, "on": p["duck"]})
                if p["lane"] != old["lane"]:
                    self._w({"ev": "lane", "player": k, "lane": p["lane"]})
                if p["ambiguous"] != old["ambiguous"]:
                    self._w({"ev": "ambiguous", "player": k, "on": p["ambiguous"]})
                for mv, sq in p["move_seq"].items():
                    if sq != old["move_seq"].get(mv):
                        self._w({"ev": "move", "player": k, "move": mv})
                of = {f["id"]: f["land"] for f in old["feet"]}
                for f in p["feet"]:
                    if f["land"] != of.get(f["id"], f["land"]):
                        self._w({"ev": "land", "player": k, "foot": f["id"], "game": [round(v) for v in f["game"]] if f["game"] else None,
                                 "conf": f["conf"]})
            self.prev[k] = {"jump_seq": p["jump_seq"], "duck": p["duck"], "lane": p["lane"], "ambiguous": p["ambiguous"],
                            "move_seq": dict(p["move_seq"]), "feet": [{"id": f["id"], "land": f["land"]} for f in p["feet"]]}
        if now - self.last_stat > 5.0:
            self.last_stat = now
            self._w({"ev": "stats", "cam_fps": stats.get("cam_fps"), "loop_fps": stats.get("loop_fps"),
                     "pose_ms": round(stats.get("pose_ms", 0), 1), "frame_age_ms": snap.get("frame_age_ms"), "persons": len(ps)})


class AutoCalibTask:
    """Siyah referans + sırayla beyaz nokta; her adımda projektör gecikmesi için bekler."""
    SETTLE = 0.45          # projektör + kamera gecikmesi (s)
    FRAMES = 3

    def __init__(self, v: Vision, pts, vpts):
        self.v = v
        self.seq = [("fit", p) for p in pts] + [("verify", p) for p in vpts]
        self.i = 0
        self.phase = "ref"
        self.ref = None
        self.buf: list = []
        self.found: list = []
        self.results: list = []      # (kind, game_pt, detection|None)
        self.retried: set = set()
        self.photo_black = None
        self.photo_white = None
        self.t_show = time.monotonic()
        self.done = False
        self.message = "Hazırlanıyor"
        self.v.on_stage({"type": "calib", "points": [], "message": ""})

    def describe(self):
        n = len(self.seq)
        return {"kind": "auto", "step": max(0, self.i), "total": n, "message": self.message, "done": self.done,
                "found": sum(1 for r in self.results if r[2])}

    def _show(self, p):
        self.t_show = time.monotonic()
        self.buf = []
        self.v.on_stage({"type": "calib", "points": [] if p is None else [{"x": p[0], "y": p[1], "r": 22, "style": "blob"}]})

    def feed(self, frame, ts):
        # karanlıkta kamera ~7 fps'e düşer: bekleme süresini kare aralığına göre uzat
        fps = max(3.0, float(getattr(self.v.cam, "fps", 30.0) or 30.0))
        if ts < self.t_show + self.SETTLE + 2.0 / fps:
            return
        self.buf.append(frame)
        if len(self.buf) < self.FRAMES:
            return
        avg = autocalib.average(self.buf)
        if self.phase == "ref":
            self.ref = avg
            if self.photo_black is None:
                # ilk siyah referanstan sonra tam beyaz: zemin dokunma algılaması için fotometrik model
                self.photo_black = occlusion.to_small_gray(avg)
                self.phase = "white"
                self.t_show = time.monotonic()
                self.buf = []
                self.v.on_stage({"type": "calib", "points": [], "fill": "#ffffff"})
                return
            self.phase = "pt"
            self._show(self.seq[self.i][1])
            return
        if self.phase == "white":
            self.photo_white = occlusion.to_small_gray(avg)
            self.phase = "ref"          # beyazdan sonra siyah referansı tazele
            self._show(None)
            return
        kind, gp = self.seq[self.i]
        det = autocalib.detect_blob(self.ref, avg)
        if det is None and self.i not in self.retried:
            # bir kez yeniden dene: referansı tazele, aynı noktayı tekrar göster
            self.retried.add(self.i)
            log.info("autocalib nokta %d görülmedi, yeniden deneniyor", self.i + 1)
            self.phase = "ref"
            self._show(None)
            return
        dbg = os.environ.get("MKU_CALIB_DEBUG")
        if dbg:   # yalnız geliştirme: boş zemin karelerini teşhis için kaydet
            cv2.imwrite(os.path.join(dbg, f"p{self.i:02d}_lit.png"), np.clip(avg, 0, 255).astype(np.uint8))
            cv2.imwrite(os.path.join(dbg, f"p{self.i:02d}_ref.png"), np.clip(self.ref, 0, 255).astype(np.uint8))
        self.results.append((kind, gp, det))
        self.found.append(det)
        self.message = f"Nokta {self.i + 1}/{len(self.seq)}"
        log.info("autocalib %s %s %s -> %s", self.message, kind, gp, None if det is None else (round(det["x"], 3), round(det["y"], 3), det.get("score")))
        self.i += 1
        # her 6 noktada bir referansı tazele (ortam ışığı değişebilir)
        if self.i < len(self.seq):
            if self.i % 6 == 0:
                self.phase = "ref"
                self._show(None)
            else:
                self._show(self.seq[self.i][1])
            self.v._status()
            return
        self._finish()

    def _finish(self):
        self.done = True
        fit = [(gp, d) for k, gp, d in self.results if k == "fit" and d]
        ver = [(gp, d) for k, gp, d in self.results if k == "verify" and d]
        nfit = sum(1 for r in self.results if r[0] == "fit")
        try:
            if len(fit) < 6:
                raise CalibrationError(f"Yalnız {len(fit)}/{nfit} nokta görüldü. Kamerayı projeksiyonun tamamını görecek şekilde yerleştirin ve oda ışığını azaltın.")
            cam = [(d["x"], d["y"]) for _, d in fit]
            game = [gp for gp, _ in fit]
            H, stats = solve(cam, game)
            rep = verify(H, [(d["x"], d["y"]) for _, d in ver], [gp for gp, _ in ver]) if ver else {}
            rep["method"] = "auto-blob"
            rep["detected"] = len(ver)
            rep["total"] = sum(1 for r in self.results if r[0] == "verify")
            c = self.v.save_calibration(H, "auto-blob", cam, game, stats, rep)
            if self.photo_black is not None and self.photo_white is not None:
                self.v.save_photometric(occlusion.Photometric(self.photo_black, self.photo_white))
            ok = rep.get("pass_geom")
            self.message = ("Kalibrasyon tamam. " if ok else "Kalibrasyon kaydedildi ama doğrulama sınırı aşıldı. ") + \
                (f"Doğrulama p95 hata: %{rep.get('p95_pct_width', 0):.2f} genişlik ({rep.get('n', 0)} nokta)" if rep.get("n") else "Doğrulama noktası görülemedi")
            vectors = []
            Hn = np.asarray(c.H, float)
            for gp, d in ver:
                q = apply_h(Hn, [(d["x"], d["y"])])[0]
                vectors.append([gp[0], gp[1], float(q[0]), float(q[1])])
            self.v.on_stage({"type": "calib", "border": True, "points": [{"x": gp[0], "y": gp[1], "r": 10, "style": "target", "color": "#5f5"} for gp, _ in ver],
                             "vectors": vectors, "message": "Kırmızı çizgiler hata yönünü gösterir",
                             "headline": ("✓ KALİBRASYON TAMAM" if ok else "⚠ KALİBRASYONU TEKRARLAYIN"), "ok": bool(ok),
                             "sub": f"Hata: %{rep.get('p95_pct_width', 0):.2f}" if rep.get("n") else "Doğrulama noktası görülemedi"})
        except CalibrationError as e:
            self.message = str(e)
            self.v.on_stage({"type": "calib", "points": [], "message": "Ayrıntı panelde", "headline": "✗ KALİBRASYON BAŞARISIZ", "ok": False})
        self.v.error = None if "tamam" in self.message else self.message
        log.info("autocalib bitti: %s | sonuçlar=%s", self.message,
                 json.dumps([[k, gp, (round(d["x"], 4), round(d["y"], 4)) if d else None] for k, gp, d in self.results]))
        self.v._status()
        self.v.on_stage({"type": "calibDone", "ok": "tamam" in self.message, "msg": self.message})
