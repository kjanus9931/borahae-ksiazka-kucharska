# Mały serwer do oglądania aplikacji na tym komputerze: http://localhost:5173
# Uruchomienie: powershell -ExecutionPolicy Bypass -File narzedzia\serwer.ps1   (zatrzymanie: Ctrl+C)
param([int]$Port = 5173)
$korzen = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$typy = @{
  '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
  '.json' = 'application/json'; '.webmanifest' = 'application/manifest+json'; '.png' = 'image/png'
  '.svg' = 'image/svg+xml'; '.ico' = 'image/x-icon'; '.gs' = 'text/plain; charset=utf-8'
}
$s = New-Object System.Net.HttpListener
$s.Prefixes.Add("http://localhost:$Port/")
$s.Start()
Write-Output "Borahae działa na http://localhost:$Port  (folder: $korzen)"
try {
  while ($s.IsListening) {
    $k = $s.GetContext()
    $sciezka = [Uri]::UnescapeDataString($k.Request.Url.AbsolutePath).TrimStart('/')
    if ($sciezka -eq '') { $sciezka = 'index.html' }
    $plik = [IO.Path]::GetFullPath((Join-Path $korzen $sciezka))
    if (-not $plik.StartsWith($korzen) -or -not (Test-Path $plik -PathType Leaf)) {
      $k.Response.StatusCode = 404
      $b = [Text.Encoding]::UTF8.GetBytes('Nie ma takiego pliku')
    } else {
      $roz = [IO.Path]::GetExtension($plik).ToLower()
      $k.Response.ContentType = if ($typy.ContainsKey($roz)) { $typy[$roz] } else { 'application/octet-stream' }
      $k.Response.Headers.Add('Cache-Control', 'no-cache')
      $b = [IO.File]::ReadAllBytes($plik)
    }
    try {
      $k.Response.ContentLength64 = $b.Length
      if ($k.Request.HttpMethod -ne 'HEAD') { $k.Response.OutputStream.Write($b, 0, $b.Length) }
      $k.Response.Close()
    } catch { try { $k.Response.Abort() } catch {} }
  }
} finally { $s.Stop() }
