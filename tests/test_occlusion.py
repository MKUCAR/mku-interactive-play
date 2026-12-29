"""Zemin dokunma algılaması: sentetik projeksiyon + gecikme + hareketli nesneler + ayak."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'app'))
import numpy as np, cv2
from mku.occlusion import OcclusionDetector, Photometric, CW, CH, SW, SH, GW, GH, GAMMA
from mku.calib import solve

QUAD = [(0.22, 0.33), (0.84, 0.33), (0.92, 0.70), (0.14, 0.70)]   # kamera_norm: projeksiyonun köşeleri (perspektif)
GAME = [(0, 0), (GW, 0), (GW, GH), (0, GH)]

def setup(seed=0):
    rng = np.random.default_rng(seed)
    H, _ = solve(QUAD, GAME)
    Hi = np.linalg.inv(H)
    # fotometrik: kamera uzayında projeksiyon alanı
    mask = np.zeros((CH, CW), np.uint8)
    cv2.fillPoly(mask, [np.array([(x * CW, y * CH) for x, y in QUAD], np.int32)], 1)
    black = 22 + rng.normal(0, 2, (CH, CW)).astype(np.float32)
    gain = 110 + 60 * np.linspace(0, 1, CW)[None, :]          # dengesiz aydınlatma
    white = black + mask * gain
    return H, Hi, Photometric(black, white.astype(np.float32)), mask, rng

def stage_frame(t, balls):
    s = np.full((SH, SW), 35, np.float32)
    for (x0, y0, vx, vy) in balls:
        x = (x0 + vx * t) % GW; y = (y0 + vy * t) % GH
        cv2.circle(s, (int(x / GW * SW), int(y / GH * SH)), 6, 235, -1)
    return s

def render_cam(ph, H, stage_small, feet, rng, noise=2.0):
    from mku.occlusion import game_to_cam_map
    mx, my, _ = game_to_cam_map(H)
    warped = cv2.remap(stage_small, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    cam = ph.black + ph.a * (warped / 255.0) ** GAMMA
    for (gx, gy) in feet:   # ayak: koyu elips + üstte bacak
        Hi = np.linalg.inv(H)
        q = Hi @ np.array([gx, gy, 1.0]); cx, cy = q[0] / q[2] * CW, q[1] / q[2] * CH
        cv2.ellipse(cam, (int(cx), int(cy - 2)), (8, 4), 0, 0, 360, 55, -1)
        cv2.rectangle(cam, (int(cx - 4), int(cy - 40)), (int(cx + 4), int(cy - 4)), 60, -1)
    return (cam + rng.normal(0, noise, cam.shape)).astype(np.float32)

BALLS = [(100, 200, 260, 40), (700, 500, -180, 90), (1000, 100, 120, 160), (400, 600, 300, -120), (900, 350, -250, -60)]

def run(feet_schedule, secs=8.0, fps=30, latency_frames=3, seed=0):
    H, Hi, ph, mask, rng = setup(seed)
    det = OcclusionDetector(H, ph)
    hist = []
    lands = []
    for i in range(int(secs * fps)):
        t = i / fps
        st = stage_frame(t, BALLS)
        det.push_stage(st, t)
        hist.append(st)
        shown = hist[max(0, len(hist) - 1 - latency_frames)]
        cam = render_cam(ph, H, shown, feet_schedule(t), rng)
        out = det.process(cam, t)
        for f in out:
            key = (f['id'], f['land'])
            if f['grounded'] and key not in [l[0] for l in lands]:
                lands.append((key, t, f['game']))
    return lands

def test_no_false_touch_with_moving_projection():
    lands = run(lambda t: [], secs=10)
    assert lands == [], lands

def test_still_foot_triggers_once_and_accurate():
    lands = run(lambda t: [(420, 360)] if t > 1 else [], secs=8)
    assert len(lands) == 1, lands
    g = lands[0][2]
    assert abs(g[0] - 420) < 45 and abs(g[1] - 360) < 45, g

def test_steps_to_new_places_trigger_each():
    spots = [(300, 250), (800, 300), (600, 550), (1000, 500)]
    lands = run(lambda t: [spots[int(t // 1.5) % 4]] if (t % 1.5) > 0.3 else [], secs=6)
    assert len(lands) == 4, lands
    for (key, t, g), s in zip(lands, spots):
        assert np.hypot(g[0] - s[0], g[1] - s[1]) < 60, (g, s)

def test_two_feet_two_players():
    lands = run(lambda t: [(320, 400), (960, 380)] if t > 1 else [], secs=5)
    players = sorted(1 if l[2][0] < GW / 2 else 2 for l in lands)
    assert players == [1, 2], lands

def test_many_seeds_no_false_and_single_trigger():
    for seed in range(5):
        assert run(lambda t: [], secs=6, seed=seed) == []
        lands = run(lambda t: [(640, 300)] if t > 1 else [], secs=6, seed=seed)
        assert len(lands) == 1, (seed, lands)
