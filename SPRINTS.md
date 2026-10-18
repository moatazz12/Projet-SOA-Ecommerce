# 🏃‍♂️ Feuille de Route Agile & Répartition des Tâches par Sprint

> **Projet SOA 2026** — Plateforme E-Commerce Multi-Vendeurs  
> **Équipe (7 membres)** : 
> - **Team Leader** : Moataz Triki
> - **Binôme 1** : Ons Yangui & Ons Rekik
> - **Binôme 2** : Mahdi Zouari & Melek Rekik
> - **Binôme 3** : Yassine Guemazi & Slim Sousou  
> **Philosophie** : Apprentissage équilibré et collaboratif — chaque binôme intervient sur les différents styles d'architectures (REST, gRPC, SOAP, RabbitMQ, Docker et Tests) au fil des sprints.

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

#### 1. Domaine SOAP — Payment Service (Schéma XSD & Endpoints)
- **Développeuses (Binôme)** : `Ons Yangui` & `Ons Rekik`
- **Tâche 1.1** : Créer l'entité JPA `Payment.java` (`id`, `orderId`, `customerId`, `amount`, `status`, `paymentMethod`, `transactionDate`) dans `payment-service/.../model/`.
- **Tâche 1.2** : Créer `PaymentRepository.java` dans `payment-service/.../repository/`.
- **Tâche 1.3** : Mettre en place la configuration Spring WS `WebServiceConfig.java` pour exposer le WSDL généré à partir de `payment.xsd`.
- **Tâche 1.4** : Créer la classe `PaymentEndpoint.java` annotée avec `@Endpoint` et `@PayloadRoot` pour intercepter `processPaymentRequest`.
- **Validation** : Accéder au WSDL généré sur `http://localhost:8082/ws/payment.wsdl`.

#### 2. Domaine gRPC — Order Service (Modèle Commande & Contrat Protobuf)
- **Développeurs (Binôme)** : `Mahdi Zouari` & `Melek Rekik`
- **Tâche 1.5** : Créer l'entité JPA `Order.java` (`id`, `customerId`, `productId`, `quantity`, `totalPrice`, `status`, `createdAt`) dans `order-service/.../model/`.
- **Tâche 1.6** : Créer `OrderRepository.java` dans `order-service/.../repository/`.
- **Tâche 1.7** : Vérifier la compilation du fichier `.proto` et créer la classe squelette `OrderGrpcServiceImpl.java` héritant de `OrderGrpcServiceGrpc.OrderGrpcServiceImplBase` dans `order-service/.../grpc/`.
- **Validation** : Le projet compile sans erreur via `mvn clean compile`.

#### 3. Domaine REST — Product Service (Catalogue & Stock)
- **Développeurs (Binôme)** : `Yassine Guemazi` & `Slim Sousou`
- **Tâche 1.8** : Créer l'entité JPA `Product.java` (`id`, `name`, `description`, `price`, `stockQuantity`, `category`) dans `product-service/.../model/`.
- **Tâche 1.9** : Créer l'interface Spring Data JPA `ProductRepository.java` dans `product-service/.../repository/`.
- **Tâche 1.10** : Créer `ProductDTO.java` avec validations Jakarta (`@NotNull`, `@Positive`, `@NotBlank`).
- **Tâche 1.11** : Créer le contrôleur `ProductController.java` avec les routes :
  - `GET /api/v1/products` (liste des produits)
  - `POST /api/v1/products` (création produit)
  - `GET /api/v1/products/{id}` (détail produit)
- **Validation** : Tester via Swagger UI sur `http://localhost:8081/swagger-ui.html`.

#### 4. Passerelle & Coordination Infrastructure
- **Développeur** : `Moataz Triki` (Team Leader)
- **Tâche 1.12** : Vérifier que les 4 bases de données et RabbitMQ démarrent bien avec `docker compose up -d`.
- **Tâche 1.13** : Configurer la classe de routage dans `api-gateway` pour vérifier que `http://localhost:8080/api/v1/products` redirige bien vers le Product Service.
- **Tâche 1.14** : Valider les Pull Requests de chaque membre sur GitHub vers `develop`.

---

## 🔵 SPRINT 2 : Intégration Inter-Services Réelle (Semaine 2)

> **Objectif** : Connecter les services entre eux avec 2 protocoles différents + RabbitMQ.

### Répartition des Tâches :

#### 1. Événements Asynchrones RabbitMQ & Streaming gRPC
- **Développeuses (Binôme)** : `Ons Yangui` & `Ons Rekik`
- **Tâche 2.1** : Dans `notification-service`, créer un consommateur `@RabbitListener` pour intercepter l'événement `OrderCreatedEvent` et sauvegarder la notification dans MongoDB (`notifications_db`).
- **Tâche 2.2** : Créer l'endpoint REST `GET /api/v1/notifications/{customerId}` pour consulter l'historique des alertes.
- **Tâche 2.3** : Implémenter la méthode server-streaming `StreamOrderStatus` dans `order-service` pour streamer les changements d'état (`PENDING` ➔ `CONFIRMED` ➔ `PAID` ➔ `SHIPPED`).
- **Validation** : Tester la réception des messages sur RabbitMQ (`http://localhost:15672`) et le streaming avec un client gRPC.

#### 2. Appel Réel gRPC : Order Service ➜ Product Service
- **Développeurs (Binôme)** : `Mahdi Zouari` & `Slim Sousou`
- **Tâche 2.4** : Dans `order-service`, créer le client gRPC `ProductGrpcClient.java` pour interroger `product-service` et vérifier si le stock est suffisant avant de créer la commande.
- **Tâche 2.5** : Configurer une **Deadline** explicite (timeout de 3 secondes côté client gRPC).
- **Validation** : Si le stock est insuffisant, gRPC retourne le statut `FAILED_PRECONDITION`.

#### 3. Appel Réel SOAP : Order Service ➜ Payment Service
- **Développeurs (Binôme)** : `Yassine Guemazi` & `Melek Rekik`
- **Tâche 2.6** : Dans `order-service`, configurer un `WebServiceTemplate` pour envoyer la requête SOAP `processPaymentRequest` vers `payment-service:8082/ws`.
- **Tâche 2.7** : Traiter la réponse SOAP et mettre à jour le statut de la commande en `PAID` ou `PAYMENT_FAILED`.
- **Tâche 2.8** : Gérer les **SOAP Faults** en cas d'échec bancaire.
- **Validation** : Une commande créée déclenche automatiquement un paiement enregistré dans MySQL.

#### 4. Orchestration & Événement Order
- **Développeur** : `Moataz Triki` (Team Leader)
- **Tâche 2.9** : Configurer l'émetteur `RabbitTemplate` dans `order-service` pour publier `OrderCreatedEvent` sur l'exchange `order.exchange`.
- **Tâche 2.10** : Vérifier le routage Gateway de tous les endpoints applicatifs.

---

## 🟡 SPRINT 3 : Résilience, Sécurité & Tests (Semaine 3)

> **Objectif** : Rendre l'architecture robuste, tolérante aux pannes, sécurisée et testée.

### Répartition des Tâches :

#### 1. Résilience & Tolérance aux Pannes (Resilience4j)
- **Développeuses (Binôme)** : `Ons Yangui` & `Ons Rekik`
- **Tâche 3.1** : Configurer un **Circuit Breaker** Resilience4j sur l'appel vers `payment-service`.
- **Tâche 3.2** : Implémenter une méthode de repli (`fallbackMethod`) : si le paiement ne répond pas, la commande passe en `PAYMENT_PENDING` avec retry automatique.
- **Tâche 3.3** : Préparer la simulation de panne pour la soutenance : couper le conteneur `payment-service` et montrer que l'application ne plante pas.
- **Tâche 3.4** : Écrire les tests unitaires JUnit 5 pour le service Payment et Notification.

#### 2. Tests Unitaires & Intégration gRPC et REST
- **Développeurs (Binôme)** : `Mahdi Zouari` & `Melek Rekik`
- **Tâche 3.5** : Écrire les tests unitaires pour `ProductService` (JUnit 5 + Mockito).
- **Tâche 3.6** : Écrire les tests d'intégration `@SpringBootTest` avec `MockMvc` pour l'API REST.
- **Tâche 3.7** : Écrire les tests du service gRPC avec `InProcessChannel`.

#### 3. Traçage Distribué avec Zipkin (Bonus)
- **Développeurs (Binôme)** : `Yassine Guemazi` & `Slim Sousou`
- **Tâche 3.8** : Activer Micrometer Tracing + OpenTelemetry sur chaque microservice pour propager l'en-tête `traceparent`.
- **Tâche 3.9** : Visualiser sur `http://localhost:9411` le parcours d'une requête traversant Gateway ➔ Order ➔ Product ➔ Payment.

#### 4. Sécurité JWT sur API Gateway (Bonus)
- **Développeur** : `Moataz Triki` (Team Leader)
- **Tâche 3.10** : Configurer Spring Security + Filtre JWT sur `api-gateway`.
- **Tâche 3.11** : Créer l'endpoint d'authentification `/api/v1/auth/login` générant un token JWT signé.
- **Tâche 3.12** : Protéger les routes sensibles de la Gateway.

---

## 🔴 SPRINT 4 : Documentation, Postman & Soutenance (Semaine 4)

> **Objectif** : Finaliser tous les livrables notés et s'entraîner pour avoir 20/20.

### Répartition des Tâches :

#### 1. Collection Postman Complète & Tests Automatisés
- **Développeuses (Binôme)** : `Ons Yangui` & `Ons Rekik`
- **Tâche 4.1** : Construire la collection Postman officielle dans `postman/SOA-E-Commerce.postman_collection.json`.
- **Tâche 4.2** : Configurer les environnements Postman (variables dynamiques pour les tokens JWT et IDs générés).
- **Tâche 4.3** : Rédiger la section du rapport sur la partie SOAP, Événements asynchrones et Résilience.

#### 2. Manifestes Kubernetes (Bonus) & Scripts
- **Développeurs (Binôme)** : `Yassine Guemazi` & `Slim Sousou`
- **Tâche 4.4** : Rédiger les manifestes `Deployment` et `Service` YAML dans `k8s/` pour chaque microservice.
- **Tâche 4.5** : Écrire les scripts `curl` et `grpcurl` pour tester sans interface graphique.

#### 3. Rapport Final & Pipeline CI/CD
- **Développeurs (Binôme)** : `Mahdi Zouari` & `Melek Rekik` + `Moataz Triki`
- **Tâche 4.6** : Rédiger les parties architecture, justification des protocoles (REST vs gRPC vs SOAP) et difficultés rencontrées.
- **Tâche 4.7** : Configurer le pipeline GitHub Actions dans `.github/workflows/ci.yml` pour compiler et tester automatiquement le projet à chaque push.

#### 4. Répétition de la Soutenance & Quiz Blanc (Tous ensemble)
- **Équipe au complet (7 membres)** :
  - Démonstration chronométrée de 15 minutes en direct (lancement en 1 commande `docker compose up`, passage d'une commande, simulation de panne).
  - Entraînement individuel : chaque étudiant répond aux questions de cours sur les protocoles des autres.
