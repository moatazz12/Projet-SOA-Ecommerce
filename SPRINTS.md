# 🏃‍♂️ Feuille de Route Agile & Répartition Souple des Tâches

> **Projet SOA 2026** — Plateforme E-Commerce Multi-Vendeurs  
> **Équipe (7 membres)** : Moataz Triki, Mahdi Zouari, Melek Rekik, Yassine Guemazi, Ons Yangui, Ons Rekik, Slim Sousou.  
> **Principe de fonctionnement** :
> - 🤝 **Binômes dynamiques & tournants** : Certaines tâches se font à 2, d'autres en solo.
> - 👑 **Moataz (Lead)** code activement en binôme avec un membre différent à chaque sprint (Slim, Yassine, Melek, Mahdi...).
> - 🌸 **Ons Yangui & Ons Rekik** travaillent ensemble sur les tâches en binôme qui les concernent.
> - 🎲 **Flexibilité** : L'attribution ci-dessous est une proposition recommandée, mais vous pouvez librement permuter ou tirer au sort selon vos affinités lors du Sprint Planning !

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

### Proposition de Répartition des Tâches :

#### 1. Domaine SOAP — Payment Service
- **Binôme suggéré** : `Ons Yangui` & `Ons Rekik` *(ou choix libre)*
- **Tâche 1.1** : Créer l'entité JPA `Payment.java` et `PaymentRepository.java` dans `payment-service/`.
- **Tâche 1.2** : Configurer Spring WS (`WebServiceConfig.java`) et créer `PaymentEndpoint.java` pour traiter `processPaymentRequest`.
- **Validation** : Accéder au WSDL sur `http://localhost:8082/ws/payment.wsdl`.

#### 2. Domaine gRPC — Order Service
- **Binôme suggéré** : `Mahdi Zouari` & `Melek Rekik` *(ou choix libre)*
- **Tâche 1.3** : Créer l'entité JPA `Order.java` et `OrderRepository.java` dans `order-service/`.
- **Tâche 1.4** : Créer le squelette de service `OrderGrpcServiceImpl.java` qui implémente les méthodes de `order_service.proto`.
- **Validation** : Le projet compile sans erreur avec `mvn clean compile`.

#### 3. Domaine REST — Product Service
- **Développeur (Solo)** : `Yassine Guemazi` *(ou choix libre)*
- **Tâche 1.5** : Créer l'entité JPA `Product.java`, `ProductRepository.java` et `ProductDTO.java`.
- **Tâche 1.6** : Créer `ProductController.java` (`GET /api/v1/products`, `POST /api/v1/products`).
- **Validation** : Tester les requêtes via Swagger UI `http://localhost:8081/swagger-ui.html`.

#### 4. API Gateway & Infrastructure Docker
- **Binôme suggéré** : `Moataz Triki` & `Slim Sousou`
- **Tâche 1.7** : Démarrer et valider l'infrastructure avec `docker compose up -d` (Postgres, MySQL, Mongo, RabbitMQ).
- **Tâche 1.8** : Configurer la passerelle `api-gateway` pour vérifier que la route `/api/v1/products` redirige bien vers le Product Service.
- **Tâche 1.9** : Valider et merger les Pull Requests de l'équipe vers `develop`.

---

## 🔵 SPRINT 2 : Intégration Inter-Services Réelle (Semaine 2)

> **Objectif** : Connecter les services entre eux avec 2 protocoles différents + RabbitMQ.

### Proposition de Répartition des Tâches :

#### 1. Événements Asynchrones RabbitMQ & Streaming gRPC
- **Binôme suggéré** : `Ons Yangui` & `Ons Rekik`
- **Tâche 2.1** : Dans `notification-service`, créer un `@RabbitListener` pour consommer `OrderCreatedEvent` et stocker l'alerte dans MongoDB.
- **Tâche 2.2** : Créer l'endpoint REST `GET /api/v1/notifications/{customerId}`.
- **Tâche 2.3** : Implémenter le Server-Streaming `StreamOrderStatus` dans `order-service` pour suivre l'état de commande en direct.

#### 2. Intégration SOAP : Order Service ➜ Payment Service
- **Binôme suggéré** : `Moataz Triki` & `Yassine Guemazi`
- **Tâche 2.4** : Dans `order-service`, configurer `WebServiceTemplate` pour appeler le service SOAP de paiement.
- **Tâche 2.5** : Récupérer la réponse du paiement et mettre à jour le statut de la commande (`PAID` ou `PAYMENT_FAILED`).
- **Tâche 2.6** : Gérer les **SOAP Faults** en cas d'erreur bancaire.

#### 3. Intégration gRPC : Order Service ➜ Product Service
- **Binôme suggéré** : `Mahdi Zouari` & `Slim Sousou`
- **Tâche 2.7** : Coder le client `ProductGrpcClient.java` dans `order-service` pour vérifier et décrémenter le stock dans `product-service`.
- **Tâche 2.8** : Configurer la **Deadline** gRPC (timeout explicite de 3 secondes).

#### 4. Publication de Messages RabbitMQ
- **Développeur (Solo)** : `Melek Rekik`
- **Tâche 2.9** : Coder la publication de l'événement `OrderCreatedEvent` avec `RabbitTemplate` dans `order-service`.

---

## 🟡 SPRINT 3 : Résilience, Sécurité & Tests (Semaine 3)

> **Objectif** : Rendre l'architecture robuste, tolérante aux pannes, sécurisée et testée.

### Proposition de Répartition des Tâches :

#### 1. Résilience & Tolérance aux Pannes (Resilience4j)
- **Binôme suggéré** : `Ons Yangui` & `Ons Rekik`
- **Tâche 3.1** : Configurer le **Circuit Breaker** Resilience4j sur l'appel SOAP du paiement.
- **Tâche 3.2** : Créer la méthode de repli (*fallbackMethod*) pour garder la commande en attente si la banque est coupée.
- **Tâche 3.3** : Préparer la démo de panne simulée pour la soutenance (éteindre le conteneur payment).

#### 2. Sécurité JWT & Authentification sur la Gateway
- **Binôme suggéré** : `Moataz Triki` & `Melek Rekik`
- **Tâche 3.4** : Configurer Spring Security et le filtre JWT sur `api-gateway`.
- **Tâche 3.5** : Créer l'endpoint `/api/v1/auth/login` et sécuriser les routes critiques.

#### 3. Traçage Distribué avec Zipkin (Bonus)
- **Développeur (Solo)** : `Slim Sousou`
- **Tâche 3.6** : Activer Micrometer Tracing et OpenTelemetry pour visualiser le flux inter-services sur `http://localhost:9411`.

#### 4. Tests Unitaires & Intégration
- **Binôme suggéré** : `Mahdi Zouari` & `Yassine Guemazi`
- **Tâche 3.7** : Écrire les tests unitaires JUnit 5 + Mockito pour la logique de commande et de produit.
- **Tâche 3.8** : Écrire le test d'intégration REST avec `MockMvc`.
- **Tâche 3.9** : Écrire le test d'intégration gRPC avec `InProcessChannel`.

---

## 🔴 SPRINT 4 : Documentation, Postman & Soutenance (Semaine 4)

> **Objectif** : Finaliser tous les livrables notés et s'entraîner pour avoir 20/20.

### Proposition de Répartition des Tâches :

#### 1. Collection Postman & Tests Automatisés
- **Binôme suggéré** : `Ons Yangui` & `Ons Rekik`
- **Tâche 4.1** : Créer la collection Postman officielle dans `postman/SOA-E-Commerce.postman_collection.json`.
- **Tâche 4.2** : Ajouter les scripts d'assertions automatiques (tests des codes HTTP 200, 201, 400).

#### 2. Pipeline CI/CD GitHub Actions & Kubernetes (Bonus)
- **Binôme suggéré** : `Moataz Triki` & `Mahdi Zouari`
- **Tâche 4.3** : Créer le workflow GitHub Actions `.github/workflows/ci.yml` pour builder et tester le code à chaque push.
- **Tâche 4.4** : Rédiger les manifestes Kubernetes dans `k8s/` pour chaque service.

#### 3. Scripts de Test en Ligne de Commande
- **Développeur (Solo)** : `Yassine Guemazi`
- **Tâche 4.5** : Écrire les scripts `curl` et `grpcurl` pour la démonstration rapide sans interface.

#### 4. Rédaction du Rapport (8 à 12 pages) & Démo
- **Binôme suggéré** : `Melek Rekik` & `Slim Sousou` (avec toute l'équipe)
- **Tâche 4.6** : Coordonner la rédaction du rapport final (chaque étudiant rédige ~1 page et demie sur ce qu'il a développé).
- **Tâche 4.7** : Répétition générale de la présentation orale de 15 minutes + entraînement aux questions individuelles sur papier.
