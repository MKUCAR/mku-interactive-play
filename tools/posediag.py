"""Gerçek kamera poz teşhisi: görüntü KAYDETMEZ. Her kareyi bellekte farklı ayarlarla dener, oranları yazar.
Kullanım: python tools/posediag.py [saniye] [fixed_fps 0/1]"""
import sys, time, json
sys.path.insert(0, 'app')
import numpy as np, cv2
from mku import wincam
from mku.pose import PoseEstimator

secs = float(sys.argv[1]) if len(sys.argv) > 1 else 40
fixed = (sys.argv[2] != '0') if len(sys.argv) > 2 else True
c = [c for c in wincam.list_cameras() if 'C170' in c['name']][0]
cam = wincam.WinRTCamera(c['id'], 640, 480, 30, fixed_fps=fixed)
print('start', cam.start(15), cam.error, cam.fmt, getattr(cam, 'controls', None), flush=True)

def clahe(bgr):
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    lab[:, :, 0] = cv2.createCLAHE(3.0, (8, 8)).apply(lab[:, :, 0])
    return cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)

def gamma(bgr, g=0.5):
    lut = (np.linspace(0, 1, 256) ** g * 255).astype(np.uint8)
    return cv2.LUT(bgr, lut)

variants = {'full': (PoseEstimator('full', 2), lambda f: f), 'full+gamma': (PoseEstimator('full', 2), gamma),
            'full+gamma+c03': (PoseEstimator('full', 2, conf=0.3), gamma), 'heavy+gamma+c03': (PoseEstimator('heavy', 2, conf=0.3), gamma),
            'full+clahe+c03': (PoseEstimator('full', 2, conf=0.3), clahe)}
cnt = {k: 0 for k in variants}; feet = {k: 0 for k in variants}; n = 0; last = -1; t0 = time.time(); bright = []
ms = {k: 0.0 for k in variants}
while time.time() - t0 < secs:
    f, ts, seq = cam.read()
    if f is None or seq == last:
        time.sleep(0.005); continue
    last = seq; n += 1; bright.append(float(f.mean()))
    for k, (pe, fn) in variants.items():
        t = time.perf_counter(); r = pe.detect(fn(f), int(ts * 1000)); ms[k] += (time.perf_counter() - t) * 1000
        if r:
            cnt[k] += 1
            if any(p[27, 3] > 0.3 or p[28, 3] > 0.3 for p in r): feet[k] += 1
    if n % 20 == 0:
        print(n, {k: f'{cnt[k]}/{feet[k]}' for k in variants}, flush=True)
print(json.dumps({'frames': n, 'cam_fps': round(cam.fps, 1), 'brightness': round(np.mean(bright), 1),
                  'person_rate': {k: round(cnt[k] / max(1, n), 2) for k in variants},
                  'ankle_rate': {k: round(feet[k] / max(1, n), 2) for k in variants},
                  'ms': {k: round(ms[k] / max(1, n), 1) for k in variants}}, ensure_ascii=False))
cam.stop()
