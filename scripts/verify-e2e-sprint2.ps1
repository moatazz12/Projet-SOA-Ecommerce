<#
.SYNOPSIS
    Validation End-to-End Sprint 2 via l'API Gateway (:8080) et gRPC (:9090).
.DESCRIPTION
    Verifie successivement :
      1. Sante des 5 microservices (Actuator)
      2. Creation d'un produit REST via API Gateway (/api/v1/products)
      3. Requete GraphQL anti over-fetching via API Gateway (/graphql)
      4. SAGA nominale via API Gateway (/api/v1/orders -> gRPC ReserveStock -> SOAP Payment -> RabbitMQ -> MongoDB)
      5. Compensation SAGA via API Gateway (SOAP Fault CARD_EXPIRED -> 402 + gRPC ReleaseStock -> stock intact)
      6. Exposition du contrat SOAP WSDL via API Gateway (/ws/payment.wsdl)
      7. Streaming gRPC Server-Side (StreamOrderStatus) sur commande CONFIRMED et commande COMPENSATED
#>

$ErrorActionPreference = "Stop"
$GatewayUrl = "http://localhost:8080"

function Assert-Condition {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) {
        Write-Host "[FAIL] $Message" -ForegroundColor Red
        exit 1
    }
    Write-Host "[OK]   $Message" -ForegroundColor Green
}

Write-Host "=== 1. Healthchecks des 5 microservices ===" -ForegroundColor Cyan
$healthEndpoints = @(
    @{ Name = "api-gateway";          Url = "http://localhost:8080/actuator/health" },
    @{ Name = "product-service";      Url = "http://localhost:8081/actuator/health" },
    @{ Name = "order-service";        Url = "http://localhost:8084/actuator/health" },
    @{ Name = "payment-service";      Url = "http://localhost:8082/actuator/health" },
    @{ Name = "notification-service"; Url = "http://localhost:8083/actuator/health" }
)
foreach ($ep in $healthEndpoints) {
    $res = Invoke-RestMethod -Uri $ep.Url -Method Get
    Assert-Condition ($res.status -eq "UP") "$($ep.Name) est UP"
}

Write-Host "`n=== 2. Creation d'un produit REST via API Gateway (:8080/api/v1/products) ===" -ForegroundColor Cyan
$uniqueTag = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$productPayload = @{
    name     = "Laptop SAGA E2E $uniqueTag"
    price    = 500.00
    stock    = 10
    sellerId = "seller-e2e-$uniqueTag"
    category = "Electronics"
} | ConvertTo-Json

$createdProduct = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/products" `
    -Method Post -ContentType "application/json" -Body $productPayload
$productId = $createdProduct.id
Assert-Condition ($createdProduct.stock -eq 10) "Produit #$productId cree avec stock initial = 10"

Write-Host "`n=== 3. Requete GraphQL anti over-fetching via API Gateway (:8080/graphql) ===" -ForegroundColor Cyan
$gqlQuery = "query { productById(id: $productId) { id name stock } productsBySeller(sellerId: ""seller-e2e-$uniqueTag"") { id name } }"
$gqlBody = @{ query = $gqlQuery } | ConvertTo-Json
$gqlRes = Invoke-RestMethod -Uri "$GatewayUrl/graphql" `
    -Method Post -ContentType "application/json" -Body $gqlBody
Assert-Condition ($gqlRes.data.productById.stock -eq 10) "GraphQL productById retourne stock = 10 sans over-fetching"
Assert-Condition ($gqlRes.data.productsBySeller.Count -eq 1) "GraphQL productsBySeller retourne 1 produit du vendeur"

Write-Host "`n=== 4. SAGA nominale via API Gateway (:8080/api/v1/orders) ===" -ForegroundColor Cyan
$customerOk = "customer-e2e-$uniqueTag"
$orderOkPayload = @{
    customerId    = $customerOk
    productId     = "$productId"
    quantity      = 2
    totalAmount   = 1000.00
    paymentMethod = "CARD"
} | ConvertTo-Json

$orderOk = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/orders" `
    -Method Post -ContentType "application/json" -Body $orderOkPayload
Assert-Condition ($orderOk.status -eq "CONFIRMED") "Commande #$($orderOk.id) confirmee (statut CONFIRMED)"

$productAfterOk = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/products/$productId" -Method Get
Assert-Condition ($productAfterOk.stock -eq 8) "Stock decremente dans PostgreSQL/Redis : 10 -> 8"

Start-Sleep -Seconds 2
$notifications = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/notifications/customer/$customerOk" -Method Get
Assert-Condition ($notifications.Count -ge 1) "Notification d'audit MongoDB recue via RabbitMQ ($($notifications.Count) document(s))"

Write-Host "`n=== 5. Compensation SAGA sur SOAP Fault CARD_EXPIRED ===" -ForegroundColor Cyan
$orderFailPayload = @{
    customerId    = "customer-fail-$uniqueTag"
    productId     = "$productId"
    quantity      = 3
    totalAmount   = 1500.00
    paymentMethod = "CARD_EXPIRED"
} | ConvertTo-Json

$failStatusCode = 0
$failBody = $null
try {
    Invoke-RestMethod -Uri "$GatewayUrl/api/v1/orders" `
        -Method Post -ContentType "application/json" -Body $orderFailPayload | Out-Null
} catch {
    $failStatusCode = [int]$_.Exception.Response.StatusCode
    $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
    $failBody = $reader.ReadToEnd() | ConvertFrom-Json
}
Assert-Condition ($failStatusCode -eq 402) "HTTP 402 Payment Required recu sur SOAP Fault CARD_EXPIRED"
Assert-Condition ($failBody.orderStatus -eq "COMPENSATED") "Commande #$($failBody.orderId) marquee COMPENSATED"
Assert-Condition ($failBody.stockCompensated -eq $true) "Indicateur stockCompensated = true retourne"

$productAfterComp = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/products/$productId" -Method Get
Assert-Condition ($productAfterComp.stock -eq 8) "Compensation SAGA verifiee : stock restitue a 8 dans PostgreSQL !"

Write-Host "`n=== 6. Contrat SOAP WSDL via API Gateway (:8080/ws/payment.wsdl) ===" -ForegroundColor Cyan
$wsdlResponse = Invoke-WebRequest -Uri "$GatewayUrl/ws/payment.wsdl" -UseBasicParsing
Assert-Condition ($wsdlResponse.StatusCode -eq 200 -and $wsdlResponse.Content -match "processPaymentRequest") "WSDL Payment expose via Gateway (200 OK)"

Write-Host "`n=== 7. Streaming gRPC Server-Side (StreamOrderStatus) ===" -ForegroundColor Cyan
$grpcPayloadOk = '{"order_id": "' + $orderOk.id + '"}'
$grpcPayloadComp = '{"order_id": "' + $failBody.orderId + '"}'
if (Get-Command grpcurl -ErrorAction SilentlyContinue) {
    Write-Host "--- StreamOrderStatus (Commande CONFIRMED #$($orderOk.id)) ---"
    $outOk = ($grpcPayloadOk | grpcurl -plaintext -d '@' localhost:9090 order.v1.OrderGrpcService/StreamOrderStatus) | Out-String
    Write-Host $outOk
    Assert-Condition ($outOk -match "PENDING" -and $outOk -match "STOCK_RESERVED" -and $outOk -match "PAID" -and $outOk -match "CONFIRMED") "StreamOrderStatus nominal a diffuse les 4 transitions"

    Write-Host "--- StreamOrderStatus (Commande COMPENSATED #$($failBody.orderId)) ---"
    $outComp = ($grpcPayloadComp | grpcurl -plaintext -d '@' localhost:9090 order.v1.OrderGrpcService/StreamOrderStatus) | Out-String
    Write-Host $outComp
    Assert-Condition ($outComp -match "PAYMENT_FAILED" -and $outComp -match "COMPENSATED") "StreamOrderStatus compense a diffuse PAYMENT_FAILED -> COMPENSATED"
} else {
    Write-Host "[INFO] grpcurl local absent - execution via image Docker fullstorydev/grpcurl sur soa-network..." -ForegroundColor Yellow
    Write-Host "--- StreamOrderStatus (Commande CONFIRMED #$($orderOk.id)) ---"
    $outOk = ($grpcPayloadOk | docker run -i --rm --network soa-network fullstorydev/grpcurl -plaintext -d '@' order-service:9090 order.v1.OrderGrpcService/StreamOrderStatus) | Out-String
    Write-Host $outOk
    Assert-Condition ($outOk -match "PENDING" -and $outOk -match "STOCK_RESERVED" -and $outOk -match "PAID" -and $outOk -match "CONFIRMED") "StreamOrderStatus nominal a diffuse les 4 transitions"

    Write-Host "--- StreamOrderStatus (Commande COMPENSATED #$($failBody.orderId)) ---"
    $outComp = ($grpcPayloadComp | docker run -i --rm --network soa-network fullstorydev/grpcurl -plaintext -d '@' order-service:9090 order.v1.OrderGrpcService/StreamOrderStatus) | Out-String
    Write-Host $outComp
    Assert-Condition ($outComp -match "PAYMENT_FAILED" -and $outComp -match "COMPENSATED") "StreamOrderStatus compense a diffuse PAYMENT_FAILED -> COMPENSATED"
}

Write-Host "`nTOUS LES TESTS E2E SPRINT 2 VIA API GATEWAY ET GRPC SONT VERTS !" -ForegroundColor Green
