@echo off
chcp 65001 >nul
if not exist "%~dp0MKUInteractivePlay.zip" (
  echo.
  echo  Kurulum dosyaları bulunamadı.
  echo  Önce indirdiğiniz ZIP dosyasına sağ tıklayın, "Tümünü ayıkla" seçin,
  echo  sonra açılan klasördeki setup.cmd dosyasını çalıştırın.
  echo.
  pause
  exit /b 1
)
echo Kurulum hazırlanıyor, lütfen bekleyin. Bu işlem birkaç dakika sürebilir...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1"
