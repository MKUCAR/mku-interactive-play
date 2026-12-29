"""Kamera keşfi: DirectShow ad listesi, indeks, çözünürlük ve gerçek FPS ölçümü.
Kullanım: python tools/camprobe.py [--snap index outfile]
Görüntü sadece --snap verilirse ve verilen yerel dosyaya yazılır.
"""
import json
import sys
import time

import cv2


def names():
    try:
        from pygrabber.dshow_graph import FilterGraph
        return FilterGraph().get_input_devices()
    except Exception as e:  # pragma: no cover
        return [f"(ad alınamadı: {e})"]


def probe(idx, backend=cv2.CAP_DSHOW, w=640, h=480, fps=30, seconds=3.0):
    t0 = time.perf_counter()
    cap = cv2.VideoCapture(idx, backend)
    open_s = time.perf_counter() - t0
    if not cap.isOpened():
        return None
    cap.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*"MJPG"))
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, w)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, h)
    cap.set(cv2.CAP_PROP_FPS, fps)
    n, t1, last = 0, time.perf_counter(), None
    while time.perf_counter() - t1 < seconds:
        ok, fr = cap.read()
        if ok:
            n += 1
            last = fr
    dt = time.perf_counter() - t1
    res = {"index": idx, "open_s": round(open_s, 2),
           "w": int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), "h": int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)),
           "reported_fps": cap.get(cv2.CAP_PROP_FPS), "measured_fps": round(n / dt, 1), "frames": n,
           "mean_luma": float(last.mean()) if last is not None else None}
    cap.release()
    return res, last


if __name__ == "__main__":
    out = {"dshow_names": names(), "probes": []}
    if len(sys.argv) >= 4 and sys.argv[1] == "--snap":
        idx = int(sys.argv[2])
        r = probe(idx, seconds=2.0)
        if r:
            cv2.imwrite(sys.argv[3], r[1])
            out["probes"].append(r[0])
    else:
        for i in range(4):
            for (w, h) in ((640, 480), (1280, 720)):
                r = probe(i, w=w, h=h, seconds=2.5)
                if r:
                    out["probes"].append(r[0])
    print(json.dumps(out, ensure_ascii=False, indent=1))
