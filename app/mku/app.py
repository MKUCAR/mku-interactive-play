"""MKU Interactive Play masaüstü kabuğu (PySide6 + Qt WebEngine).

- Yetişkin paneli (normal pencere, Türkçe) ve projeksiyon sahnesi (seçilen ekranda çerçevesiz tam ekran).
- Web içerik özel mku:// şemasıyla diskten sunulur (internet gerekmez, file:// kısıtları yok).
- QWebChannel 'bridge' nesnesi iki sayfa ile Python arasında JSON mesajlaşır.
"""
from __future__ import annotations

import json
import logging
import os
import logging.handlers
import mimetypes
import sys
import threading
import time
import traceback

import numpy as np

from PySide6.QtCore import QBuffer, QByteArray, QFile, QIODevice, QLockFile, QObject, Qt, QTimer, QUrl, Signal, Slot
from PySide6.QtGui import QGuiApplication, QIcon, QKeySequence, QShortcut
from PySide6.QtWebChannel import QWebChannel
from PySide6.QtWebEngineCore import (QWebEnginePage, QWebEngineProfile, QWebEngineSettings, QWebEngineUrlRequestJob,
                                     QWebEngineUrlScheme, QWebEngineUrlSchemeHandler)
from PySide6.QtWebEngineWidgets import QWebEngineView
from PySide6.QtWidgets import QApplication, QMessageBox

from . import footalign
from .calib import CalibrationError, legacy_corner_targets, verification_points
from .paths import APP_NAME, APP_VERSION, WEB_DIR, Settings, data_dir

log = logging.getLogger("mku")
SCHEME = b"mku"


def setup_logging():
    d = data_dir() / "logs"
    d.mkdir(exist_ok=True)
    h = logging.handlers.RotatingFileHandler(d / "app.log", maxBytes=1_000_000, backupCount=3, encoding="utf-8")
    h.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s"))
    logging.basicConfig(level=logging.INFO, handlers=[h, logging.StreamHandler(sys.stdout)])


def register_scheme():
    s = QWebEngineUrlScheme(SCHEME)
    s.setSyntax(QWebEngineUrlScheme.Syntax.Host)
    s.setFlags(QWebEngineUrlScheme.Flag.SecureScheme | QWebEngineUrlScheme.Flag.LocalScheme |
               QWebEngineUrlScheme.Flag.LocalAccessAllowed | QWebEngineUrlScheme.Flag.CorsEnabled |
               QWebEngineUrlScheme.Flag.FetchApiAllowed)
    QWebEngineUrlScheme.registerScheme(s)


class SchemeHandler(QWebEngineUrlSchemeHandler):
    media: dict = {}      # gece modu kullanıcı medyası: belirteç -> yol (yalnız seçilen dosya)
    MIME = {".js": "text/javascript", ".mjs": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json",
            ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".wav": "audio/wav", ".mp4": "video/mp4", ".webm": "video/webm"}

    def requestStarted(self, job: QWebEngineUrlRequestJob):
        path = job.requestUrl().path().lstrip("/") or "stage.html"
        if path.startswith("media/"):
            fp = self.media.get(path.split("/", 1)[1])
            if not fp or not fp.is_file():
                job.fail(QWebEngineUrlRequestJob.Error.UrlNotFound)
                return
            data = fp.read_bytes()
        elif path == "vendor/qwebchannel.js":
            f = QFile(":/qtwebchannel/qwebchannel.js")
            data = bytes(f.readAll()) if f.open(QIODevice.OpenModeFlag.ReadOnly) else b""
        else:
            fp = (WEB_DIR / path).resolve()
            if WEB_DIR.resolve() not in fp.parents or not fp.is_file():
                job.fail(QWebEngineUrlRequestJob.Error.UrlNotFound)
                return
            data = fp.read_bytes()
        ext = "." + path.rsplit(".", 1)[-1].lower() if "." in path else ""
        mime = self.MIME.get(ext) or mimetypes.guess_type(path)[0] or "application/octet-stream"
        buf = QBuffer(parent=job)
        buf.setData(QByteArray(data))
        buf.open(QIODevice.OpenModeFlag.ReadOnly)
        job.reply(mime.encode(), buf)


class Page(QWebEnginePage):
    def __init__(self, profile, name, parent=None):
        super().__init__(profile, parent)
        self.name = name

    def javaScriptConsoleMessage(self, level, msg, line, src):
        if level != QWebEnginePage.JavaScriptConsoleMessageLevel.InfoMessageLevel:
            log.warning("[%s] %s (%s:%s)", self.name, msg, src.rsplit("/", 1)[-1], line)


class Bridge(QObject):
    stageCommand = Signal(str)     # Python -> sahne
    panelEvent = Signal(str)       # Python -> panel
    # işçi thread'lerinden ana thread'e
    _tracking = Signal(str)
    _preview = Signal(str)
    _vstatus = Signal(str)
    _stage = Signal(str)

    def __init__(self, app: "MkuApp"):
        super().__init__()
        self.app = app

    # ---- sahneden
    @Slot(str)
    def reportState(self, js):
        self.app.stage_state = js
        self.panelEvent.emit(json.dumps({"type": "stage", "data": json.loads(js)}))

    @Slot()
    def stageReady(self):
        self.app.on_stage_ready()

    @Slot(str)
    def stageFrame(self, b64):
        self.app.vision.push_stage_frame(b64)

    @Slot(str, bool)
    def speak(self, text, prio):
        self.app.speaker.say(text, prio)

    # ---- panelden
    @Slot(str)
    def panelCommand(self, js):
        try:
            self.app.handle(json.loads(js))
        except Exception as e:
            log.error("panel komutu hatası: %s\n%s", e, traceback.format_exc())
            self.app.toast(f"Hata: {e}", "error")

    @Slot()
    def panelReady(self):
        self.app.on_panel_ready()


class MkuApp:
    def __init__(self, qapp: QApplication):
        self.qapp = qapp
        self.settings = Settings()
        from .tts import Speaker
        self.speaker = Speaker()
        self.stage_state = "{}"
        self.cameras: list[dict] = []
        self.manual = None
        self.align = None
        self.panel_ready = False
        self.bridge = Bridge(self)
        self.bridge._tracking.connect(self._on_tracking)
        self.bridge._preview.connect(lambda u: self.panel_ready and self.bridge.panelEvent.emit(json.dumps({"type": "preview", "url": u})))
        self.bridge._vstatus.connect(lambda s: self.bridge.panelEvent.emit(json.dumps({"type": "vision", "data": json.loads(s)})))
        self.bridge._stage.connect(self._on_vstage)
        from .vision import Vision
        self.vision = Vision(self.settings, self.bridge._tracking.emit, self.bridge._preview.emit, self.bridge._vstatus.emit,
                             lambda d: self.bridge._stage.emit(json.dumps(d)))

        self.profile = QWebEngineProfile("mku", qapp)        # kalıcı olmayan profil yerine kendi klasörü
        self.profile.setPersistentStoragePath(str(data_dir() / "web"))
        self.profile.setCachePath(str(data_dir() / "web-cache"))
        self.handler = SchemeHandler(qapp)
        self.profile.installUrlSchemeHandler(SCHEME, self.handler)

        self.stage = self._view("stage", "mku://app/stage.html")
        self.stage.setWindowTitle(f"{APP_NAME} – Projeksiyon")
        self.stage.setWindowFlags(Qt.WindowType.FramelessWindowHint | Qt.WindowType.Window)
        self.stage.setStyleSheet("background:#000")
        self.stage.page().setBackgroundColor(Qt.GlobalColor.black)
        self.panel = self._view("panel", "mku://app/panel.html")
        self.panel.setWindowTitle(f"{APP_NAME} {APP_VERSION} – Yetişkin Paneli")
        self.panel.resize(1360, 860)
        self.panel.closeEvent = self._panel_close
        for v in (self.stage, self.panel):
            QShortcut(QKeySequence("Ctrl+B"), v, activated=lambda: self.stage_cmd({"type": "black", "on": True}))
        QShortcut(QKeySequence("F11"), self.panel, activated=self.toggle_stage_full)

        QGuiApplication.instance().screenAdded.connect(lambda s: self._screens_changed("added", s))
        QGuiApplication.instance().screenRemoved.connect(lambda s: self._screens_changed("removed", s))
        self.panel.show()
        self.place_stage()
        threading.Thread(target=self._list_cameras, daemon=True).start()

    def _view(self, name, url):
        v = QWebEngineView()
        page = Page(self.profile, name, v)
        v.setPage(page)
        st = page.settings()
        st.setAttribute(QWebEngineSettings.WebAttribute.PlaybackRequiresUserGesture, False)
        st.setAttribute(QWebEngineSettings.WebAttribute.WebGLEnabled, True)
        st.setAttribute(QWebEngineSettings.WebAttribute.Accelerated2dCanvasEnabled, True)
        st.setAttribute(QWebEngineSettings.WebAttribute.LocalContentCanAccessFileUrls, True)
        ch = QWebChannel(page)
        ch.registerObject("bridge", self.bridge)
        page.setWebChannel(ch)
        v.setContextMenuPolicy(Qt.ContextMenuPolicy.NoContextMenu)
        v.load(QUrl(url))
        return v

    # ------------------------------------------------------------------ ekranlar
    @staticmethod
    def screen_id(s) -> str:
        parts = [s.manufacturer(), s.model(), s.serialNumber()]
        sid = " ".join(p for p in parts if p).strip()
        return sid or s.name()

    def screens(self):
        prim = QGuiApplication.primaryScreen()
        out = []
        for s in QGuiApplication.screens():
            g = s.geometry()
            out.append({"id": self.screen_id(s), "name": s.name(), "label": (s.model() or s.name()), "primary": s is prim,
                        "geometry": [g.x(), g.y(), g.width(), g.height()], "dpr": s.devicePixelRatio(),
                        "pixels": [round(g.width() * s.devicePixelRatio()), round(g.height() * s.devicePixelRatio())],
                        "hz": round(s.refreshRate(), 1), "panel": s is self.panel.screen()})
        return out

    def stage_screen(self):
        want = self.settings.get("stage_screen")
        scr = QGuiApplication.screens()
        for s in scr:
            if self.screen_id(s) == want:
                return s
        # varsayılan: birincil olmayan ilk ekran (projeksiyon); yoksa birincil
        prim = QGuiApplication.primaryScreen()
        others = [s for s in scr if s is not prim]
        return others[0] if others else prim

    def place_stage(self):
        s = self.stage_screen()
        sid = self.screen_id(s)
        g = s.geometry()
        self.vision.set_screen(sid, (round(g.width() * s.devicePixelRatio()), round(g.height() * s.devicePixelRatio())))
        single = len(QGuiApplication.screens()) == 1 or s is self.panel.screen() and s is QGuiApplication.primaryScreen() and len(QGuiApplication.screens()) == 1
        self.stage.hide()
        self.stage.setScreen(s)
        self.stage.winId()                      # yerel pencereyi oluştur; ekranı ona da ata
        if self.stage.windowHandle():
            self.stage.windowHandle().setScreen(s)
        if self.settings.get("stage_fullscreen") and not single:
            self.stage.setGeometry(g)
            self.stage.show()
            self.stage.windowHandle().setScreen(s)
            self.stage.setGeometry(g)
            self.stage.showFullScreen()
        else:
            self.stage.showNormal()
            self.stage.resize(960, 540)
            self.stage.move(g.x() + 60, g.y() + 60)
        self.stage_screen_id = sid
        self.emit_screens()

    def toggle_stage_full(self):
        self.settings.set("stage_fullscreen", not self.settings.get("stage_fullscreen"))
        self.place_stage()

    def _screens_changed(self, kind, s):
        log.info("ekran %s: %s", kind, s.name())
        if kind == "removed" and self.screen_id(s) == getattr(self, "stage_screen_id", None):
            self.stage_cmd({"type": "pause"})
            self.toast("Projeksiyon ekranı ayrıldı. Oyun duraklatıldı; sahne ana ekranda pencere olarak açıldı.", "warn")
        QTimer.singleShot(800, self.place_stage)

    def emit_screens(self):
        self.panel_event({"type": "screens", "list": self.screens(), "stage": getattr(self, "stage_screen_id", None),
                          "fullscreen": bool(self.settings.get("stage_fullscreen"))})

    # ------------------------------------------------------------------ kamera
    def _list_cameras(self):
        try:
            from .wincam import list_cameras
            cams = list_cameras()
        except Exception as e:
            cams = []
            self.toast(f"Kameralar listelenemedi: {e}", "error")
        self.cameras = cams
        self.panel_event({"type": "cameras", "list": cams, "selected": self.settings.get("camera_id")})
        # kamera modunda kapatılmış uygulama: son kamerayı bir kez kendiliğinden aç (kullanıcıya bildirilir)
        if not getattr(self, "_auto_cam_done", False) and self.settings.get("input_mode") == "camera":
            self._auto_cam_done = True
            cam = next((x for x in cams if x["id"] == self.settings.get("camera_id")), None)
            if cam and self.vision.state in ("kapalı", None, ""):
                self.toast(f"Son kullanılan kamera açılıyor: {cam['name']}. Kamera görüntüsü kaydedilmez.")
                self.vision.open(cam)

    def _on_vstage(self, js):
        try:
            d = json.loads(js)
        except Exception:
            d = {}
        if d.get("type") == "calibDone":
            ok = bool(d.get("ok"))
            self.speaker.say("Kalibrasyon tamam. Şimdi ayak hizalama yapabilirsiniz." if ok else
                             "Kalibrasyon tamamlanamadı. Alanı boşaltıp tekrar deneyin.", True)
            self.panel_event({"type": "calibDone", "ok": ok, "msg": d.get("msg", "")})
            return
        self.bridge.stageCommand.emit(js)

    def _on_tracking(self, js):
        if self.align is not None:
            self._align_feed(js)
            return
        self.bridge.stageCommand.emit('{"type":"tracking","data":' + js + "}")

    # ------------------------------------------------------------------ ayak hizalama
    def start_align(self):
        self.vision.foot_corr = list(footalign.IDENTITY)
        self.align = {"i": 0, "t0": time.monotonic(), "samples": [], "measured": [], "targets": []}
        self.speaker.say("Yıldızların üstüne sırayla bas. Her yıldızda biraz bekle.", True)
        self.toast("Ayak hizalama: oyuncu sarı yıldızlara sırayla basıp her birinde 3–4 saniye dursun (5 yıldız).")
        self._align_show()
        if getattr(self, "_align_timer", None) is None:
            self._align_timer = QTimer()
            self._align_timer.setInterval(500)            # kamera verisi gelmese de süre dolunca ilerle
            self._align_timer.timeout.connect(lambda: self.align is not None and self._align_step([]))
        self._align_timer.start()

    def _align_show(self):
        a = self.align
        tx, ty = footalign.TARGETS[a["i"]]
        pts = [{"x": x, "y": y, "r": 18, "style": "dot", "color": "#55607a"} for j, (x, y) in enumerate(footalign.TARGETS) if j < a["i"]]
        pts.append({"x": tx, "y": ty, "r": 46, "style": "target", "color": "#ffcf3a", "label": "⭐"})
        self.stage_cmd({"type": "calib", "border": True, "points": pts,
                        "message": f"Yıldız {a['i'] + 1}/{len(footalign.TARGETS)}: üstüne bas ve kıpırdamadan dur"})

    def _align_feed(self, js):
        try:
            d = json.loads(js)
        except Exception:
            return
        self._align_step([f["game"] for f in d.get("feet", []) if f.get("game") and f.get("grounded") and f.get("source") != "floor"])

    def _align_step(self, feet):
        a = self.align
        now = time.monotonic()
        tx, ty = footalign.TARGETS[a["i"]]
        if now - a["t0"] > 2.0 and feet:
            m = np.mean(np.asarray(feet, float), axis=0)
            if np.hypot(m[0] - tx, m[1] - ty) < 260:       # başka yerde duran oyuncuyu sayma
                a["samples"].append(m)
        if len(a["samples"]) >= 30 or now - a["t0"] > 12.0:
            if len(a["samples"]) >= 8:
                med = np.median(np.asarray(a["samples"]), axis=0)
                a["measured"].append(med.tolist())
                a["targets"].append([tx, ty])
                self.speaker.say("Güzel!", True)
            a["i"] += 1
            a["samples"] = []
            a["t0"] = now
            if a["i"] < len(footalign.TARGETS):
                self._align_show()
                return
            self._align_finish()

    def _align_finish(self):
        a = self.align
        self.align = None
        self._align_timer.stop()
        self.stage_cmd({"type": "calibEnd"})
        if not a["measured"]:
            self.vision.foot_corr = footalign.from_settings(self.settings)
            self.toast("Ayak hizalama yapılamadı: oyuncunun ayakları görülmedi. Kamerayı ve ışığı kontrol edip tekrar deneyin.", "warn")
            return
        corr = footalign.fit(a["measured"], a["targets"])
        before = footalign.residuals(footalign.IDENTITY, a["measured"], a["targets"])
        after = footalign.residuals(corr, a["measured"], a["targets"])
        self.vision.foot_corr = corr
        self.settings.set("foot_corr", corr)
        log.info("ayak hizalama: n=%d ölçülen=%s hedef=%s düzeltme=%s hata önce=%s sonra=%s", len(a["measured"]),
                 np.round(a["measured"], 1).tolist(), a["targets"], np.round(corr, 4).tolist(),
                 np.round(before, 1).tolist(), np.round(after, 1).tolist())
        self.toast(f"Ayak hizalama tamam ({len(a['measured'])}/{len(footalign.TARGETS)} yıldız): ortalama sapma "
                   f"{np.mean(before):.0f} pikselden {np.mean(after):.0f} piksele indi.")
        self.speaker.say("Tamam! Hazırız.", True)

    # ------------------------------------------------------------------ köprü yardımcıları
    def panel_event(self, d):
        self.bridge.panelEvent.emit(json.dumps(d, ensure_ascii=False, default=float))

    def stage_cmd(self, d):
        self.bridge.stageCommand.emit(json.dumps(d, ensure_ascii=False))

    def toast(self, msg, level="info"):
        log.info("toast[%s] %s", level, msg)
        self.panel_event({"type": "toast", "msg": msg, "level": level})

    def on_stage_ready(self):
        st = self.settings
        self.stage_cmd({"type": "volume", "value": st.get("volume")})
        self.stage_cmd({"type": "music", "value": st.get("music")})
        self.stage_cmd({"type": "mute", "on": st.get("muted")})
        self.stage_cmd({"type": "inputMode", "mode": st.get("input_mode")})
        self.stage_cmd({"type": "showFeet", "on": st.get("show_feet")})
        self.stage_cmd({"type": "profile", "profile": st.get("profile")})
        self.stage_cmd({"type": "flip", "ids": st.get("flip_games")})
        if st.get("night"):
            self.stage_cmd({"type": "nightOptions", "options": st.get("night")})

    def on_panel_ready(self):
        self.panel_ready = True
        self.panel_event({"type": "settings", "data": {k: v for k, v in self.settings.data.items() if k != "calibrations"},
                          "version": APP_VERSION, "tts": self.speaker.status(), "load_error": self.settings.load_error})
        self.emit_screens()
        if self.cameras:
            self.panel_event({"type": "cameras", "list": self.cameras, "selected": self.settings.get("camera_id")})
        self.vision._status()

    # ------------------------------------------------------------------ panel komutları
    def handle(self, c: dict):
        k = c.get("cmd")
        if k == "stage":
            d = c["data"]
            if d.get("type") == "profile":
                self.settings.set("profile", d["profile"])
            if d.get("type") in ("night", "nightOptions") and d.get("options"):
                self.settings.set("night", {**self.settings.get("night", {}), **{x: y for x, y in d["options"].items() if x != "media"}})
            if d.get("type") == "mute":
                self.speaker.muted = bool(d["on"])
                self.settings.set("muted", bool(d["on"]))
            if d.get("type") in ("volume", "music"):
                self.settings.set(d["type"], float(d["value"]))
            self.stage_cmd(d)
        elif k == "camera.refresh":
            threading.Thread(target=self._list_cameras, daemon=True).start()
        elif k == "camera.open":
            cam = next((x for x in self.cameras if x["id"] == c.get("id") or (c.get("name") and c["name"] in x["name"])), None)
            if not cam:
                raise RuntimeError("Kamera listede yok")
            self.settings.set("camera_id", cam["id"])
            self.settings.set("camera_name", cam["name"])
            self.toast(f"Kamera açılıyor: {cam['name']}. Kamera görüntüsü kaydedilmez.")
            self.vision.open(cam)
        elif k == "camera.close":
            threading.Thread(target=self.vision.close, daemon=True).start()
            self.stage_cmd({"type": "tracking", "data": {"camera_ok": False, "persons": [], "feet": []}})
        elif k == "inputMode":
            self.settings.set("input_mode", c["mode"])
            self.stage_cmd({"type": "inputMode", "mode": c["mode"]})
        elif k == "setting":
            key, val = c["key"], c["value"]
            self.settings.set(key, val)
            if key == "mirror":
                self.vision.set_mirror(val)
            if key == "flip_games":
                self.stage_cmd({"type": "flip", "ids": val})
            if key == "show_feet":
                self.stage_cmd({"type": "showFeet", "on": val})
            if key in ("model", "num_poses"):
                self.vision.pose = None
                self.toast("Poz modeli kamerayı yeniden açınca değişir.")
        elif k == "preview":
            self.vision.preview_on = bool(c["on"])
        elif k == "neutral":
            n = self.vision.neutral()
            self.toast(f"Nötr duruş kaydedildi ({n} kişi)." if n else "Kamerada kişi görünmüyor.", "info" if n else "warn")
        elif k == "screen.set":
            self.settings.set("stage_screen", c["id"])
            self.place_stage()
        elif k == "screen.fullscreen":
            self.settings.set("stage_fullscreen", bool(c["on"]))
            self.place_stage()
        elif k == "screens":
            self.emit_screens()
        elif k == "calib.auto":
            self.manual = None
            self.stage_cmd({"type": "black", "on": False})
            self.vision.start_autocalib()
            self.toast("Otomatik kalibrasyon başladı. Projeksiyon alanında kimse durmasın, oda ışığı sabit kalsın.")
        elif k == "calib.footalign":
            self.start_align()
        elif k == "calib.footreset":
            self.vision.foot_corr = list(footalign.IDENTITY)
            self.settings.set("foot_corr", list(footalign.IDENTITY))
            self.settings.set("foot_offset", [0.0, 0.0])
            self.toast("Ayak hizalama sıfırlandı.")
        elif k == "calib.cancel":
            self.align = None
            self.manual = None
            self.vision.clicks = []
            self.vision.cancel_task()
        elif k == "calib.manual":
            self.manual = {"kind": "fit", "targets": legacy_corner_targets(), "clicks": []}
            self._manual_show()
        elif k == "calib.verify":
            self.manual = {"kind": "verify", "targets": verification_points(), "clicks": []}
            self._manual_show()
        elif k == "calib.click":
            self._manual_click(float(c["x"]), float(c["y"]))
        elif k == "calib.undo" and self.manual and self.manual["clicks"]:
            self.manual["clicks"].pop()
            self.vision.clicks = list(self.manual["clicks"])
            self._manual_show()
        elif k == "calib.test":
            self.stage_cmd({"type": "calib", "border": True, "points": [{"x": p[0], "y": p[1], "r": 12, "style": "target", "label": str(i + 1)} for i, p in enumerate(verification_points())],
                            "message": "Projeksiyon sınırı ve test hedefleri"})
        elif k == "calib.end":
            self.manual = None
            self.vision.clicks = []
            self.stage_cmd({"type": "calibEnd"})
        elif k == "floor_cm":
            self.settings.set("floor_cm", [float(c["w"]), float(c["h"])])
        elif k == "night.media":
            from pathlib import Path
            from PySide6.QtWidgets import QFileDialog
            fn, _ = QFileDialog.getOpenFileName(self.panel, "Gece modu için resim veya video seçin", str(Path.home() / "Pictures"),
                                                "Resim/Video (*.png *.jpg *.jpeg *.webp *.mp4 *.webm);;Tümü (*.*)")
            if fn:
                p = Path(fn)
                tok = f"{abs(hash(str(p))) % 10**9}{p.suffix.lower()}"
                self.handler.media = {tok: p}
                kind = "video" if p.suffix.lower() in (".mp4", ".webm") else "image"
                self.stage_cmd({"type": "night", "options": {**self.settings.get("night", {}), "scene": "custom", "media": {"url": f"mku://app/media/{tok}", "name": p.name, "kind": kind, "fit": "fill"}}})
                self.toast(f"Kendi medyanız gösteriliyor: {p.name}")
        elif k == "speak.test":
            self.speaker.say("Merhaba! Ses ayarı tamam.", True)
        elif k == "quit":
            self.panel.close()
        else:
            log.warning("bilinmeyen komut %s", k)

    def _manual_show(self):
        m = self.manual
        i = len(m["clicks"])
        names = ["SOL ÜST", "SAĞ ÜST", "SAĞ ALT", "SOL ALT"]
        if i < len(m["targets"]):
            p = m["targets"][i]
            label = names[i] if m["kind"] == "fit" else f"{i + 1}/{len(m['targets'])}"
            self.stage_cmd({"type": "calib", "border": m["kind"] == "fit", "points": [{"x": p[0], "y": p[1], "r": 16, "style": "target", "label": label}]})
        self.panel_event({"type": "manual", "kind": m["kind"], "step": i, "total": len(m["targets"])})

    def _manual_click(self, x, y):
        m = self.manual
        if not m:
            return
        m["clicks"].append((x, y))
        self.vision.clicks = list(m["clicks"])
        if len(m["clicks"]) < len(m["targets"]):
            self._manual_show()
            return
        try:
            if m["kind"] == "fit":
                c = self.vision.manual_solve(m["clicks"], m["targets"])
                self.toast(f"Elle kalibrasyon kaydedildi (yeniden izdüşüm hatası {c.reproj.get('rms', 0):.1f} px). Şimdi doğrulama yapın.")
            else:
                rep = self.vision.manual_verify(m["clicks"], m["targets"])
                ok = rep.get("pass_geom")
                self.toast(f"Doğrulama: p95 hata %{rep.get('p95_pct_width', 0):.2f} genişlik – {'GEÇTİ' if ok else 'SINIR AŞILDI'}", "info" if ok else "warn")
        except CalibrationError as e:
            self.toast(str(e), "error")
        self.manual = None
        self.vision.clicks = []
        self.stage_cmd({"type": "calibEnd"})
        self.panel_event({"type": "manual", "kind": None})

    # ------------------------------------------------------------------ kapanış
    def _panel_close(self, ev):
        r = QMessageBox.question(self.panel, APP_NAME, "Uygulamadan çıkılsın mı?\nProjeksiyon kapanır, kamera bırakılır.")
        if r != QMessageBox.StandardButton.Yes:
            ev.ignore()
            return
        ev.accept()
        self.shutdown()

    def shutdown(self):
        log.info("kapanıyor")
        try:
            self.stage_cmd({"type": "black", "on": True})
            self.vision.close()
            self.speaker.close()
            self.settings.save()
        finally:
            self.stage.close()
            self.qapp.quit()


def _selftest(app: MkuApp, spec: str):
    """Geliştirme/kabul testi: komut dizisini uygular, panel ve sahne pencerelerinin ekran görüntüsünü alır."""
    from pathlib import Path
    out, secs, *rest = spec.split(";")
    steps = json.loads(Path(rest[0]).read_text(encoding="utf-8")) if rest and rest[0] else []
    Path(out).mkdir(parents=True, exist_ok=True)
    t = 0

    def grab(name):
        # yalnız uygulamanın kendi penceresini çiz; ekrandan kopyalama yapma
        # (ekran kopyası, pencere örtülüyse kullanıcının başka uygulamalarını yakalar)
        for w, tag in ((app.panel, "panel"), (app.stage, "stage")):
            w.grab().save(str(Path(out) / f"{name}_{tag}.png"))
        log.info("selftest grab %s stage=%s", name, app.stage_state[:300])
    for st in steps:
        t += int(st.get("wait", 1000))
        if "panel" in st:
            QTimer.singleShot(t, lambda c=st["panel"]: app.handle(c))
        if "grab" in st:
            QTimer.singleShot(t, lambda n=st["grab"]: grab(n))
    def end():
        log.info("selftest bitti")
        app.vision.close()
        app.speaker.close()
        app.qapp.quit()
        QTimer.singleShot(3000, lambda: os._exit(0))
    QTimer.singleShot(t + int(float(secs) * 1000), end)


def main(argv=None):
    argv = argv or sys.argv
    setup_logging()
    register_scheme()
    QApplication.setAttribute(Qt.ApplicationAttribute.AA_ShareOpenGLContexts)
    qapp = QApplication(argv)
    qapp.setApplicationName(APP_NAME)
    qapp.setOrganizationName("MKU Teknoloji")
    qapp.setApplicationVersion(APP_VERSION)
    lock = QLockFile(str(data_dir() / "instance.lock"))
    lock.setStaleLockTime(0)
    if not lock.tryLock(100):
        QMessageBox.information(None, APP_NAME, "Uygulama zaten açık.")
        return 0
    log.info("%s %s başlıyor; web=%s", APP_NAME, APP_VERSION, WEB_DIR)
    app = MkuApp(qapp)
    snap = os.environ.get("MKU_SNAP")           # test: "klasör;saniye;komutlar.json" ekran görüntüsü al ve çık
    if snap:
        QTimer.singleShot(0, lambda: _selftest(app, snap))
    rc = qapp.exec()
    lock.unlock()
    return rc
