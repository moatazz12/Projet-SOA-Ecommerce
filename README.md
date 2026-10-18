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

| Microservice | Protocole | Port Externe | Stockage & Cache | Rôle Métier Principal |
|---|---|---|---|---|
| **API Gateway** | HTTP | 8080 | — | Point d'entrée unique, filtrage, routage, auth JWT |
| **Product Service** | REST (`/api/v1`) | 8081 | PostgreSQL + **Redis Cache** | Gestion catalogue, stocks, recherche rapide en cache |
| **Order Service** | gRPC (`.proto`) | 9090 | PostgreSQL (`orders_db`) | Orchestration de commande, streaming, **Pattern SAGA** |
| **Payment Service** | SOAP (Contract-First WSDL/XSD) | 8082 | MySQL (`payments_db`) | Traitement sécurisé des transactions bancaires |
| **Notification Service** | REST + RabbitMQ | 8083 | MongoDB (`notifications_db`) | Consommation d'événements et historique des alertes |

### 🔥 Patterns d'Architecture Distribuée Avancés (Tendances Entreprise)

1. **Pattern SAGA (Chorégraphie Distribuée)** : 
   Pour garantir la cohérence des données sans verrouillage SQL global (*2PC*), le cycle d'achat suit une Saga :
   `Commande initiée (Order)` ➔ `Vérification du stock (gRPC Product)` ➔ `Paiement sécurisé (SOAP Payment)` ➔ `Événement émis (RabbitMQ)` ➔ `Notification sauvegardée (MongoDB)`.
   En cas d'échec de paiement, une transaction de compensation libère le stock automatiquement.
2. **Cache Distribué (Redis Cache-Aside)** :
   Accélération des lectures du catalogue REST avec mise en cache mémoire Redis pour soulager PostgreSQL et maximiser le débit.
3. **Event-Driven Architecture (EDA)** :
   Découplage asynchrone total entre la validation de la commande et la distribution des notifications via RabbitMQ.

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

