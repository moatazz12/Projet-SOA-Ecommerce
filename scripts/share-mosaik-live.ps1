<#
.SYNOPSIS
  Demarre le Hub unifie MOSAIK (proxy + /evaluer + /resultats + /api/feedback) sur :3099,
  ouvre un tunnel HTTPS public (Cloudflare Quick Tunnel ou ngrok), et met a jour
  automatiquement presentation/live-urls.js pour les 2 QR codes de la Slide 14.
#>
param(
  [int]$Port = 3000,
  [string]$EvalUrl = "",
  [int]$HubPort = 3099,
  [switch]$UseNgrok
)

$ErrorActionPreference = "Stop"

function Test-LocalPort {
  param([int]$TargetPort)
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $async = $client.BeginConnect("127.0.0.1", $TargetPort, $null, $null)
    $ok = $async.AsyncWaitHandle.WaitOne(450, $false)
    if ($ok -and $client.Connected) {
      $client.EndConnect($async)
      return $true
    }
    return $false
  } catch {
    return $false
  } finally {
    $client.Close()
  }
}

function Get-LanIp {
  try {
    $ips = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
      Where-Object {
        $_.IPAddress -ne "127.0.0.1" -and
        $_.IPAddress -notlike "169.254.*" -and
        $_.PrefixOrigin -ne "WellKnown"
      } |
      Select-Object -ExpandProperty IPAddress
    if ($ips -and $ips.Count -gt 0) { return $ips[0] }
    if ($ips) { return [string]$ips }
  } catch {}
  return "127.0.0.1"
}

function Resolve-CloudflaredPath {
  $cmd = Get-Command cloudflared -ErrorAction SilentlyContinue
  if ($cmd -and $cmd.Source -and (Test-Path $cmd.Source)) {
    return $cmd.Source
  }
  $candidates = @(
    "C:\Program Files (x86)\cloudflared\cloudflared.exe",
    "C:\Program Files\cloudflared\cloudflared.exe"
  )
  if ($env:LOCALAPPDATA) {
    $candidates += (Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Links\cloudflared.exe")
  }
  foreach ($path in $candidates) {
    if (Test-Path $path) {
      return $path
    }
  }
  return $null
}

function Read-TailLines {
  param(
    [string]$FilePath,
    [ref]$ByteOffset
  )
  $lines = @()
  if (-not (Test-Path $FilePath)) { return $lines }
  $fs = $null
  try {
    $fs = [System.IO.File]::Open($FilePath, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
    if ($fs.Length -le $ByteOffset.Value) { return $lines }
    [void]$fs.Seek($ByteOffset.Value, [System.IO.SeekOrigin]::Begin)
    $bytesToRead = [int]($fs.Length - $ByteOffset.Value)
    $buffer = New-Object byte[] $bytesToRead
    $readCount = $fs.Read($buffer, 0, $bytesToRead)
    if ($readCount -le 0) { return $lines }
    $lastLf = -1
    for ($i = $readCount - 1; $i -ge 0; $i--) {
      if ($buffer[$i] -eq 10) {
        $lastLf = $i
        break
      }
    }
    if ($lastLf -lt 0) { return $lines }
    $ByteOffset.Value += ($lastLf + 1)
    $text = [System.Text.Encoding]::UTF8.GetString($buffer, 0, $lastLf + 1)
    foreach ($rawLine in ($text -split "`r?`n")) {
      if (-not [string]::IsNullOrWhiteSpace($rawLine)) {
        $lines += $rawLine
      }
    }
  } catch {
  } finally {
    if ($fs) { $fs.Dispose() }
  }
  return $lines
}

function Write-LiveUrlsFile {
  param(
    [string]$FilePath,
    [string]$SiteUrl,
    [string]$EvalPageUrl,
    [string]$ResultsPageUrl,
    [string]$FeedbackApiUrl,
    [string]$Mode
  )
  $content = @"
/**
 * MOSAIK Market - Configuration Live des QR Codes (Slide 14)
 * Genere automatiquement par scripts/share-mosaik-live.ps1
 */
window.MOSAIK_LIVE_URL = "$SiteUrl";
window.MOSAIK_EVAL_URL = "$EvalPageUrl";
window.MOSAIK_RESULTS_URL = "$ResultsPageUrl";
window.MOSAIK_FEEDBACK_API = "$FeedbackApiUrl";
window.MOSAIK_LIVE_MODE = "$Mode";
"@
  $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText($FilePath, $content, $utf8NoBom)
}

$RepoRoot = Split-Path -Parent $PSScriptRoot
$HubScript = Join-Path $PSScriptRoot "mosaik-live-hub.mjs"
$LiveUrlsPath = Join-Path $RepoRoot "presentation\live-urls.js"

Write-Host "=== MOSAIK Market - Hub Unifie & Tunnel Dual-QR Soutenance ===" -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "ERREUR : Node.js est introuvable dans le PATH." -ForegroundColor Red
  exit 1
}

if (-not (Test-Path $HubScript)) {
  Write-Host "ERREUR : Script introuvable : $HubScript" -ForegroundColor Red
  exit 1
}

# 1. Detection automatique du port MOSAIK (Kubernetes LoadBalancer / Docker :3000 puis repli :30080)
if (-not (Test-LocalPort -TargetPort $Port)) {
  if ($Port -eq 3000) {
    Write-Host "Port 3000 inactif, repli vers le port 30080 (NodePort Kubernetes)..." -ForegroundColor Yellow
    $Port = 30080
    if (-not (Test-LocalPort -TargetPort $Port)) {
      Write-Host "ERREUR : MOSAIK Market ne repond ni sur :3000 ni sur :30080. Demarrez Kubernetes ou Docker Compose d'abord." -ForegroundColor Red
      exit 1
    }
  } else {
    Write-Host "ERREUR : MOSAIK Market ne repond pas sur le port :$Port." -ForegroundColor Red
    exit 1
  }
}

$targetUrl = "http://127.0.0.1:$Port"
$lanIp = Get-LanIp
Write-Host "Cible MOSAIK detectee : $targetUrl" -ForegroundColor Green
Write-Host "Fallback reseau local : http://${lanIp}:$HubPort  |  http://${lanIp}:$HubPort/evaluer" -ForegroundColor Cyan

$SeedScript = Join-Path $PSScriptRoot "seed-live-demo.ps1"
if (Test-Path $SeedScript) {
  try {
    & $SeedScript -BaseUrl $targetUrl
  } catch {
    Write-Host "Avertissement seed/profils : $($_.Exception.Message)" -ForegroundColor Yellow
  }
}

# 2. Choix de l'outil de tunnel (cloudflared par defaut, sinon ngrok)
$provider = "cloudflared"
$cfExe = $null
if ($UseNgrok) {
  $provider = "ngrok"
} else {
  $cfExe = Resolve-CloudflaredPath
  if (-not $cfExe) {
    Write-Host "cloudflared introuvable. Tentative d'installation rapide via winget..." -ForegroundColor Yellow
    try {
      winget install --id Cloudflare.cloudflared --accept-package-agreements --accept-source-agreements | Out-Null
    } catch {}
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
    $cfExe = Resolve-CloudflaredPath
    if (-not $cfExe) {
      $ng = Get-Command ngrok -ErrorAction SilentlyContinue
      if ($ng) {
        Write-Host "cloudflared indisponible : bascule automatique sur ngrok." -ForegroundColor Yellow
        $provider = "ngrok"
      } else {
        Write-Host "ERREUR : Ni cloudflared ni ngrok n'est disponible. Installez cloudflared ou relancez votre terminal." -ForegroundColor Red
        exit 1
      }
    }
  }
}

if ($provider -eq "ngrok" -and -not (Get-Command ngrok -ErrorAction SilentlyContinue)) {
  Write-Host "ERREUR : ngrok est introuvable dans le PATH." -ForegroundColor Red
  exit 1
}

# 3. Demarrage du Hub Node.js en arriere-plan (ou reutilisation si deja actif)
$hubProc = $null
$tunnelProc = $null
$cfOutFile = Join-Path $env:TEMP ("mosaik-cf-out-" + [guid]::NewGuid().ToString("N") + ".log")
$cfErrFile = Join-Path $env:TEMP ("mosaik-cf-err-" + [guid]::NewGuid().ToString("N") + ".log")

try {
  $hubAlreadyRunning = $false
  if (Test-LocalPort -TargetPort $HubPort) {
    try {
      $probe = Invoke-WebRequest -Uri "http://127.0.0.1:$HubPort/api/feedback" -UseBasicParsing -TimeoutSec 2
      if ($probe.StatusCode -eq 200) {
        $hubAlreadyRunning = $true
        Write-Host "Hub MOSAIK deja actif sur http://127.0.0.1:$HubPort - reutilisation propre." -ForegroundColor Yellow
      }
    } catch {}
    if (-not $hubAlreadyRunning) {
      throw "Le port :$HubPort est deja occupe par un autre processus. Relancez avec -HubPort 3098."
    }
  }

  if (-not $hubAlreadyRunning) {
    $prevHubPort = $env:HUB_PORT
    $prevTarget = $env:MOSAIK_TARGET
    $env:HUB_PORT = "$HubPort"
    $env:MOSAIK_TARGET = $targetUrl

    $hubProc = Start-Process -FilePath "node" -ArgumentList "`"$HubScript`"" -WorkingDirectory $RepoRoot -PassThru -NoNewWindow

    $env:HUB_PORT = $prevHubPort
    $env:MOSAIK_TARGET = $prevTarget

    $hubReady = $false
    for ($i = 0; $i -lt 20; $i++) {
      Start-Sleep -Milliseconds 250
      if (Test-LocalPort -TargetPort $HubPort) {
        $hubReady = $true
        break
      }
    }
    if (-not $hubReady) {
      throw "Le hub Node.js n'a pas demarre sur le port :$HubPort."
    }
    Write-Host "Hub MOSAIK actif sur http://127.0.0.1:$HubPort (/evaluer, /resultats, /api/feedback)" -ForegroundColor Green
  }

  $feedbackApi = "http://127.0.0.1:$HubPort/api/feedback"
  $capturedUrl = $null

  if ($provider -eq "cloudflared") {
    Write-Host "Ouverture du tunnel HTTPS Cloudflare via $cfExe vers http://127.0.0.1:$HubPort ..." -ForegroundColor Cyan

    $tunnelProc = Start-Process -FilePath $cfExe `
      -ArgumentList "tunnel --url http://127.0.0.1:$HubPort --no-autoupdate" `
      -RedirectStandardOutput $cfOutFile `
      -RedirectStandardError $cfErrFile `
      -NoNewWindow `
      -PassThru

    $errOffset = [long]0
    $outOffset = [long]0

    $processLogLine = {
      param([string]$line)
      if ([string]::IsNullOrWhiteSpace($line)) { return }
      Write-Host $line
      if (-not $script:capturedUrl -and $line -match '(https://[a-zA-Z0-9-]+\.trycloudflare\.com)') {
        $script:capturedUrl = $matches[1]
        $finalEval = if ($EvalUrl) { $EvalUrl } else { "$($script:capturedUrl)/evaluer" }
        $finalResults = "$($script:capturedUrl)/resultats"
        Write-LiveUrlsFile -FilePath $LiveUrlsPath -SiteUrl $script:capturedUrl -EvalPageUrl $finalEval -ResultsPageUrl $finalResults -FeedbackApiUrl $feedbackApi -Mode "tunnel"

        Write-Host ""
        Write-Host "=================================================================" -ForegroundColor Green
        Write-Host "  ACCES MONDIAL ACTIF (4G / 5G / Wi-Fi / Ami a distance)" -ForegroundColor Green
        Write-Host "  presentation/live-urls.js mis a jour automatiquement !" -ForegroundColor Green
        Write-Host "  QR 1 (Site Live)   : $($script:capturedUrl)" -ForegroundColor White
        Write-Host "  QR 2 (Evaluation)  : $finalEval" -ForegroundColor White
        Write-Host "  Mur des Resultats  : $finalResults" -ForegroundColor Cyan
        Write-Host "  Rechargez la presentation (F5) pour afficher les QR codes live." -ForegroundColor Yellow
        Write-Host "  Appuyez sur Ctrl+C pour fermer proprement le tunnel et le hub." -ForegroundColor Yellow
        Write-Host "=================================================================" -ForegroundColor Green
        Write-Host ""
      }
    }

    while ($true) {
      foreach ($l in (Read-TailLines -FilePath $cfErrFile -ByteOffset ([ref]$errOffset))) {
        & $processLogLine $l
      }
      foreach ($l in (Read-TailLines -FilePath $cfOutFile -ByteOffset ([ref]$outOffset))) {
        & $processLogLine $l
      }
      if ($tunnelProc.HasExited) {
        Start-Sleep -Milliseconds 150
        foreach ($l in (Read-TailLines -FilePath $cfErrFile -ByteOffset ([ref]$errOffset))) {
          & $processLogLine $l
        }
        foreach ($l in (Read-TailLines -FilePath $cfOutFile -ByteOffset ([ref]$outOffset))) {
          & $processLogLine $l
        }
        break
      }
      Start-Sleep -Milliseconds 200
    }
  } else {
    Write-Host "Ouverture du tunnel HTTPS ngrok vers http://127.0.0.1:$HubPort ..." -ForegroundColor Cyan
    $tunnelProc = Start-Process -FilePath "ngrok" -ArgumentList "http $HubPort" -PassThru -NoNewWindow

    for ($i = 0; $i -lt 30; $i++) {
      Start-Sleep -Milliseconds 500
      try {
        $tunnels = Invoke-RestMethod -Uri "http://127.0.0.1:4040/api/tunnels" -TimeoutSec 2
        $httpsTunnel = $tunnels.tunnels | Where-Object { $_.public_url -like "https://*" } | Select-Object -First 1
        if ($httpsTunnel) {
          $capturedUrl = $httpsTunnel.public_url
          break
        }
      } catch {}
    }

    if (-not $capturedUrl) {
      throw "Impossible de recuperer l'URL publique ngrok depuis http://127.0.0.1:4040/api/tunnels."
    }

    $finalEval = if ($EvalUrl) { $EvalUrl } else { "$capturedUrl/evaluer" }
    $finalResults = "$capturedUrl/resultats"
    Write-LiveUrlsFile -FilePath $LiveUrlsPath -SiteUrl $capturedUrl -EvalPageUrl $finalEval -ResultsPageUrl $finalResults -FeedbackApiUrl $feedbackApi -Mode "tunnel"

    Write-Host ""
    Write-Host "=================================================================" -ForegroundColor Green
    Write-Host "  ACCES MONDIAL ACTIF (4G / 5G / Wi-Fi / Ami a distance)" -ForegroundColor Green
    Write-Host "  presentation/live-urls.js mis a jour automatiquement (ngrok) !" -ForegroundColor Green
    Write-Host "  QR 1 (Site Live)   : $capturedUrl" -ForegroundColor White
    Write-Host "  QR 2 (Evaluation)  : $finalEval" -ForegroundColor White
    Write-Host "  Mur des Resultats  : $finalResults" -ForegroundColor Cyan
    Write-Host "  Laissez cette fenetre ouverte pendant la soutenance (Ctrl+C pour quitter)." -ForegroundColor Yellow
    Write-Host "=================================================================" -ForegroundColor Green
    Write-Host ""

    Wait-Process -Id $tunnelProc.Id
  }
} finally {
  Write-Host "`nArret propre du tunnel et du hub MOSAIK..." -ForegroundColor Yellow
  if ($tunnelProc -and -not $tunnelProc.HasExited) {
    try { Stop-Process -Id $tunnelProc.Id -Force -ErrorAction SilentlyContinue } catch {}
  }
  if ($hubProc -and -not $hubProc.HasExited) {
    try { Stop-Process -Id $hubProc.Id -Force -ErrorAction SilentlyContinue } catch {}
  }
  if ($cfOutFile -and (Test-Path $cfOutFile)) {
    try { Remove-Item $cfOutFile -Force -ErrorAction SilentlyContinue } catch {}
  }
  if ($cfErrFile -and (Test-Path $cfErrFile)) {
    try { Remove-Item $cfErrFile -Force -ErrorAction SilentlyContinue } catch {}
  }
}
