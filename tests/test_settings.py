import json

from mku import footalign as fa
from mku.paths import FLIP_REV, FLOOR_GAMES, Settings


def test_foot_corr_persists_across_restart(tmp_path):
    p = tmp_path / "settings.json"
    s = Settings(p)
    corr = [1.02, 0.0, -12.5, 0.0, 0.98, 20.0]
    s.set("foot_corr", corr)
    s2 = Settings(p)                     # uygulama yeniden açıldı
    assert s2.get("foot_corr") == corr
    assert fa.from_settings(s2) == corr


def test_legacy_foot_offset_used_when_no_corr(tmp_path):
    p = tmp_path / "settings.json"
    p.write_text(json.dumps({"foot_offset": [-16.6, 23.2]}), encoding="utf-8")
    s = Settings(p)
    assert s.get("foot_corr") == []
    assert fa.from_settings(s) == [1.0, 0.0, -16.6, 0.0, 1.0, 23.2]


def test_flip_migration_adds_floor_games_and_keeps_user_choice(tmp_path):
    p = tmp_path / "settings.json"
    p.write_text(json.dumps({"flip_games": ["football"], "profile": "toddler"}), encoding="utf-8")
    s = Settings(p)
    assert set(s.get("flip_games")) == set(FLOOR_GAMES)
    assert s.get("flip_rev") == FLIP_REV and s.get("profile") == "toddler"
    # futbolu kapatmış kullanıcının seçimi korunur
    p.write_text(json.dumps({"flip_games": []}), encoding="utf-8")
    s = Settings(p)
    assert "football" not in s.get("flip_games") and "animals" in s.get("flip_games")
    # göç bir kez yapılır: sonraki açılışta kullanıcının listesi aynen kalır
    s.set("flip_games", ["koi"])
    assert Settings(p).get("flip_games") == ["koi"]


def test_fresh_install_defaults_flip_all_floor_games(tmp_path):
    s = Settings(tmp_path / "settings.json")
    assert s.get("flip_games") == FLOOR_GAMES and "runner" not in s.get("flip_games")


def test_flip_migration_rev2_adds_only_new_games(tmp_path):
    # v1.1 kullanıcısı (rev 2) bazı oyunları kapatmış: yalnız sonradan eklenen oyunlar eklenir
    p = tmp_path / "settings.json"
    p.write_text(json.dumps({"flip_games": ["koi"], "flip_rev": 2}), encoding="utf-8")
    s = Settings(p)
    assert s.get("flip_games") == ["koi", "snow", "eggs", "treasure", "fireflies", "leaves", "puddles", "dino", "paint", "garden", "stars", "fruits", "traffic", "drums", "pizza", "sea", "homes", "snowman", "rocket", "fishing", "rainbow", "train", "shapes", "weather", "veggies", "feed", "teeth", "fire", "sounds", "watering", "sizes", "count", "parking", "cake", "babies", "socks", "feelings", "planets", "shells", "butterfly", "nest", "market", "stopgo", "shadows", "oddone", "jigsaw", "pattern", "fireworks", "vehicles", "icecream", "flies", "tidy", "cups", "carwash", "maze", "robot", "seasons", "lights", "mix", "bridge", "sandcastle", "postman", "turtle", "hide", "caterpillar", "bowling", "kites", "juice", "birds", "ship", "ripples", "stardust", "bloom", "ballpit", "sheep", "apples", "beach", "domino", "disco", "soap", "deepsea", "cookies", "clock", "mirror", "zen", "tower", "roads", "scale", "rain", "aurora", "missing", "dice", "ink", "gravity", "dots", "hoops", "soup", "kaleido", "tangram", "race", "chimes", "bus", "hotair", "meadow", "recycle", "bearsays", "torch", "firstsound", "measure", "mosaic", "keeper", "laser", "canal", "numline", "pinata", "boats", "syllable", "climb", "lanterns", "sequence", "bubblewrap"] and s.get("flip_rev") == FLIP_REV
