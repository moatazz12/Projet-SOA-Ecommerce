# Fiche Sujet — Plateforme E-Commerce B2B/B2C Multi-Vendeurs Haute Résilience

**Module** : Architecture Orientée Services (SOA) — 2026  
**Encadrante** : Mme Ghada  
**Équipe (7 Ingénieurs)** : Moataz Triki (Team Leader), Mahdi Zouari, Melek Rekik, Yassine Guemazi, Ons Yangui, Ons Rekik, Slim Sousou  
**Statut** : Walking Skeleton Validé ✅

---

## 1. Titre et Description du Problème Métier (5 lignes maximum)

**Titre** : *Plateforme Distribuée Multi-Vendeurs avec Orchestration SAGA, Persistance Polyglotte et Résilience Active*

Dans les écosystèmes e-commerce d'entreprise à fort trafic, la synchronisation temps réel des inventaires, l'orchestration non-bloquante des commandes et l'interopérabilité bancaire sécurisée sont des défis critiques. Notre plateforme résout ces enjeux par un découpage Domain-Driven Design (DDD) en microservices autonomes et polyglottes. Elle assure une expérience réactive avec catalogue en cache mémoire, suivi de commande en streaming continu et traitement financier legacy sans point unique de défaillance (SPOF).

---

## 2. Liste des Microservices et Responsabilités

| Microservice | Style / Protocole | Responsabilités Métier | Justification Technique & Décision d'Architecture |
|---|---|---|---|
| **API Gateway** | **Spring Cloud Gateway (HTTP :8080)** | Point d'entrée unique, routage dynamique, rate-limiting, sécurité JWT stateless | Découple les clients front-end de la topologie interne ; centralise la sécurité sans surcharger les services métier. |
| **Product Service** | **REST / GraphQL (:8081)** | Gestion du catalogue produits, catégories, recherche paginée, stock vendeurs | Exposition Web/Mobile REST OpenAPI, requêtage flexible **GraphQL** (anti over-fetching) et cache distribué **Redis**. |
| **Order Service** | **gRPC (HTTP/2 :9090)** | Création de commandes, réservation stock, **Server-Streaming** du statut client | Sérialisation binaire Protobuf ultra-rapide pour échanges inter-services haute fréquence et streaming d'événements sans polling. |
| **Payment Service** | **SOAP (WSDL 1.1 :8082)** | Autorisation de paiement, capture bancaire, transactions de remboursement | Approche **Contract-First (XSD $\rightarrow$ WSDL)** imposée par les passerelles bancaires legacy et gestion stricte des **SOAP Faults**. |
| **Notification Service** | **Async (RabbitMQ / :8083)** | Consommation d'événements, historique d'alertes clients, push email/SMS | Découplage temporel asynchrone par message broker (AMQP) et stockage NoSQL **MongoDB** adapté aux documents JSON variables. |

---

## 3. Schéma d'Architecture & Flux Réels Inter-Services

```
Clients Web, Mobile & Partenaires
        │
        ▼ HTTPS
┌────────────────────────────────────────────────────────────────────────┐
│   API GATEWAY (Spring Cloud Gateway — Port 8080) [Filtre JWT + Rate]   │
└───────┬────────────────────────┬───────────────────────┬───────────────┘
        │ REST                   │ gRPC (binaire)        │ SOAP (XML)
        ▼                        ▼                       ▼
┌──────────────┐         ┌──────────────┐        ┌──────────────┐
│Product Svc   │◀─gRPC───│Order Svc     │──SOAP─▶│Payment Svc   │
│ (Port 8081)  │ [Appel1]│ (Port 9090)  │[Appel2]│ (Port 8082)  │
│  PostgreSQL  │         │  PostgreSQL  │        │    MySQL     │
│  + Redis     │         └──────┬───────┘        └──────────────┘
└──────────────┘                │
                                │ Événement AMQP (ORDER_PAID)
                                ▼
                       ┌──────────────────┐
                       │RabbitMQ Broker   │
                       └────────┬─────────┘
                                │ Consommation d'événements
                                ▼
                       ┌──────────────────┐
                       │Notification Svc  │ (Port 8083)
                       │    MongoDB       │
                       └──────────────────┘
```

**Appels inter-services réels :**
1. **Order $\rightarrow$ Product (gRPC)** : Vérification de disponibilité et réservation transactionnelle du stock avec Deadline stricte (3s).
2. **Order $\rightarrow$ Payment (SOAP via `WebServiceTemplate`)** : Initiation du paiement bancaire avec capture du SOAP Fault et fallback Resilience4j.
3. **Order $\rightarrow$ RabbitMQ $\rightarrow$ Notification (AMQP)** : Publication asynchrone des événements de cycle de vie de commande.

---

## 4. Conformité aux Critères & Patterns PFE Avancés

- **$\ge$ 3 Ressources distinctes** : Produits (catalogue/stock), Commandes (cycle d'état), Paiements (bancaire), Notifications (audit logs).
- **3 Styles hétérogènes justifiés** : REST (OpenAPI public), gRPC (performance interne binaire), SOAP (standard interbancaire legacy).
- **$\ge$ 2 Appels multi-protocoles réels** : gRPC binaire et SOAP XML intégrés dans l'orchestrateur de commande.
- **Patterns Distribués Modernes (PFE Ready / Bonus +2 pts)** :
  - **SAGA Choreography** : Transactions distribuées avec compensation automatique en cas de rejet bancaire.
  - **Résilience Active** : Circuit Breaker Resilience4j, Retry exponentiel et Fallbacks démontrables par panne simulée.
  - **DevOps & Infra** : Docker Compose multi-stage, Manifestes Kubernetes (`k8s/`), Pipeline CI GitHub Actions au vert.
