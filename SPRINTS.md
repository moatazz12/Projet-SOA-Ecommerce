# 🏃‍♂️ Feuille de Route Agile & Spécifications Industrielles — 4 Sprints

> **Plateforme E-Commerce B2B/B2C Multi-Vendeurs Haute Résilience**  
> **Projet SOA 2026** — Module SOA | Encadrante : **Mme Ghada**  
> **Équipe (7 Ingénieurs)** : Moataz Triki (Leader), Mahdi Zouari, Melek Rekik, Yassine Guemazi, Ons Yangui, Ons Rekik, Slim Sousou.  
> 
> 🎯 **Principe d'Attribution Équitable & Rotative (Random Swarming / Cross-Functional)** :  
> - 🎲 **Attribution Équitable** : À chaque sprint, 3 binômes (6 devs) + 1 solo (1 dev) prennent en charge les 4 blocs.  
> - 🔄 **Chaque membre intervient sur TOUS les protocoles** (REST, gRPC, SOAP, RabbitMQ, Docker) pour garantir une note individuelle de 20/20 lors des questions de soutenance.  
> - 🛑 **Règle d'Or Walking Skeleton** : L'infrastructure et les contrats sont prêts. **100% de la logique métier applicative est à coder par les étudiants dans leurs branches**.

---

## 📅 Vue Globale des Sprints & Alignement avec les Jalons Moodle

```
┌──────────────────────────────────────────────┐      ┌──────────────────────────────────────────────┐
│ SPRINT 0 : 17 Oct → 08 Nov 2026             │      │ SPRINT 1 : 09 Nov → 22 Nov 2026              │
│ Fondation, Walking Skeleton & Docker Compose │ ───▶ │ Entités, DTOs, CRUD REST OpenAPI & Contrats │
│ 🎯 Remise Moodle : Dimanche 15 Nov (00h59)   │      │ 🎯 Revue en classe : Mardi 17 Nov 2026       │
│                                              │      │ 🎯 Clôture Moodle : Lundi 23 Nov 2026        │
└──────────────────────────────────────────────┘      └──────────────────────────────────────────────┘
                        │                                                     │
                        ▼                                                     ▼
┌──────────────────────────────────────────────┐      ┌──────────────────────────────────────────────┐
│ SPRINT 2 : 23 Nov → 29 Nov 2026             │      │ SPRINT 3 : 30 Nov → 13 Déc 2026              │
│ Appels Inter-Services : gRPC + SOAP + Faults │ ───▶ │ Résilience (Circuit Breaker), JWT & Tests    │
│ 🎯 Revue en classe : Mardi 24 Nov 2026       │      │ 🎯 Revue en classe : Mardi 01 Déc 2026       │
│ 🎯 Clôture Moodle : Lundi 30 Nov 2026        │      │ 🎯 Préparation Évaluation Cloud-Native       │
└──────────────────────────────────────────────┘      └──────────────────────────────────────────────┘
                                                                      │
                                                                      ▼
                                                      ┌──────────────────────────────────────────────┐
                                                      │ SPRINT 4 : 14 Déc → Soutenance Décembre      │
                                                      │ Postman, Observabilité Zipkin, K8s & Rapport │
                                                      │ 🎯 Soutenance Finale & Démo (Note : 20/20)   │
                                                      └──────────────────────────────────────────────┘
```

---

## 🟢 SPRINT 1 : Fondations Métier, Contrats & Exposition Initiale (09 Nov → 22 Nov) — Prépare le Suivi 1

> **Objectif** : Implémenter les entités JPA/Mongo, repositories, DTOs de validation, et exposer les interfaces initiales sans logique interne complexe. Livrable direct pour le **Suivi 1 Moodle (Architecture + Configuration + OpenAPI REST)**.

### 🎲 Bloc A `[Binôme : 2 Développeurs]` — Domaine SOAP (Payment Service)
- **Tâche 1.1** : Créer l'entité JPA `Payment.java` (table `payments`, statut `PENDING`, `COMPLETED`, `REFUNDED`) et `PaymentRepository.java`.
- **Tâche 1.2** : Configurer Spring WS (`WebServiceConfig.java`) pour publier le contrat WSDL (`/ws/payment.wsdl`) basé sur `payment.xsd`.
- **Tâche 1.3** : Créer le squelette de `PaymentEndpoint.java` annoté `@Endpoint`, `@PayloadRoot(namespace = "http://soa.com/payment")` pour intercepter `processPaymentRequest`.
- **Critère de validation** : Le WSDL est accessible sur `http://localhost:8082/ws/payment.wsdl` avec SoapUI / Postman.

### 🎲 Bloc B `[Binôme : 2 Développeurs]` — Domaine gRPC (Order Service)
- **Tâche 1.4** : Créer l'entité JPA `Order.java` (table `orders`, champs `id`, `customerId`, `productId`, `quantity`, `totalAmount`, `status`) et `OrderRepository.java`.
- **Tâche 1.5** : Vérifier la compilation du fichier Protobuf `order_service.proto` (génération dans `target/generated-sources/protobuf`).
- **Tâche 1.6** : Créer la classe de service `OrderGrpcServiceImpl.java` étendant `OrderGrpcServiceGrpc.OrderGrpcServiceImplBase` avec les méthodes `createOrder` et `getOrder`.
- **Critère de validation** : Compilation propre `mvn clean compile` et détection du service sur le port 9090.

### 🎲 Bloc C `[Binôme : 2 Développeurs]` — Domaine REST (Product Service)
- **Tâche 1.7** : Créer l'entité JPA `Product.java` (table `products`, champs `id`, `name`, `price`, `stock`, `sellerId`), `ProductRepository.java` et les DTOs `ProductRequestDTO` et `ProductResponseDTO` avec validation Jakarta (`@NotBlank`, `@PositiveOrZero`).
- **Tâche 1.8** : Créer `ProductController.java` (`@RestController`, `@RequestMapping("/api/v1/products")`) avec les endpoints CRUD respectant les codes HTTP stricts (`200 OK`, `201 CREATED`, `204 NO_CONTENT`).
- **Tâche 1.8b** : Créer `GlobalExceptionHandler.java` annoté `@RestControllerAdvice` pour capturer les erreurs de validation (`MethodArgumentNotValidException` ➔ `400 BAD_REQUEST`) et `EntityNotFoundException` (➔ `404 NOT_FOUND`). Exporter le contrat OpenAPI dans `docs/contracts/product-openapi.yaml`.
- **Critère de validation** : Swagger UI accessible sur `http://localhost:8081/swagger-ui.html` avec schémas DTO documentés et validation 100% conforme pour le **Suivi 1**.

### 🎲 Bloc D `[Solo : 1 Développeur]` — Passerelle Gateway & Orchestration Docker
- **Tâche 1.9** : Démarrer et vérifier la santé de toute l'infrastructure via `docker compose up -d` (PostgreSQL x2, MySQL, MongoDB, RabbitMQ, Redis).
- **Tâche 1.10** : Tester que la passerelle `api-gateway` (port 8080) route correctement `/api/v1/products` vers `product-service`.
- **Tâche 1.11** : Gérer les Pull Requests de l'équipe vers `develop` et s'assurer que le pipeline GitHub Actions reste vert. Nettoyer les mots de passe par défaut dans les `application.yml`.

---

## 🔵 SPRINT 2 : Orchestration SAGA & Intégration Inter-Services (23 Nov → 29 Nov) — Prépare le Suivi 2

> **Objectif** : Réaliser les 2 appels inter-services réels imposés (gRPC et SOAP) et découpler les événements avec RabbitMQ. Livrable direct pour le **Suivi 2 Moodle (SOAP Fault + gRPC + Appels réels)**.

```
[Client] ──HTTP──▶ [Gateway :8080] ──▶ [Order Service :9090]
                                             │
                       ┌─────────────────────┴─────────────────────┐
                       │ (Appel 1 : gRPC binaire)                  │ (Appel 2 : SOAP XML)
                       ▼                                           ▼
             [Product Service :9091/8081]                [Payment Service :8082]
             Vérifie et Réserve Stock (gRPC)             Traite la transaction financière
                       │                                           │
                       └─────────────────────┬─────────────────────┘
                                             │ Succès
                                             ▼
                                  [RabbitMQ : order.exchange]
                                             │
                                             ▼ AMQP
                                [Notification Service :8083]
                                Enregistre dans MongoDB & Alerte
```

### 🎲 Bloc A `[Binôme : 2 Développeurs]` — Appel Inter-Services 1 (gRPC Order ➜ Product)
- **Tâche 2.1** : Exposer un endpoint gRPC interne dans `product-service` (port 9091) basé sur `product_stock.proto` (`ReserveStock`, `ReleaseStock`).
- **Tâche 2.1b** : Configurer le client gRPC dans `order-service` pour appeler le `product-service` afin de vérifier l'existence du produit et décrémenter le stock.
- **Tâche 2.2** : Implémenter la **Deadline gRPC côté client** (timeout strict de 3 secondes avec gestion de `DEADLINE_EXCEEDED`) et codes de statut gRPC adaptés (`NOT_FOUND`, `FAILED_PRECONDITION`).
- **Tâche 2.3** : Implémenter la méthode **Server-Streaming** `StreamOrderStatus` dans `order-service` pour émettre en continu les changements d'état (`PENDING` ➔ `STOCK_RESERVED` ➔ `PAID` ➔ `CONFIRMED`).

### 🎲 Bloc B `[Binôme : 2 Développeurs]` — Appel Inter-Services 2 (SOAP Order ➜ Payment)
- **Tâche 2.4** : Dans `order-service`, configurer `WebServiceTemplate` avec marshaller Jaxb2 pour consommer `processPaymentRequest`.
- **Tâche 2.5** : Implémenter le traitement bancaire dans `payment-service` et enregistrer la transaction dans MySQL (`payments_db`).
- **Tâche 2.6** : Gérer explicitement les **SOAP Faults** en cas de solde insuffisant ou de carte expirée, et propager l'erreur à l'orchestrateur.

### 🎲 Bloc C `[Binôme : 2 Développeurs]` — Événements Asynchrones RabbitMQ, Cache Redis & GraphQL
- **Tâche 2.7** : Dans `order-service`, configurer `RabbitTemplate` pour émettre `OrderCreatedEvent` sur l'exchange `order.exchange`.
- **Tâche 2.8** : Dans `notification-service`, implémenter le listener `@RabbitListener(queues = "notification.order.queue")` pour consommer l'événement et persister la notification dans MongoDB (`notifications_db`).
- **Tâche 2.9** : Dans `product-service`, activer le cache distribué avec `@Cacheable(value = "products", key = "#id")` relié à Redis pour accélérer les requêtes de lecture du catalogue.
- **Tâche 2.9b** : Dans `product-service`, implémenter les résolveurs de requêtes GraphQL (`@QueryMapping allProducts`, `productById`) pour le requêtage flexible sans over-fetching.

### 🎲 Bloc D `[Solo : 1 Développeur]` — Compensation SAGA & Routage Global
- **Tâche 2.10** : Implémenter la logique de compensation SAGA : si le paiement SOAP échoue, déclencher automatiquement la libération du stock réservé dans `product-service`.
- **Tâche 2.11** : Vérifier que toutes les routes sont accessibles et testables à travers l'API Gateway (`http://localhost:8080`).

---

## 🟡 SPRINT 3 : Résilience Cloud-Native, Sécurité & Tests (Semaine 3)

> **Objectif** : Sécuriser la plateforme avec JWT, garantir la tolérance aux pannes avec Resilience4j et valider le code par les tests.

### 🎲 Bloc A `[Binôme : 2 Développeurs]` — Résilience Active (Resilience4j)
- **Tâche 3.1** : Configurer un **Circuit Breaker** Resilience4j sur l'appel SOAP du Payment Service (fenêtre glissante de 10 requêtes, seuil d'échec 50%).
- **Tâche 3.2** : Configurer un mécanisme de **Retry** avec backoff exponentiel (3 tentatives espacées de 500ms, 1000ms, 2000ms).
- **Tâche 3.3** : Implémenter une méthode de repli (*Fallback*) propre : marquer la commande comme `PENDING_PAYMENT_RETRY` sans bloquer le système.
- **Tâche 3.4** : Préparer le script de **panne simulée** pour la soutenance (couper le conteneur `payment-service` via Docker et démontrer le déclenchement du Circuit Breaker).

### 🎲 Bloc B `[Binôme : 2 Développeurs]` — Sécurité JWT & Authentification
- **Tâche 3.5** : Configurer le filtre d'authentification JWT sur `api-gateway` validant la signature HMAC-SHA256.
- **Tâche 3.6** : Créer l'endpoint `/api/v1/auth/login` générant un token JWT signé avec rôles (`ROLE_CUSTOMER`, `ROLE_SELLER`, `ROLE_ADMIN`).
- **Tâche 3.7** : Restreindre l'accès aux endpoints d'administration et de commande aux porteurs d'un token valide.

### 🎲 Bloc C `[Binôme : 2 Développeurs]` — Tests Unitaires & Intégration
- **Tâche 3.8** : Écrire les tests unitaires JUnit 5 + Mockito pour la logique métier de chaque microservice (taux de couverture cible > 70%).
- **Tâche 3.9** : Écrire un test d'intégration REST avec `@SpringBootTest` et `MockMvc` pour `product-service`.
- **Tâche 3.10** : Écrire un test d'intégration gRPC avec `InProcessChannel` pour `order-service`.
- **Tâche 3.11** : Écrire un test d'intégration SOAP avec `MockWebServiceClient` pour `payment-service`.

### 🎲 Bloc D `[Solo : 1 Développeur]` — Actuator, Métriques & Dead Letter Queue
- **Tâche 3.12** : Configurer Spring Boot Actuator sur les 5 services (`/actuator/health`, `/actuator/metrics`, `/actuator/info`).
- **Tâche 3.13** : Mettre en place une Dead Letter Queue (DLQ) `order.dlq` sur RabbitMQ pour intercepter les messages en échec sans perte de données.

---

## 🔴 SPRINT 4 : Documentation, Postman, DevOps & Soutenance (Semaine 4)

> **Objectif** : Finaliser l'ensemble des livrables notés, valider la CI/CD et préparer l'équipe pour un 20/20 individuel en soutenance.

### 🎲 Bloc A `[Binôme : 2 Développeurs]` — Collection Postman Officielle & Scripts
- **Tâche 4.1** : Finaliser la collection Postman officielle dans `postman/SOA-E-Commerce.postman_collection.json` avec variables d'environnement dynamiques.
- **Tâche 4.2** : Intégrer des tests automatiques de validation dans Postman (assertions sur codes HTTP 200/201, structure JSON et temps de réponse < 200ms).
- **Tâche 4.3** : Rédiger les scripts de test en ligne de commande avec `curl` (REST) et `grpcurl` (gRPC).

### 🎲 Bloc B `[Binôme : 2 Développeurs]` — DevOps, Traçage Zipkin & Kubernetes (Bonus)
- **Tâche 4.4** : Valider les manifestes Kubernetes dans `k8s/` (`Deployment`, `Service`, `ConfigMap`) pour les 5 services et bases de données.
- **Tâche 4.5** : Activer le traçage distribué avec Micrometer Tracing et OpenTelemetry relié à Zipkin (`http://localhost:9411`).
- **Tâche 4.6** : Vérifier que le pipeline GitHub Actions `.github/workflows/ci.yml` compile et teste tous les modules à chaque Pull Request.

### 🎲 Bloc C `[Binôme : 2 Développeurs]` — Rapport Technique Final (8 à 12 pages PDF)
- **Tâche 4.7** : Rédiger le rapport PDF complet : présentation du problème métier, matrice comparative approfondie des 3 protocoles (REST vs gRPC vs SOAP), choix technologiques, gestion de la résilience et perspectives.
- **Tâche 4.8** : Produire les schémas d'architecture haute résolution et les captures d'écran de démonstration.

### 🎲 Bloc D `[Solo : 1 Développeur]` — Simulation de Soutenance & Quiz Blanc
- **Tâche 4.9** : Organiser une répétition générale chronométrée de la présentation en direct (15 minutes de démo fluide).
- **Tâche 4.10** : Faire passer le quiz croisé de questions pièges à toute l'équipe (chacun explique le service d'un autre membre pour garantir un 20/20 individuel face à Mme Ghada).
