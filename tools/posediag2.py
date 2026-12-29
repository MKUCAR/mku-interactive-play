"""Pozlama ayarlarını sırayla dener (görüntü kaydetmez): her biri N saniye; kişi/ayak bilekleri tanınma oranı."""
import sys, time, json
sys.path.insert(0, 'app')
import numpy as np, cv2
from mku import wincam
from mku.pose import PoseEstimator
per = float(sys.argv[1]) if len(sys.argv) > 1 else 15
modes = sys.argv[2].split(',') if len(sys.argv) > 2 else ['auto', '-5', '-6', '-7']
c = [c for c in wincam.list_cameras() if 'C170' in c['name']][0]
lut = (np.linspace(0, 1, 256) ** 0.6 * 255).astype(np.uint8)
pe = {'full': PoseEstimator('full', 2, conf=0.4), 'full+g': PoseEstimator('full', 2, conf=0.4)}
out = {}
for m in modes:
    cam = wincam.WinRTCamera(c['id'], 640, 480, 30, fixed_fps=(m != 'auto'))
    if m != 'auto': cam.exposure = float(m)
    cam.start(15); t0 = time.time(); last = -1; n = 0; hit = {k: 0 for k in pe}; ank = {k: 0 for k in pe}; br = []
    while time.time() - t0 < per:
        f, ts, seq = cam.read()
        if f is None or seq == last: time.sleep(0.004); continue
        last = seq; n += 1; br.append(f.mean())
        for k, p in pe.items():
            r = p.detect(cv2.LUT(f, lut) if k.endswith('+g') else f, int(ts * 1000))
            if r:
                hit[k] += 1; ank[k] += any(q[27, 3] > 0.3 or q[28, 3] > 0.3 for q in r)
    out[m] = {'fps': round(n / per, 1), 'parlaklık': round(float(np.mean(br)), 1),
              **{f'kişi_{k}': round(hit[k] / max(1, n), 2) for k in pe}, **{f'bilek_{k}': round(ank[k] / max(1, n), 2) for k in pe}}
    print(m, out[m], flush=True)
    cam.stop(); time.sleep(0.5)
