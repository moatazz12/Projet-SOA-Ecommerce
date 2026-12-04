# 🛒 Plateforme E-Commerce Multi-Vendeurs — Projet SOA 2026

> Architecture Microservices Polyglotte avec **REST**, **GraphQL**, **gRPC**, **SOAP 1.1**, **AMQP (RabbitMQ + DLQ)**, **JWT HS256**, **Resilience4j** et **Zipkin** | Java 17 | Spring Boot 3.3.x

## Description du Projet

Ce dépôt implémente une **plateforme e-commerce multi-vendeurs distribuée**, conçue dans le cadre du module **Architecture Orientée Services (SOA) 2026** encadré par **Mme Ghada**.

Elle combine cinq styles d'intégration complémentaires derrière une passerelle réactive **Spring Cloud Gateway** sécurisée par **JWT stateless (HMAC-SHA256)**, quatre bases de données isolées (*Database-per-Service*), un cache distribué **Redis**, une orchestration **SAGA avec compensation automatique**, une tolérance aux pannes **Resilience4j** (Retry + Circuit Breaker + Fallback), une messagerie **RabbitMQ avec Dead Letter Queue (`order.dlq`)** et un traçage distribué **Zipkin (W3C TraceContext)**.

---

## Architecture des Microservices

```text
                    ┌──────────────────────────────────────────┐
                    │   Front-End React / PWA (Port 3000)      │
                    │   MOSAIK Market + Postman / curl / grpcurl│
                    └─────────────────────┬────────────────────┘
                                          │ HTTP / REST / GraphQL / SOAP
                                          ▼
          ┌──────────────────────────────────────────────────────────────┐
          │                  API Gateway (Port 8080)                     │
          │    Spring Cloud Gateway (WebFlux) + Filtre JWT HS256         │
          │  • POST /api/v1/auth/login (admin / client / seller)         │
          │  • Propagation headers X-Auth-User & X-Auth-Role             │
          └──────┬───────────────────────┬──────────────────────┬────────┘
                 │ REST / GraphQL        │ REST / Orders        │ SOAP 1.1 (XML)
                 ▼                       ▼                      ▼
   ┌────────────────────────┐   ┌────────────────────────┐   ┌────────────────────────┐
   │    Product Service     │◀──│     Order Service      │──▶│    Payment Service     │
   │  REST/GraphQL : 8081   │gRPC│  REST : 8084           │SOAP│  SOAP / WSDL : 8082    │
   │  gRPC         : 9091   │ 1  │  gRPC : 9090 (Stream)  │ 2  │  @SoapFault + <detail> │
   │  PostgreSQL + Redis    │   │  SAGA + Resilience4j   │   │  MySQL (payments_db)   │
   │  (products_db : 5432)  │   │  PostgreSQL (5433)     │   │  (Port 3306)           │
   └───────────┬────────────┘   └───────────┬────────────┘   └───────────┬────────────┘
               │                            │ AMQP (order.exchange       │
               │                            │  routing key: order.paid)  │
               │                            ▼                            │
               │                  ┌───────────────────┐                  │
               │                  │  RabbitMQ (5672)  │                  │
               │                  │  UI : 15672       │                  │
               │                  │  • notification.  │                  │
               │                  │    order.queue    │                  │
               │                  │  • order.dlq (DLQ)│                  │
               │                  └─────────┬─────────┘                  │
               │                            ▼                            │
               │                  ┌───────────────────┐                  │
               │                  │Notification Svc   │                  │
               │                  │  REST : 8083      │                  │
               │                  │  MongoDB (27017)  │                  │
               │                  └─────────┬─────────┘                  │
               │                            │                            │
               └────────────────────────────┼────────────────────────────┘
                                            ▼ Traçage distribué W3C (Micrometer Brave)
                                  ┌───────────────────┐
                                  │   Zipkin (9411)   │
                                  │  UI : :9411/zipkin│
                                  └───────────────────┘
```

### Synthèse des Ports, URLs & Composants

| Composant | Protocole / Rôle | Port | URL / Endpoint Principal | Stockage / Infra |
|---|---|---:|---|---|
| **Front-End React (MOSAIK Market)** | UI Web + **PWA Mobile** (Nginx) | `3000` | `http://localhost:3000` (`FRONTEND_PORT`) | — |
| **API Gateway** | Spring Cloud Gateway + **JWT HS256** | `8080` | `http://localhost:8080` (`/api/v1/auth/login`) | — |
| **Product Service (HTTP)** | REST OpenAPI + **GraphQL** | `8081` | `/api/v1/products`, `/swagger-ui.html`, `/graphql`, `/graphiql` | PostgreSQL (`5432`) + Redis (`6379`) |
| **Product Service (gRPC)** | Stock interne (`ReserveStock`/`ReleaseStock`) | `9091` | `localhost:9091` (`product.v1.ProductStockGrpcService`) | PostgreSQL (`products_db`) |
| **Order Service (HTTP)** | Orchestrateur **SAGA** + **Resilience4j** | `8084` | `/api/v1/orders`, `/api/v1/orders/resilience/status` | PostgreSQL (`5433`, `orders_db`) |
| **Order Service (gRPC)** | RPC Unaire + **Server-Streaming** | `9090` | `localhost:9090` (`order.v1.OrderGrpcService`) | PostgreSQL (`orders_db`) |
| **Payment Service** | **SOAP 1.1** Contract-First + **SOAP Faults** | `8082` | `http://localhost:8080/ws`, `/ws/payment.wsdl` | MySQL (`3306`, `payments_db`) |
| **Notification Service** | Consumer **RabbitMQ** + REST Audit | `8083` | `http://localhost:8080/api/v1/notifications` | MongoDB (`27017`, `notifications_db`) |
| **RabbitMQ** | Broker AMQP + Management + **DLQ** | `5672` / `15672` | `http://localhost:15672` (`guest` / `guest`, `order.dlq`) | Queue + DLQ |
| **Zipkin** | Traçage distribué W3C (Micrometer Brave) | `9411` | `http://localhost:9411` | Mémoire |
| **Redis** | Cache distribué Cache-Aside (`products`) | `6379` | `localhost:6379` | Volume `soa-redis-data` |

### Patterns d'Architecture Distribuée Implémentés

1. **Sécurité JWT Stateless sur la Gateway (`:8080`)** : Signature HMAC-SHA256 (`HS256`), routes publiques (`GET /api/v1/products/**`, `/api/v1/auth/**`, `/ws/*.wsdl`, `/graphiql/**`, `/actuator/**`), routes protégées (`/api/v1/orders/**`, `/api/v1/notifications/**`, écriture `/api/v1/products/**`) avec propagation `X-Auth-User` et `X-Auth-Role`.
2. **Pattern SAGA avec Compensation** : `Order` ➔ gRPC `ReserveStock` (`Product :9091`, deadline stricte 3s) ➔ SOAP `processPayment` (`Payment :8082`) ➔ RabbitMQ `order.paid` ➔ `Notification` (MongoDB). Si `payment-service` retourne une SOAP Fault (`CARD_EXPIRED`, `INSUFFICIENT_FUNDS`, etc.), `order-service` déclenche automatiquement gRPC `ReleaseStock` et renvoie `HTTP 402` (`orderStatus: COMPENSATED`, `stockCompensated: true`).
3. **Tolérance aux Pannes (Resilience4j)** : Retry exponentiel + Circuit Breaker (`paymentService`) + Fallback gracieux `HTTP 202 Accepted` (`PENDING_PAYMENT_RETRY`) en cas de panne de `payment-service`, observable en direct via `GET /api/v1/orders/resilience/status` et `scripts/simulate-outage.ps1`.
4. **GraphQL + Cache Distribué Redis** : Requêtage ciblé sans over-fetching sur `/graphql` et console `/graphiql`, combiné à `@Cacheable` / `@CacheEvict` sur Redis.
5. **Event-Driven Architecture & Dead Letter Queue** : Après 3 retries sur message invalide, RabbitMQ route automatiquement le message en anomalie vers `order.dlq`.
6. **Observabilité & Cloud Native** : Propagation du `traceId` W3C vers Zipkin (`:9411`) et manifestes Kubernetes prêts dans `k8s/`.

---

## Prérequis & Démarrage Autonome (Pas à Pas)

### 1. Prérequis
- **Docker Desktop** & **Docker Compose v2**
- **Java 17 (JDK)** & **Maven 3.9+**
- **Postman** *(ou Node.js/Newman)* pour le kit de tests automatisés
- `curl` et *(optionnel)* `grpcurl` *(fallback Docker automatique fourni si `grpcurl` n'est pas installé)*

### 2. Lancer toute la plateforme

#### Sous Windows (PowerShell)
```powershell
# 1. Copier le fichier d'environnement (contient JWT_SECRET >= 32 caracteres)
Copy-Item .env.example .env

# 2. Compiler et executer tous les tests unitaires des 5 microservices (6 modules)
mvn clean verify --batch-mode

# 3. Construire et demarrer les 13 conteneurs (Front-End + 5 services + 4 BDD + RabbitMQ + Redis + Zipkin)
docker compose up -d --build

# 4. Verifier que tous les conteneurs sont Up / healthy
docker compose ps
```

#### Sous Linux / macOS (Bash)
```bash
cp .env.example .env
mvn clean verify --batch-mode
docker compose up -d --build
docker compose ps
```

> **Sécurité** : Remplacez `JWT_SECRET` dans `.env` par une clé secrète d'au moins 32 octets en production. Pour arrêter proprement toute la stack : `docker compose down` *(ajoutez `-v` pour réinitialiser les volumes de bases de données)*.

---

## Kit de Tests Automatisés (Postman & Scripts E2E)

### 1. Collection Postman Automatisée (0 intervention manuelle)

Importez **[postman/SOA-E-Commerce.postman_collection.json](postman/SOA-E-Commerce.postman_collection.json)** dans Postman :

- **Variables dynamiques intégrées** : `baseUrl` (`http://localhost:8080`), `jwt_token`, `productId`, `orderId`, `sellerId`, `customerId`, `paymentId`, `productUrl`, `orderUrl`, `paymentUrl`, `notificationUrl`, `zipkinUrl`.
- **Pré-requête automatique JWT** : Si `{{jwt_token}}` est vide, la collection exécute automatiquement `POST /api/v1/auth/login` et injecte le token Bearer avant toute route protégée.
- **8 dossiers / 40 requêtes avec assertions `pm.test`** (statuts HTTP, payloads JSON/XML, temps de réponse) :
  1. Healthchecks des 5 microservices
  2. Authentification JWT (`admin`, `client`, `seller`, identifiants invalides `401`, route protégée sans token `401`)
  3. CRUD Produits REST + Redis (`POST 201`, `GET 200`, `GET /{id}`, `GET /category`, `PUT 200`)
  4. Requêtes GraphQL (`/graphql` : `productById`, `productsBySeller`, `availableProducts`)
  5. SAGA Nominale (`CARD` ➔ `201 CONFIRMED` + vérification stock `20 -> 18`), Compensation SAGA (`CARD_EXPIRED` ➔ `402 COMPENSATED` + restitution stock `18`), Resilience4j (`/resilience/status`, `/actuator/circuitbreakers`, Fallback-ready)
  6. SOAP 1.1 (`/ws/payment.wsdl`, `processPayment`, `refundPayment` + les 5 SOAP Faults bancaires)
  7. Notifications MongoDB (`/api/v1/notifications/customer/{{customerId}}`) & Observabilité Zipkin (`:9411`)
  8. Nettoyage (`DELETE /api/v1/products/{{productId}}` ➔ `204` + contrôle `404`)

#### Exécution via Postman Collection Runner
1. Dans Postman : **Import** ➔ sélectionnez `postman/SOA-E-Commerce.postman_collection.json`.
2. Cliquez sur les **3 points (`...`)** de la collection ➔ **Run collection** ➔ **Run**.
3. Toutes les assertions passent automatiquement à **100 % au vert** sans aucune saisie manuelle.

#### Exécution en ligne de commande (Newman)
```bash
npx newman run postman/SOA-E-Commerce.postman_collection.json
```

### 2. Scripts PowerShell de Validation Complète

```powershell
# Validation E2E complete Sprint 4 (Health, JWT 401/200, CRUD, GraphQL, SAGA, Compensation,
# Resilience4j, SOAP WSDL & Faults, gRPC grpcurl + StreamOrderStatus, Zipkin, RabbitMQ DLQ)
./scripts/verify-e2e-final.ps1

# Demonstration live de panne payment-service et cycle Resilience4j (CLOSED -> OPEN -> HALF_OPEN -> CLOSED)
./scripts/simulate-outage.ps1

# Script de validation historique Sprint 2
./scripts/verify-e2e-sprint2.ps1
```

---

## 💻 Exemples `curl` & `grpcurl` Prêts à l'Emploi

### 1. Authentification JWT (`admin/admin123`, `client/client123`, `seller/seller123`)

```bash
# Obtenir un token JWT Bearer
JWT_TOKEN=$(curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')

# Verifier qu'une route protegee sans token renvoie 401 Unauthorized
curl -i http://localhost:8080/api/v1/orders
```

### 2. Product Service (REST + GraphQL)

```bash
# Creer un produit (protege par JWT -> 201 Created)
curl -i -X POST http://localhost:8080/api/v1/products \
  -H "Authorization: Bearer $JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Laptop SOA","price":999.90,"stock":20,"sellerId":"seller-1","category":"High-Tech"}'

# Consulter le catalogue (route publique GET -> 200 OK)
curl -s http://localhost:8080/api/v1/products

# Requete GraphQL anti over-fetching (Console UI : http://localhost:8080/graphiql)
curl -s -X POST http://localhost:8080/graphql \
  -H "Content-Type: application/json" \
  -d '{"query":"{ availableProducts { id name price stock sellerId category } }"}'
```

### 3. Order Service (SAGA Nominale, Compensation & Resilience4j)

```bash
# SAGA Nominale (CARD -> 201 Created, statut CONFIRMED, stock decremente, paiement MySQL, notif MongoDB)
curl -i -X POST http://localhost:8080/api/v1/orders \
  -H "Authorization: Bearer $JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"customerId":"customer-1","productId":"1","quantity":2,"totalAmount":199.98,"paymentMethod":"CARD"}'

# Compensation SAGA (CARD_EXPIRED -> 402 Payment Required, orderStatus=COMPENSATED, stockCompensated=true)
curl -i -X POST http://localhost:8080/api/v1/orders \
  -H "Authorization: Bearer $JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"customerId":"customer-1","productId":"1","quantity":2,"totalAmount":199.98,"paymentMethod":"CARD_EXPIRED"}'

# Etat temps reel Resilience4j (Circuit Breaker + Retry)
curl -s http://localhost:8080/api/v1/orders/resilience/status -H "Authorization: Bearer $JWT_TOKEN"
curl -s http://localhost:8084/actuator/circuitbreakers
```

### 4. Payment Service (SOAP 1.1, WSDL & SOAP Fault)

```bash
# Contrat WSDL 1.1 Contract-First
curl -s http://localhost:8080/ws/payment.wsdl

# Paiement SOAP nominal (200 OK -> processPaymentResponse COMPLETED)
curl -s -X POST http://localhost:8080/ws \
  -H "Content-Type: text/xml; charset=utf-8" \
  -d '<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:pay="http://soa.com/payment"><soapenv:Header/><soapenv:Body><pay:processPaymentRequest><pay:orderId>ORD-1001</pay:orderId><pay:customerId>CUST-01</pay:customerId><pay:amount>149.99</pay:amount><pay:paymentMethod>VISA</pay:paymentMethod></pay:processPaymentRequest></soapenv:Body></soapenv:Envelope>'

# SOAP Fault bancaire (500 -> <SOAP-ENV:Fault> CARD_EXPIRED)
curl -s -X POST http://localhost:8080/ws \
  -H "Content-Type: text/xml; charset=utf-8" \
  -d '<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:pay="http://soa.com/payment"><soapenv:Header/><soapenv:Body><pay:processPaymentRequest><pay:orderId>ORD-1002</pay:orderId><pay:customerId>CUST-01</pay:customerId><pay:amount>149.99</pay:amount><pay:paymentMethod>CARD_EXPIRED</pay:paymentMethod></pay:processPaymentRequest></soapenv:Body></soapenv:Envelope>'
```

### 5. Appels gRPC & Server-Streaming (`grpcurl`)

> Si `grpcurl` n'est pas installé localement, remplacez `grpcurl` par `docker run -i --rm --network soa-network fullstorydev/grpcurl` et `localhost:9090` / `localhost:9091` par `order-service:9090` / `product-service:9091`.

```bash
# Product Service (:9091) — ReserveStock & ReleaseStock
grpcurl -plaintext -d '{"product_id":"1","quantity":2}' \
  localhost:9091 product.v1.ProductStockGrpcService/ReserveStock

grpcurl -plaintext -d '{"product_id":"1","quantity":2}' \
  localhost:9091 product.v1.ProductStockGrpcService/ReleaseStock

# Order Service (:9090) — RPC Unaire CreateOrder & GetOrder
grpcurl -plaintext -d '{"customer_id":"customer-1","product_id":"1","quantity":1,"total_amount":49.90}' \
  localhost:9090 order.v1.OrderGrpcService/CreateOrder

grpcurl -plaintext -d '{"order_id":"1"}' \
  localhost:9090 order.v1.OrderGrpcService/GetOrder

# Order Service (:9090) — Server-Streaming StreamOrderStatus (4 transitions en direct)
grpcurl -plaintext -d '{"order_id":"1"}' \
  localhost:9090 order.v1.OrderGrpcService/StreamOrderStatus
```

### 6. Notifications MongoDB, RabbitMQ DLQ & Observabilité Zipkin

```bash
# Notifications persistees dans MongoDB (protege par JWT)
curl -s http://localhost:8080/api/v1/notifications -H "Authorization: Bearer $JWT_TOKEN"

# Services et traces distribuees collectes dans Zipkin (UI : http://localhost:9411)
curl -s http://localhost:9411/api/v2/services
curl -s "http://localhost:9411/api/v2/traces?limit=10"

# Verifier la Dead Letter Queue RabbitMQ (UI : http://localhost:15672 — guest/guest)
curl -s -u guest:guest http://localhost:15672/api/queues/%2F/order.dlq

# Tester l'envoi d'un message invalide vers order.dlq (apres 3 retries automatiques)
curl -u guest:guest -H "content-type:application/json" -X POST \
  http://localhost:15672/api/exchanges/%2F/order.exchange/publish \
  -d '{"properties":{"content_type":"application/json"},"routing_key":"order.paid","payload":"{\"orderId\":\"999\",\"customerId\":\"\",\"totalAmount\":10.0}","payload_encoding":"string"}'
```

---

##  Équipe & Traçabilité des Contributions

> **Approche Pédagogique Collective** : Les 7 membres de l'équipe ont contribué de manière transversale sur l'ensemble des protocoles (REST, GraphQL, gRPC, SOAP, RabbitMQ, JWT, Resilience4j, Docker & Tests).

| Membre | REST / GraphQL | gRPC | SOAP | Docker & Infra | Tests & Résilience |
|---|:---:|:---:|:---:|:---:|:---:|
| **Moataz Triki** (Team Leader) | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Mahdi Zouari** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Melek Rekik** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Yassine Guermazi** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Ons Yangui** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Ons Rekik** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Slim Sousou** | ✅ | ✅ | ✅ | ✅ | ✅ |

### Traçabilité des Contributions par Sprint

| Sprint / Bloc | Périmètre | Binôme / Solo | Pull Request / Référence |
|---|---|---|---|
| **Sprint 1 — Bloc A** | Payment Service SOAP (XSD/JAXB, entité `Payment`, `PaymentService`, `WebServiceConfig`, `PaymentEndpoint`, tests) | Moataz Triki & Ons Yangui | #9 (Closes #5) |
| **Sprint 1 — Bloc B** | Order Service gRPC (entité `Order`, `OrderGrpcServiceImpl`, tests) | Slim Sousou & Ons Rekik | #11 (Closes #6) |
| **Sprint 1 — Bloc C** | Product Service REST/GraphQL (CRUD, DTOs, OpenAPI, Redis, tests) | Mahdi Zouari & Yassine Guermazi | #10, #12 (Closes #7) |
| **Sprint 1 — Bloc D** | API Gateway, Docker Compose, CI et sécurisation des configs | Melek Rekik | #13 (Closes #8) |
| **Sprint 2** | Appels inter-services gRPC (`:9091`), SOAP (`WebServiceTemplate` + SOAP Faults), RabbitMQ + MongoDB, Orchestration SAGA & Streaming gRPC | Toute l'équipe (Blocs A–D) | Sprint 2 |
| **Sprint 3** | Sécurité JWT HS256 (`api-gateway`), Resilience4j (Circuit Breaker + Retry + Fallback), Observabilité Zipkin & RabbitMQ DLQ, Couverture JaCoCo | Toute l'équipe | Sprint 3 |
| **Sprint 4 — Bloc A** | Collection Postman automatisée (`pm.test` + auto-login JWT), script `verify-e2e-final.ps1`, `README.md` final & `docs/Validation_Tests_SOA_Ecommerce.pdf` | **Yassine Guermazi & Slim Sousou** | #39 (Closes #33) |
| **Sprint 4 — Bloc B** | Manifestes Kubernetes (`k8s/`), sondes/ressources, CI/CD `kubeconform` & `build-frontend` | **Mahdi Zouari & Ons Rekik** | #38 (Closes #34) |
| **Sprint 4 — Bloc C** | Rapport technique final (`rapport/main.tex` & `rapport/Rapport_Technique_SOA_2026.pdf`, 12 pages) & conducteur démo | **Melek Rekik & Ons Yangui** | #40 (Closes #35) |
| **Sprint 4 — Bloc D** | Front-End React/Vite **MOSAIK Market**, PWA Mobile + GraphQL auto, isolation vendeur `shopName`, parcours SAGA/annulation/validation & `scripts/demo-soutenance-check.ps1` | **Moataz Triki** | #41 (Closes #36) |

---

## ☸️ Déploiement Kubernetes (`k8s/`)

> 📖 Guide opérationnel complet (Linux Kind, Windows PowerShell / Docker Desktop Kubernetes, `port-forward`, smoke tests et nettoyage) : **[commandes_k8s_start.md](commandes_k8s_start.md)**.

Les manifestes sont dans `k8s/` (namespace `soa-ecommerce`, ConfigMap `soa-global-config`, Secret `soa-secrets`).
Aucun mot de passe ni `JWT_SECRET` n'est écrit en dur dans les Deployments : tout passe par `secretKeyRef`.

### 1. Construire les images locales (`soa/<service>:latest`)

```bash
docker build -t soa/api-gateway:latest          -f api-gateway/Dockerfile .
docker build -t soa/product-service:latest      -f product-service/Dockerfile .
docker build -t soa/order-service:latest        -f order-service/Dockerfile .
docker build -t soa/payment-service:latest      -f payment-service/Dockerfile .
docker build -t soa/notification-service:latest -f notification-service/Dockerfile .
docker build -t soa/frontend:latest             ./frontend

# Kind uniquement (Docker Desktop Kubernetes partage déjà le démon Docker) :
# kind load docker-image soa/api-gateway:latest soa/product-service:latest soa/order-service:latest soa/payment-service:latest soa/notification-service:latest soa/frontend:latest
# Minikube uniquement : minikube image load soa/<service>:latest
```

### 2. Valider et déployer

```bash
# Validation locale des manifestes (sans rien créer)
kubectl apply --dry-run=client -f k8s/

# Déploiement réel (00-namespace.yaml est appliqué en premier grâce à l'ordre alphabétique)
kubectl apply -f k8s/

# Vérifier l'état des pods et des services
kubectl get pods,svc -n soa-ecommerce
kubectl get pods -n soa-ecommerce -w
```

### 3. Accès et diagnostic

```bash
kubectl port-forward -n soa-ecommerce svc/api-gateway-service 8080:8080
kubectl port-forward -n soa-ecommerce svc/frontend 3000:3000
curl http://localhost:8080/actuator/health

kubectl logs -n soa-ecommerce deploy/order-service
kubectl describe pod -n soa-ecommerce <nom-du-pod>

# Nettoyage complet
kubectl delete namespace soa-ecommerce
```

---

## Conventions Git & Branches

- **Branches** : `main` (stable) ⬅ `develop` (intégration via Pull Request + 2 checks CI verts + review) ⬅ `<binome>/<sprint-tache>`.
- **Conventional Commits obligatoires** : `feat(scope):`, `fix(scope):`, `docs(scope):`, `test(scope):`, `chore(scope):`.
- **Pair Programming** : Tout travail en binôme sur un même poste inclut systématiquement `Co-authored-by: Prénom Nom <email>`.

---

## Cadre Académique

Mini-Projet d'Architecture Orientée Services (SOA) — 2026.  
Encadrante : **Mme Ghada**.
