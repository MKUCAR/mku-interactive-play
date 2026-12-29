# PyInstaller tanımı: pyinstaller packaging/mku.spec --noconfirm  (proje kökünden)
import os
from PyInstaller.utils.hooks import collect_data_files, collect_submodules, collect_dynamic_libs

ROOT = os.path.abspath(os.path.join(SPECPATH, '..'))
APP = os.path.join(ROOT, 'app')

def tree(src, dst, skip=('test',)):
    out = []
    for d, dirs, files in os.walk(src):
        dirs[:] = [x for x in dirs if x not in skip and x != '__pycache__']
        for f in files:
            out.append((os.path.join(d, f), os.path.join(dst, os.path.relpath(d, src))))
    return out

datas = tree(os.path.join(APP, 'web'), 'web') + tree(os.path.join(APP, 'models'), 'models')
datas += collect_data_files('mediapipe', includes=['**/*.binarypb', '**/*.tflite', '**/*.txt', '**/*.pbtxt'])
binaries = collect_dynamic_libs('mediapipe')
hidden = collect_submodules('winrt') + collect_submodules('mku') + ['PySide6.QtWebChannel', 'PySide6.QtWebEngineCore', 'PySide6.QtWebEngineWidgets']

a = Analysis([os.path.join(APP, 'main.py')], pathex=[APP], binaries=binaries, datas=datas, hiddenimports=hidden,
             excludes=['sounddevice', 'scipy', 'matplotlib', 'tkinter', 'PySide6.QtQuick3D', 'PySide6.Qt3DCore', 'PySide6.QtCharts',
                       'PySide6.QtDataVisualization', 'PySide6.QtMultimedia', 'PySide6.QtBluetooth', 'PySide6.QtSql', 'PySide6.QtTest',
                       'IPython', 'jupyter', 'pytest'],
             noarchive=False)
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, [], exclude_binaries=True, name='MKUInteractivePlay', console=False,
          icon=os.path.join(SPECPATH, 'mku.ico'), version=os.path.join(SPECPATH, 'version.txt'), upx=False)
coll = COLLECT(exe, a.binaries, a.datas, name='MKUInteractivePlay', upx=False)
