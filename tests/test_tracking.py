"""İzleme: iki kişi kimlik kararlılığı, şerit/zıplama/eğilme, dans hareketleri, ayak basma olayları (sentetik iskelet)."""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "app"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from mku.calib import legacy_corner_targets, solve  # noqa: E402
from mku.tracking import GestureConfig, PoseTracker  # noqa: E402
from synth import skeleton  # noqa: E402

DT = 1 / 30


def run(tr, frames, t0=0.0):
    t, snap = t0, None
    for f in frames:
        t += DT
        snap = tr.process(f if isinstance(f, list) else [f], t)
    return snap, t


def settle(tr, lms, secs=1.2, t0=0.0):
    return run(tr, [lms] * int(secs / DT), t0)


def test_auto_neutral_then_lane_switch_with_mirror():
    tr = PoseTracker(GestureConfig(mirror=True))
    snap, t = settle(tr, [skeleton(cx=0.5)])
    assert snap["persons"][0]["calibrated"]
    # kişi kendi sağına adım atar -> aynasız kamerada görüntüde sola (x azalır)
    snap, t = run(tr, [[skeleton(cx=0.5 - 0.004 * i)] for i in range(1, 40)], t)
    assert snap["lane"] == 1
    snap, t = run(tr, [[skeleton(cx=0.344 + 0.008 * i)] for i in range(1, 40)], t)
    assert snap["lane"] == -1


def test_jump_counts_once_and_duck():
    tr = PoseTracker()
    snap, t = settle(tr, [skeleton()])
    j0 = snap["jump_seq"]
    frames = [[skeleton(lift=0.12 * np.sin(np.pi * i / 12))] for i in range(13)]
    snap, t = run(tr, frames, t)
    snap, t = settle(tr, [skeleton()], 0.6, t)
    assert snap["jump_seq"] == j0 + 1
    snap, t = run(tr, [[skeleton(squat=1.0)]] * 10, t)
    assert snap["duck"] is True and "SQUAT" in snap["persons"][0]["moves"]
    snap, t = settle(tr, [skeleton()], 0.6, t)
    assert snap["duck"] is False


def test_dance_moves():
    tr = PoseTracker()
    snap, t = settle(tr, [skeleton()])
    for arms, want in (("up", "ARMS_UP"), ("t", "T_POSE"), ("lup", "LEFT_UP"), ("rup", "RIGHT_UP")):
        snap, t = run(tr, [[skeleton(arms=arms)]] * 6, t)
        assert want in snap["persons"][0]["moves"], (arms, snap["persons"][0]["moves"])
        snap, t = run(tr, [[skeleton()]] * 6, t)
    seq = snap["persons"][0]["move_seq"]
    assert all(seq.get(m, 0) >= 1 for m in ("ARMS_UP", "T_POSE", "LEFT_UP", "RIGHT_UP"))


def test_two_people_ids_stable_and_feet_land():
    H, _ = solve([(0.1, 0.1), (0.9, 0.1), (0.9, 0.95), (0.1, 0.95)], legacy_corner_targets())
    tr = PoseTracker()
    tr.H = H
    a, b = 0.3, 0.7
    snap, t = settle(tr, [skeleton(cx=a, h=0.5), skeleton(cx=b, h=0.5)], 1.0)
    slots = {p["player"]: p["hip_game"][0] for p in snap["persons"]}
    assert set(slots) == {1, 2}
    left_slot = min(slots, key=slots.get)
    # iki kişi yer değiştirmeden yürür; detektör sırası her karede karışsa bile kimlik korunur
    for i in range(60):
        pa, pb = skeleton(cx=a + 0.002 * i, h=0.5), skeleton(cx=b - 0.002 * i, h=0.5)
        snap, t = run(tr, [[pb, pa] if i % 2 else [pa, pb]], t)
        s = {p["player"]: p["hip_game"][0] for p in snap["persons"]}
        assert s[left_slot] < s[3 - left_slot]
    # ayak basma: sol ayak kalkar ve iner -> land sayacı artar
    feet0 = {f["id"]: f["land"] for f in snap["feet"]}
    up = [[skeleton(cx=a + 0.12, h=0.5, foot_lift=(0.03 * np.sin(np.pi * k / 8), 0)), skeleton(cx=b - 0.12, h=0.5)] for k in range(9)]
    snap, t = run(tr, up, t)
    snap, t = settle(tr, [skeleton(cx=a + 0.12, h=0.5), skeleton(cx=b - 0.12, h=0.5)], 0.5, t)
    feet1 = {f["id"]: f["land"] for f in snap["feet"]}
    assert any(feet1[k] > feet0.get(k, 0) for k in feet1)
    assert all(f["game"] is not None for f in snap["feet"])


def test_person_lost_then_snapshot_empty():
    tr = PoseTracker()
    snap, t = settle(tr, [skeleton()], 0.5)
    snap, t = run(tr, [[]] * 30, t)
    assert snap["present"] is False and snap["feet"] == []
