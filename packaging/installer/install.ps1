# MKU Interactive Play kurulumu (kullanıcı başına; yönetici izni gerekmez).
# Uygulama: %LOCALAPPDATA%\Programs\MKU Interactive Play ; ayarlar: %LOCALAPPDATA%\MKUTeknoloji\InteractivePlay (korunur)
param([switch]$Quiet)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$name = 'MKU Interactive Play'; $ver = '2.27.1'
$src = Join-Path $PSScriptRoot 'MKUInteractivePlay.zip'
$dst = Join-Path $env:LOCALAPPDATA "Programs\$name"
$data = Join-Path $env:LOCALAPPDATA 'MKUTeknoloji\InteractivePlay'
function Msg($t, $b = 'OK', $i = 'Information') { if ($Quiet) { return 'Yes' } [System.Windows.Forms.MessageBox]::Show($t, "$name $ver Kurulum", $b, $i) }
try {
  if ((Msg "$name $ver bilgisayarınıza kurulacak.`n`nKonum: $dst`nİnternet gerekmez. Kamera görüntüsü kaydedilmez.`n`nDevam edilsin mi?" 'YesNo' 'Question') -ne 'Yes') { exit 1 }
  while (Get-Process MKUInteractivePlay -ErrorAction SilentlyContinue) {
    if ((Msg "Uygulama şu anda açık. Lütfen kapatıp Tamam'a basın." 'OKCancel' 'Warning') -ne 'OK') { exit 1 }
  }
  if (Test-Path (Join-Path $data 'settings.json')) {
    Copy-Item (Join-Path $data 'settings.json') (Join-Path $data ("settings.yedek-" + (Get-Date -Format yyyyMMdd-HHmmss) + ".json"))
  }
  if (Test-Path $dst) { Remove-Item $dst -Recurse -Force }
  New-Item -ItemType Directory -Force $dst | Out-Null
  Expand-Archive -Path $src -DestinationPath $dst -Force
  Copy-Item (Join-Path $PSScriptRoot 'uninstall.ps1') $dst -Force
  $exe = Join-Path $dst 'MKUInteractivePlay.exe'
  $sh = New-Object -ComObject WScript.Shell
  foreach ($lnkDir in @([Environment]::GetFolderPath('Programs'), [Environment]::GetFolderPath('Desktop'))) {
    $l = $sh.CreateShortcut((Join-Path $lnkDir "$name.lnk")); $l.TargetPath = $exe; $l.WorkingDirectory = $dst; $l.IconLocation = "$exe,0"; $l.Description = 'Hareketle oynanan projeksiyon oyunları'; $l.Save()
  }
  $u = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\MKUInteractivePlay'
  New-Item -Force $u | Out-Null
  $un = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$dst\uninstall.ps1`""
  $props = @{ DisplayName = $name; DisplayVersion = $ver; Publisher = 'MKU Teknoloji'; InstallLocation = $dst; DisplayIcon = "$exe,0"; UninstallString = $un; NoModify = 1; NoRepair = 1; EstimatedSize = [int]((Get-ChildItem $dst -Recurse | Measure-Object Length -Sum).Sum / 1KB) }
  foreach ($k in $props.Keys) { New-ItemProperty -Path $u -Name $k -Value $props[$k] -Force | Out-Null }
  if ((Msg "Kurulum tamamlandı.`nMasaüstünde ve Başlat menüsünde '$name' kısayolu oluşturuldu.`n`nŞimdi açılsın mı?" 'YesNo' 'Information') -eq 'Yes' -and -not $Quiet) { Start-Process $exe -WorkingDirectory $dst }
} catch {
  Msg "Kurulum tamamlanamadı:`n$($_.Exception.Message)" 'OK' 'Error' | Out-Null
  exit 2
}
