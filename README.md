# 🛒 Plateforme E-Commerce Multi-Vendeurs — Projet SOA 2026

> Architecture Microservices avec **REST**, **gRPC** et **SOAP** | Java 17 | Spring Boot 3.3.x

## 📋 Description du Projet

Ce projet est une plateforme e-commerce multi-vendeurs distribuée conçue pour répondre aux exigences du module SOA 2026 sous la direction de **Mme Ghada**. 

L'architecture intègre trois styles de services interconnectés, une passerelle d'API unique, ainsi qu'une messagerie asynchrone et un traçage distribué.

---

## 🏗️ Architecture des Microservices

```
Client (Web / Mobile)
        │
        ▼ HTTP
┌──────────────────────────────────────────────┐
│       API Gateway (Port 8080)                │
│    Spring Cloud Gateway + Sécurité JWT       │
└───────┬──────────────┬──────────────┬────────┘
        │              │              │
        │ REST         │ gRPC         │ SOAP
        ▼              ▼              ▼
┌──────────────┐┌──────────────┐┌──────────────┐
│Product Svc   ││Order Svc     ││Payment Svc   │
│ (Port 8081)  ││ (Port 9090)  ││ (Port 8082)  │
│  PostgreSQL  ││  PostgreSQL  ││    MySQL     │
└──────┬───────┘└──────┬───────┘└──────┬───────┘
       │               │               │
       │   gRPC Call   │   SOAP Call   │
       └───────────────┼───────────────┘
                       │
                       │ Événement RabbitMQ (Async)
                       ▼
              ┌──────────────────┐
              │Notification Svc  │ (Port 8083)
              │    MongoDB       │
              └──────────────────┘
```

### Synthèse des Services & Protocoles

| Microservice | Protocole | Port Externe | Stockage | Rôle Métier Principal |
|---|---|---|---|---|
| **API Gateway** | HTTP | 8080 | — | Point d'entrée unique, filtrage, routage, auth JWT |
| **Product Service** | REST (`/api/v1`) | 8081 | PostgreSQL (`products_db`) | Gestion du catalogue produits, stocks et recherche |
| **Order Service** | gRPC (`.proto`) | 9090 | PostgreSQL (`orders_db`) | Cycle de commande, streaming statut, orchestration |
| **Payment Service** | SOAP (Contract-First) | 8082 | MySQL (`payments_db`) | Traitement sécurisé des paiements et remboursements |
| **Notification Service** | REST + RabbitMQ | 8083 | MongoDB (`notifications_db`) | Consommation d'événements et historique des alertes |

---

## 👥 Composition de l'Équipe & Rôles

| Membre | Responsabilité Principale | Binôme / Contribution |
|---|---|---|
| **Moataz Triki** 👑 | **Team Leader**, API Gateway, Docker & DevOps | Architecture globale, CI/CD |
| **Mahdi Zouari** | **Order Service (gRPC)** | Intégration inter-services |
| **Melek Rekik** | **Product Service (REST)** | Modélisation OpenAPI & Contrats |
| **Yassine Guemazi** | **Payment Service (SOAP)** | Spécification XSD & WSDL |
| **Ons Yangui** | **Notification Service (REST/Event)** | Tests d'intégration & Testcontainers |
| **Ons Rekik** | **Sécurité JWT & Résilience** | Circuit Breaker (Resilience4j) |
| **Slim Sousou** | **Documentation & Automatisation** | Postman, Rapport & Manifestes K8s |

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

---

## 📝 Conventions Git

Nous respectons strictement la norme **Conventional Commits** :

- `feat(product): add search and pagination endpoints`
- `fix(order): handle gRPC deadline exceeded gracefully`
- `docs(readme): update service ports and architecture diagram`
- `test(payment): add SOAP integration test with MockWebServiceClient`
- `chore(docker): update postgres alpine version`
