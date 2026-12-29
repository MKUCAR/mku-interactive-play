# MKU Interactive Play kaldırma. Ayarlar/kalibrasyon isteğe bağlı silinir.
Add-Type -AssemblyName System.Windows.Forms
$name = 'MKU Interactive Play'
$dst = Join-Path $env:LOCALAPPDATA "Programs\$name"
$data = Join-Path $env:LOCALAPPDATA 'MKUTeknoloji\InteractivePlay'
if ([System.Windows.Forms.MessageBox]::Show("$name kaldırılsın mı?", $name, 'YesNo', 'Question') -ne 'Yes') { exit 1 }
Get-Process MKUInteractivePlay -ErrorAction SilentlyContinue | ForEach-Object { $_.CloseMainWindow() | Out-Null }
Start-Sleep -Seconds 2
foreach ($lnkDir in @([Environment]::GetFolderPath('Programs'), [Environment]::GetFolderPath('Desktop'))) { Remove-Item (Join-Path $lnkDir "$name.lnk") -ErrorAction SilentlyContinue }
Remove-Item 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\MKUInteractivePlay' -Recurse -ErrorAction SilentlyContinue
if ([System.Windows.Forms.MessageBox]::Show("Ayarlar ve kalibrasyon da silinsin mi?`n(Hayır derseniz yeniden kurulumda kullanılır.)`n$data", $name, 'YesNo', 'Question') -eq 'Yes') { Remove-Item $data -Recurse -Force -ErrorAction SilentlyContinue }
Set-Location $env:TEMP
Remove-Item $dst -Recurse -Force -ErrorAction SilentlyContinue
[System.Windows.Forms.MessageBox]::Show("$name kaldırıldı.", $name) | Out-Null
