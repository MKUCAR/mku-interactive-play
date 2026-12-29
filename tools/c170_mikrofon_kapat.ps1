# Logitech C170'in dahili mikrofonunu (ses işlevi) devre dışı bırakır ve Windows ses servisini yeniden başlatır.
# Neden: Bazı bilgisayarlarda C170 takılınca Windows ses uç nokta servisi kilitleniyor; kamera, ses ve uygulama donuyor.
# Kamera (görüntü) işlevine dokunulmaz. Geri almak için: c170_mikrofon_ac.ps1
# Yönetici PowerShell'de çalıştırın.
$ErrorActionPreference = 'Stop'
$id = (Get-PnpDevice -PresentOnly | Where-Object InstanceId -like 'USB\VID_046D&PID_082B&MI_02\*' | Select-Object -First 1).InstanceId
if (-not $id) { Write-Host 'Logitech C170 mikrofonu bulunamadi; kamera takili mi?' -ForegroundColor Yellow; exit 1 }
$log = Join-Path $PSScriptRoot 'c170_mikrofon_degisiklik.txt'
$d = Get-PnpDevice -InstanceId $id
"$(Get-Date -Format s) ONCE: $($d.FriendlyName) $($d.Status)  (geri alma: c170_mikrofon_ac.ps1)" | Add-Content $log
Disable-PnpDevice -InstanceId $id -Confirm:$false
Restart-Service AudioEndpointBuilder -Force
Start-Service Audiosrv
$d = Get-PnpDevice -InstanceId $id
"$(Get-Date -Format s) SONRA: $($d.FriendlyName) $($d.Status)" | Add-Content $log
Write-Host "Tamam: C170 mikrofonu kapatildi, ses servisi yeniden baslatildi." -ForegroundColor Green
