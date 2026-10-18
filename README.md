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

---

## 📝 Conventions Git

Nous respectons strictement la norme **Conventional Commits** :

- `feat(product): add search and pagination endpoints`
- `fix(order): handle gRPC deadline exceeded gracefully`
- `docs(readme): update service ports and architecture diagram`
- `test(payment): add SOAP integration test with MockWebServiceClient`
- `chore(docker): update postgres alpine version`
