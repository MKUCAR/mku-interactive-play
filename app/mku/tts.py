"""Türkçe sesli yönerge: Windows OneCore sesi (ör. Microsoft Tolga) ile çevrimdışı sentez.

WinRT SpeechSynthesizer metni WAV'a çevirir; winsound ile ayrı thread'de çalınır.
Öncelikli (prio) cümle kuyruğu temizler ve çalanı keser. Sentezlenen cümleler önbelleğe alınır.
Ses yoksa sessizce devre dışı kalır (oyunlar yazılı yönergeyle devam eder).
"""
from __future__ import annotations

import asyncio
import queue
import threading
import time

try:
    import winsound
except ImportError:  # pragma: no cover
    winsound = None


class Speaker:
    def __init__(self):
        self.q: queue.Queue = queue.Queue()
        self.cache: dict[str, bytes] = {}
        self.voice_name: str | None = None
        self.error: str | None = None
        self.enabled = True
        self.muted = False
        self._ready = threading.Event()
        self._t = threading.Thread(target=self._run, name="TTS", daemon=True)
        self._t.start()

    def say(self, text: str, prio: bool = False):
        if not self.enabled or self.muted or not text:
            return
        if prio:
            try:
                while True:
                    self.q.get_nowait()
            except queue.Empty:
                pass
            if winsound:   # çalanı kes: ana (arayüz) thread'i asla bekletme
                threading.Thread(target=winsound.PlaySound, args=(None, 0), daemon=True).start()
        if self.q.qsize() < 4:
            self.q.put(text)

    def status(self) -> dict:
        return {"voice": self.voice_name, "error": self.error, "enabled": self.enabled and self.voice_name is not None}

    # -------------------------------------------------------------
    def _run(self):
        try:
            asyncio.run(self._main())
        except Exception as e:  # pragma: no cover
            self.error = f"{type(e).__name__}: {e}"
            self.enabled = False
            self._ready.set()

    async def _main(self):
        from winrt.windows.media.speechsynthesis import SpeechSynthesizer
        from winrt.windows.storage.streams import Buffer, InputStreamOptions
        synth = SpeechSynthesizer()
        tr = [v for v in SpeechSynthesizer.all_voices if v.language.lower().startswith("tr")]
        if not tr:
            self.error = "Türkçe Windows sesi bulunamadı (Ayarlar > Zaman ve dil > Konuşma)"
            self.enabled = False
            self._ready.set()
            return
        synth.voice = tr[0]
        self.voice_name = tr[0].display_name
        self._ready.set()

        async def synth_bytes(text: str) -> bytes:
            if text in self.cache:
                return self.cache[text]
            st = await synth.synthesize_text_to_stream_async(text)
            buf = Buffer(st.size)
            await st.read_async(buf, st.size, InputStreamOptions.NONE)
            data = bytes(memoryview(buf))
            if len(self.cache) > 300:
                self.cache.clear()
            self.cache[text] = data
            return data

        loop = asyncio.get_running_loop()
        while True:
            text = await loop.run_in_executor(None, self.q.get)
            if text is None:
                break
            try:
                data = await synth_bytes(text)
                if winsound and not self.muted:
                    await loop.run_in_executor(None, winsound.PlaySound, data, winsound.SND_MEMORY | winsound.SND_NODEFAULT)
            except Exception as e:
                self.error = f"{type(e).__name__}: {e}"
                time.sleep(0.2)

    def close(self):
        self.q.put(None)
