# 📄 Fiche Sujet — Plateforme E-Commerce B2B/B2C Multi-Vendeurs Haute Résilience

**Module** : Architecture SOA 2026  
**Enseignante** : Mme Ghada  
**Équipe (7 Ingénieurs)** : Moataz Triki (Leader), Mahdi Zouari, Melek Rekik, Yassine Guemazi, Ons Yangui, Ons Rekik, Slim Sousou  
**Stack** : Spring Boot 3.3 / Java 17  
**Statut** : Walking Skeleton Validé ✅

---

## 1. Titre & Description du Problème Métier (5 lignes)

**Titre** : *Plateforme Distribuée Multi-Vendeurs avec Orchestration SAGA, Persistance Polyglotte et Résilience Active*

Dans les architectures d'entreprise modernes à fort débit, la synchronisation temps réel des inventaires, l'orchestration non-bloquante des commandes et l'interopérabilité bancaire sécurisée constituent des défis critiques. Notre plateforme résout ces problématiques par une séparation Domain-Driven Design (DDD) en microservices autonomes et polyglottes. Elle orchestre un catalogue réactif mis en cache mémoire, un suivi de commandes en streaming temps réel et une facturation bancaire legacy sécurisée, garantissant une tolérance absolue aux pannes sans aucun verrou distribué bloquant.

---

## 2 & 3. Microservices, Styles d'Architecture & Justifications Techniques

| Microservice | Style / Protocole | Responsabilités Métier | Justification Technique & Décision d'Architecture |
|---|---|---|---|
| **API Gateway** | HTTP / REST (:8080) | Point d'entrée unique, routage dynamique, rate-limiting, sécurité JWT | Centralise l'authentification stateless et découple les clients front-end des protocoles et topologies de réseau internes. |
| **Product Service** | REST / GraphQL (:8081) | Catalogue produits, catégories, recherche paginée, stock disponible | Exposition Web/Mobile REST OpenAPI, requêtage flexible **GraphQL** (anti over-fetching) et cache distribué **Redis**. |
| **Order Service** | gRPC (HTTP/2 :9090) | Création de commandes, réservation stock, streaming du statut client | Communication interne RPC binaire Protobuf ultra-rapide, typage strict, faible latence et **Server-Side Streaming** en direct. |
| **Payment Service** | SOAP (WSDL 1.1 :8082) | Autorisation de paiement bancaire, capture, remboursement | Approche **Contract-First (XSD $\rightarrow$ WSDL)**, conformité aux standards bancaires hérités et gestion robuste des **SOAP Faults**. |
| **Notification Service** | Async (AMQP :8083) | Consommation d'événements, historique d'alertes clients, push email/SMS | Découplage temporel total via **RabbitMQ** et persistance NoSQL orientée documents **MongoDB** pour les logs d'audit. |

---

## 4. Schéma d'Architecture, Bases Polyglottes & Flux Réels Inter-Services

```text
Clients Web, Mobile & Partenaires
        │
        ▼ HTTPS / JSON
┌────────────────────────────────────────────────────────────────────────┐
│ API Gateway (Spring Cloud Gateway — Port 8080) [Routage, JWT, Rate]   │
└───────┬────────────────────────┬───────────────────────┬───────────────┘
        │ REST/GQL               │ REST                  │ SOAP          │ REST
        ▼                        ▼                       ▼               ▼
┌──────────────┐         ┌──────────────┐        ┌──────────────┐┌──────────────┐
│Product Svc   │◀─gRPC───│Order Svc     │──SOAP─▶│Payment Svc   ││Notification  │
│ (Port 8081)  │ [Appel1]│ (Port 9090)  │[Appel2]│ (Port 8082)  ││ (Port 8083)  │
│  PostgreSQL  │Reserve  │  PostgreSQL  │Process │    MySQL     ││   MongoDB    │
│  + Redis     │ Stock   └──────┬───────┘Payment └──────────────┘└──────┬───────┘
└──────────────┘                │                                       │
                                │ Publie ORDER_PAID                     │
                                ▼                                       │
                       ┌──────────────────┐                             │
                       │ RabbitMQ Broker  │─────────────────────────────┘
                       │ (order.exchange) │ Consomme
                       └──────────────────┘
```

**Flux réels inter-services multi-protocoles :**
1. **Appel 1 (gRPC synchrone binaire)** : `Order Service` $\rightarrow$ `Product Service` via `ProductGrpcServiceClient.reserveStock` avec typage strict Protobuf et faible latence.
2. **Appel 2 (SOAP synchrone XML)** : `Order Service` $\rightarrow$ `Payment Service` via Spring `WebServiceTemplate` avec gestion des SOAP Faults.
3. **Flux Asynchrone AMQP** : `Order Service` $\rightarrow$ `RabbitMQ` (`ORDER_PAID`) $\rightarrow$ `Notification Service` (MongoDB).

---

## 5. Validation des Critères de l'Énoncé SOA (100% Conforme)

- **$\ge$ 3 Ressources distinctes** : Gestion autonome des Produits (catalogue, catégories, stock temps réel), Commandes (lignes d'achats, cycle de vie), Paiements (transactions bancaires) et Notifications (historique et alertes).
- **3 Styles d'architecture distincts** : RESTful OpenAPI (Product Service :8081), gRPC binaire sur HTTP/2 (Order Service :9090) et SOAP 1.1 Contract-First WSDL (Payment Service :8082).
- **$\ge$ 2 Appels réels inter-services multi-protocoles** : Order $\rightarrow$ Product (gRPC binaire via `ProductGrpcServiceClient.reserveStock`) et Order $\rightarrow$ Payment (SOAP synchrone via Spring `WebServiceTemplate`).
- **Socle Cloud-Native & Polyglotte** : Configuration centralisée via `.env`, services 100% sans état, persistance polyglotte dédiée et conteneurisation Docker.

---

## 6. Patterns Avancés, Résilience Cloud & Démarche PFE (Excellence 20/20)

- **Orchestration SAGA & Endpoint GraphQL** : Pattern SAGA chorégraphié avec compensation automatique du stock en cas d'échec bancaire, et point d'accès GraphQL (`/graphql`) anti over-fetching.
- **Résilience Active Resilience4j** : Circuit Breaker avec fallback dégradé, Retry exponentiel, Timeouts stricts et injection de pannes simulées.
- **Observabilité & Messagerie Événementielle** : Traçage distribué via Micrometer Tracing / Brave (standard W3C TraceContext), broker RabbitMQ (AMQP) et audit NoSQL MongoDB.
- **Déploiement K8s & CI/CD** : Manifestes Kubernetes complets (`k8s/`), sondes Actuator liveness/readiness et pipeline GitHub Actions.
