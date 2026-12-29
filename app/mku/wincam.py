"""Windows Media Foundation (WinRT MediaCapture) kamera arka ucu.

Neden: Bu bilgisayarda Telefon Bağlantısı "Windows Virtual Camera" aygıtları
DirectShow/MSMF numaralandırmasını kilitliyor (OpenCV VideoCapture hiç dönmüyor).
WinRT ile kaynak grubunu ADI/ID ile seçip sadece o kamerayı açıyoruz; sanal
telefon kameralarına hiç dokunulmuyor.

Kareler BGR numpy (H, W, 3). Görüntü diske yazılmaz.
"""
from __future__ import annotations

import asyncio
import threading
import time

import numpy as np

from winrt.windows.media.capture import (MediaCapture, MediaCaptureInitializationSettings,
                                         MediaCaptureSharingMode, MediaCaptureMemoryPreference,
                                         StreamingCaptureMode)
from winrt.windows.media.capture.frames import (MediaFrameSourceGroup, MediaFrameSourceKind,
                                                MediaFrameReaderAcquisitionMode)
from winrt.windows.graphics.imaging import SoftwareBitmap, BitmapPixelFormat, BitmapAlphaMode
from winrt.windows.storage.streams import Buffer


async def _list_groups():
    groups = await MediaFrameSourceGroup.find_all_async()
    out = []
    for g in groups:
        infos = [i for i in g.source_infos if i.source_kind == MediaFrameSourceKind.COLOR]
        if infos:
            out.append({"id": g.id, "name": g.display_name, "virtual": "VCAMDEVAPI" in g.id.upper()})
    return out


def list_cameras(timeout: float = 8.0) -> list[dict]:
    res: list = []
    err: list = []

    def run():
        try:
            res.extend(asyncio.run(_list_groups()))
        except Exception as e:  # pragma: no cover
            err.append(e)
    th = threading.Thread(target=run, daemon=True)
    th.start()
    th.join(timeout)
    return res


class WinRTCamera:
    """Ayrı thread içinde kendi asyncio döngüsüyle çalışan kamera okuyucu."""

    def __init__(self, group_id: str, width: int = 640, height: int = 480, fps: int = 30, fixed_fps: bool = True):
        self.fixed_fps = fixed_fps
        self.exposure = -6.0
        self.group_id, self.req = group_id, (width, height, fps)
        self.latest = None
        self.latest_ts = 0.0
        self.seq = 0
        self.error: str | None = None
        self.opened = threading.Event()
        self.stop_evt = threading.Event()
        self.fmt = None
        self._thread = threading.Thread(target=self._run, name="WinRTCamera", daemon=True)
        self._fps_hist: list[float] = []

    # ---------------------------------------------------------------- public
    def start(self, timeout: float = 10.0) -> bool:
        self._thread.start()
        self.opened.wait(timeout)
        return self.opened.is_set() and self.error is None

    def stop(self, timeout: float = 4.0):
        self.stop_evt.set()
        self._thread.join(timeout)

    def read(self):
        return self.latest, self.latest_ts, self.seq

    @property
    def fps(self) -> float:
        h = self._fps_hist
        if len(h) < 2:
            return 0.0
        return (len(h) - 1) / max(1e-6, h[-1] - h[0])

    # ---------------------------------------------------------------- internals
    def _run(self):
        try:
            asyncio.run(self._main())
        except Exception as e:  # pragma: no cover
            self.error = f"{type(e).__name__}: {e}"
            self.opened.set()

    async def _main(self):
        group = await MediaFrameSourceGroup.from_id_async(self.group_id)
        if group is None:
            raise RuntimeError("Kamera bulunamadı (çıkarılmış olabilir)")
        settings = MediaCaptureInitializationSettings()
        settings.source_group = group
        settings.sharing_mode = MediaCaptureSharingMode.EXCLUSIVE_CONTROL
        settings.memory_preference = MediaCaptureMemoryPreference.CPU
        settings.streaming_capture_mode = StreamingCaptureMode.VIDEO
        cap = MediaCapture()
        try:
            await cap.initialize_async(settings)
        except Exception:
            self.shared = True   # başka uygulama kamerayı tutuyor olabilir
            settings.sharing_mode = MediaCaptureSharingMode.SHARED_READ_ONLY
            cap = MediaCapture()
            await cap.initialize_async(settings)
        source = None
        for s in cap.frame_sources.values():
            if s.info.source_kind == MediaFrameSourceKind.COLOR:
                source = s
                break
        if source is None:
            raise RuntimeError("Renkli kamera akışı yok")
        w, h, fps = self.req
        best, best_score = None, 1e18
        for f in source.supported_formats:
            fw, fh = f.video_format.width, f.video_format.height
            fr = f.frame_rate.numerator / max(1, f.frame_rate.denominator)
            score = abs(fw - w) * 10 + abs(fh - h) * 10 + abs(fr - fps) * 100
            if score < best_score:
                best, best_score = f, score
        if best is not None:
            try:
                await source.set_format_async(best)
            except Exception:
                pass
        cur = source.current_format
        self.fmt = {"w": cur.video_format.width, "h": cur.video_format.height,
                    "fps": round(cur.frame_rate.numerator / max(1, cur.frame_rate.denominator), 2),
                    "subtype": cur.subtype}
        # karanlıkta kare hızının düşmesini engelle (pozlama önceliği kapalı → sabit ~30 fps, daha karanlık görüntü)
        self.controls = {}
        try:
            vdc = cap.video_device_controller
            ex = vdc.exposure
            if self.fixed_fps and ex.capabilities.supported and ex.capabilities.auto_mode_supported:
                # UVC pozlama log2(saniye): -5 ≈ 1/32 s → 30 fps korunur
                val = min(max(self.exposure, ex.capabilities.min), ex.capabilities.max)
                ex.try_set_auto(False)
                ex.try_set_value(val)
                self.controls["exposure"] = val
            elif ex.capabilities.supported:
                ex.try_set_auto(True)
                self.controls["exposure"] = "auto"
        except Exception as e:
            self.controls["exposure_priority_err"] = str(e)
        reader = await cap.create_frame_reader_async(source)
        reader.acquisition_mode = MediaFrameReaderAcquisitionMode.REALTIME
        await reader.start_async()
        self.opened.set()
        buf = None
        last_ok = time.monotonic()
        try:
            while not self.stop_evt.is_set():
                fr = reader.try_acquire_latest_frame()
                if fr is None or fr.video_media_frame is None:
                    if time.monotonic() - last_ok > 3.0:
                        self.error = ("Kamera başka bir uygulamada açık (ör. Windows Kamera, Teams). O uygulamayı kapatıp kamerayı yeniden açın."
                                      if getattr(self, "shared", False) else "Kamera görüntü vermiyor (bağlantı kopmuş olabilir)")
                    await asyncio.sleep(0.004)
                    continue
                sb = fr.video_media_frame.software_bitmap
                if sb is None:
                    await asyncio.sleep(0.004)
                    continue
                if sb.bitmap_pixel_format != BitmapPixelFormat.BGRA8:
                    sb = SoftwareBitmap.convert(sb, BitmapPixelFormat.BGRA8, BitmapAlphaMode.IGNORE)
                bw, bh = sb.pixel_width, sb.pixel_height
                need = bw * bh * 4
                if buf is None or buf.capacity != need:
                    buf = Buffer(need)
                sb.copy_to_buffer(buf)
                arr = np.frombuffer(memoryview(buf), dtype=np.uint8, count=need).reshape(bh, bw, 4)
                frame = arr[:, :, :3].copy()
                now = time.monotonic()
                self.latest, self.latest_ts = frame, now
                self.seq += 1
                last_ok = now
                self.error = None
                self._fps_hist.append(now)
                if len(self._fps_hist) > 60:
                    self._fps_hist.pop(0)
                fr.close()
                await asyncio.sleep(0.001)
        finally:
            try:
                await reader.stop_async()
            except Exception:
                pass
            cap.close()
