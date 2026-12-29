"""Sürüm paketini hazırlar: release/MKU_Interactive_Play_<sürüm>/ ve aynı adlı ZIP.

İçerik: uygulama klasörü (PyInstaller çıktısı), kurulum/kaldırma betikleri, belgeler,
requirements.lock, LISANSLAR.txt ve SHA256SUMS.txt.
Kurulum: klasördeki setup.cmd'ye çift tıklanır.
Kullanım: .venv/Scripts/python.exe tools/make_release.py
"""
from __future__ import annotations

import hashlib
import importlib.metadata as md
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "app"))
from mku.paths import APP_VERSION  # noqa: E402

DIST = ROOT / "build" / "dist" / "MKUInteractivePlay"
OUT = ROOT / "release" / f"MKU_Interactive_Play_{APP_VERSION}"

# Python dışı bileşenler (pip'te görünmez)
EXTRA_LICENSES = [
    ("three.js", "MIT", "app/web/vendor (3B Neon Run)"),
    ("MediaPipe Pose Landmarker modelleri", "Apache-2.0", "app/models"),
    ("Qt / Qt WebEngine (PySide6 ile)", "LGPL-3.0 (Chromium bileşenleri BSD ve diğer açık lisanslar)", "uygulama klasörü"),
    ("PyInstaller önyükleyici", "GPL-2.0 + önyükleyici istisnası (paketlenen uygulamanın lisansını etkilemez)", "MKUInteractivePlay.exe"),
    ("Microsoft Tolga Türkçe ses", "Windows'un parçası; pakete dahil değil", "Windows"),
]


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    if not (DIST / "MKUInteractivePlay.exe").exists():
        sys.exit("Önce EXE derlenmeli: build/dist/MKUInteractivePlay/MKUInteractivePlay.exe yok")
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    # kurulum betiği uygulamayı MKUInteractivePlay.zip içinden açar (exe zip'in kökünde)
    with zipfile.ZipFile(OUT / "MKUInteractivePlay.zip", "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for p in sorted(DIST.rglob("*")):
            if p.is_file():
                z.write(p, p.relative_to(DIST))
    for f in (ROOT / "packaging" / "installer").iterdir():
        shutil.copy2(f, OUT / f.name)
    docs = OUT / "Belgeler"
    docs.mkdir()
    for name in ("USER_GUIDE_TR.md", "KNOWN_ISSUES.md", "CHANGELOG.md"):
        src = ROOT / "docs" / name
        if src.exists():
            shutil.copy2(src, docs / name)
    tools = OUT / "Araclar"
    tools.mkdir()
    for name in ("c170_mikrofon_kapat.ps1", "c170_mikrofon_ac.ps1"):
        shutil.copy2(ROOT / "tools" / name, tools / name)

    freeze = subprocess.run([sys.executable, "-m", "pip", "freeze", "--all"], capture_output=True, text=True).stdout
    (OUT / "requirements.lock").write_text(freeze, encoding="utf-8")
    (ROOT / "requirements.lock").write_text(freeze, encoding="utf-8")
    (OUT / "MKUInteractivePlay.exe.sha256").write_text(sha256(DIST / "MKUInteractivePlay.exe") + "  MKUInteractivePlay.exe\n", encoding="utf-8")

    lines = ["MKU Interactive Play - üçüncü taraf bileşen lisansları", "", "Python paketleri (geliştirme ortamı):"]
    for d in sorted(md.distributions(), key=lambda d: (d.metadata["Name"] or "").lower()):
        name = d.metadata["Name"]
        lic = d.metadata.get("License-Expression") or d.metadata.get("License") or ""
        if not lic or len(lic) > 80:
            cls = [c.split("::")[-1].strip() for c in (d.metadata.get_all("Classifier") or []) if c.startswith("License ::")]
            lic = ", ".join(cls) or (lic[:80] + "…" if lic else "belirtilmemiş")
        lines.append(f"  {name} {d.version}: {lic}")
    lines += ["", "Diğer bileşenler:"] + [f"  {n}: {l} ({w})" for n, l, w in EXTRA_LICENSES]
    lines += ["", "EXE dijital olarak imzalı DEĞİLDİR. Windows SmartScreen 'tanınmayan uygulama' uyarısı verebilir."]
    (OUT / "LISANSLAR.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")

    sums = [f"{sha256(p)}  {p.relative_to(OUT).as_posix()}" for p in sorted(OUT.rglob("*")) if p.is_file()]
    (OUT / "SHA256SUMS.txt").write_text("\n".join(sums) + "\n", encoding="utf-8")

    zpath = OUT.parent / (OUT.name + ".zip")      # with_suffix sürüm noktasını keserdi
    if zpath.exists():
        zpath.unlink()
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_STORED) as z:     # içerik zaten sıkıştırılmış
        for p in sorted(OUT.rglob("*")):
            if p.is_file():
                z.write(p, Path(OUT.name) / p.relative_to(OUT))
    print(f"{OUT}\n{zpath} {zpath.stat().st_size / 1e6:.0f} MB, exe sha256 {sha256(DIST / 'MKUInteractivePlay.exe')}")


if __name__ == "__main__":
    main()
