# Geri alma: C170 mikrofonunu yeniden etkinleştirir. Yönetici PowerShell'de çalıştırın.
$id = (Get-PnpDevice -PresentOnly | Where-Object InstanceId -like 'USB\VID_046D&PID_082B&MI_02\*' | Select-Object -First 1).InstanceId
if (-not $id) { Write-Host 'Logitech C170 mikrofonu bulunamadi; kamera takili mi?' -ForegroundColor Yellow; exit 1 }
Enable-PnpDevice -InstanceId $id -Confirm:$false
Restart-Service AudioEndpointBuilder -Force
Start-Service Audiosrv
"$(Get-Date -Format s) GERI ALINDI: C170 mikrofonu etkin" | Add-Content (Join-Path $PSScriptRoot 'c170_mikrofon_degisiklik.txt')
Write-Host "C170 mikrofonu yeniden etkin." -ForegroundColor Green
