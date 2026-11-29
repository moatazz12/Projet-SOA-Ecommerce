# 🛒 Plateforme E-Commerce Multi-Vendeurs — Projet SOA 2026

> Architecture Microservices Polyglotte avec **REST**, **GraphQL**, **gRPC**, **SOAP** et **AMQP (RabbitMQ)** | Java 17 | Spring Boot 3.3.x

## 📋 Description du Projet

Ce projet est une plateforme e-commerce multi-vendeurs distribuée de niveau industriel, conçue pour répondre et surpasser l'ensemble des exigences du module SOA 2026 sous la direction de **Mme Ghada**. 

L'architecture intègre cinq styles d'intégration interconnectés, une passerelle d'API réactive Spring Cloud Gateway, une persistance polyglotte sur 4 bases isolées, une messagerie asynchrone RabbitMQ, du cache distribué Redis et un traçage distribué de bout en bout.

---

## 🏗️ Architecture des Microservices

```
Client (Web / Mobile)
        │
        ▼ HTTPS
┌─────────────────────────────────────────────────────────────┐
│                  API Gateway (Port 8080)                    │
│           Spring Cloud Gateway + Sécurité JWT Stateless      │
└───────┬───────────────────┬───────────────────┬─────────────┘
        │                   │                   │
        │ REST / GraphQL    │ gRPC (HTTP/2)     │ SOAP 1.1 (XML)
        ▼                   ▼                   ▼
┌──────────────┐     ┌──────────────┐    ┌──────────────┐
│Product Svc   │◀────│Order Svc     │───▶│Payment Svc   │
│ (Port 8081)  │gRPC │ (Port 9090)  │SOAP│ (Port 8082)  │
│  PostgreSQL  │Appel│  PostgreSQL  │App │    MySQL     │
│  + Redis     │ 1   │              │ 2  │              │
└──────────────┘     └──────┬───────┘    └──────────────┘
                            │
                            │ Événement RabbitMQ (AMQP Async)
                            ▼
                   ┌──────────────────┐
                   │Notification Svc  │ (Port 8083)
                   │    MongoDB       │
                   └──────────────────┘
```

### Synthèse des Services & Protocoles

| Microservice | Style / Protocole | Port Externe | Stockage & Cache | Rôle Métier Principal |
|---|---|---|---|---|
| **API Gateway** | HTTP / REST | 8080 | — | Point d'entrée unique, filtrage, routage dynamique, auth JWT stateless |
| **Product Service** | REST OpenAPI + **GraphQL** (`/graphql`) | 8081 | PostgreSQL + **Redis Cache** | Gestion catalogue, recherche sans over-fetching, cache distribué |
| **Order Service** | gRPC (HTTP/2) + REST | 9090 / 8084 | PostgreSQL (`orders_db`) | Orchestration de commandes, Server-Streaming, **Pattern SAGA** |
| **Payment Service** | SOAP (Contract-First WSDL/XSD) | 8082 | MySQL (`payments_db`) | Traitement sécurisé des transactions bancaires legacy |
| **Notification Service** | AMQP (RabbitMQ) + REST | 8083 | MongoDB (`notifications_db`) | Consommation d'événements, Dead Letter Queue (DLQ) et audit |

### 🔥 Patterns d'Architecture Distribuée Avancés (Tendances Entreprise)

1. **Pattern SAGA (Chorégraphie Distribuée)** : 
   Pour garantir la cohérence des données sans verrouillage SQL global (*2PC*), le cycle d'achat suit une Saga :
   `Commande initiée (Order)` ➔ `Réservation stock (gRPC Product)` ➔ `Paiement sécurisé (SOAP Payment)` ➔ `Événement émis (RabbitMQ)` ➔ `Notification sauvegardée (MongoDB)`.
   En cas d'échec de paiement, une transaction de compensation libère le stock automatiquement.
2. **Style Déclaratif GraphQL & GraphiQL** :
   Complémentaire à REST sur `Product Service`, l'API GraphQL permet aux clients front-end d'interroger précisément les attributs désirés sans over-fetching. Une console interactive GraphiQL est disponible sur `http://localhost:8081/graphiql`.
3. **Cache Distribué (Redis Cache-Aside)** :
   Accélération des lectures du catalogue avec mise en cache mémoire Redis pour soulager PostgreSQL et maximiser le débit.
4. **Event-Driven Architecture (EDA & RabbitMQ DLQ)** :
   Découplage asynchrone total entre la commande et les alertes clients via RabbitMQ, avec Dead Letter Queue pour intercepter les anomalies.
5. **Observabilité & Traçage Distribué** :
   Instrumentation avec **Micrometer Brave (W3C TraceContext)** pour propager un `traceId` unique à travers toute la chaîne d'appels.
6. **Orchestration Cloud Native (Docker & Kubernetes)** :
   Déploiement complet en conteneurs légers Alpine JRE 17 et manifestes Kubernetes prêts dans le dossier `k8s/`.

---

## 👥 Équipe & Philosophie d'Apprentissage Équilibré

> 🎯 **Approche Pédagogique Agile & Collective** : 
> Afin de maximiser l'apprentissage de chaque étudiant et d'assurer une maîtrise totale pour la soutenance individuelle, **tous les 7 membres travaillent de manière équilibrée sur TOUS les domaines techniques** (REST, gRPC, SOAP, Docker, Résilience et Tests). 
> Il n'y a pas de cloisonnement : chaque membre écrit du code sur chaque protocole.

### Matrice d'Implication des 7 Membres

| Membre | REST | gRPC | SOAP | Docker & Infra | Tests & Résilience |
|---|:---:|:---:|:---:|:---:|:---:|
| **Moataz Triki** (Team Leader) | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Mahdi Zouari** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Melek Rekik** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Yassine Guemazi** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Ons Yangui** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Ons Rekik** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Slim Sousou** | ✅ | ✅ | ✅ | ✅ | ✅ |

### Traçabilité des Contributions — Sprint 1

| Bloc | Périmètre | Binôme / Solo | Pull Request |
|---|---|---|---|
| **Bloc A** | Payment Service SOAP (XSD/JAXB, entité `Payment`, `PaymentService`, `WebServiceConfig`, `PaymentEndpoint`, tests) | Moataz Triki & Ons Yangui | #9 (Closes #5) |
| **Bloc B** | Order Service gRPC (entité `Order`, `OrderGrpcServiceImpl`, tests) | Slim Sousou & Ons Rekik | #11 (Closes #6) |
| **Bloc C** | Product Service REST/GraphQL (CRUD, DTOs, OpenAPI, Redis, tests) | Mahdi Zouari & Yassine Guemazi | #10, #12 (Closes #7) |
| **Bloc D** | API Gateway, Docker Compose, CI et sécurisation des configs | Melek Rekik | #13 (Closes #8) |

> Les commits du **Bloc A** (`57cd633`, `1a288d4`, `45039b2`, `4a9ddeb`, `fa5d46d`) ont été réalisés en **pair programming sur un même poste** par Moataz Triki et Ons Yangui. Ce co-auteur est formalisé par le trailer `Co-authored-by` de ce commit de traçabilité, et tous les commits suivants en binôme sur un même poste utilisent systématiquement `Co-authored-by`.

### Organisation par Sous-Tâches Croisées (Sprint par Sprint)

Pour garantir que chacun code sur chaque technologie sans conflit Git :
- **Sur le REST** : Chaque membre implémente ou teste une ressource/endpoint avec son DTO, sa validation Jakarta et sa documentation OpenAPI.
- **Sur le gRPC** : Chaque membre intervient sur la définition Protobuf, l'implémentation d'une méthode RPC (unaire ou streaming) ou le client gRPC avec deadline.
- **Sur le SOAP** : Chaque membre intervient sur la conception du schéma XSD, la génération du WSDL, l'implémentation d'une opération ou la gestion des SOAP Faults.
- **Sur Docker & Tests** : Chaque membre écrit le Dockerfile multi-stage et les tests unitaires/intégration de son composant.


---

## 🚀 Démarrage Rapide

### 1. Prérequis
- Docker et Docker Compose
- Java 17 (JDK)
- Maven 3.9+

### 2. Lancement de l'infrastructure (Bases de données + RabbitMQ + Zipkin)

```bash
# Copier le template d'environnement
cp .env.example .env

# Démarrer les bases de données et brokers
docker compose up -d

# Vérifier l'état de santé des conteneurs
docker compose ps
```

### 3. Vérification de l'Observabilité (Zipkin) & Dead Letter Queue (RabbitMQ)

```bash
# 1. Déclencher un appel via l'API Gateway (génère un traceId W3C distribué)
curl -i http://localhost:8080/api/v1/products

# 2. Vérifier les traces et services collectés dans Zipkin (UI : http://localhost:9411)
curl -s http://localhost:9411/api/v2/services
curl -s "http://localhost:9411/api/v2/traces?limit=5"

# 3. Vérifier la propagation du traceId W3C dans les logs Docker ([service,traceId,spanId])
docker compose logs --tail=30 api-gateway product-service order-service payment-service notification-service

# 4. Tester la Dead Letter Queue RabbitMQ (UI : http://localhost:15672 — guest/guest)
# Publier un message invalide (sans customerId) sur order.exchange (routing key: order.paid)
curl -u guest:guest -H "content-type:application/json" -X POST \
  http://localhost:15672/api/exchanges/%2F/order.exchange/publish \
  -d '{"properties":{"content_type":"application/json"},"routing_key":"order.paid","payload":"{\"orderId\":\"999\",\"customerId\":\"\",\"totalAmount\":10.0}","payload_encoding":"string"}'

# Après 3 tentatives de retry (1s puis 2s), vérifier que le message est routé dans order.dlq
curl -s -u guest:guest http://localhost:15672/api/queues/%2F/order.dlq
```

---

## ☸️ Déploiement Kubernetes (`k8s/`)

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

## 📝 Conventions Git & Branches

### 🌿 Stratégie des Branches (Convention par Membre & Tâche)

Pour permettre à chaque étudiant de travailler en toute autonomie sur n'importe quel service sans risque de conflit, nous utilisons la convention générique **`<votre-prenom>/<nom-de-la-tache>`** :

```
main                          (Branche de production - versions stables uniquement)
  ▲
  └── develop                 (Branche d'intégration collective de l'équipe)
        ▲
        ├── <votre-prenom>/<nom-de-la-tache>
```

> 💡 **Important — Pas de rôles figés !** :
> Chaque membre peut intervenir sur **TOUS les services** (REST, gRPC, SOAP, Docker, Tests).
> Le nom de la branche sert uniquement à identifier l'auteur et ce qu'il développe.
>
> **Exemples libres :**
> - `<prenom>/add-product-dto` (ex: si vous ajoutez un DTO sur le service REST)
> - `<prenom>/order-grpc-streaming` (ex: si vous travaillez sur le streaming gRPC)
> - `<prenom>/payment-soap-endpoint` (ex: si vous travaillez sur une opération SOAP)
> - `<prenom>/docker-healthcheck` (ex: si vous configurez un conteneur)

#### Workflow pas à pas pour chaque membre :

```bash
# 1. Toujours partir de la version à jour de develop
git checkout develop
git pull origin develop

# 2. Créer sa branche personnelle pour la tâche choisie
git checkout -b <votre-prenom>/<nom-de-la-tache>

# 3. Travailler et faire des commits réguliers
git add .
git commit -m "feat(<service>): description de votre modification"

# 4. Pousser sur GitHub et ouvrir une Pull Request vers develop
git push -u origin <votre-prenom>/<nom-de-la-tache>
```

### ✍️ Format des Messages de Commit (Conventional Commits)

Structure générale obligatoire : **`<type>(<scope>): <description courte>`**

| Élément | Règle générale | Valeurs autorisées |
|---|---|---|
| **`<type>`** | Nature de la modification | `feat` (nouvelle fonctionnalité), `fix` (correction de bug), `docs` (documentation), `test` (tests), `refactor` (restructuration de code), `chore` (configuration, Docker, dépendances) |
| **`<scope>`** | Microservice ou module concerné | Nom du service ciblé par la modification (ex: `product`, `order`, `payment`, `notification`, `gateway`, `docker`, `infra`) |
| **`<description>`** | Ce qui a été fait | Résumé clair, concis et précis de votre modification |

---

## 📄 Cadre Académique

Mini-Projet d'Architecture Orientée Services (SOA) — 2026.  
Encadrante : **Mme Ghada**.

