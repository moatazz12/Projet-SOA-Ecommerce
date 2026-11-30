<#
.SYNOPSIS
    Verification complete Pre-Soutenance de la plateforme MOSAIK Market (SOA E-Commerce).
.DESCRIPTION
    Script lisible et colore verifiant en une commande que la stack est 100% prete pour la demo live :
      1. 13 conteneurs Docker en etat Up (et sains si healthcheck configure)
      2. Frontend React/Vite + PWA (/healthz & /manifest.webmanifest sur :3001)
      3. API Gateway (:8088/actuator/health), Zipkin (:9411) et RabbitMQ Management (:15672)
      4. Authentification JWT des 3 profils demo (client, seller, admin)
      5. Catalogue REST (/api/v1/products) et GraphQL (/graphql) : 20 articles + 5 articles NovaTech Studio
      6. Presence d'au moins 1 commande en attente (PENDING_PAYMENT_RETRY) sur NovaTech Studio pour l'Acte 5
      7. Affichage des URLs et identifiants de soutenance
#>

[CmdletBinding()]
param(
    [string]$FrontendUrl = "http://localhost:3001",
    [string]$GatewayUrl  = "http://localhost:8088",
    [string]$ZipkinUrl   = "http://localhost:9411",
    [string]$RabbitUrl   = "http://localhost:15672"
)

$ErrorActionPreference = "Stop"

$script:TotalChecks = 0
$script:PassedChecks = 0
$script:FailedChecks = 0

function Write-Banner {
    param([string]$Text)
    Write-Host ""
    Write-Host ("=" * 76) -ForegroundColor DarkCyan
    Write-Host "  $Text" -ForegroundColor Cyan
    Write-Host ("=" * 76) -ForegroundColor DarkCyan
}

function Write-Section {
    param([string]$Title)
    Write-Host ""
    Write-Host ">> $Title" -ForegroundColor Yellow
}

function Record-Check {
    param(
        [bool]$Ok,
        [string]$Label,
        [string]$Detail = ""
    )
    $script:TotalChecks++
    if ($Ok) {
        $script:PassedChecks++
        Write-Host "  [OK]   " -NoNewline -ForegroundColor Green
        Write-Host $Label -NoNewline -ForegroundColor White
        if ($Detail) {
            Write-Host "  ($Detail)" -ForegroundColor DarkGray
        } else {
            Write-Host ""
        }
    } else {
        $script:FailedChecks++
        Write-Host "  [FAIL] " -NoNewline -ForegroundColor Red
        Write-Host $Label -NoNewline -ForegroundColor Red
        if ($Detail) {
            Write-Host "  -> $Detail" -ForegroundColor DarkRed
        } else {
            Write-Host ""
        }
    }
}

function Test-HttpEndpoint {
    param(
        [string]$Url,
        [int]$TimeoutSec = 8
    )
    try {
        $resp = Invoke-WebRequest -Uri $Url -Method Get -TimeoutSec $TimeoutSec -UseBasicParsing
        return [PSCustomObject]@{
            Ok         = ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 400)
            StatusCode = [int]$resp.StatusCode
            Content    = $resp.Content
            Error      = $null
        }
    } catch {
        $code = 0
        if ($_.Exception.Response) {
            $code = [int]$_.Exception.Response.StatusCode
        }
        return [PSCustomObject]@{
            Ok         = $false
            StatusCode = $code
            Content    = ""
            Error      = $_.Exception.Message
        }
    }
}

Write-Banner "MOSAIK Market - Verification Pre-Soutenance (6 Actes SOA)"

# ---------------------------------------------------------------------------
# 1. Verification des 13 conteneurs Docker
# ---------------------------------------------------------------------------
Write-Section "1. Conteneurs Docker (13 services attendus)"

$expectedContainers = @(
    "soa-frontend",
    "api-gateway",
    "product-service",
    "order-service",
    "payment-service",
    "notification-service",
    "product-db",
    "order-db",
    "payment-db",
    "notification-db",
    "rabbitmq",
    "redis",
    "zipkin"
)

$dockerLines = @()
try {
    $dockerLines = docker ps --format "{{.Names}}|{{.Status}}" 2>$null
} catch {
    $dockerLines = @()
}

$runningMap = @{}
foreach ($line in $dockerLines) {
    if ($line -match "^([^|]+)\|(.+)$") {
        $runningMap[$matches[1].Trim()] = $matches[2].Trim()
    }
}

$upCount = 0
foreach ($name in $expectedContainers) {
    $status = $runningMap[$name]
    $isUp = ($null -ne $status) -and ($status -match "^Up\b") -and ($status -notmatch "unhealthy")
    if ($isUp) { $upCount++ }
    $detail = if ($status) { $status } else { "absent ou arrete" }
    Record-Check -Ok $isUp -Label ("Conteneur {0,-20}" -f $name) -Detail $detail
}

Record-Check -Ok ($upCount -eq 13) -Label "Total conteneurs actifs : $upCount / 13"

# ---------------------------------------------------------------------------
# 2. Verification des endpoints Web, Gateway & Observabilite
# ---------------------------------------------------------------------------
Write-Section "2. Endpoints HTTP (Frontend PWA, Gateway, Zipkin, RabbitMQ)"

$hz = Test-HttpEndpoint -Url "$FrontendUrl/healthz"
Record-Check -Ok ($hz.Ok -and $hz.StatusCode -eq 200) -Label "Frontend /healthz ($FrontendUrl/healthz)" -Detail "HTTP $($hz.StatusCode)"

$mf = Test-HttpEndpoint -Url "$FrontendUrl/manifest.webmanifest"
$mfValid = $false
$mfName = ""
if ($mf.Ok) {
    try {
        $mfText = if ($mf.Content -is [byte[]]) { [System.Text.Encoding]::UTF8.GetString($mf.Content) } else { [string]$mf.Content }
        $mfJson = $mfText | ConvertFrom-Json
        $mfName = if ($mfJson.short_name) { $mfJson.short_name } else { $mfJson.name }
        $mfValid = -not [string]::IsNullOrWhiteSpace($mfName)
    } catch {
        $mfValid = $false
    }
}
Record-Check -Ok ($mf.Ok -and $mfValid) -Label "PWA Manifest ($FrontendUrl/manifest.webmanifest)" -Detail "HTTP $($mf.StatusCode) | app=$mfName"

$gwUp = $false
$gwStatus = "unreachable"
try {
    $gwHealth = Invoke-RestMethod -Uri "$GatewayUrl/actuator/health" -Method Get -TimeoutSec 8
    $gwStatus = [string]$gwHealth.status
    $gwUp = ($gwStatus -eq "UP")
} catch {
    $gwStatus = $_.Exception.Message
}
Record-Check -Ok $gwUp -Label "API Gateway Actuator ($GatewayUrl/actuator/health)" -Detail "status=$gwStatus"

$zk = Test-HttpEndpoint -Url $ZipkinUrl
Record-Check -Ok $zk.Ok -Label "Zipkin Tracing UI ($ZipkinUrl)" -Detail "HTTP $($zk.StatusCode)"

$rmq = Test-HttpEndpoint -Url $RabbitUrl
Record-Check -Ok $rmq.Ok -Label "RabbitMQ Management ($RabbitUrl)" -Detail "HTTP $($rmq.StatusCode)"

# ---------------------------------------------------------------------------
# 3. Authentification JWT & Comptes Demo
# ---------------------------------------------------------------------------
Write-Section "3. Authentification JWT & Comptes Demo"

$demoCreds = @(
    @{ Username = "client"; Password = "client123"; ExpectedRole = "ROLE_CLIENT" },
    @{ Username = "seller"; Password = "seller123"; ExpectedRole = "ROLE_SELLER" },
    @{ Username = "admin";  Password = "admin123";  ExpectedRole = "ROLE_ADMIN" }
)

$sellerToken = $null
$adminToken  = $null

foreach ($cred in $demoCreds) {
    $loginOk = $false
    $detail = ""
    try {
        $body = @{ username = $cred.Username; password = $cred.Password } | ConvertTo-Json
        $res = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/auth/login" -Method Post -ContentType "application/json" -Body $body -TimeoutSec 8
        $loginOk = (-not [string]::IsNullOrWhiteSpace($res.token)) -and ($res.role -eq $cred.ExpectedRole)
        $shopInfo = if ($res.shopName) { " | boutique=$($res.shopName)" } else { "" }
        $detail = "$($res.role)$shopInfo"
        if ($cred.Username -eq "seller") { $sellerToken = $res.token }
        if ($cred.Username -eq "admin")  { $adminToken  = $res.token }
    } catch {
        $detail = $_.Exception.Message
    }
    Record-Check -Ok $loginOk -Label ("Login JWT {0,-8}" -f $cred.Username) -Detail $detail
}

# ---------------------------------------------------------------------------
# 4. Catalogue REST & GraphQL + Isolation NovaTech Studio
# ---------------------------------------------------------------------------
Write-Section "4. Catalogue REST & GraphQL (anti over-fetching)"

$restProducts = @()
$restOk = $false
try {
    $restRaw = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/products" -Method Get -TimeoutSec 8
    $restProducts = if ($null -eq $restRaw) { @() } elseif ($restRaw -is [System.Array]) { $restRaw } else { @($restRaw) }
    $restOk = ($restProducts.Count -ge 20)
} catch {
    $restProducts = @()
}
Record-Check -Ok $restOk -Label "Catalogue REST ($GatewayUrl/api/v1/products)" -Detail "$($restProducts.Count) article(s)"

$gqlProducts = @()
$gqlOk = $false
try {
    $gqlPayload = @{ query = "query AllProducts { allProducts { id name price stock sellerId category } }" } | ConvertTo-Json
    $gqlResp = Invoke-RestMethod -Uri "$GatewayUrl/graphql" -Method Post -ContentType "application/json" -Body $gqlPayload -TimeoutSec 8
    $gqlRaw = $gqlResp.data.allProducts
    $gqlProducts = if ($null -eq $gqlRaw) { @() } elseif ($gqlRaw -is [System.Array]) { $gqlRaw } else { @($gqlRaw) }
    $gqlOk = ($gqlProducts.Count -ge 20)
} catch {
    $gqlProducts = @()
}
Record-Check -Ok $gqlOk -Label "Catalogue GraphQL ($GatewayUrl/graphql)" -Detail "$($gqlProducts.Count) article(s)"

$novaTechProducts = @($restProducts | Where-Object { $_.sellerId -eq "seller-novatech" })
Record-Check -Ok ($novaTechProducts.Count -ge 5) -Label "Isolation boutique NovaTech Studio (seller-novatech)" -Detail "$($novaTechProducts.Count) article(s)"

# ---------------------------------------------------------------------------
# 5. Verification Resilience4j & Commande en attente NovaTech Studio (Acte 5)
# ---------------------------------------------------------------------------
Write-Section "5. Resilience4j & Commande en attente sur NovaTech Studio (Acte 5)"

$cbOk = $false
$cbDetail = "indisponible"
if ($adminToken) {
    try {
        $resStatus = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/orders/resilience/status" `
            -Method Get -Headers @{ Authorization = "Bearer $adminToken" } -TimeoutSec 8
        $cbState = [string]$resStatus.circuitBreaker.state
        $cbOk = ($cbState -eq "CLOSED")
        $cbDetail = "state=$cbState"
    } catch {
        $cbDetail = $_.Exception.Message
    }
}
Record-Check -Ok $cbOk -Label "Circuit Breaker paymentService nominal" -Detail $cbDetail

$pendingNovaOrders = @()
$ordersCheckOk = $false
$ordersDetail = ""
$authTokenForOrders = if ($sellerToken) { $sellerToken } else { $adminToken }

if ($authTokenForOrders -and $novaTechProducts.Count -gt 0) {
    try {
        $allOrdersRaw = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/orders" `
            -Method Get -Headers @{ Authorization = "Bearer $authTokenForOrders" } -TimeoutSec 8
        $allOrders = if ($null -eq $allOrdersRaw) { @() } elseif ($allOrdersRaw -is [System.Array]) { $allOrdersRaw } else { @($allOrdersRaw) }
        $novaIds = @($novaTechProducts | ForEach-Object { [string]$_.id })
        $pendingNovaOrders = @(
            $allOrders | Where-Object {
                ($_.status -eq "PENDING_PAYMENT_RETRY" -or $_.status -eq "PENDING" -or $_.status -eq "STOCK_RESERVED") -and
                ($novaIds -contains [string]$_.productId)
            }
        )
        $ordersCheckOk = ($pendingNovaOrders.Count -ge 1)
        if ($ordersCheckOk) {
            $idsStr = ($pendingNovaOrders | ForEach-Object { "#$($_.id)" }) -join ", "
            $ordersDetail = "$($pendingNovaOrders.Count) commande(s) en attente : $idsStr"
        } else {
            $ordersDetail = "0 commande en attente sur NovaTech Studio (attendu >= 1 pour Acte 5)"
        }
    } catch {
        $ordersDetail = $_.Exception.Message
    }
} else {
    $ordersDetail = "Impossible d'interroger les commandes (JWT ou catalogue manquant)"
}
Record-Check -Ok $ordersCheckOk -Label "Commande en attente NovaTech Studio (Acte 5)" -Detail $ordersDetail

# ---------------------------------------------------------------------------
# 6. Recapitulatif & Acces Demo
# ---------------------------------------------------------------------------
Write-Banner "Acces Live & Identifiants Soutenance"

Write-Host "  URLs Plateforme :" -ForegroundColor Yellow
Write-Host ("    {0,-24} {1}" -f "Frontend Web & PWA :", $FrontendUrl) -ForegroundColor White
Write-Host ("    {0,-24} {1}" -f "API Gateway :",        $GatewayUrl) -ForegroundColor White
Write-Host ("    {0,-24} {1}" -f "Zipkin Tracing :",     $ZipkinUrl) -ForegroundColor White
Write-Host ("    {0,-24} {1}" -f "RabbitMQ Console :",   "$RabbitUrl  (guest / guest)") -ForegroundColor White
Write-Host ("    {0,-24} {1}" -f "GraphiQL Studio :",    "http://localhost:8081/graphiql") -ForegroundColor White
Write-Host ("    {0,-24} {1}" -f "Payment WSDL :",       "http://localhost:8082/ws/payment.wsdl") -ForegroundColor White

Write-Host ""
Write-Host "  Comptes Demo :" -ForegroundColor Yellow
Write-Host "    Client Acheteur    : client / client123  (Espace Achats & Panier SAGA)" -ForegroundColor Green
Write-Host "    Vendeur Boutique   : seller / seller123  (NovaTech Studio - 5 articles)" -ForegroundColor Cyan
Write-Host "    Administrateur SOA : admin  / admin123   (Supervision - GraphQL - JWT)" -ForegroundColor Magenta

Write-Host ""
Write-Host "  Cartes de Test SOAP (CartDrawer) :" -ForegroundColor Yellow
Write-Host "    Visa **** 4242             -> Paiement nominal CONFIRMED" -ForegroundColor Green
Write-Host "    Carte Expiree **** 0002    -> SOAP Fault CARD_EXPIRED + Compensation" -ForegroundColor DarkYellow
Write-Host "    Plafond Atteint **** 0009  -> SOAP Fault INSUFFICIENT_FUNDS + Compensation" -ForegroundColor DarkYellow

Write-Host ""
Write-Host ("=" * 76) -ForegroundColor DarkCyan
if ($script:FailedChecks -eq 0) {
    Write-Host "  RESULTAT : $($script:PassedChecks)/$($script:TotalChecks) checks PASSES (100% READY POUR LA SOUTENANCE)" -ForegroundColor Green
    Write-Host ("=" * 76) -ForegroundColor DarkCyan
    exit 0
} else {
    Write-Host "  RESULTAT : $($script:PassedChecks)/$($script:TotalChecks) passes, $($script:FailedChecks) ECHEC(S)" -ForegroundColor Red
    Write-Host ("=" * 76) -ForegroundColor DarkCyan
    exit 1
}
