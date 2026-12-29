"""Görüntü kaydetmeden kaba (32x24) ön plan haritası: kişinin projeksiyon alanında nasıl göründüğünü anlamak için."""
import sys, time, json
sys.path.insert(0, 'app')
import numpy as np, cv2
from mku import wincam
secs = float(sys.argv[1]) if len(sys.argv) > 1 else 55
c = [c for c in wincam.list_cameras() if 'C170' in c['name']][0]
cam = wincam.WinRTCamera(c['id'], 640, 480, 30); cam.start(15)
smalls, last, t0 = [], -1, time.time()
while time.time() - t0 < secs:
    f, ts, seq = cam.read()
    if f is None or seq == last: time.sleep(0.005); continue
    last = seq
    g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
    smalls.append(cv2.resize(g, (64, 48), interpolation=cv2.INTER_AREA).astype(np.float32))
cam.stop()
S = np.stack(smalls); bg = np.median(S[-200:], axis=0)   # son 10 sn: alan boş
print('frames', len(S), 'bg mean', round(float(bg.mean()), 1))
chars = ' .:-=+*#%@'
for k in np.linspace(0, len(S) * 0.75, 6).astype(int):
    d = np.abs(S[k] - bg)
    d32 = cv2.resize(d, (32, 24), interpolation=cv2.INTER_AREA)
    print(f'--- kare {k} t={k/30:.1f}s maks fark {d.max():.0f}; koyulaşma {(S[k]-bg).min():.0f} aydınlanma {(S[k]-bg).max():.0f}')
    for row in d32:
        print(''.join(chars[min(9, int(v / 8))] for v in row))
bgs = cv2.resize(bg, (32, 24), interpolation=cv2.INTER_AREA)
print('--- arka plan parlaklığı')
for row in bgs: print(''.join(chars[min(9, int(v / 26))] for v in row))
