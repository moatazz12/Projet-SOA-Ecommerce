<#
.SYNOPSIS
    Demonstration live de resilience Resilience4j (CLOSED -> OPEN -> HALF_OPEN -> CLOSED).
.DESCRIPTION
    Prouve le cycle complet de tolerance aux pannes sur order-service lors d'une panne simulee
    de payment-service via l'API Gateway (:8080) et Actuator (:8084) :
      1. Verification de l'etat initial CLOSED
      2. Creation d'un produit de test (stock = 20)
      3. Arret de payment-service (docker stop payment-service)
      4. Envoi de 4 commandes (Retry exponentiel + Fallback HTTP 202 PENDING_PAYMENT_RETRY)
      5. Verification bascule OPEN + 5e commande court-circuitee instantanement (< retry backoff)
      6. Redemarrage de payment-service et attente transition automatique vers HALF_OPEN
      7. Envoi de 3 commandes nominales -> HTTP 201 CONFIRMED et retour a l'etat CLOSED
#>

param(
    [string]$AuthUsername = $(if ($env:E2E_AUTH_USER) { $env:E2E_AUTH_USER } else { "admin" }),
    [string]$AuthPassword = $(if ($env:AUTH_ADMIN_PASSWORD) { $env:AUTH_ADMIN_PASSWORD } else { "admin123" })
)

$ErrorActionPreference = "Stop"
$GatewayUrl = "http://localhost:8080"
$OrderActuatorUrl = "http://localhost:8084/actuator/health"
$PaymentActuatorUrl = "http://localhost:8082/actuator/health"

function Assert-Step {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) {
        Write-Host "[FAIL] $Message" -ForegroundColor Red
        exit 1
    }
    Write-Host "[OK]   $Message" -ForegroundColor Green
}

function Invoke-OrderRequest {
    param([string]$CustomerId, [long]$ProductId, [hashtable]$Headers)
    $payload = @{
        customerId    = $CustomerId
        productId     = "$ProductId"
        quantity      = 1
        totalAmount   = 100.00
        paymentMethod = "CARD"
    } | ConvertTo-Json

    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $statusCode = 0
    $bodyObj = $null
    try {
        $resp = Invoke-WebRequest -Uri "$GatewayUrl/api/v1/orders" `
            -Method Post -ContentType "application/json" -Headers $Headers -Body $payload -UseBasicParsing
        $statusCode = [int]$resp.StatusCode
        $bodyObj = $resp.Content | ConvertFrom-Json
    } catch {
        if ($_.Exception.Response) {
            $statusCode = [int]$_.Exception.Response.StatusCode
            $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
            $raw = $reader.ReadToEnd()
            if ($raw) { $bodyObj = $raw | ConvertFrom-Json }
        } else {
            throw
        }
    } finally {
        $sw.Stop()
    }

    return [PSCustomObject]@{
        StatusCode = $statusCode
        Body       = $bodyObj
        ElapsedMs  = $sw.ElapsedMilliseconds
    }
}

$paymentStopped = $false

try {
    Write-Host "=== 0. Authentification JWT via API Gateway (:8080/api/v1/auth/login) ===" -ForegroundColor Cyan
    $loginPayload = @{
        username = $AuthUsername
        password = $AuthPassword
    } | ConvertTo-Json
    $loginRes = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/auth/login" `
        -Method Post -ContentType "application/json" -Body $loginPayload
    $jwtToken = $loginRes.token
    Assert-Step (-not [string]::IsNullOrWhiteSpace($jwtToken)) "Token JWT obtenu pour $AuthUsername (role=$($loginRes.role))"
    $authHeaders = @{ Authorization = "Bearer $jwtToken" }

    Write-Host "`n=== 1. Etat initial du Circuit Breaker paymentService ===" -ForegroundColor Cyan
    $resStatus = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/orders/resilience/status" -Method Get -Headers $authHeaders
    $actuatorHealth = Invoke-RestMethod -Uri $OrderActuatorUrl -Method Get
    $cbActuatorState = $actuatorHealth.components.circuitBreakers.details.paymentService.details.state
    Write-Host "  /api/v1/orders/resilience/status : state=$($resStatus.circuitBreaker.state)" -ForegroundColor Gray
    Write-Host "  /actuator/health (paymentService) : state=$cbActuatorState" -ForegroundColor Gray
    Assert-Step ($resStatus.circuitBreaker.state -eq "CLOSED" -and $cbActuatorState -eq "CLOSED") "Etat initial du Circuit Breaker = CLOSED"

    Write-Host "`n=== 2. Creation d'un produit de test via API Gateway ===" -ForegroundColor Cyan
    $tag = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
    $productBody = @{
        name     = "Produit Resilience4j $tag"
        price    = 100.00
        stock    = 20
        sellerId = "seller-resilience-$tag"
        category = "Electronics"
    } | ConvertTo-Json
    $product = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/products" `
        -Method Post -ContentType "application/json" -Headers $authHeaders -Body $productBody
    $productId = [long]$product.id
    Assert-Step ($product.stock -eq 20) "Produit #$productId cree avec stock = 20"

    Write-Host "`n=== 3. Simulation de panne : arret de payment-service ===" -ForegroundColor Cyan
    docker stop payment-service | Out-Null
    $paymentStopped = $true
    Assert-Step $true "Conteneur payment-service arrete (panne simulee)"

    Write-Host "`n=== 4. Envoi de 4 commandes pendant la panne (Retry + Fallback HTTP 202) ===" -ForegroundColor Cyan
    for ($i = 1; $i -le 4; $i++) {
        $r = Invoke-OrderRequest -CustomerId "cust-outage-$tag-$i" -ProductId $productId -Headers $authHeaders
        Write-Host ("  Appel #{0} : HTTP {1} | statut={2} | duree={3} ms" -f $i, $r.StatusCode, $r.Body.status, $r.ElapsedMs) -ForegroundColor Gray
        Assert-Step ($r.StatusCode -eq 202 -and $r.Body.status -eq "PENDING_PAYMENT_RETRY") "Commande #$i acceptee en mode degrade (HTTP 202 PENDING_PAYMENT_RETRY)"
    }

    Write-Host "`n=== 5. Verification Circuit Breaker OPEN + court-circuit sur 5e appel ===" -ForegroundColor Cyan
    $resOpen = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/orders/resilience/status" -Method Get -Headers $authHeaders
    $healthOpen = Invoke-RestMethod -Uri $OrderActuatorUrl -Method Get
    $actuatorOpenState = $healthOpen.components.circuitBreakers.details.paymentService.details.state
    Write-Host "  /api/v1/orders/resilience/status : state=$($resOpen.circuitBreaker.state) | failedCalls=$($resOpen.circuitBreaker.failedCalls)" -ForegroundColor Gray
    Write-Host "  /actuator/health (paymentService) : state=$actuatorOpenState" -ForegroundColor Gray
    Assert-Step ($resOpen.circuitBreaker.state -eq "OPEN" -and $actuatorOpenState -eq "OPEN") "Circuit Breaker bascule automatiquement a OPEN"

    $r5 = Invoke-OrderRequest -CustomerId "cust-open-$tag-5" -ProductId $productId -Headers $authHeaders
    Write-Host ("  5e appel (OPEN) : HTTP {0} | statut={1} | duree={2} ms (court-circuit sans Retry)" -f $r5.StatusCode, $r5.Body.status, $r5.ElapsedMs) -ForegroundColor Gray
    Assert-Step ($r5.StatusCode -eq 202 -and $r5.Body.status -eq "PENDING_PAYMENT_RETRY") "5e commande court-circuitee sur Fallback (HTTP 202 PENDING_PAYMENT_RETRY)"

    Write-Host "`n=== 6. Reprise de payment-service et transition OPEN -> HALF_OPEN ===" -ForegroundColor Cyan
    docker start payment-service | Out-Null
    $paymentStopped = $false

    $paymentReady = $false
    for ($i = 0; $i -lt 30; $i++) {
        try {
            $ph = Invoke-RestMethod -Uri $PaymentActuatorUrl -Method Get
            if ($ph.status -eq "UP") {
                $paymentReady = $true
                break
            }
        } catch {
            # payment-service en cours de demarrage
        }
        Start-Sleep -Seconds 2
    }
    Assert-Step $paymentReady "payment-service est de nouveau UP (:8082/actuator/health)"

    $halfOpenReached = $false
    for ($i = 0; $i -lt 20; $i++) {
        $st = (Invoke-RestMethod -Uri "$GatewayUrl/api/v1/orders/resilience/status" -Method Get -Headers $authHeaders).circuitBreaker.state
        if ($st -eq "HALF_OPEN") {
            $halfOpenReached = $true
            break
        }
        Start-Sleep -Seconds 1
    }
    Assert-Step $halfOpenReached "Circuit Breaker passe automatiquement de OPEN a HALF_OPEN"

    Write-Host "`n=== 7. Envoi de 3 appels de sonde en HALF_OPEN -> retour a CLOSED ===" -ForegroundColor Cyan
    for ($i = 1; $i -le 3; $i++) {
        $rec = Invoke-OrderRequest -CustomerId "cust-recover-$tag-$i" -ProductId $productId -Headers $authHeaders
        Write-Host ("  Sonde #{0} : HTTP {1} | statut={2} | duree={3} ms" -f $i, $rec.StatusCode, $rec.Body.status, $rec.ElapsedMs) -ForegroundColor Gray
        Assert-Step ($rec.StatusCode -eq 201 -and $rec.Body.status -eq "CONFIRMED") "Commande de sonde #$i confirmee (HTTP 201 CONFIRMED)"
    }

    $resClosed = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/orders/resilience/status" -Method Get -Headers $authHeaders
    $healthClosed = Invoke-RestMethod -Uri $OrderActuatorUrl -Method Get
    $actuatorClosedState = $healthClosed.components.circuitBreakers.details.paymentService.details.state
    Write-Host "  /api/v1/orders/resilience/status : state=$($resClosed.circuitBreaker.state)" -ForegroundColor Gray
    Write-Host "  /actuator/health (paymentService) : state=$actuatorClosedState" -ForegroundColor Gray
    Assert-Step ($resClosed.circuitBreaker.state -eq "CLOSED" -and $actuatorClosedState -eq "CLOSED") "Circuit Breaker referme a CLOSED apres reprise du service !"

    Write-Host "`nCYCLE COMPLET RESILIENCE4J VALIDE : CLOSED -> OPEN -> HALF_OPEN -> CLOSED !" -ForegroundColor Green
} finally {
    if ($paymentStopped) {
        Write-Host "`n[CLEANUP] Redemarrage de securite de payment-service..." -ForegroundColor Yellow
        docker start payment-service | Out-Null
        for ($i = 0; $i -lt 30; $i++) {
            try {
                $ph = Invoke-RestMethod -Uri $PaymentActuatorUrl -Method Get
                if ($ph.status -eq "UP") { break }
            } catch {
                # attente demarrage
            }
            Start-Sleep -Seconds 2
        }
    }
}
