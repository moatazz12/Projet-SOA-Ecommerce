# Fiche Sujet — Plateforme E-Commerce Multi-Vendeurs

**Module** : Architecture Orientée Services (SOA) — 2026  
**Encadrante** : Mme Ghada  
**Équipe** : Moataz Triki (Team Leader), Mahdi Zouari, Melek Rekik, Yassine Guemazi, Ons Yangui, Ons Rekik, Slim Sousou

---

## 1. Titre et Description du Problème Métier

**Titre** : Plateforme E-Commerce Multi-Vendeurs

Plateforme permettant aux vendeurs de publier leurs produits, aux clients de parcourir le catalogue, de passer des commandes avec paiement en ligne, et de recevoir des notifications en temps réel sur le statut de leurs achats. L'architecture microservices garantit la scalabilité, l'indépendance des domaines métier et la résilience du système.

## 2. Liste des Microservices et Responsabilités

| Microservice | Responsabilités |
|---|---|
| **Product Service** | Gestion du catalogue produits : création, lecture, mise à jour, suppression (CRUD), gestion du stock, recherche et pagination |
| **Order Service** | Création et suivi des commandes, orchestration des appels vers le Product Service (vérification stock) et le Payment Service (paiement), streaming de l'état des commandes |
| **Payment Service** | Traitement des paiements (processPayment) et remboursements (refundPayment), historique des transactions |
| **Notification Service** | Consommation d'événements asynchrones (RabbitMQ), envoi de notifications (commande créée, paiement confirmé), historique des notifications |
| **API Gateway** | Point d'entrée unique, routage vers les services, authentification JWT, rate limiting |

## 3. Style par Service et Justification

| Service | Style | Justification technique |
|---|---|---|
| **Product Service** | **REST** | Exposition directe aux clients web/mobile via HTTP, opérations CRUD standards, pagination et filtrage via query params, compatibilité universelle avec les frontends |
| **Order Service** | **gRPC** | Communication interne haute performance avec sérialisation binaire (Protobuf), server-side streaming pour le suivi en temps réel de l'état des commandes, faible latence pour les appels inter-services |
| **Payment Service** | **SOAP** | Interopérabilité avec les systèmes bancaires hérités (legacy), contrat strict WSDL-first via WSDL 1.1 et XSD garantissant l'intégrité des données financières, gestion d'erreurs structurée via SOAP Fault |

## 4. Schéma d'Architecture & Flux

```
Client (Web / Mobile) ──HTTP──▶ [ API Gateway :8080 (Spring Cloud + JWT) ]
                                  │           │                 │
                           REST   │      gRPC │            SOAP │
                                  ▼           ▼                 ▼
                          ┌──────────────┐┌──────────────┐┌──────────────┐
                          │Product Svc   ││Order Svc     ││Payment Svc   │
                          │(Port 8081)   ││(Port 9090)   ││(Port 8082)   │
                          └──────┬───────┘└──────┬───────┘└──────┬───────┘
                                 │               │               │
                            PostgreSQL      PostgreSQL         MySQL
                                 ▲               │               ▲
                                 │   gRPC Call   │   SOAP Call   │
                                 └───────────────┼───────────────┘
                                                 │
                                                 │ RabbitMQ Event (Async)
                                                 ▼
                                        ┌──────────────────┐
                                        │Notification Svc  │ ──▶ MongoDB
                                        │(Port 8083)       │
                                        └──────────────────┘
```

**Appels inter-services réels** :
1. **Order → Product** (gRPC) : Vérification de disponibilité et réservation du stock
2. **Order → Payment** (SOAP via WebServiceTemplate) : Initiation et confirmation du paiement
3. **Order → Notification** (RabbitMQ) : Événements asynchrones ORDER_CREATED / ORDER_PAID

**Patterns Architecturaux Modernes Intégrés** :
- **Pattern SAGA (Chorégraphie)** : Orchestration des transactions réparties avec compensation automatique en cas d'échec bancaire.
- **Cache Distribué Redis** : Mise en cache mémoire des requêtes de catalogue REST pour une haute scalabilité.
