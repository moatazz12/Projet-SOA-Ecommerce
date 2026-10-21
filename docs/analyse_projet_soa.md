# 🏗️ Projet SOA 2026 — Planification RÉVISÉE v2

> **Changement majeur** : Chaque membre touche **TOUS** les domaines (REST, gRPC, SOAP, Docker, Tests, Résilience) pour être prêt aux questions individuelles de la soutenance.

---

## 🔄 1. Nouveau Modèle de Rôles — Cross-Fonctionnel

### ❌ Ancien modèle (rejeté)
~~Chaque personne = 1 service spécifique~~ → Risque : un membre ne peut pas répondre sur gRPC ou SOAP en soutenance.

### ✅ Nouveau modèle : **Owner / Contributor Rotatif**

Chaque service a un **Owner** (responsable principal, 60% du travail) et **2 Contributors** (participent activement, 40%). **Chaque membre travaille sur au moins 2 services différents**.

| Membre | Service Owner (principal) | Services Contributor | Responsabilité Transversale |
|--------|--------------------------|---------------------|-----------------------------|
| **Moataz** 👑 | API Gateway + Docker Compose | Order (gRPC), Payment (SOAP) | Architecture, CI/CD, Coordination |
| **Mahdi** | Order Service (gRPC) | Product (REST), Notification | Intégration inter-services |
| **Melek** | Product Service (REST) | Payment (SOAP), Order (gRPC) | OpenAPI / Contrats |
| **Yassine** | Payment Service (SOAP) | Product (REST), Order (gRPC) | XSD / WSDL / Contrats |
| **Ons Yangui** | Notification Service | Order (gRPC), Payment (SOAP) | Tests d'intégration + Testcontainers |
| **Ons Rekik** | Sécurité + Résilience (cross) | Product (REST), Payment (SOAP) | JWT, Resilience4j sur tous les services |
| **Slim** | Documentation + Tests | Product (REST), Order (gRPC) | README, Rapport, Postman, K8s |

### 🎯 Matrice de Compétences Croisées (Pour la Soutenance)

Chaque ✅ signifie que le membre a écrit ou reviewé du code dans ce domaine :

| Membre | REST | GraphQL | gRPC | SOAP | Docker | Résilience | Tests | RabbitMQ |
|--------|------|---------|------|------|--------|------------|-------|----------|
| Moataz | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅ | ✅ | ✅ |
| Mahdi | ✅ | ✅ | ✅✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ |
| Melek | ✅✅ | ✅✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| Yassine | ✅ | ✅ | ✅ | ✅✅ | ✅ | ✅ | ✅ | — |
| Ons Y. | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅✅ |
| Ons R. | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅ | ✅ |
| Slim | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅ |

> ✅✅ = Owner/Expert, ✅ = Contributor (capable de répondre en soutenance)

### Comment garantir cette rotation ?

1. **Pair Programming** : Chaque fonctionnalité est codée en binôme (Owner + Contributor)
2. **Code Reviews obligatoires** : Chaque PR doit être reviewée par un membre d'un AUTRE service
3. **Sessions de transfert** : 30 min par sprint, l'Owner explique son service aux autres
4. **Rotation des tasks** : Dans Sprint 2-3, les Contributors implémentent des features sur les services des autres

---

## ⏱️ 2. Estimation de Durée

### Durée totale estimée : **4 semaines (28 jours)**

```
📅 Semaine 1 (Sprint 0+1) : Fondation + Squelette des services
📅 Semaine 2 (Sprint 2)    : Services complets + Intégration
📅 Semaine 3 (Sprint 3)    : Résilience + Sécurité + Tests + Bonus
📅 Semaine 4 (Sprint 4)    : Documentation + Polish + Préparation soutenance
```

| Jalon | Date estimée | Livrable |
|-------|-------------|----------|
| 🟢 Fiche sujet validée | Jour 2 (demain) | Fiche 1 page soumise à Mme Ghada |
| 🔵 Squelette complet qui démarre | Jour 5 (fin semaine 1) | `docker compose up` → tous les services démarrent |
| 🟡 Services fonctionnels | Jour 12 (fin semaine 2) | CRUD REST + gRPC + SOAP opérationnels |
| 🟠 Intégration + Bonus | Jour 19 (fin semaine 3) | Inter-services, RabbitMQ, JWT, Resilience4j |
| 🔴 Projet finalisé | Jour 26 (fin semaine 4) | Rapport, README, Postman, démo prête |

---

## 🚀 3. STEP-BY-STEP — Jour 1 (AUJOURD'HUI)

### Ce que tu dois montrer demain à l'équipe et à Mme Ghada :

```
✅ 1. Dépôt GitHub créé et configuré
✅ 2. Fiche sujet rédigée (1 page PDF)
✅ 3. Structure du projet initialisée
✅ 4. Board Kanban GitHub Projects prêt
✅ 5. Conventions documentées
✅ 6. Tâches Sprint 1 distribuées
```

---

### ÉTAPE 1 — Créer le dépôt GitHub (5 min)

**Action manuelle :**
1. Aller sur [github.com/new](https://github.com/new)
2. Nom du repo : `projet-soa-ecommerce`
3. Description : `Plateforme E-Commerce Multi-Vendeurs — Architecture Microservices (REST, gRPC, SOAP) — Projet SOA 2026`
4. Visibilité : **Public** (pour que Mme Ghada y accède)
5. Cocher : **Add README**, **Add .gitignore** (Java), **License** (MIT)
6. Cliquer **Create repository**
7. Aller dans **Settings → Collaborators → Add people** et inviter les 6 membres

---

### ÉTAPE 2 — Cloner et configurer les branches (5 min)

```bash
# Cloner le repo
git clone https://github.com/<ton-username>/projet-soa-ecommerce.git
cd projet-soa-ecommerce

# Créer la branche develop
git checkout -b develop
git push -u origin develop

# Configurer la branche par défaut sur develop
# (Sur GitHub : Settings → General → Default branch → develop)
```

---

### ÉTAPE 3 — Créer la structure du projet (10 min)

```bash
# Créer tous les dossiers
mkdir -p api-gateway/src/main/java/com/soa/gateway/config
mkdir -p api-gateway/src/main/resources
mkdir -p product-service/src/main/java/com/soa/product/{controller,service,repository,model,dto,exception}
mkdir -p product-service/src/main/resources/openapi
mkdir -p product-service/src/test/java/com/soa/product/{unit,integration}
mkdir -p order-service/src/main/java/com/soa/order/{grpc,service,repository,model,event,soap}
mkdir -p order-service/src/main/proto/order/v1
mkdir -p order-service/src/main/resources
mkdir -p order-service/src/test/java/com/soa/order/{unit,integration}
mkdir -p payment-service/src/main/java/com/soa/payment/{endpoint,service,repository,model,config}
mkdir -p payment-service/src/main/resources/xsd
mkdir -p payment-service/src/test/java/com/soa/payment/{unit,integration}
mkdir -p notification-service/src/main/java/com/soa/notification/{controller,service,listener,model,repository}
mkdir -p notification-service/src/main/resources
mkdir -p notification-service/src/test/java/com/soa/notification/{unit,integration}
mkdir -p k8s
mkdir -p .github/workflows
mkdir -p postman
mkdir -p docs
```

---

### ÉTAPE 4 — Créer le `.gitignore` (2 min)

```gitignore
# Java
*.class
*.jar
*.war
*.ear
target/
build/

# IDE
.idea/
*.iml
.vscode/
*.swp
*.swo

# Maven
.mvn/wrapper/maven-wrapper.jar

# Spring Boot
*.log
application-local.yml

# Environment
.env

# OS
.DS_Store
Thumbs.db

# Docker
docker-compose.override.yml
```

---

### ÉTAPE 5 — Créer le `.env.example` (3 min)

```env
# ============================================
# Projet SOA E-Commerce — Variables d'environnement
# ============================================
# INSTRUCTIONS : Copier ce fichier vers .env et ajuster les valeurs
# cp .env.example .env
# ============================================

# --- Product Service (REST) ---
PRODUCT_SERVICE_PORT=8081
PRODUCT_DB_HOST=product-db
PRODUCT_DB_PORT=5432
PRODUCT_DB_NAME=products_db
PRODUCT_DB_USER=postgres
PRODUCT_DB_PASSWORD=changeme_product

# --- Order Service (gRPC) ---
ORDER_SERVICE_PORT=9090
ORDER_DB_HOST=order-db
ORDER_DB_PORT=5432
ORDER_DB_NAME=orders_db
ORDER_DB_USER=postgres
ORDER_DB_PASSWORD=changeme_order

# --- Payment Service (SOAP) ---
PAYMENT_SERVICE_PORT=8082
PAYMENT_DB_HOST=payment-db
PAYMENT_DB_PORT=3306
PAYMENT_DB_NAME=payments_db
PAYMENT_DB_USER=root
PAYMENT_DB_PASSWORD=changeme_payment

# --- Notification Service ---
NOTIFICATION_SERVICE_PORT=8083
NOTIFICATION_DB_HOST=notification-db
NOTIFICATION_DB_PORT=27017
NOTIFICATION_DB_NAME=notifications_db

# --- API Gateway ---
GATEWAY_PORT=8080

# --- RabbitMQ ---
RABBITMQ_HOST=rabbitmq
RABBITMQ_PORT=5672
RABBITMQ_MANAGEMENT_PORT=15672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest

# --- JWT ---
JWT_SECRET=your-256-bit-secret-key-change-this-in-production
JWT_EXPIRATION_MS=86400000
```

---

### ÉTAPE 6 — Créer le `docker-compose.yml` de base (10 min)

```yaml
version: '3.9'

services:
  # ===== DATABASES =====
  product-db:
    image: postgres:16-alpine
    container_name: product-db
    environment:
      POSTGRES_DB: ${PRODUCT_DB_NAME}
      POSTGRES_USER: ${PRODUCT_DB_USER}
      POSTGRES_PASSWORD: ${PRODUCT_DB_PASSWORD}
    ports:
      - "5432:5432"
    volumes:
      - product-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${PRODUCT_DB_USER} -d ${PRODUCT_DB_NAME}"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - soa-network

  order-db:
    image: postgres:16-alpine
    container_name: order-db
    environment:
      POSTGRES_DB: ${ORDER_DB_NAME}
      POSTGRES_USER: ${ORDER_DB_USER}
      POSTGRES_PASSWORD: ${ORDER_DB_PASSWORD}
    ports:
      - "5433:5432"
    volumes:
      - order-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${ORDER_DB_USER} -d ${ORDER_DB_NAME}"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - soa-network

  payment-db:
    image: mysql:8.0
    container_name: payment-db
    environment:
      MYSQL_DATABASE: ${PAYMENT_DB_NAME}
      MYSQL_ROOT_PASSWORD: ${PAYMENT_DB_PASSWORD}
    ports:
      - "3306:3306"
    volumes:
      - payment-data:/var/lib/mysql
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - soa-network

  notification-db:
    image: mongo:7
    container_name: notification-db
    environment:
      MONGO_INITDB_DATABASE: ${NOTIFICATION_DB_NAME}
    ports:
      - "27017:27017"
    volumes:
      - notification-data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.adminCommand('ping')"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - soa-network

  # ===== MESSAGE BROKER =====
  rabbitmq:
    image: rabbitmq:3-management-alpine
    container_name: rabbitmq
    environment:
      RABBITMQ_DEFAULT_USER: ${RABBITMQ_USER}
      RABBITMQ_DEFAULT_PASS: ${RABBITMQ_PASSWORD}
    ports:
      - "${RABBITMQ_PORT}:5672"
      - "${RABBITMQ_MANAGEMENT_PORT}:15672"
    healthcheck:
      test: ["CMD", "rabbitmq-diagnostics", "check_running"]
      interval: 15s
      timeout: 10s
      retries: 5
    networks:
      - soa-network

  # ===== MICROSERVICES (à activer quand le code sera prêt) =====
  # product-service:
  #   build:
  #     context: ./product-service
  #     dockerfile: Dockerfile
  #   container_name: product-service
  #   ports:
  #     - "${PRODUCT_SERVICE_PORT}:${PRODUCT_SERVICE_PORT}"
  #   environment:
  #     - SERVER_PORT=${PRODUCT_SERVICE_PORT}
  #     - SPRING_DATASOURCE_URL=jdbc:postgresql://product-db:5432/${PRODUCT_DB_NAME}
  #     - SPRING_DATASOURCE_USERNAME=${PRODUCT_DB_USER}
  #     - SPRING_DATASOURCE_PASSWORD=${PRODUCT_DB_PASSWORD}
  #   depends_on:
  #     product-db:
  #       condition: service_healthy
  #   networks:
  #     - soa-network
  #   restart: unless-stopped

volumes:
  product-data:
  order-data:
  payment-data:
  notification-data:

networks:
  soa-network:
    driver: bridge
    name: soa-network
```

---

### ÉTAPE 7 — Rédiger la Fiche Sujet (15 min)

Créer un fichier `docs/fiche-sujet.md` (puis exporter en PDF) :

```markdown
# Fiche Sujet — Plateforme E-Commerce B2B/B2C Multi-Vendeurs Haute Résilience

**Module** : Architecture Orientée Services (SOA) — 2026
**Équipe** : Moataz Triki (Leader), Mahdi Zouari, Melek Rekik, Yassine Guemazi,
             Ons Yangui, Ons Rekik, Slim Sousou
**Statut** : Walking Skeleton Validé ✅

## 1. Description du Problème Métier (5 lignes maximum)

Plateforme distribuée multi-vendeurs avec orchestration SAGA, persistance polyglotte et résilience active.
Dans les écosystèmes e-commerce d'entreprise à fort trafic, la synchronisation temps réel des inventaires,
l'orchestration non-bloquante des commandes et l'interopérabilité bancaire sécurisée sont des défis critiques.
Notre plateforme résout ces enjeux par un découpage Domain-Driven Design (DDD) en microservices polyglottes,
avec catalogue en cache Redis, suivi gRPC streaming et traitement financier legacy sans point unique de défaillance.

## 2. Microservices et Responsabilités

| Service              | Protocole         | Responsabilités Métier                                            |
|----------------------|-------------------|-------------------------------------------------------------------|
| API Gateway          | HTTP / Gateway    | Point d'entrée unique, routage dynamique, rate-limiting, JWT      |
| Product Service      | REST (OpenAPI)    | Gestion catalogue, pagination, recherche, stock, cache Redis      |
| Order Service        | gRPC (HTTP/2)     | Création commandes, réservation stock, streaming en direct statut |
| Payment Service      | SOAP (WSDL 1.1)   | Autorisation paiement bancaire, capture, remboursement, faults    |
| Notification Service | Async (RabbitMQ)  | Consommation événements, historique alertes, NoSQL MongoDB        |

## 3. Style par Service et Justification Technique

| Service         | Style  | Justification Technique & Décision d'Architecture        |
|-----------------|--------|----------------------------------------------------------|
| Product Service | REST   | Exposition web/mobile universelle, verbes HTTP, cache Redis-Aside |
| Order Service   | gRPC   | Échanges internes binaires Protobuf haute vitesse, streaming sans polling |
| Payment Service | SOAP   | Contract-First (XSD → WSDL), conformité bancaire legacy, SOAP Faults |

## 4. Schéma d'Architecture & Flux Réels Inter-Services

Client → [API Gateway :8080 (JWT)] → Product Service (REST :8081) ↔ PostgreSQL + Redis
                                   → Order Service (gRPC :9090) ↔ PostgreSQL
                                   → Payment Service (SOAP :8082) ↔ MySQL
                                   → Notification Service (REST :8083) ↔ MongoDB

Appels Réels : Order →(gRPC)→ Product (vérif/réservation stock + deadline 3s)
              Order →(SOAP)→ Payment (paiement via WebServiceTemplate + fallback)
              Order →(RabbitMQ)→ Notification (événement ORDER_PAID asynchrone)
```

---

### ÉTAPE 8 — Créer le README.md initial (10 min)

```markdown
# 🛒 Plateforme E-Commerce Multi-Vendeurs — Projet SOA 2026

> Architecture Microservices avec REST, gRPC et SOAP

## 📋 Description

Plateforme e-commerce permettant la gestion de produits, commandes,
paiements et notifications via une architecture microservices.

## 🏗️ Architecture

| Service              | Protocole       | Port | Base de données |
|----------------------|-----------------|------|-----------------|
| API Gateway          | HTTP            | 8080 | —               |
| Product Service      | REST            | 8081 | PostgreSQL      |
| Order Service        | gRPC            | 9090 | PostgreSQL      |
| Payment Service      | SOAP            | 8082 | MySQL           |
| Notification Service | REST + RabbitMQ | 8083 | MongoDB         |

## 🚀 Lancement

### Prérequis
- Docker & Docker Compose
- Java 17
- Maven 3.9+

### Démarrage
```bash
# 1. Cloner le projet
git clone https://github.com/<username>/projet-soa-ecommerce.git
cd projet-soa-ecommerce

# 2. Configurer les variables d'environnement
cp .env.example .env

# 3. Lancer toute la plateforme
docker compose up -d

# 4. Vérifier que tout est démarré
docker compose ps
```

## 👥 Équipe

| Membre          | Rôle                              |
|-----------------|-----------------------------------|
| Moataz Triki    | Team Leader, Architecture, DevOps |
| Mahdi Zouari    | Développeur Full-Stack            |
| Melek Rekik     | Développeur Full-Stack            |
| Yassine Guemazi | Développeur Full-Stack            |
| Ons Yangui      | Développeur Full-Stack, Tests     |
| Ons Rekik       | Développeur Full-Stack, Sécurité  |
| Slim Sousou     | Développeur Full-Stack, DevOps    |

## 📝 Conventions

- **Commits** : [Conventional Commits](https://www.conventionalcommits.org/)
  - `feat(product): add search endpoint`
  - `fix(order): handle timeout gracefully`
- **Branches** : `main` → `develop` → `feature/<nom>`
```

---

### ÉTAPE 9 — Configurer GitHub Projects (10 min)

**Actions manuelles sur GitHub :**

1. Aller dans l'onglet **Projects** du repo
2. Cliquer **New project** → choisir **Board** (Kanban)
3. Nommer : `SOA E-Commerce — Sprint Board`
4. Créer les colonnes :
   - 📋 **Backlog**
   - 🏃 **Sprint Courant**
   - 🔨 **En Cours**
   - 👀 **En Review**
   - ✅ **Terminé**
5. Ajouter les **labels** dans Issues :
   - `service:product` (vert)
   - `service:order` (jaune)
   - `service:payment` (rouge)
   - `service:notification` (violet)
   - `service:gateway` (bleu)
   - `infra:docker` (gris)
   - `infra:ci` (gris)
   - `docs` (blanc)
   - `bonus` (or)

---

### ÉTAPE 10 — Premier commit et push (5 min)

```bash
# Ajouter tous les fichiers créés
git add .

# Premier commit
git commit -m "chore: initialize project structure with all microservice directories

- Create folder structure for 5 services (gateway, product, order, payment, notification)
- Add docker-compose.yml with databases and RabbitMQ
- Add .env.example with all configuration variables
- Add .gitignore for Java/Maven/Docker
- Add initial README.md with architecture overview
- Add fiche-sujet.md for subject validation
- Configure .agents/ for Antigravity (rules, skills, agent)"

# Push
git push origin develop
```

---

## 📊 4. Sprint Planning RÉVISÉ (Cross-Fonctionnel)

### 🟢 Sprint 0+1 — Semaine 1 : Fondation + Squelettes

**Objectif** : Chaque service démarre avec `docker compose up`

| Tâche | Owner | Contributors | SP |
|-------|-------|--------------|----|
| Initialiser Spring Boot — Product Service (pom.xml, Application.java) | Melek | Slim, Yassine | 3 |
| Initialiser Spring Boot — Order Service (pom.xml, Application.java) | Mahdi | Melek, Ons Y. | 3 |
| Initialiser Spring Boot — Payment Service (pom.xml, Application.java) | Yassine | Mahdi, Ons R. | 3 |
| Initialiser Spring Boot — Notification Service (pom.xml, Application.java) | Ons Y. | Ons R., Slim | 3 |
| Initialiser Spring Boot — API Gateway (pom.xml, Application.java) | Moataz | Mahdi, Melek | 3 |
| Créer Dockerfile multi-stage pour CHAQUE service | Moataz | Slim | 5 |
| Compléter docker-compose.yml avec les 5 services | Moataz | Tous | 5 |
| Écrire le fichier `.proto` pour Order Service | Mahdi | Melek (review) | 3 |
| Écrire le XSD pour Payment Service | Yassine | Ons R. (review) | 3 |
| Configurer `application.yml` pour chaque service | Chaque owner | — | 2 |
| **Validation** : `docker compose up` = tout démarre ✅ | Moataz | Tous | — |

### 🔵 Sprint 2 — Semaine 2 : Implémentation Complète

| Tâche | Owner | Contributors | SP |
|-------|-------|--------------|----|
| Product Service — Entités + CRUD complet + OpenAPI | Melek | Yassine (CRUD review), Slim (tests) | 8 |
| Product Service — `@RestControllerAdvice` + validation | Melek | Ons R. | 3 |
| Order Service — gRPC RPC unaire + streaming | Mahdi | Melek (comprendre gRPC), Ons Y. | 8 |
| Order Service — codes statut + deadline client | Mahdi | Ons R. | 3 |
| Payment Service — XSD → WSDL → 2 opérations SOAP | Yassine | Melek (comprendre SOAP), Mahdi | 8 |
| Payment Service — SOAP Fault | Yassine | Ons R. | 3 |
| Notification Service — REST API + entités | Ons Y. | Slim, Melek | 5 |
| **Appel gRPC** : Order → Product | Mahdi + Melek | Moataz (review) | 5 |
| **Appel SOAP** : Order → Payment | Mahdi + Yassine | Moataz (review) | 5 |
| **RabbitMQ** : Order publie → Notification consomme | Mahdi + Ons Y. | Moataz (review) | 5 |
| API Gateway — routage vers tous les services | Moataz | Ons R. | 5 |

### 🟡 Sprint 3 — Semaine 3 : Résilience, Sécurité, Tests, Bonus

| Tâche | Owner | Contributors | SP |
|-------|-------|--------------|----|
| Resilience4j sur Order→Product (CB + retry + fallback) | Ons R. | Mahdi, Melek | 5 |
| Resilience4j sur Order→Payment (timeout + fallback) | Ons R. | Yassine | 3 |
| Sécurité JWT sur API Gateway | Ons R. | Moataz | 8 |
| Spring Boot Actuator sur tous les services | Ons Y. | Tous (chacun son service) | 3 |
| Traçage distribué (Micrometer + Zipkin) | Moataz | Ons Y. | 5 |
| Tests unitaires — Product Service | Melek + Slim | — | 3 |
| Tests unitaires — Order Service | Mahdi + Ons Y. | — | 3 |
| Tests unitaires — Payment Service | Yassine + Ons R. | — | 3 |
| Test d'intégration REST | Melek + Slim | — | 3 |
| Test d'intégration gRPC | Mahdi + Ons Y. | — | 3 |
| Test d'intégration SOAP | Yassine + Ons R. | — | 3 |
| Pipeline CI GitHub Actions | Moataz + Slim | — | 5 |
| Panne simulée : démo résilience (couper un service) | Ons R. + Moataz | — | 2 |

### 🔴 Sprint 4 — Semaine 4 : Documentation, Polish, Soutenance

| Tâche | Owner | Contributors | SP |
|-------|-------|--------------|----|
| Manifestes Kubernetes | Slim + Moataz | — | 5 |
| Tests de contrat (Pact) | Ons Y. | Mahdi | 5 |
| Testcontainers | Ons Y. | Slim | 3 |
| Collection Postman complète + scripts curl/grpcurl | Slim | Tous (chacun teste son service) | 5 |
| README final exhaustif | Slim + Moataz | — | 3 |
| Rapport PDF (8-12 pages) | Slim + Moataz | Tous (relecture) | 8 |
| Préparer slides soutenance (15 min) | Moataz | Tous | 5 |
| **Simulation soutenance** : Démo complète | Tous | — | 3 |
| **Préparation questions individuelles** : Quiz croisé | Tous | — | 5 |
| Code review final + nettoyage | Moataz | Tous | 3 |
| Vérification historique Git par membre | Moataz | — | 1 |

---

## 🧠 5. Préparation Soutenance — Quiz Croisé

Pour s'assurer que **chaque membre peut répondre à toute question**, organiser à la fin du Sprint 4 :

### Session 1 : Chaque membre explique le service d'un AUTRE

| Membre | Explique le service de |
|--------|----------------------|
| Moataz | Order Service (gRPC) |
| Mahdi | Payment Service (SOAP) |
| Melek | Order Service (gRPC) |
| Yassine | Product Service (REST) |
| Ons Y. | Payment Service (SOAP) |
| Ons R. | Product Service (REST) |
| Slim | Order Service (gRPC) |

### Session 2 : Questions pièges typiques

Préparer les réponses à ces questions de Mme Ghada :
1. Pourquoi avoir choisi gRPC pour le Order Service et pas REST ?
2. Qu'est-ce qu'un circuit breaker ? Comment ça marche dans votre projet ?
3. Expliquez l'approche contract-first en SOAP.
4. Comment fonctionne la communication asynchrone avec RabbitMQ ?
5. Que se passe-t-il si le Payment Service tombe ? (fallback)
6. Comment le JWT est validé sur l'API Gateway ?
7. Montrez-moi le fichier `.proto` et expliquez chaque champ.
8. Quelle est la différence entre un RPC unaire et un RPC streaming ?

---

## 📆 6. Planning Jour par Jour — Semaine 1

| Jour | Tâche principale | Responsable |
|------|-----------------|-------------|
| **J1 (Aujourd'hui)** | Créer repo, structure, docker-compose, fiche sujet | Moataz |
| **J2 (Demain)** | Soumettre fiche sujet, distribuer tâches Sprint 1, init tous les pom.xml | Moataz + Tous |
| **J3** | Chaque Owner init son service Spring Boot (Application.java + application.yml) | Melek, Mahdi, Yassine, Ons Y., Moataz |
| **J4** | Écrire les contrats (.proto, XSD, OpenAPI spec) | Mahdi, Yassine, Melek |
| **J5** | Dockerfiles + docker-compose complet → tout démarre | Moataz |
| **J6-J7** | Buffer / rattrapage / pair programming | Tous |

---

> [!IMPORTANT]
> **Rappel** : La note est **individuelle** — ajustée selon les commits Git et les réponses en soutenance. Le modèle cross-fonctionnel est **essentiel** pour que chaque membre obtienne 20/20.

> [!TIP]
> **Astuce Team Leader** : Après chaque Sprint, fais un tour de table où chaque membre doit expliquer en 2 min un service qu'il n'a PAS développé. Si quelqu'un bloque, planifie une session de transfert de connaissances.
