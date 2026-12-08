# Rysuje ikony aplikacji (PNG) bez dodatkowych programów: ciemne tło, złota ramka, fioletowe koło i złoty półksiężyc.
# Uruchomienie: powershell -ExecutionPolicy Bypass -File narzedzia\ikony.ps1
Add-Type -AssemblyName System.Drawing
$cel = Join-Path $PSScriptRoot '..\ikony'
New-Item -ItemType Directory -Force $cel | Out-Null

function Rysuj([int]$rozmiar, [string]$plik, [double]$margines) {
  $bmp = New-Object System.Drawing.Bitmap $rozmiar, $rozmiar
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#1A1420'))

  $zloto = [System.Drawing.ColorTranslator]::FromHtml('#D4AF5A')
  $fiolet = [System.Drawing.ColorTranslator]::FromHtml('#7B4FB3')
  $tlo = [System.Drawing.ColorTranslator]::FromHtml('#1A1420')

  $m = $rozmiar * $margines            # margines strefy bezpiecznej
  $s = $rozmiar - 2 * $m               # bok rysunku
  # złota ramka jak w obrazie
  $pioro = New-Object System.Drawing.Pen $zloto, ([float]($s * 0.025))
  $g.DrawEllipse($pioro, [float]($m + $s * 0.04), [float]($m + $s * 0.04), [float]($s * 0.92), [float]($s * 0.92))
  # fioletowe koło
  $pedzel = New-Object System.Drawing.SolidBrush $fiolet
  $g.FillEllipse($pedzel, [float]($m + $s * 0.12), [float]($m + $s * 0.12), [float]($s * 0.76), [float]($s * 0.76))
  # wszystko dalej rysujemy tylko wewnątrz fioletowego koła
  $sciezka = New-Object System.Drawing.Drawing2D.GraphicsPath
  $sciezka.AddEllipse([float]($m + $s * 0.12), [float]($m + $s * 0.12), [float]($s * 0.76), [float]($s * 0.76))
  $g.SetClip($sciezka)
  # złoty półksiężyc: złote koło przykryte kołem w kolorze fioletu
  $zp = New-Object System.Drawing.SolidBrush $zloto
  $r = $s * 0.27
  $cx = $m + $s * 0.47; $cy = $m + $s * 0.5
  $g.FillEllipse($zp, [float]($cx - $r), [float]($cy - $r), [float](2 * $r), [float](2 * $r))
  $g.FillEllipse($pedzel, [float]($cx - $r + $s * 0.13), [float]($cy - $r - $s * 0.06), [float](2 * $r), [float](2 * $r))
  # mała gwiazdka
  $gw = $s * 0.035
  $gx = $m + $s * 0.66; $gy = $m + $s * 0.36
  $g.FillEllipse($zp, [float]($gx - $gw), [float]($gy - $gw), [float](2 * $gw), [float](2 * $gw))

  $bmp.Save((Join-Path $cel $plik), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

Rysuj 192 'ikona-192.png' 0.02
Rysuj 512 'ikona-512.png' 0.02
Rysuj 512 'ikona-maskowalna-512.png' 0.12
Write-Output "Ikony zapisane w: $cel"
