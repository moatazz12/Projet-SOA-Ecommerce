# 🏃‍♂️ Feuille de Route Agile — Attribution 100% Aléatoire & Équitable

> **Projet SOA 2026** — Plateforme E-Commerce Multi-Vendeurs  
> **Équipe de 7 Ingénieurs** : Moataz Triki, Mahdi Zouari, Melek Rekik, Yassine Guemazi, Ons Yangui, Ons Rekik, Slim Sousou.  
> **Principe Agile du Tirage au Sort (Random Swarming)** :
> - 🎲 **100% Aléatoire** : Aucun rôle ni binôme n'est figé. Tout le monde est traité de manière strictement égale.
> - 👥 **Format par Sprint** :
>   - **3 tâches en Binôme** (3 × 2 = 6 développeurs)
>   - **1 tâche en Solo** (1 × 1 = 1 développeur)
>   - *Total = 7 membres actifs sur chaque sprint !*
> - 🔄 **Tirage au début de chaque Sprint** : Pendant la réunion de planification, l'équipe tire au sort qui prend quel bloc de tâches !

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

### Les 4 Blocs de Tâches à Tirer au Sort :

#### 🎲 Bloc A `[Binôme : 2 Développeurs]` — Domaine SOAP (Payment Service)
- **Tâche 1.1** : Créer l'entité JPA `Payment.java` et `PaymentRepository.java` dans `payment-service/`.
- **Tâche 1.2** : Configurer Spring WS (`WebServiceConfig.java`) pour publier le contrat WSDL (`wsdl/payment.wsdl` et `xsd/payment.xsd`) et exposer le service SOAP.
- **Tâche 1.3** : Créer la classe `PaymentEndpoint.java` (`@Endpoint`, `@PayloadRoot`) pour intercepter `processPaymentRequest`.
- **Critère de validation** : Accéder au WSDL sur `http://localhost:8082/ws/payment.wsdl`.

#### 🎲 Bloc B `[Binôme : 2 Développeurs]` — Domaine gRPC (Order Service)
- **Tâche 1.4** : Créer l'entité JPA `Order.java` et `OrderRepository.java` dans `order-service/`.
- **Tâche 1.5** : Vérifier la compilation du fichier Protobuf `order_service.proto`.
- **Tâche 1.6** : Créer le squelette de service `OrderGrpcServiceImpl.java` qui implémente les méthodes générées par gRPC.
- **Critère de validation** : Le service compile sans erreur avec `mvn clean compile`.

#### 🎲 Bloc C `[Binôme : 2 Développeurs]` — Domaine REST (Product Service)
- **Tâche 1.7** : Créer l'entité JPA `Product.java`, `ProductRepository.java` et le DTO avec validation Jakarta (`@NotNull`, `@Positive`).
- **Tâche 1.8** : Créer `ProductController.java` (`GET /api/v1/products`, `POST /api/v1/products`, `GET /api/v1/products/{id}`).
- **Critère de validation** : Tester les requêtes via Swagger UI sur `http://localhost:8081/swagger-ui.html`.

#### 🎲 Bloc D `[Solo : 1 Développeur]` — Passerelle Gateway & Docker Compose
- **Tâche 1.9** : Lancer l'infrastructure avec `docker compose up -d` et vérifier la santé de Postgres, MySQL, Mongo et RabbitMQ.
- **Tâche 1.10** : Valider que la route `/api/v1/products` de `api-gateway` redirige bien vers le Product Service sur le port 8080.
- **Tâche 1.11** : Coordonner et valider les Pull Requests de l'équipe vers la branche `develop`.

---

## 🔵 SPRINT 2 : Intégration Inter-Services Réelle (Semaine 2)

> **Objectif** : Connecter les services entre eux avec 2 protocoles différents + RabbitMQ.

### Les 4 Blocs de Tâches à Tirer au Sort :

#### 🎲 Bloc A `[Binôme : 2 Développeurs]` — RabbitMQ & Streaming gRPC
- **Tâche 2.1** : Dans `notification-service`, créer un consommateur `@RabbitListener` pour intercepter `OrderCreatedEvent` et stocker la notification dans MongoDB.
- **Tâche 2.2** : Créer l'endpoint REST `GET /api/v1/notifications/{customerId}` pour consulter ses alertes.
- **Tâche 2.3** : Implémenter la méthode server-streaming `StreamOrderStatus` dans `order-service` pour streamer les états en continu.
- **Critère de validation** : Message reçu visible dans RabbitMQ (`http://localhost:15672`) et stream gRPC fonctionnel.

#### 🎲 Bloc B `[Binôme : 2 Développeurs]` — Appel SOAP : Order ➜ Payment
- **Tâche 2.4** : Dans `order-service`, configurer `WebServiceTemplate` pour appeler le service SOAP de paiement.
- **Tâche 2.5** : Mettre à jour le statut de la commande (`PAID` ou `PAYMENT_FAILED`) en fonction du retour SOAP.
- **Tâche 2.6** : Gérer les **SOAP Faults** en cas d'échec de la transaction bancaire.
- **Critère de validation** : La création d'une commande déclenche un paiement enregistré dans MySQL.

#### 🎲 Bloc C `[Binôme : 2 Développeurs]` — Appel gRPC : Order ➜ Product & Cache Redis
- **Tâche 2.7** : Dans `order-service`, créer le client `ProductGrpcClient.java` pour vérifier et réserver le stock dans `product-service` (Pattern SAGA).
- **Tâche 2.8** : Configurer la **Deadline** gRPC (timeout strict de 3 secondes).
- **Tâche 2.9** : Configurer le cache distribué Redis avec `@Cacheable` dans `product-service` pour booster le catalogue de produits.
- **Critère de validation** : Stock décrémenté via gRPC et lectures du catalogue servies directement depuis la mémoire Redis.

#### 🎲 Bloc D `[Solo : 1 Développeur]` — Publication RabbitMQ & Routage
- **Tâche 2.9** : Coder l'émetteur `RabbitTemplate` dans `order-service` pour émettre `OrderCreatedEvent`.
- **Tâche 2.10** : Vérifier que toutes les routes inter-services sont opérationnelles depuis l'API Gateway.

---

## 🟡 SPRINT 3 : Résilience, Sécurité & Tests (Semaine 3)

> **Objectif** : Rendre l'architecture robuste, tolérante aux pannes, sécurisée et testée.

### Les 4 Blocs de Tâches à Tirer au Sort :

#### 🎲 Bloc A `[Binôme : 2 Développeurs]` — Résilience & Tolérance aux Pannes
- **Tâche 3.1** : Configurer le **Circuit Breaker** Resilience4j sur l'appel SOAP vers Payment Service.
- **Tâche 3.2** : Implémenter la méthode de repli (*fallbackMethod*) pour gérer l'indisponibilité du service bancaire sans faire planter l'application.
- **Tâche 3.3** : Préparer la démonstration de simulation de panne pour la soutenance (couper le conteneur `payment-service`).

#### 🎲 Bloc B `[Binôme : 2 Développeurs]` — Sécurité JWT & Authentification
- **Tâche 3.4** : Configurer Spring Security et le filtre JWT sur `api-gateway`.
- **Tâche 3.5** : Créer l'endpoint `/api/v1/auth/login` générant un token JWT signé.
- **Tâche 3.6** : Protéger les routes sensibles de la passerelle.

#### 🎲 Bloc C `[Binôme : 2 Développeurs]` — Tests Unitaires & Intégration
- **Tâche 3.7** : Écrire les tests unitaires JUnit 5 + Mockito sur les couches Service de l'application.
- **Tâche 3.8** : Écrire le test d'intégration `@SpringBootTest` avec `MockMvc` pour l'API REST.
- **Tâche 3.9** : Écrire le test d'intégration gRPC avec `InProcessChannel`.

#### 🎲 Bloc D `[Solo : 1 Développeur]` — Traçage Distribué Zipkin (Bonus)
- **Tâche 3.10** : Activer Micrometer Tracing et OpenTelemetry sur chaque microservice.
- **Tâche 3.11** : Visualiser sur `http://localhost:9411` la propagation de la trace inter-services.

---

## 🔴 SPRINT 4 : Documentation, Postman & Soutenance (Semaine 4)

> **Objectif** : Finaliser tous les livrables notés et s'entraîner pour avoir 20/20.

### Les 4 Blocs de Tâches à Tirer au Sort :

#### 🎲 Bloc A `[Binôme : 2 Développeurs]` — Collection Postman Officielle
- **Tâche 4.1** : Construire la collection Postman officielle dans `postman/SOA-E-Commerce.postman_collection.json`.
- **Tâche 4.2** : Configurer les tests automatisés (assertions sur codes HTTP 200, 201, 400 et validation du schéma JSON).

#### 🎲 Bloc B `[Binôme : 2 Développeurs]` — CI/CD & Kubernetes (Bonus)
- **Tâche 4.3** : Mettre en place le pipeline GitHub Actions `.github/workflows/ci.yml` pour builder et tester le projet à chaque commit.
- **Tâche 4.4** : Écrire les manifestes Kubernetes (`Deployment`, `Service`) dans `k8s/` pour chaque microservice.

#### 🎲 Bloc C `[Binôme : 2 Développeurs]` — Rapport Final (8 à 12 pages)
- **Tâche 4.5** : Coordonner et harmoniser la rédaction du rapport PDF officiel.
- **Tâche 4.6** : Rédiger la justification comparative approfondie des 3 protocoles (REST vs gRPC vs SOAP) et les choix d'architecture.

#### 🎲 Bloc D `[Solo : 1 Développeur]` — Scripts de Démo & Répétition
- **Tâche 4.7** : Rédiger les scripts `curl` et `grpcurl` pour tester en terminal.
- **Tâche 4.8** : Organiser la répétition chronométrée de 15 minutes avec quiz blanc sur papier pour toute l'équipe.
