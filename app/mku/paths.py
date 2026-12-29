"""Kaynak ve veri yolları; ayarların atomik saklanması.

Kaynaklar (web, modeller) PyInstaller altında sys._MEIPASS içindedir; geliştirmede app/ klasörü.
Kullanıcı verisi: %LOCALAPPDATA%\\MKUTeknoloji\\InteractivePlay (ayarlar, kalibrasyon, günlük).
Kamera görüntüsü hiçbir zaman diske yazılmaz.
"""
from __future__ import annotations

import json
import os
import sys
import tempfile
import threading
from pathlib import Path

APP_NAME = "MKU Interactive Play"
APP_VERSION = "2.27.2"


def base_dir() -> Path:
    meipass = getattr(sys, "_MEIPASS", None)
    return Path(meipass) if meipass else Path(__file__).resolve().parents[1]


WEB_DIR = base_dir() / "web"
MODEL_DIR = base_dir() / "models"


def data_dir() -> Path:
    root = os.environ.get("MKU_DATA_DIR") or os.path.join(os.environ.get("LOCALAPPDATA", str(Path.home())), "MKUTeknoloji", "InteractivePlay")
    p = Path(root)
    p.mkdir(parents=True, exist_ok=True)
    return p


# Zemine basılarak oynanan oyunlar (web/js/core/util.js FLOOR_GAMES ile aynı)
FLOOR_GAMES = ["bubbles", "football", "targets", "piano", "tiles", "letters", "animals", "koi", "hopscotch", "river", "lava", "moles", "snow", "eggs", "treasure", "fireflies", "leaves", "puddles", "dino", "paint", "garden", "stars", "fruits", "traffic", "drums", "pizza", "sea", "homes", "snowman", "rocket", "fishing", "rainbow", "train", "shapes", "weather", "veggies", "feed", "teeth", "fire", "sounds", "watering", "sizes", "count", "parking", "cake", "babies", "socks", "feelings", "planets", "shells", "butterfly", "nest", "market", "stopgo", "shadows", "oddone", "jigsaw", "pattern", "fireworks", "vehicles", "icecream", "flies", "tidy", "cups", "carwash", "maze", "robot", "seasons", "lights", "mix", "bridge", "sandcastle", "postman", "turtle", "hide", "caterpillar", "bowling", "kites", "juice", "birds", "ship", "ripples", "stardust", "bloom", "ballpit", "sheep", "apples", "beach", "domino", "disco", "soap", "deepsea", "cookies", "clock", "mirror", "zen", "tower", "roads", "scale", "rain", "aurora", "missing", "dice", "ink", "gravity", "dots", "hoops", "soup", "kaleido", "tangram", "race", "chimes", "bus", "hotair", "meadow", "recycle", "bearsays", "torch", "firstsound", "measure", "mosaic", "keeper", "laser", "canal", "numline", "pinata", "boats", "syllable", "climb", "lanterns", "sequence", "bubblewrap"]
# sonraki sürümlerde eklenen zemin oyunları: ayar dosyası bu sürümden eskiyse çevrili listeye eklenir
FLIP_ADDED = {3: ["snow", "eggs", "treasure"], 4: ["fireflies", "leaves", "puddles"], 5: ["dino", "paint", "garden"], 6: ["stars", "fruits", "traffic"], 7: ["drums", "pizza", "sea"], 8: ["homes", "snowman", "rocket"], 9: ["fishing", "rainbow", "train"], 10: ["shapes", "weather", "veggies"], 11: ["feed", "teeth", "fire"], 12: ["sounds", "watering", "sizes"], 13: ["count", "parking", "cake"], 14: ["babies", "socks", "feelings"], 15: ["planets", "shells", "butterfly"], 16: ["nest", "market", "stopgo"], 17: ["shadows", "oddone", "jigsaw"], 18: ["pattern", "fireworks", "vehicles"], 19: ["icecream", "flies", "tidy"], 20: ["cups", "carwash", "maze"], 21: ["robot", "seasons", "lights"], 22: ["mix", "bridge", "sandcastle"], 23: ["postman", "turtle", "hide"], 24: ["caterpillar", "bowling", "kites"], 25: ["juice", "birds", "ship", "ripples", "stardust", "bloom"], 26: ["ballpit", "sheep", "apples", "beach", "domino", "disco"], 27: ["soap", "deepsea", "cookies", "clock", "mirror", "zen"], 28: ["tower", "roads", "scale", "rain", "aurora"], 29: ["missing", "dice", "ink", "gravity"], 30: ["dots", "hoops", "soup", "kaleido"], 31: ["tangram", "race", "chimes"], 32: ["bus", "hotair", "meadow"], 33: ["recycle", "bearsays", "torch"], 34: ["firstsound", "measure", "mosaic"], 35: ["keeper", "laser", "canal"], 36: ["numline", "pinata", "boats"], 37: ["syllable", "climb", "lanterns"], 38: ["sequence", "bubblewrap"]}
FLIP_REV = 38   # 1: yalnız futbol çevriliydi; 2: tüm zemin oyunları

DEFAULTS = {
    "version": 1,
    "profile": "child",
    "input_mode": "mouse",          # mouse | camera
    "camera_id": "",
    "camera_name": "",
    "camera_res": [640, 480],
    "stage_screen": "",             # QScreen.name()
    "stage_fullscreen": True,
    "mirror": True,
    "show_feet": True,
    "volume": 0.8,
    "music": 0.6,
    "muted": False,
    "model": "full",                # lite | full | heavy
    "num_poses": 2,
    "calibrations": {},             # "kamera|ekran" -> FloorCalibration json
    "night": {},
    "floor_cm": [0, 0],
    "floor_detect": "auto",
    "foot_offset": [0.0, 0.0],      # eski tek nokta ayak hizalaması (foot_corr yoksa okunur)
    "foot_corr": [],                # 5 yıldızlı ayak hizalaması: afin [a,b,c,d,e,f]; boş = ayarlanmadı
    # 180° çevrilen oyunlar: yazılar projektör tarafında kalır, oyuncu projektöre dönük oynar, gölgesi arkaya düşer
    "flip_games": list(FLOOR_GAMES),
    "flip_rev": FLIP_REV,
    "camera_exposure": -6.0,        # UVC pozlama (log2 sn); karanlıkta kare hızını korur
}


class Settings:
    def __init__(self, path: Path | None = None):
        self.path = path or (data_dir() / "settings.json")
        self._lock = threading.Lock()
        self.data = json.loads(json.dumps(DEFAULTS))
        self.load_error: str | None = None
        self.load()

    def load(self):
        if not self.path.exists():
            return
        try:
            d = json.loads(self.path.read_text(encoding="utf-8"))
            if not isinstance(d, dict):
                raise ValueError("ayar dosyası nesne değil")
            for k, v in d.items():
                if k in DEFAULTS and type(v) is type(DEFAULTS[k]) or (k in DEFAULTS and isinstance(DEFAULTS[k], float) and isinstance(v, (int, float))):
                    self.data[k] = v
            self.migrate(d)
        except Exception as e:  # bozuk dosya: yedekle, varsayılanla devam
            self.load_error = f"Ayar dosyası okunamadı, varsayılanlar kullanılıyor ({e})"
            try:
                self.path.replace(self.path.with_suffix(".bozuk.json"))
            except OSError:
                pass

    def migrate(self, stored: dict):
        """Eski ayar dosyalarını güncel varsayılanlara taşır (kullanıcı seçimlerini koruyarak)."""
        rev = stored.get("flip_rev", 1)
        if not isinstance(rev, int) or rev < 2:
            # v1'de yalnız futbol çevriliydi: kullanıcının futbol seçimi korunur, diğer zemin oyunları eklenir
            keep = [g for g in self.data.get("flip_games", []) if isinstance(g, str)]
            extra = [g for g in FLOOR_GAMES if g != "football" and g not in keep]
            self.data["flip_games"] = keep + extra
            self.data["flip_rev"] = FLIP_REV
        elif rev < FLIP_REV:
            cur = [g for g in self.data.get("flip_games", []) if isinstance(g, str)]
            for r in range(rev + 1, FLIP_REV + 1):
                cur += [g for g in FLIP_ADDED.get(r, []) if g not in cur]
            self.data["flip_games"] = cur
            self.data["flip_rev"] = FLIP_REV

    def save(self):
        with self._lock:
            tmp = tempfile.NamedTemporaryFile("w", delete=False, dir=self.path.parent, suffix=".tmp", encoding="utf-8")
            try:
                json.dump(self.data, tmp, ensure_ascii=False, indent=2)
                tmp.close()
                os.replace(tmp.name, self.path)
            finally:
                if os.path.exists(tmp.name):
                    os.unlink(tmp.name)

    def get(self, k, default=None):
        return self.data.get(k, default)

    def set(self, k, v, save=True):
        self.data[k] = v
        if save:
            self.save()
