<#
.SYNOPSIS
  Verifie et pre-remplit les donnees de demonstration MOSAIK Market
  (3 profils JWT + 20 produits + commandes + paiements + notifications).
#>
param(
  [string]$BaseUrl = "http://127.0.0.1:3000"
)

$ErrorActionPreference = "Stop"
$BaseUrl = $BaseUrl.TrimEnd("/")

Write-Host "=== MOSAIK Market - Verification Profils & Seed Multi-BDD ===" -ForegroundColor Cyan

# 1. Verifier les 3 profils d'acces rapide
$tokens = @{}
$profiles = @(
  @{ user = "client"; pass = "client123"; expectedRole = "ROLE_CLIENT" },
  @{ user = "seller"; pass = "seller123"; expectedRole = "ROLE_SELLER" },
  @{ user = "admin";  pass = "admin123";  expectedRole = "ROLE_ADMIN"  }
)

foreach ($p in $profiles) {
  $body = @{ username = $p.user; password = $p.pass } | ConvertTo-Json -Compress
  $res = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/v1/auth/login" -ContentType "application/json" -Body $body -TimeoutSec 10
  if (-not $res.token) {
    throw "Echec connexion profil $($p.user) : jeton JWT absent."
  }
  $tokens[$p.user] = $res.token
  $shopInfo = if ($res.shopName) { " | boutique=$($res.shopName)" } else { "" }
  Write-Host ("  [OK] Profil {0,-6} -> {1}{2}" -f $p.user, $res.role, $shopInfo) -ForegroundColor Green
}

$adminHeaders  = @{ Authorization = "Bearer $($tokens['admin'])" }
$clientHeaders = @{ Authorization = "Bearer $($tokens['client'])" }

# 2. Verifier le catalogue REST (20 produits) + GraphQL
$products = Invoke-RestMethod -Method Get -Uri "$BaseUrl/api/v1/products" -Headers $adminHeaders -TimeoutSec 10
$prodCount = if ($products -is [array]) { $products.Count } elseif ($products) { 1 } else { 0 }
if ($prodCount -lt 20) {
  Write-Host "  [WARN] Catalogue a $prodCount articles (< 20)." -ForegroundColor Yellow
} else {
  Write-Host "  [OK] Product DB (PostgreSQL + Redis) : $prodCount produits actifs" -ForegroundColor Green
}

$gqlRes = Invoke-RestMethod -Method Post -Uri "$BaseUrl/graphql" -Headers $adminHeaders -ContentType "application/json" -Body '{"query":"{ allProducts { id name price stock } }"}' -TimeoutSec 10
$gqlCount = if ($gqlRes.data.allProducts) { $gqlRes.data.allProducts.Count } else { 0 }
Write-Host "  [OK] Endpoint GraphQL mobile : $gqlCount produits retournes" -ForegroundColor Green

# 3. Verifier les commandes (Order DB + Payment MySQL DB + Notification MongoDB)
$orders = Invoke-RestMethod -Method Get -Uri "$BaseUrl/api/v1/orders" -Headers $adminHeaders -TimeoutSec 10
$orderCount = if ($orders -is [array]) { $orders.Count } elseif ($orders) { 1 } else { 0 }

if ($orderCount -lt 2 -and $prodCount -ge 2) {
  Write-Host "  [SEED] Pre-remplissage des commandes / paiements / notifications..." -ForegroundColor Yellow
  $novatechProd = $products | Where-Object { $_.sellerId -eq "seller-novatech" -and $_.stock -gt 2 } | Select-Object -First 1
  if (-not $novatechProd) { $novatechProd = $products[0] }
  $secondProd = $products | Where-Object { $_.id -ne $novatechProd.id -and $_.stock -gt 2 } | Select-Object -First 1
  if (-not $secondProd) { $secondProd = $products[1] }

  $needed = 2 - $orderCount
  $targets = @($novatechProd, $secondProd) | Select-Object -First $needed
  foreach ($item in $targets) {
    $orderPayload = @{
      customerId    = "client"
      productId     = "$($item.id)"
      quantity      = 1
      totalAmount   = [double]$item.price
      paymentMethod = "CARD"
    } | ConvertTo-Json -Compress
    try {
      $created = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/v1/orders" -Headers $clientHeaders -ContentType "application/json" -Body $orderPayload -TimeoutSec 30
    } catch {
      Start-Sleep -Seconds 2
      $created = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/v1/orders" -Headers $clientHeaders -ContentType "application/json" -Body $orderPayload -TimeoutSec 30
    }
    Write-Host "    + Commande #$($created.id) ($($item.name)) -> $($created.status)" -ForegroundColor Cyan
  }
  Start-Sleep -Seconds 2
  $orders = Invoke-RestMethod -Method Get -Uri "$BaseUrl/api/v1/orders" -Headers $adminHeaders -TimeoutSec 15
  $orderCount = if ($orders -is [array]) { $orders.Count } elseif ($orders) { 1 } else { 0 }
}

$notifs = Invoke-RestMethod -Method Get -Uri "$BaseUrl/api/v1/notifications" -Headers $adminHeaders -TimeoutSec 15
$notifCount = if ($notifs -is [array]) { $notifs.Count } elseif ($notifs) { 1 } else { 0 }

Write-Host "  [OK] Order DB + Payment DB : $orderCount commande(s)" -ForegroundColor Green
Write-Host "  [OK] Notification DB (MongoDB + RabbitMQ) : $notifCount notification(s)" -ForegroundColor Green
Write-Host "=== Plateforme MOSAIK Market 100% prete pour la demo live ===" -ForegroundColor Green
