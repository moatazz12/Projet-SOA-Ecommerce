#!/usr/bin/env pwsh

[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

Write-Host 'Arrêt simulé de payment-service...'
docker stop payment-service

Write-Host ''
Write-Host 'Panne simulée. Vérifier ensuite :'
Write-Host '  - les commandes POST /api/v1/orders retournent 202 avec PENDING_PAYMENT_RETRY ;'
Write-Host '  - http://localhost:8084/actuator/health expose paymentService ;'
Write-Host '  - le circuit évolue de CLOSED à OPEN puis HALF_OPEN après 10 secondes.'
