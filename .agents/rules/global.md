# Règles Globales — Projet SOA E-Commerce Microservices

## 🏗️ Contexte du Projet

Ce projet est une **plateforme e-commerce multi-vendeurs** construite en architecture **microservices** avec **Java 17**, **Spring Boot 3.3.x** et trois styles de services : **REST**, **gRPC** et **SOAP**.

**Équipe** : Moataz Triki (Team Leader), Mahdi Zouari, Melek Rekik, Yassine Guemazi, Ons Yangui, Ons Rekik, Slim Sousou.

---

## 📐 Architecture

### Principes Fondamentaux

1. **Database-per-Service** : Chaque microservice possède sa propre base de données. Aucun partage de schéma entre services.
2. **Stateless** : Les services ne maintiennent aucun état en mémoire entre les requêtes. Tout l'état est persisté en base de données.
3. **Configuration Externalisée** : Tous les paramètres (URL, ports, identifiants) sont injectés via variables d'environnement ou fichier `.env`. **Aucun secret en dur** dans le code.
4. **Logs sur stdout** : Utiliser SLF4J/Logback, sortie vers la console uniquement (pas de fichier de log).
5. **Découverte par DNS Docker Compose** : Les services se trouvent par leur nom de service Docker Compose (ex: `http://product-service:8081`).

### Structure des Packages Java

```
com.soa.<service-name>/
├── config/          # Configuration Spring (beans, sécurité, etc.)
├── controller/      # REST Controllers / gRPC Services / SOAP Endpoints
├── service/         # Logique métier
├── repository/      # Accès aux données (JPA)
├── model/           # Entités JPA
├── dto/             # Objets de transfert (Request/Response)
├── exception/       # Exceptions personnalisées + GlobalExceptionHandler
├── event/           # Publishers/Listeners de messages (RabbitMQ)
└── <ServiceName>Application.java  # Classe principale
```

### Protocoles par Service

| Service | Protocole | Port | Base de données |
|---------|-----------|------|----------------|
| API Gateway | Spring Cloud Gateway | 8080 | — |
| Product Service | REST (`/api/v1/products`) | 8081 | PostgreSQL (`products_db`) |
| Order Service | gRPC | 9090 | PostgreSQL (`orders_db`) |
| Payment Service | SOAP | 8082 | MySQL (`payments_db`) |
| Notification Service | REST + RabbitMQ Consumer | 8083 | MongoDB (`notifications_db`) |

---

## ✍️ Conventions de Code

### Java / Spring Boot

- **Java 17** strictement : utiliser les packages `jakarta.*` (pas `javax.*`).
- **Spring Boot 3.3.x** avec Maven.
- Annoter les DTOs de requête avec `@Valid` et les contraintes Jakarta Validation (`@NotNull`, `@Size`, `@Email`, etc.).
- Centraliser la gestion des erreurs avec `@RestControllerAdvice`.
- Utiliser `@Transactional` sur la couche service uniquement.
- Ne jamais exposer directement les entités JPA dans les contrôleurs — toujours mapper vers des DTOs.
- Nommer les classes clairement : `ProductService`, `ProductRepository`, `ProductController`, `ProductRequestDTO`, `ProductResponseDTO`.

### REST Spécifique

- URI au pluriel : `/api/v1/products`, `/api/v1/products/{id}`.
- Verbes HTTP corrects : `GET` (lecture), `POST` (création), `PUT` (mise à jour complète), `PATCH` (mise à jour partielle), `DELETE` (suppression).
- Codes HTTP appropriés : `200 OK`, `201 Created`, `204 No Content`, `400 Bad Request`, `404 Not Found`, `409 Conflict`, `500 Internal Server Error`.
- Fournir une spécification OpenAPI à jour (Springdoc OpenAPI).

### gRPC Spécifique

- Fichier `.proto` dans `src/main/proto/<service>/v1/`.
- Utiliser la convention `snake_case` pour les champs Protobuf.
- Implémenter au moins un RPC unaire et un RPC en streaming (server streaming).
- Définir des codes de statut gRPC pertinents (`NOT_FOUND`, `INVALID_ARGUMENT`, `DEADLINE_EXCEEDED`, etc.).
- Configurer une deadline côté client.

### SOAP Spécifique

- Approche **contract-first** : écrire le XSD avant le code Java.
- Placer le XSD dans `src/main/resources/xsd/`.
- Implémenter au moins 2 opérations.
- Gérer les erreurs via SOAP Fault.

---

## 🔀 Conventions Git

### Branches

```
main                    → Code prêt pour la soutenance (stable uniquement)
develop                 → Branche d'intégration collective
<prenom>/<nom-tache>    → Branches de travail individuelles (ex: <prenom>/feature-api, <prenom>/service-test)
hotfix/*                → Corrections urgentes
```

### Conventional Commits

Utiliser strictement le format suivant pour chaque message de commit :

```
<type>(<scope>): <description courte>

[corps optionnel]
```

**Types autorisés** :
- `feat` : Nouvelle fonctionnalité
- `fix` : Correction de bug
- `docs` : Documentation
- `test` : Ajout/modification de tests
- `refactor` : Refactoring sans changement fonctionnel
- `chore` : Tâches de maintenance (Docker, CI, dépendances)
- `style` : Formatage, points-virgules, etc. (pas de changement de logique)

**Scopes** : `product`, `order`, `payment`, `notification`, `gateway`, `docker`, `ci`, `docs`, `k8s`

**Exemples** :
```
feat(product): implement CRUD endpoints with OpenAPI spec
fix(order): handle gRPC deadline exceeded gracefully
test(payment): add SOAP integration test for processPayment
chore(docker): add healthcheck to product-service container
docs(readme): add architecture diagram and launch commands
```

---

## 🐳 Docker

- Utiliser des **Dockerfiles multi-stage** (build avec Maven → runtime avec JRE slim).
- Images basées sur `eclipse-temurin:17-jre-alpine` pour le runtime.
- Le `docker-compose.yml` doit inclure :
  - Réseau dédié (`soa-network`)
  - Volumes pour la persistance des données
  - Healthchecks pour chaque service
  - `depends_on` avec condition `service_healthy` pour l'ordre de démarrage
  - Variables d'environnement depuis `.env`

---

## 🧪 Tests

- **Tests unitaires** : JUnit 5 + Mockito pour la logique métier (couche service).
- **Tests d'intégration** : 
  - REST : `@SpringBootTest` + `MockMvc` ou `WebTestClient`
  - gRPC : `@GrpcTest` avec `InProcessChannel`
  - SOAP : `MockWebServiceClient`
- **Testcontainers** (bonus) : utiliser pour les tests d'intégration avec les vraies bases de données.

---

## 🛡️ Résilience

- **Timeout** : Configurer un timeout explicite sur **tout** appel réseau (RestTemplate, gRPC channel, WebServiceTemplate).
- **Resilience4j** : Au moins un circuit breaker OU retry avec backoff exponentiel, avec une méthode de repli (`fallback`).
- **Démontrer** la résilience par une panne simulée (couper un service et montrer le fallback).

---

## 📝 Documentation

- Le **README.md** doit permettre de tout lancer sans aide externe.
- Inclure : description du sujet, schéma d'architecture, prérequis, commandes de lancement, ports/URL, exemples d'appels.
- Le rapport PDF (8-12 pages) doit couvrir : problème traité, choix d'architecture, justification de chaque protocole, difficultés rencontrées, limites et pistes d'amélioration.
