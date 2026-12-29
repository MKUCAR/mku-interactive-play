"""A04: geometrik kalibrasyon – ≥100 sentetik homografi, aykırı nokta, dejenere giriş, otomatik nokta tespiti."""
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "app"))
from mku import autocalib  # noqa: E402
from mku.calib import (CalibrationError, FloorCalibration, apply_h, grid_points, legacy_corner_targets,  # noqa: E402
                       solve, valid_quad, verification_points, verify)


def random_cam_quad(rng):
    """Projeksiyonun kamerada göründüğü rastgele perspektif dörtgen (normalize)."""
    cx, cy = rng.uniform(0.4, 0.6), rng.uniform(0.4, 0.6)
    w, h = rng.uniform(0.35, 0.8), rng.uniform(0.25, 0.6)
    keystone = rng.uniform(-0.25, 0.25) * w
    q = np.array([[cx - w / 2 + keystone, cy - h / 2], [cx + w / 2 - keystone, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]])
    q += rng.normal(0, 0.01, q.shape)
    ang = rng.uniform(-0.2, 0.2)
    R = np.array([[np.cos(ang), -np.sin(ang)], [np.sin(ang), np.cos(ang)]])
    return (q - [cx, cy]) @ R.T + [cx, cy]


def test_100_random_homographies_exact():
    rng = np.random.default_rng(42)
    game_c = np.array(legacy_corner_targets(), float)
    worst = 0
    for _ in range(120):
        cam = random_cam_quad(rng)
        H, st = solve(cam, game_c)
        # bağımsız noktalar: oyun -> kamera (ters) -> oyun
        Hi = np.linalg.inv(H)
        vp = np.array(verification_points(), float)
        cam_v = apply_h(Hi, vp)
        rep = verify(H, cam_v, vp)
        worst = max(worst, rep["max"])
        assert rep["pass_geom"]
    assert worst < 1e-6


def test_noise_ransac_and_outlier():
    rng = np.random.default_rng(7)
    passed = 0
    for _ in range(100):
        cam = random_cam_quad(rng)
        H0, _ = solve(cam, legacy_corner_targets())
        gp = np.array(grid_points(4, 3), float)
        cp = apply_h(np.linalg.inv(H0), gp) + rng.normal(0, 0.001, (len(gp), 2))
        cp[rng.integers(len(cp))] += [0.15, -0.1]          # bir aykırı (yansıma)
        H, st = solve(cp, gp)
        assert st["inlier_ratio"] >= 10 / 12
        vp = np.array(verification_points(), float)
        rep = verify(H, apply_h(np.linalg.inv(H0), vp), vp)
        passed += rep["pass_geom"]
    assert passed >= 98


@pytest.mark.parametrize("pts", [
    [(0.1, 0.1), (0.2, 0.2), (0.3, 0.3), (0.4, 0.4)],              # doğrusal
    [(0.1, 0.1), (0.9, 0.1), (0.1, 0.9), (0.9, 0.9)],              # çapraz (kendini kesen)
    [(0.5, 0.5), (0.5001, 0.5), (0.5, 0.5001), (0.5001, 0.5001)],  # çok küçük
])
def test_degenerate_rejected(pts):
    with pytest.raises(CalibrationError):
        solve(pts, legacy_corner_targets())


def test_nan_rejected():
    with pytest.raises(CalibrationError):
        solve([(0.1, 0.1), (np.nan, 0.1), (0.9, 0.9), (0.1, 0.9)], legacy_corner_targets())


def test_mirrored_quad_allowed():
    q = [(0.9, 0.1), (0.1, 0.1), (0.1, 0.9), (0.9, 0.9)]   # kamera yansıtma yönünde ayna
    assert valid_quad(q)
    H, _ = solve(q, legacy_corner_targets())
    assert np.allclose(apply_h(H, q), legacy_corner_targets(), atol=1e-6)


def test_calibration_json_roundtrip_and_match():
    H, st = solve(random_cam_quad(np.random.default_rng(1)), legacy_corner_targets())
    c = FloorCalibration(H=H.tolist(), camera_id="cam", camera_res=(640, 480), screen_id="EPSON", screen_res=(1280, 720), reproj=st)
    d = c.to_json()
    c2 = FloorCalibration.from_json(d)
    assert c2.matches("cam", (640, 480), "EPSON", (1280, 720))
    assert not c2.matches("cam", (1280, 720), "EPSON", (1280, 720))     # çözünürlük değişince geçersiz
    d["H"] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
    with pytest.raises(CalibrationError):
        FloorCalibration.from_json(d)


def test_autocalib_blob_pipeline_synthetic():
    """Projektör noktası -> sentetik kamera karesi -> nokta tespiti -> H -> bağımsız doğrulama."""
    rng = np.random.default_rng(3)
    ok = 0
    for trial in range(12):
        cam = random_cam_quad(rng)
        H_true, _ = solve(cam, legacy_corner_targets())
        G2C = np.linalg.inv(H_true)
        w, h = 640, 480
        ref = autocalib.average([autocalib.synth_scene(w, h, G2C, None, rng=rng) for _ in range(3)])
        cp, gp = [], []
        for p in grid_points(4, 3):
            lit = autocalib.average([autocalib.synth_scene(w, h, G2C, p, r_game=22, rng=rng) for _ in range(3)])
            d = autocalib.detect_blob(ref, lit)
            assert d is not None
            cp.append((d["x"], d["y"]))
            gp.append(p)
        H, st = solve(cp, gp)
        vcam, vgame = [], []
        for p in verification_points():
            lit = autocalib.average([autocalib.synth_scene(w, h, G2C, p, r_game=22, rng=rng) for _ in range(3)])
            d = autocalib.detect_blob(ref, lit)
            if d:
                vcam.append((d["x"], d["y"]))
                vgame.append(p)
        rep = verify(H, vcam, vgame)
        assert rep["n"] >= 9
        ok += rep["pass_geom"]
    assert ok == 12


def test_blob_absent_returns_none():
    rng = np.random.default_rng(5)
    G2C = np.linalg.inv(solve(random_cam_quad(rng), legacy_corner_targets())[0])
    ref = autocalib.average([autocalib.synth_scene(640, 480, G2C, None, rng=rng)])
    lit = autocalib.average([autocalib.synth_scene(640, 480, G2C, None, rng=rng)])
    assert autocalib.detect_blob(ref, lit) is None
