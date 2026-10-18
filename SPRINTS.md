# 🏃‍♂️ Feuille de Route Agile & Répartition des Tâches par Sprint

> **Projet SOA 2026** — Plateforme E-Commerce Multi-Vendeurs  
> **Équipe (7 membres)** : Moataz Triki (Lead), Mahdi Zouari, Melek Rekik, Yassine Guemazi, Ons Yangui, Ons Rekik, Slim Sousou.  
> **Philosophie** : Apprentissage équilibré — chaque membre intervient sur REST, gRPC, SOAP, Docker et les Tests au fil des sprints.

---

## 📅 Synthèse du Calendrier

| Sprint | Durée estimée | Objectif Majeur | Livrable Clé |
|---|---|---|---|
| **Sprint 1** | Semaine 1 | Modélisation des Entités, Repositories et Premiers Endpoints | Les 4 bases se remplissent + endpoints de base testables |
| **Sprint 2** | Semaine 2 | Intégration Inter-Services Réelle (gRPC, SOAP, RabbitMQ) | La commande vérifie le stock et déclenche le paiement |
| **Sprint 3** | Semaine 3 | Résilience (Resilience4j), Sécurité JWT & Tests Unitaires | Circuit Breaker opérationnel + Tests JUnit au vert |
| **Sprint 4** | Semaine 4 | Postman, Rapport Final, CI/CD & Préparation Soutenance | Dépôt finalisé + simulation démo & questions |

---

## 🟢 SPRINT 1 : Fondations Métier & Contrats (Semaine 1)

> **Objectif** : Implémenter les entités JPA/Mongo, les repositories, et exposer les premiers endpoints/contrats.

### Répartition des Tâches :

#### 1. Domaine REST — Product Service (Catalogue & Stock)
- **Développeurs** : `Melek Rekik` & `Slim Sousou`
- **Tâche 1.1** : Créer l'entité JPA `Product.java` (`id`, `name`, `description`, `price`, `stockQuantity`, `category`) dans `product-service/.../model/`.
- **Tâche 1.2** : Créer l'interface Spring Data JPA `ProductRepository.java` dans `product-service/.../repository/`.
- **Tâche 1.3** : Créer `ProductDTO.java` avec validations Jakarta (`@NotNull`, `@Positive`, `@NotBlank`).
- **Tâche 1.4** : Créer le contrôleur `ProductController.java` avec les routes :
  - `GET /api/v1/products` (liste des produits)
  - `POST /api/v1/products` (création produit)
  - `GET /api/v1/products/{id}` (détail produit)
- **Validation** : Tester via Swagger UI sur `http://localhost:8081/swagger-ui.html`.

#### 2. Domaine gRPC — Order Service (Modèle Commande & Contrat Protobuf)
- **Développeurs** : `Mahdi Zouari` & `Ons Yangui`
- **Tâche 1.5** : Créer l'entité JPA `Order.java` (`id`, `customerId`, `productId`, `quantity`, `totalPrice`, `status`, `createdAt`) dans `order-service/.../model/`.
- **Tâche 1.6** : Créer `OrderRepository.java` dans `order-service/.../repository/`.
- **Tâche 1.7** : Vérifier la compilation du fichier `.proto` et créer la classe squelette `OrderGrpcServiceImpl.java` héritant de `OrderGrpcServiceGrpc.OrderGrpcServiceImplBase` dans `order-service/.../grpc/`.
- **Validation** : Le projet compile sans erreur via `mvn clean compile`.

#### 3. Domaine SOAP — Payment Service (Schéma XSD & Endpoints)
- **Développeurs** : `Yassine Guemazi` & `Ons Rekik`
- **Tâche 1.8** : Créer l'entité JPA `Payment.java` (`id`, `orderId`, `customerId`, `amount`, `status`, `paymentMethod`, `transactionDate`) dans `payment-service/.../model/`.
- **Tâche 1.9** : Créer `PaymentRepository.java` dans `payment-service/.../repository/`.
- **Tâche 1.10** : Créer la configuration Spring WS `WebServiceConfig.java` pour exposer le WSDL généré à partir de `payment.xsd`.
- **Tâche 1.11** : Créer la classe `PaymentEndpoint.java` annotée avec `@Endpoint` et `@PayloadRoot` pour intercepter `processPaymentRequest`.
- **Validation** : Accéder au WSDL généré sur `http://localhost:8082/ws/payment.wsdl`.

#### 4. Passerelle & Coordination
- **Développeur** : `Moataz Triki` (Team Leader)
- **Tâche 1.12** : Vérifier que les 4 bases de données démarrent bien avec `docker compose up -d`.
- **Tâche 1.13** : Configurer la classe de routage dans `api-gateway` pour vérifier que `http://localhost:8080/api/v1/products` redirige bien vers le Product Service.
- **Tâche 1.14** : Valider les Pull Requests de chaque membre sur GitHub vers `develop`.

---

## 🔵 SPRINT 2 : Intégration Inter-Services Réelle (Semaine 2)

> **Objectif** : Connecter les services entre eux avec 2 protocoles différents + RabbitMQ.

### Répartition des Tâches (Rotation des binômes pour apprentissage croisé) :

#### 1. Appel Réel gRPC : Order Service ➜ Product Service
- **Développeurs** : `Mahdi Zouari` & `Melek Rekik` (Melek découvre gRPC !)
- **Tâche 2.1** : Dans `order-service`, créer un client gRPC `ProductGrpcClient.java` pour interroger `product-service` et vérifier si le stock est suffisant avant de créer la commande.
- **Tâche 2.2** : Configurer une **Deadline** explicite (timeout de 3 secondes côté client gRPC).
- **Validation** : Si le stock est insuffisant, gRPC retourne le statut `FAILED_PRECONDITION`.

#### 2. Appel Réel SOAP : Order Service ➜ Payment Service
- **Développeurs** : `Yassine Guemazi` & `Moataz Triki` (Moataz et Yassine sur SOAP !)
- **Tâche 2.3** : Dans `order-service`, configurer un `WebServiceTemplate` pour envoyer la requête SOAP `processPaymentRequest` vers `payment-service:8082/ws`.
- **Tâche 2.4** : Traiter la réponse SOAP et mettre à jour le statut de la commande en `PAID` ou `PAYMENT_FAILED`.
- **Tâche 2.5** : Gérer les **SOAP Faults** en cas d'échec bancaire.
- **Validation** : Une commande créée déclenche automatiquement un paiement enregistré dans MySQL.

#### 3. Événements Asynchrones : RabbitMQ (Bonus)
- **Développeurs** : `Ons Yangui` & `Slim Sousou` (Ons Y. et Slim sur les événements !)
- **Tâche 2.6** : Dans `order-service`, publier l'événement `OrderCreatedEvent` sur l'exchange RabbitMQ `order.exchange`.
- **Tâche 2.7** : Dans `notification-service`, créer un `@RabbitListener` pour intercepter l'événement et sauvegarder une notification dans MongoDB (`notifications_db`).
- **Tâche 2.8** : Créer l'endpoint REST `GET /api/v1/notifications/{customerId}` pour consulter ses notifications.
- **Validation** : Vérifier le passage du message sur l'interface RabbitMQ `http://localhost:15672`.

#### 4. Streaming gRPC : Suivi de Commande en Direct
- **Développeur** : `Ons Rekik`
- **Tâche 2.9** : Implémenter la méthode server-streaming `StreamOrderStatus` dans `order-service` pour streamer les changements d'état (`PENDING` ➔ `CONFIRMED` ➔ `PAID` ➔ `SHIPPED`).
- **Validation** : Tester le streaming avec l'outil `grpcurl` ou un test client.

---

## 🟡 SPRINT 3 : Résilience, Sécurité & Tests (Semaine 3)

> **Objectif** : Rendre l'architecture robuste, tolérante aux pannes, sécurisée et testée.

### Répartition des Tâches :

#### 1. Résilience & Circuit Breaker (Resilience4j)
- **Développeurs** : `Ons Rekik` & `Mahdi Zouari`
- **Tâche 3.1** : Configurer un **Circuit Breaker** Resilience4j sur l'appel vers `payment-service`.
- **Tâche 3.2** : Implémenter une méthode de repli (`fallbackMethod`) : si le paiement ne répond pas, la commande passe en `PAYMENT_PENDING` avec retry automatique.
- **Tâche 3.3** : Préparer la simulation de panne : éteindre le conteneur `payment-service` et prouver que l'application ne plante pas.

#### 2. Sécurité JWT sur API Gateway (Bonus)
- **Développeurs** : `Moataz Triki` & `Yassine Guemazi`
- **Tâche 3.4** : Configurer Spring Security + Filtre JWT sur `api-gateway`.
- **Tâche 3.5** : Créer un endpoint d'authentification `/api/v1/auth/login` générant un token JWT.
- **Tâche 3.6** : Protéger les routes sensibles (ex: création de commande nécessite un token valide).

#### 3. Traçage Distribué avec Zipkin (Bonus)
- **Développeurs** : `Slim Sousou` & `Melek Rekik`
- **Tâche 3.7** : Activer Micrometer Tracing + OpenTelemetry sur chaque microservice pour propager l'en-tête `traceparent`.
- **Tâche 3.8** : Visualiser sur `http://localhost:9411` le parcours d'une requête traversant Gateway ➔ Order ➔ Product ➔ Payment.

#### 4. Tests Unitaires & Intégration Obligatoires
- **Chaque membre** écrit des tests JUnit 5 / Mockito sur son composant :
  - `Melek` & `Slim` : Tests unitaires du `ProductService` + Test d'intégration `@SpringBootTest` REST.
  - `Mahdi` & `Ons Y.` : Tests unitaires gRPC avec `InProcessChannel`.
  - `Yassine` & `Ons R.` : Tests unitaires SOAP avec `MockWebServiceClient`.
  - `Moataz` : Tests de routage Gateway.

---

## 🔴 SPRINT 4 : Documentation, Postman & Soutenance (Semaine 4)

> **Objectif** : Finaliser tous les livrables notés et s'entraîner pour avoir 20/20.

### Répartition des Tâches :

#### 1. Collection Postman & Scripts de Test
- **Développeurs** : `Slim Sousou` & `Ons Yangui`
- **Tâche 4.1** : Construire la collection Postman officielle dans `postman/SOA-E-Commerce.postman_collection.json`.
- **Tâche 4.2** : Inclure des scripts de test automatisés Postman (tests de statut 200, 201, 400).

#### 2. Manifestes Kubernetes (Bonus)
- **Développeurs** : `Moataz Triki` & `Slim Sousou`
- **Tâche 4.3** : Rédiger les manifestes `Deployment` et `Service` YAML dans `k8s/` pour chaque microservice.

#### 3. Rédaction du Rapport PDF (8 à 12 pages)
- **Responsables** : Rédaction collective coordonnée par `Moataz` & `Slim` :
  - Pages 1-3 : Introduction, Problème Métier et Architecture globale.
  - Pages 4-6 : Justification technique détaillée des 3 protocoles (REST, gRPC, SOAP).
  - Pages 7-9 : Mécanismes de résilience, résolutions de pannes et bonus implémentés.
  - Pages 10-12 : Difficultés rencontrées, limites et conclusion.

#### 4. Simulation de la Soutenance & Quiz Croisé (100% de l'équipe)
- **Séance collective de répétition** :
  - 15 minutes de démo live chronométrée.
  - Quiz blanc : chaque étudiant répond aux questions pièges sur les technologies de ses camarades.
