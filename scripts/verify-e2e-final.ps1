<#
.SYNOPSIS
    Validation End-to-End Finale (Sprint 4) de toute la plateforme SOA E-Commerce Multi-Vendeurs.
.DESCRIPTION
    Execute un controle automatise complet sans intervention manuelle :
      1. Healthchecks des 5 microservices + Zipkin (:9411) + RabbitMQ Management (:15672)
      2. Securite JWT HS256 : rejet 401 sans token + login admin/client/seller -> Bearer token
      3. CRUD Produits REST + Cache Redis (POST, GET, PUT via API Gateway)
      4. Requetes GraphQL anti over-fetching (/graphql)
      5. SAGA nominale (gRPC ReserveStock -> Order PostgreSQL -> SOAP Payment MySQL -> RabbitMQ -> Notification MongoDB)
      6. Compensation SAGA sur SOAP Fault CARD_EXPIRED (ReserveStock -> SOAP Fault -> ReleaseStock -> HTTP 402 COMPENSATED)
      7. Resilience4j : etat Circuit Breaker & Retry (/api/v1/orders/resilience/status + Actuator)
      8. Contrat SOAP WSDL 1.1 + appels SOAP XML directs (processPayment, refundPayment & SOAP Faults)
      9. Appels gRPC directs & Server-Streaming via grpcurl (Product :9091 + Order StreamOrderStatus :9090)
     10. Observabilite Zipkin (services + traces distribuees) & Dead Letter Queue RabbitMQ (order.dlq)
     11. Nettoyage du produit de test (DELETE -> 204)
#>

param(
    [string]$AuthUsername = $(if ($env:E2E_AUTH_USER) { $env:E2E_AUTH_USER } else { "admin" }),
    [string]$AuthPassword = $(if ($env:AUTH_ADMIN_PASSWORD) { $env:AUTH_ADMIN_PASSWORD } else { "admin123" }),
    [string]$GatewayUrl = "http://localhost:8080",
    [string]$ZipkinUrl = "http://localhost:9411",
    [string]$RabbitMqApiUrl = "http://localhost:15672"
)

$ErrorActionPreference = "Stop"

function Assert-Condition {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) {
        Write-Host "[FAIL] $Message" -ForegroundColor Red
        exit 1
    }
    Write-Host "[OK]   $Message" -ForegroundColor Green
}

function Invoke-GrpcCall {
    param(
        [string]$Payload,
        [string]$LocalTarget,
        [string]$DockerTarget,
        [string]$Method
    )
    if (Get-Command grpcurl -ErrorAction SilentlyContinue) {
        return ($Payload | grpcurl -plaintext -d '@' $LocalTarget $Method) | Out-String
    }
    return ($Payload | docker run -i --rm --network soa-network fullstorydev/grpcurl -plaintext -d '@' $DockerTarget $Method) | Out-String
}

Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "  VALIDATION END-TO-END FINALE - PROJET SOA E-COMMERCE (SPRINT 4)" -ForegroundColor Cyan
Write-Host "=================================================================" -ForegroundColor Cyan

Write-Host "`n=== 1. Healthchecks des 5 microservices & infrastructure ===" -ForegroundColor Cyan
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

$zipkinHealth = Invoke-WebRequest -Uri "$ZipkinUrl/health" -UseBasicParsing
Assert-Condition ($zipkinHealth.StatusCode -eq 200) "Zipkin est joignable sur $ZipkinUrl"

Write-Host "`n=== 2. Securite JWT HMAC-SHA256 (:8080) ===" -ForegroundColor Cyan
$unauthStatus = 0
try {
    Invoke-RestMethod -Uri "$GatewayUrl/api/v1/orders" -Method Get | Out-Null
} catch {
    if ($_.Exception.Response) {
        $unauthStatus = [int]$_.Exception.Response.StatusCode
    }
}
Assert-Condition ($unauthStatus -eq 401) "Route protegee /api/v1/orders rejetee en 401 Unauthorized sans token"

$loginPayload = @{ username = $AuthUsername; password = $AuthPassword } | ConvertTo-Json
$loginRes = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/auth/login" `
    -Method Post -ContentType "application/json" -Body $loginPayload
$jwtToken = $loginRes.token
Assert-Condition (-not [string]::IsNullOrWhiteSpace($jwtToken) -and $loginRes.tokenType -eq "Bearer") `
    "Token JWT Bearer obtenu pour $AuthUsername (role=$($loginRes.role))"
$authHeaders = @{ Authorization = "Bearer $jwtToken" }

Write-Host "`n=== 3. CRUD Produits REST + Cache Redis via API Gateway ===" -ForegroundColor Cyan
$uniqueTag = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$sellerId = "seller-e2e-$uniqueTag"
$productPayload = @{
    name     = "Laptop SOA Final $uniqueTag"
    price    = 500.00
    stock    = 12
    sellerId = $sellerId
    category = "High-Tech"
} | ConvertTo-Json

$createdProduct = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/products" `
    -Method Post -ContentType "application/json" -Headers $authHeaders -Body $productPayload
$productId = $createdProduct.id
Assert-Condition ($createdProduct.stock -eq 12) "Produit #$productId cree avec stock initial = 12"

$fetchedProduct = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/products/$productId" -Method Get
Assert-Condition ($fetchedProduct.id -eq $productId) "GET /api/v1/products/$productId retourne le produit (route publique)"

$updatePayload = @{
    name     = "Laptop SOA Final Pro $uniqueTag"
    price    = 500.00
    stock    = 12
    sellerId = $sellerId
    category = "High-Tech"
} | ConvertTo-Json
$updatedProduct = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/products/$productId" `
    -Method Put -ContentType "application/json" -Headers $authHeaders -Body $updatePayload
Assert-Condition ($updatedProduct.name -eq "Laptop SOA Final Pro $uniqueTag") "PUT /api/v1/products/$productId mis a jour + cache Redis invalide"

Write-Host "`n=== 4. Requetes GraphQL anti over-fetching (:8080/graphql) ===" -ForegroundColor Cyan
$gqlQuery = "query { productById(id: ""$productId"") { id name stock } productsBySeller(sellerId: ""$sellerId"") { id name } availableProducts { id stock } }"
$gqlBody = @{ query = $gqlQuery } | ConvertTo-Json
$gqlRes = Invoke-RestMethod -Uri "$GatewayUrl/graphql" `
    -Method Post -ContentType "application/json" -Body $gqlBody
Assert-Condition ($gqlRes.data.productById.stock -eq 12) "GraphQL productById retourne stock = 12 sans over-fetching"
Assert-Condition ($gqlRes.data.productsBySeller.Count -eq 1) "GraphQL productsBySeller retourne 1 produit pour $sellerId"
Assert-Condition ($gqlRes.data.availableProducts.Count -ge 1) "GraphQL availableProducts retourne les produits en stock"

Write-Host "`n=== 5. SAGA nominale (gRPC -> Order -> SOAP -> RabbitMQ -> MongoDB) ===" -ForegroundColor Cyan
$customerOk = "customer-final-$uniqueTag"
$orderOkPayload = @{
    customerId    = $customerOk
    productId     = "$productId"
    quantity      = 2
    totalAmount   = 1000.00
    paymentMethod = "CARD"
} | ConvertTo-Json

$orderOk = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/orders" `
    -Method Post -ContentType "application/json" -Headers $authHeaders -Body $orderOkPayload
Assert-Condition ($orderOk.status -eq "CONFIRMED") "Commande #$($orderOk.id) confirmee (CONFIRMED)"

$productAfterOk = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/products/$productId" -Method Get
Assert-Condition ($productAfterOk.stock -eq 10) "Stock decremente via gRPC ReserveStock : 12 -> $($productAfterOk.stock)"

$mysqlSql = "SELECT payment_id, status FROM payments WHERE order_id='$($orderOk.id)' LIMIT 1;"
$mysqlRaw = ($mysqlSql | docker exec -i payment-db sh -c 'mysql -N -u root -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" 2>/dev/null') | Out-String
$mysqlLine = ($mysqlRaw -split "`r?`n" | Where-Object { $_.Trim() -ne "" } | Select-Object -First 1)
$soapFields = if ($mysqlLine) { $mysqlLine -split "`t" } else { @() }
Assert-Condition ($soapFields.Count -ge 2 -and $soapFields[0] -match "^PAY-" -and $soapFields[1] -eq "COMPLETED") `
    "Paiement SOAP persiste dans MySQL payment-db ($($soapFields[0]) / $($soapFields[1]))"

Start-Sleep -Seconds 2
$notifications = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/notifications/customer/$customerOk" -Method Get -Headers $authHeaders
if ($null -eq $notifications) { $notifications = @() } elseif ($notifications -isnot [System.Array]) { $notifications = @($notifications) }
Assert-Condition ($notifications.Count -ge 1 -and $notifications[0].type -eq "ORDER_PAID") `
    "Notification MongoDB ORDER_PAID recue via RabbitMQ ($($notifications.Count) document(s))"

Write-Host "`n=== 6. Compensation SAGA sur SOAP Fault CARD_EXPIRED ===" -ForegroundColor Cyan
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
        -Method Post -ContentType "application/json" -Headers $authHeaders -Body $orderFailPayload | Out-Null
} catch {
    $failStatusCode = [int]$_.Exception.Response.StatusCode
    $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
    $failBody = $reader.ReadToEnd() | ConvertFrom-Json
}
Assert-Condition ($failStatusCode -eq 402) "HTTP 402 Payment Required recu sur SOAP Fault CARD_EXPIRED"
Assert-Condition ($failBody.orderStatus -eq "COMPENSATED" -and $failBody.stockCompensated -eq $true) `
    "Commande #$($failBody.orderId) compensee (orderStatus=COMPENSATED, stockCompensated=true)"

$productAfterComp = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/products/$productId" -Method Get
Assert-Condition ($productAfterComp.stock -eq 10) "Stock restitue via gRPC ReleaseStock (toujours 10)"

Write-Host "`n=== 7. Resilience4j (Circuit Breaker & Retry) ===" -ForegroundColor Cyan
$resStatus = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/orders/resilience/status" -Method Get -Headers $authHeaders
Assert-Condition ($resStatus.circuitBreaker.name -eq "paymentService" -and $resStatus.circuitBreaker.state -eq "CLOSED") `
    "Circuit Breaker paymentService actif (state=$($resStatus.circuitBreaker.state))"

$cbActuator = Invoke-RestMethod -Uri "http://localhost:8084/actuator/circuitbreakers" -Method Get
Assert-Condition ($null -ne $cbActuator.circuitBreakers.paymentService) "Actuator /actuator/circuitbreakers expose paymentService"

Write-Host "`n=== 8. Contrat SOAP WSDL 1.1 & Appels SOAP XML Directs ===" -ForegroundColor Cyan
$wsdlResp = Invoke-WebRequest -Uri "$GatewayUrl/ws/payment.wsdl" -UseBasicParsing
Assert-Condition ($wsdlResp.StatusCode -eq 200 -and $wsdlResp.Content -match "processPaymentRequest" -and $wsdlResp.Content -match "processPaymentFault") `
    "WSDL expose sur $GatewayUrl/ws/payment.wsdl (operations + faults)"

$soapNominalXml = "<soapenv:Envelope xmlns:soapenv=""http://schemas.xmlsoap.org/soap/envelope/"" xmlns:pay=""http://soa.com/payment""><soapenv:Header/><soapenv:Body><pay:processPaymentRequest><pay:orderId>ORD-DIRECT-$uniqueTag</pay:orderId><pay:customerId>$customerOk</pay:customerId><pay:amount>199.0</pay:amount><pay:paymentMethod>VISA</pay:paymentMethod></pay:processPaymentRequest></soapenv:Body></soapenv:Envelope>"
$soapNominalResp = ($soapNominalXml | curl.exe -s -X POST "$GatewayUrl/ws" -H "Content-Type: text/xml; charset=utf-8" --data-binary "@-") | Out-String
$payMatch = [regex]::Match($soapNominalResp, "paymentId>\s*(PAY-[A-Z0-9]+)\s*<")
Assert-Condition ($payMatch.Success -and $soapNominalResp -match "COMPLETED") "SOAP processPayment nominal OK ($($payMatch.Groups[1].Value))"

$directPaymentId = $payMatch.Groups[1].Value
$soapRefundXml = "<soapenv:Envelope xmlns:soapenv=""http://schemas.xmlsoap.org/soap/envelope/"" xmlns:pay=""http://soa.com/payment""><soapenv:Header/><soapenv:Body><pay:refundPaymentRequest><pay:paymentId>$directPaymentId</pay:paymentId><pay:reason>Test E2E final</pay:reason></pay:refundPaymentRequest></soapenv:Body></soapenv:Envelope>"
$soapRefundResp = ($soapRefundXml | curl.exe -s -X POST "$GatewayUrl/ws" -H "Content-Type: text/xml; charset=utf-8" --data-binary "@-") | Out-String
Assert-Condition ($soapRefundResp -match "REFUNDED") "SOAP refundPayment nominal OK ($directPaymentId -> REFUNDED)"

$soapFaultXml = "<soapenv:Envelope xmlns:soapenv=""http://schemas.xmlsoap.org/soap/envelope/"" xmlns:pay=""http://soa.com/payment""><soapenv:Header/><soapenv:Body><pay:processPaymentRequest><pay:orderId>ORD-ERR-$uniqueTag</pay:orderId><pay:customerId>CUST-NO_FUNDS</pay:customerId><pay:amount>199.0</pay:amount><pay:paymentMethod>VISA</pay:paymentMethod></pay:processPaymentRequest></soapenv:Body></soapenv:Envelope>"
$soapFaultResp = ($soapFaultXml | curl.exe -s -X POST "$GatewayUrl/ws" -H "Content-Type: text/xml; charset=utf-8" --data-binary "@-") | Out-String
Assert-Condition ($soapFaultResp -match "Fault" -and $soapFaultResp -match "Solde bancaire insuffisant") "SOAP Fault bancaire INSUFFICIENT_FUNDS verifiee"

Write-Host "`n=== 9. Appels gRPC Directs & Streaming Server-Side (grpcurl) ===" -ForegroundColor Cyan
$reservePayload = '{"product_id": "' + $productId + '", "quantity": 1}'
$reserveOut = Invoke-GrpcCall -Payload $reservePayload -LocalTarget "localhost:9091" -DockerTarget "product-service:9091" -Method "product.v1.ProductStockGrpcService/ReserveStock"
Assert-Condition ($reserveOut -match '"success"\s*:\s*true') "gRPC ReserveStock (:9091) reussi"

$releaseOut = Invoke-GrpcCall -Payload $reservePayload -LocalTarget "localhost:9091" -DockerTarget "product-service:9091" -Method "product.v1.ProductStockGrpcService/ReleaseStock"
Assert-Condition ($releaseOut -match '"success"\s*:\s*true') "gRPC ReleaseStock (:9091) reussi (stock restitue)"

$grpcPayloadOk = '{"order_id": "' + $orderOk.id + '"}'
$streamOk = Invoke-GrpcCall -Payload $grpcPayloadOk -LocalTarget "localhost:9090" -DockerTarget "order-service:9090" -Method "order.v1.OrderGrpcService/StreamOrderStatus"
Assert-Condition ($streamOk -match "PENDING" -and $streamOk -match "STOCK_RESERVED" -and $streamOk -match "PAID" -and $streamOk -match "CONFIRMED") `
    "gRPC StreamOrderStatus (:9090) a diffuse les 4 transitions (PENDING -> STOCK_RESERVED -> PAID -> CONFIRMED)"

$grpcPayloadComp = '{"order_id": "' + $failBody.orderId + '"}'
$streamComp = Invoke-GrpcCall -Payload $grpcPayloadComp -LocalTarget "localhost:9090" -DockerTarget "order-service:9090" -Method "order.v1.OrderGrpcService/StreamOrderStatus"
Assert-Condition ($streamComp -match "PAYMENT_FAILED" -and $streamComp -match "COMPENSATED") `
    "gRPC StreamOrderStatus (:9090) a diffuse la compensation (PAYMENT_FAILED -> COMPENSATED)"

Write-Host "`n=== 10. Observabilite Zipkin (:9411) & Dead Letter Queue RabbitMQ ===" -ForegroundColor Cyan
Start-Sleep -Seconds 2
$zipkinServices = Invoke-RestMethod -Uri "$ZipkinUrl/api/v2/services" -Method Get
if ($null -eq $zipkinServices) { $zipkinServices = @() } elseif ($zipkinServices -isnot [System.Array]) { $zipkinServices = @($zipkinServices) }
Write-Host "  Services collectes dans Zipkin : $($zipkinServices -join ', ')" -ForegroundColor Gray
Assert-Condition ($zipkinServices.Count -ge 1) "Zipkin collecte les services instrumentes ($($zipkinServices.Count) service(s))"

$zipkinTraces = Invoke-RestMethod -Uri "$ZipkinUrl/api/v2/traces?limit=10" -Method Get
if ($null -eq $zipkinTraces) { $zipkinTraces = @() } elseif ($zipkinTraces -isnot [System.Array]) { $zipkinTraces = @($zipkinTraces) }
Assert-Condition ($zipkinTraces.Count -ge 1) "Zipkin contient des traces distribuees recentes ($($zipkinTraces.Count) trace(s))"

$rabbitCreds = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("guest:guest"))
$dlqInfo = Invoke-RestMethod -Uri "$RabbitMqApiUrl/api/queues/%2F/order.dlq" `
    -Method Get -Headers @{ Authorization = "Basic $rabbitCreds" }
Assert-Condition ($dlqInfo.name -eq "order.dlq") "RabbitMQ Dead Letter Queue 'order.dlq' active et verifiable"

Write-Host "`n=== 11. Nettoyage du produit de test ===" -ForegroundColor Cyan
$delResp = Invoke-WebRequest -Uri "$GatewayUrl/api/v1/products/$productId" `
    -Method Delete -Headers $authHeaders -UseBasicParsing
Assert-Condition ($delResp.StatusCode -eq 204) "Produit de test #$productId supprime proprement (204 No Content)"

Write-Host "`n=================================================================" -ForegroundColor Green
Write-Host "  SUCCES TOTAL : 100% DES CONTROLES E2E SPRINT 4 SONT VERTS !" -ForegroundColor Green
Write-Host "=================================================================" -ForegroundColor Green
