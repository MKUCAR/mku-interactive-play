"""Qt WebEngine başlatma sınaması: sonucu tools/webengine_probe.txt dosyasına yazar."""
import faulthandler
import sys
import time
from pathlib import Path

out = Path(__file__).with_suffix(".txt")
f = open(out, "w", encoding="utf-8")
faulthandler.dump_traceback_later(40, exit=True, file=f)
from PySide6.QtCore import QTimer
from PySide6.QtWebEngineCore import QWebEngineProfile
from PySide6.QtWebEngineWidgets import QWebEngineView
from PySide6.QtWidgets import QApplication

app = QApplication(sys.argv)
t = time.time()
QWebEngineProfile.defaultProfile()
print("profile", round(time.time() - t, 2), file=f, flush=True)
v = QWebEngineView()
v.setHtml("<h1>merhaba</h1>")
v.show()
v.loadFinished.connect(lambda ok: (print("loaded", ok, round(time.time() - t, 2), file=f, flush=True), app.quit()))
QTimer.singleShot(30000, app.quit)
app.exec()
print("done", file=f, flush=True)
