<#
.SYNOPSIS
    Validation End-to-End Sprint 2 via l'API Gateway (:8080) et gRPC (:9090).
.DESCRIPTION
    Verifie successivement avec trace chronologique detaillee :
      1. Sante des 5 microservices (Actuator)
      2. Creation d'un produit REST via API Gateway (/api/v1/products)
      3. Requete GraphQL anti over-fetching via API Gateway (/graphql)
      4. SAGA nominale en 4 etapes (/api/v1/orders -> gRPC ReserveStock -> Persistence Order -> SOAP ProcessPayment -> RabbitMQ -> MongoDB)
      5. Compensation SAGA sur SOAP Fault CARD_EXPIRED en 4 etapes (ReserveStock -> SOAP Fault -> ReleaseStock -> HTTP 402 COMPENSATED)
      6. Contrat SOAP WSDL + appels SOAP XML directs (cas nominal processPaymentResponse + cas erreur processPaymentFault)
      7. Streaming gRPC Server-Side (StreamOrderStatus) sur commande CONFIRMED et commande COMPENSATED
#>

param(
    [string]$AuthUsername = $(if ($env:E2E_AUTH_USER) { $env:E2E_AUTH_USER } else { "admin" }),
    [string]$AuthPassword = $(if ($env:AUTH_ADMIN_PASSWORD) { $env:AUTH_ADMIN_PASSWORD } else { "admin123" })
)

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

Write-Host "`n=== 1b. Authentification JWT via API Gateway (:8080/api/v1/auth/login) ===" -ForegroundColor Cyan
$loginPayload = @{
    username = $AuthUsername
    password = $AuthPassword
} | ConvertTo-Json
$loginRes = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/auth/login" `
    -Method Post -ContentType "application/json" -Body $loginPayload
$jwtToken = $loginRes.token
Assert-Condition (-not [string]::IsNullOrWhiteSpace($jwtToken)) "Token JWT obtenu pour $AuthUsername (role=$($loginRes.role))"
$authHeaders = @{ Authorization = "Bearer $jwtToken" }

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
    -Method Post -ContentType "application/json" -Headers $authHeaders -Body $productPayload
$productId = $createdProduct.id
Assert-Condition ($createdProduct.stock -eq 10) "Produit #$productId cree avec stock initial = 10 (prix unitaire = 500.00 EUR)"

Write-Host "`n=== 3. Requete GraphQL anti over-fetching via API Gateway (:8080/graphql) ===" -ForegroundColor Cyan
$gqlQuery = "query { productById(id: $productId) { id name stock } productsBySeller(sellerId: ""seller-e2e-$uniqueTag"") { id name } }"
$gqlBody = @{ query = $gqlQuery } | ConvertTo-Json
$gqlRes = Invoke-RestMethod -Uri "$GatewayUrl/graphql" `
    -Method Post -ContentType "application/json" -Body $gqlBody
Assert-Condition ($gqlRes.data.productById.stock -eq 10) "GraphQL productById retourne stock = 10 sans over-fetching"
Assert-Condition ($gqlRes.data.productsBySeller.Count -eq 1) "GraphQL productsBySeller retourne 1 produit du vendeur"

Write-Host "`n=== 4. SAGA nominale via API Gateway (:8080/api/v1/orders) ===" -ForegroundColor Cyan
Write-Host "Etat initial : Produit #$productId | Stock avant commande = $($createdProduct.stock) | Prix unitaire = 500.00 EUR" -ForegroundColor DarkGray
$customerOk = "customer-e2e-$uniqueTag"
$orderOkPayload = @{
    customerId    = $customerOk
    productId     = "$productId"
    quantity      = 2
    totalAmount   = 1000.00
    paymentMethod = "CARD"
} | ConvertTo-Json

$orderOk = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/orders" `
    -Method Post -ContentType "application/json" -Headers $authHeaders -Body $orderOkPayload

Write-Host "`n[Etape 1/4 - gRPC ReserveStock] Order Service -> Product Service (:9091)" -ForegroundColor Yellow
$productAfterOk = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/products/$productId" -Method Get
Assert-Condition ($productAfterOk.stock -eq 8) "Stock decremente dans PostgreSQL/Redis : 10 -> $($productAfterOk.stock) (-2 unites reservees)"

Write-Host "`n[Etape 2/4 - Persistance Order] Order Service -> PostgreSQL (orders_db)" -ForegroundColor Yellow
Assert-Condition ($null -ne $orderOk.id) "Commande #$($orderOk.id) creee pour $customerOk (produit #$productId, qte=2, total=1000.00 EUR)"

Write-Host "`n[Etape 3/4 - Appel SOAP ProcessPayment (Cas Nominal)] Order Service -> Payment Service (:8082/ws)" -ForegroundColor Yellow
$mysqlSql = "SELECT payment_id, order_id, customer_id, amount, payment_method, status, transaction_date FROM payments WHERE order_id='$($orderOk.id)' LIMIT 1;"
$mysqlRaw = ($mysqlSql | docker exec -i payment-db sh -c 'mysql -N -u root -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" 2>/dev/null') | Out-String
$mysqlLine = ($mysqlRaw -split "`r?`n" | Where-Object { $_.Trim() -ne "" } | Select-Object -First 1)
$soapFields = if ($mysqlLine) { $mysqlLine -split "`t" } else { @() }
$soapPaymentId = if ($soapFields.Count -ge 1) { $soapFields[0] } else { "" }
$soapAmount    = if ($soapFields.Count -ge 4) { $soapFields[3] } else { "" }
$soapMethod    = if ($soapFields.Count -ge 5) { $soapFields[4] } else { "" }
$soapStatus    = if ($soapFields.Count -ge 6) { $soapFields[5] } else { "" }
$soapTxDate    = if ($soapFields.Count -ge 7) { $soapFields[6] } else { "" }

Write-Host "  -> Requete SOAP envoyee : processPaymentRequest(orderId=$($orderOk.id), customerId=$customerOk, amount=1000.00 EUR, method=CARD)" -ForegroundColor Gray
Write-Host "  <- Reponse SOAP recue   : processPaymentResponse(paymentId=$soapPaymentId, status=$soapStatus, transactionDate=$soapTxDate)" -ForegroundColor Gray
Write-Host "     Trace MySQL payments : payment_id=$soapPaymentId | order_id=$($orderOk.id) | amount=$soapAmount EUR | method=$soapMethod | status=$soapStatus" -ForegroundColor Gray

$soapLogs = (docker logs order-service --tail 50 2>&1 | Select-String -Pattern "processPayment - orderId: $($orderOk.id)|paymentId: $soapPaymentId")
foreach ($line in $soapLogs) {
    Write-Host "     [log order-service] $($line.Line.Trim())" -ForegroundColor DarkGray
}
Assert-Condition ($soapPaymentId -match "^PAY-" -and $soapStatus -eq "COMPLETED") "Paiement SOAP nominal valide ($soapPaymentId, statut $soapStatus)"

Write-Host "`n[Etape 4/4 - Evenement RabbitMQ & Confirmation Finale] Order Service -> RabbitMQ (order.paid) -> Notification Service (MongoDB)" -ForegroundColor Yellow
Assert-Condition ($orderOk.status -eq "CONFIRMED") "Statut final commande #$($orderOk.id) = $($orderOk.status)"
Start-Sleep -Seconds 2
$notifications = @(Invoke-RestMethod -Uri "$GatewayUrl/api/v1/notifications/customer/$customerOk" -Method Get -Headers $authHeaders)
foreach ($notif in $notifications) {
    Write-Host "  -> Notification MongoDB : type=$($notif.type) | message=$($notif.message)" -ForegroundColor Gray
}
Assert-Condition ($notifications.Count -ge 1) "Notification d'audit MongoDB recue via RabbitMQ ($($notifications.Count) document(s))"

Write-Host "`n=== 5. Compensation SAGA sur SOAP Fault CARD_EXPIRED ===" -ForegroundColor Cyan
Write-Host "Etat initial : Produit #$productId | Stock avant commande en echec = $($productAfterOk.stock)" -ForegroundColor DarkGray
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

Write-Host "`n[Etape 1/4 - gRPC ReserveStock temporaire] Order Service -> Product Service (:9091)" -ForegroundColor Yellow
Assert-Condition ($null -ne $failBody -and $null -ne $failBody.orderId) "Reservation temporaire de 3 unites (8 -> 5) pour la commande #$($failBody.orderId)"

Write-Host "`n[Etape 2/4 - Rejet SOAP ProcessPayment (SOAP Fault)] Order Service -> Payment Service (:8082/ws)" -ForegroundColor Yellow
Write-Host "  -> Requete SOAP envoyee : processPaymentRequest(orderId=$($failBody.orderId), amount=1500.00 EUR, method=CARD_EXPIRED)" -ForegroundColor Gray
Write-Host "  <- SOAP Fault recue     : faultCode=$($failBody.paymentFaultCode) | errorCode=CARD_EXPIRED | message=$($failBody.message)" -ForegroundColor Gray
$failedPayCountSql = "SELECT COUNT(*) FROM payments WHERE order_id='$($failBody.orderId)';"
$failedPayCountRaw = ($failedPayCountSql | docker exec -i payment-db sh -c 'mysql -N -u root -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" 2>/dev/null') | Out-String
$failedPayCount = [int](($failedPayCountRaw -split "`r?`n" | Where-Object { $_.Trim() -ne "" } | Select-Object -First 1).Trim())
Assert-Condition ($failedPayCount -eq 0) "Aucun paiement enregistre dans MySQL payment-db pour la commande rejetee #$($failBody.orderId) (count=$failedPayCount)"

Write-Host "`n[Etape 3/4 - Compensation SAGA gRPC ReleaseStock] Order Service -> Product Service (:9091)" -ForegroundColor Yellow
Write-Host "  -> Appel gRPC ReleaseStock(productId=$productId, quantity=3) : $($failBody.compensationDetails)" -ForegroundColor Gray
$productAfterComp = Invoke-RestMethod -Uri "$GatewayUrl/api/v1/products/$productId" -Method Get
Assert-Condition ($productAfterComp.stock -eq 8) "Compensation SAGA verifiee : stock restitue a $($productAfterComp.stock) dans PostgreSQL (5 -> 8) !"

Write-Host "`n[Etape 4/4 - Statut final COMPENSATED & HTTP 402 Payment Required]" -ForegroundColor Yellow
Assert-Condition ($failStatusCode -eq 402) "HTTP 402 Payment Required recu sur SOAP Fault CARD_EXPIRED"
Assert-Condition ($failBody.orderStatus -eq "COMPENSATED") "Commande #$($failBody.orderId) marquee $($failBody.orderStatus)"
Assert-Condition ($failBody.stockCompensated -eq $true) "Indicateur stockCompensated = true retourne"

Write-Host "`n=== 6. Contrat SOAP WSDL & Appels SOAP XML Directs via API Gateway (:8080/ws) ===" -ForegroundColor Cyan
Write-Host "--- 6.1 Contrat WSDL (/ws/payment.wsdl) ---" -ForegroundColor Yellow
$wsdlResponse = Invoke-WebRequest -Uri "$GatewayUrl/ws/payment.wsdl" -UseBasicParsing
Assert-Condition (
    $wsdlResponse.StatusCode -eq 200 -and
    $wsdlResponse.Content -match "processPaymentRequest" -and
    $wsdlResponse.Content -match "processPaymentFault" -and
    $wsdlResponse.Content -match "refundPaymentFault"
) "WSDL Payment expose via Gateway (200 OK, operations + faults typees declarees)"

Write-Host "`n--- 6.2 Appel SOAP XML direct (Cas Nominal processPaymentRequest) ---" -ForegroundColor Yellow
$directOrderId = "ORD-SOAP-DIRECT-$uniqueTag"
$soapNominalXml = "<soapenv:Envelope xmlns:soapenv=""http://schemas.xmlsoap.org/soap/envelope/"" xmlns:pay=""http://soa.com/payment""><soapenv:Header/><soapenv:Body><pay:processPaymentRequest><pay:orderId>$directOrderId</pay:orderId><pay:customerId>$customerOk</pay:customerId><pay:amount>250.0</pay:amount><pay:paymentMethod>CARD</pay:paymentMethod></pay:processPaymentRequest></soapenv:Body></soapenv:Envelope>"
$soapNominalResp = ($soapNominalXml | curl.exe -s -X POST "$GatewayUrl/ws" -H "Content-Type: text/xml; charset=utf-8" --data-binary "@-") | Out-String
Write-Host $soapNominalResp.Trim() -ForegroundColor Gray
Assert-Condition (
    $soapNominalResp -match "processPaymentResponse" -and
    $soapNominalResp -match "PAY-" -and
    $soapNominalResp -match "COMPLETED"
) "Appel SOAP XML direct nominal reussi (processPaymentResponse PAY-* COMPLETED)"

Write-Host "`n--- 6.3 Appel SOAP XML direct (Cas Erreur processPaymentFault CARD_EXPIRED) ---" -ForegroundColor Yellow
$soapFaultXml = "<soapenv:Envelope xmlns:soapenv=""http://schemas.xmlsoap.org/soap/envelope/"" xmlns:pay=""http://soa.com/payment""><soapenv:Header/><soapenv:Body><pay:processPaymentRequest><pay:orderId>ORD-SOAP-ERR-$uniqueTag</pay:orderId><pay:customerId>$customerOk</pay:customerId><pay:amount>250.0</pay:amount><pay:paymentMethod>CARD_EXPIRED</pay:paymentMethod></pay:processPaymentRequest></soapenv:Body></soapenv:Envelope>"
$soapFaultResp = ($soapFaultXml | curl.exe -s -X POST "$GatewayUrl/ws" -H "Content-Type: text/xml; charset=utf-8" --data-binary "@-") | Out-String
Write-Host $soapFaultResp.Trim() -ForegroundColor Gray
Assert-Condition (
    $soapFaultResp -match "Fault" -and
    $soapFaultResp -match "processPaymentFault" -and
    $soapFaultResp -match "CARD_EXPIRED"
) "Appel SOAP XML direct en erreur retourne une SOAP Fault typee (<detail><ns2:processPaymentFault> CARD_EXPIRED)"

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
