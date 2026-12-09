$ErrorActionPreference = 'Stop'

$root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$rootPrefix = $root.TrimEnd('\', '/') + [System.IO.Path]::DirectorySeparatorChar
$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add('http://localhost:4173/')

try {
    $listener.Start()
    Write-Host 'Serving GRRGM at http://localhost:4173/ (press Ctrl+C to stop).'
    Start-Process 'http://localhost:4173/'

    while ($listener.IsListening) {
        $pending = $listener.BeginGetContext($null, $null)
        while (-not $pending.AsyncWaitHandle.WaitOne(200)) {}
        $context = $listener.EndGetContext($pending)
        $pending.AsyncWaitHandle.Close()
        $response = $context.Response
        try {
            if ($context.Request.HttpMethod -ne 'GET' -and $context.Request.HttpMethod -ne 'HEAD') {
                $response.StatusCode = 405
                $response.Headers.Add('Allow', 'GET, HEAD')
                continue
            }

            $relativePath = $context.Request.Url.LocalPath.TrimStart('/')
            if ($relativePath -eq '') { $relativePath = 'index.html' }
            $filePath = [System.IO.Path]::GetFullPath((Join-Path $root $relativePath))
            if (-not $filePath.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
                $response.StatusCode = 404
                continue
            }

            $relativePath = $filePath.Substring($rootPrefix.Length)
            $allowedRootFiles = @('index.html', 'manifest.webmanifest', 'sw.js')
            $allowedDirectories = @('assets', 'css', 'data', 'js')
            $firstSegment = ($relativePath -split '[/\\]')[0]
            $allowed = $allowedRootFiles -contains $relativePath -or $allowedDirectories -contains $firstSegment

            if (-not $allowed -or -not [System.IO.File]::Exists($filePath)) {
                $response.StatusCode = 404
                continue
            }

            $response.ContentType = switch ([System.IO.Path]::GetExtension($filePath).ToLowerInvariant()) {
                '.html' { 'text/html; charset=utf-8' }
                '.css' { 'text/css; charset=utf-8' }
                '.js' { 'text/javascript; charset=utf-8' }
                '.json' { 'application/json; charset=utf-8' }
                '.webmanifest' { 'application/manifest+json; charset=utf-8' }
                '.png' { 'image/png' }
                '.svg' { 'image/svg+xml' }
                default { 'application/octet-stream' }
            }
            $bytes = [System.IO.File]::ReadAllBytes($filePath)
            $response.ContentLength64 = $bytes.Length
            if ($context.Request.HttpMethod -eq 'GET') {
                $response.OutputStream.Write($bytes, 0, $bytes.Length)
            }
        }
        catch {
            Write-Warning "Request failed: $($_.Exception.Message)"
            $response.StatusCode = 500
        }
        finally {
            $response.Close()
        }
    }
}
finally {
    $listener.Close()
}
