"""Sentetik MediaPipe iskeleti (33 nokta, normalize kamera koordinatı) – testler için."""
import numpy as np


def skeleton(cx=0.5, foot_y=0.9, h=0.6, arms="down", squat=0.0, lift=0.0, conf=0.99, foot_lift=(0.0, 0.0)):
    """Kameraya bakan kişi (görüntü aynasız: kişinin solu görüntüde sağda)."""
    lm = np.zeros((33, 4))
    lm[:, 3] = conf
    s = h
    y_hip = foot_y - 0.48 * s + squat * 0.18 * s - lift
    y_sh = y_hip - 0.30 * s
    y_nose = y_sh - 0.12 * s
    shw = 0.10 * s * 2
    L, R = +1, -1   # kişinin solu görüntüde +x
    lm[0, :2] = (cx, y_nose)
    for i, side in ((11, L), (12, R)):
        lm[i, :2] = (cx + side * shw / 2, y_sh)
    for (el, wr, side, key) in ((13, 15, L, "l"), (14, 16, R, "r")):
        sx = cx + side * shw / 2
        mode = arms if arms in ("down", "up", "t") else ("up" if arms == key + "up" else "down")
        if mode == "down":
            lm[el, :2] = (sx + side * 0.02, y_sh + 0.14 * s)
            lm[wr, :2] = (sx + side * 0.03, y_sh + 0.27 * s)
        elif mode == "up":
            lm[el, :2] = (sx + side * 0.02, y_sh - 0.14 * s)
            lm[wr, :2] = (sx + side * 0.03, y_sh - 0.28 * s)
        else:
            lm[el, :2] = (sx + side * 0.14 * s, y_sh)
            lm[wr, :2] = (sx + side * 0.28 * s, y_sh)
    for (hp, kn, an, he, ft, side, fl) in ((23, 25, 27, 29, 31, L, foot_lift[0]), (24, 26, 28, 30, 32, R, foot_lift[1])):
        hx = cx + side * 0.05 * s
        lm[hp, :2] = (hx, y_hip)
        fy = foot_y - lift - fl
        if squat > 0:
            lm[kn, :2] = (hx + side * 0.03 + 0.12 * s * squat, (y_hip + fy) / 2)
        else:
            lm[kn, :2] = (hx, (y_hip + fy) / 2)
        lm[an, :2] = (hx, fy - 0.03 * s)
        lm[he, :2] = (hx - 0.01, fy)
        lm[ft, :2] = (hx + 0.03, fy + 0.005)
    return lm
