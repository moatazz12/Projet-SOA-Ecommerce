# Guide de Démonstration Live — Soutenance Projet SOA E-Commerce (MOSAIK Market)

> **Public** : Jury & Mme Ghada  
> **Durée cible** : **12 à 14 minutes** (6 Actes en direct, zéro slide figée)  
> **Architecture démontrée** : Microservices hétérogènes **REST + GraphQL + gRPC + SOAP/WSDL + RabbitMQ + Resilience4j + JWT/RBAC + Zipkin**, orchestrés par le pattern **SAGA**.

---

## 0. Pré-requis & Lancement en 1 Commande (à exécuter 5 min avant)

### Vérification complète en 1 commande

```powershell
powershell -ExecutionPolicy Bypass -File scripts/demo-soutenance-check.ps1
```

Ce script vérifie automatiquement :
- Les **13 conteneurs Docker** (`Up` et sains) : `soa-frontend`, `api-gateway`, `product-service`, `order-service`, `payment-service`, `notification-service`, `product-db` (PostgreSQL), `order-db` (PostgreSQL), `payment-db` (MySQL), `notification-db` (MongoDB), `rabbitmq`, `redis`, `zipkin`.
- Le Frontend PWA (`http://localhost:3001/healthz` et `/manifest.webmanifest`).
- L’API Gateway (`http://localhost:8088/actuator/health` -> `UP`), Zipkin (`http://localhost:9411`) et RabbitMQ (`http://localhost:15672`).
- Les **20 articles** du catalogue en **REST** et en **GraphQL**, les **5 articles isolés** de *NovaTech Studio*, le Circuit Breaker `CLOSED` et la présence d’au moins **1 commande en attente** pour l’Acte 5.

> Si un conteneur manquait avant la séance : `docker compose up -d` puis relancer `scripts/demo-soutenance-check.ps1`.

### URLs & Identifiants de Démonstration

| Service / Interface | URL | Identifiants / Notes |
|---|---|---|
| **Application Web & PWA Mobile** | `http://localhost:3001` | Ouvrir 1 fenêtre Desktop (`1280×800`) + 1 fenêtre Mobile (`F12 -> 390×844`) |
| **API Gateway (JWT + Routage)** | `http://localhost:8088` | Health : `http://localhost:8088/actuator/health` |
| **Zipkin Distributed Tracing** | `http://localhost:9411` | Traces multi-services Micrometer |
| **RabbitMQ Management** | `http://localhost:15672` | `guest` / `guest` (queue `order.paid` + DLQ) |
| **WSDL Paiement SOAP** | `http://localhost:8082/ws/payment.wsdl` | Contrat XML/XSD Spring-WS |

| Profil | Identifiant | Mot de passe | Rôle / Périmètre |
|---|---|---|---|
| **Client Acheteur** | `client` | `client123` | `ROLE_CLIENT` — Achats, Panier SAGA, Commandes & Notifications |
| **Vendeur Boutique** | `seller` | `seller123` | `ROLE_SELLER` — Boutique isolée **NovaTech Studio** (5 articles) |
| **Administrateur SOA** | `admin` | `admin123` | `ROLE_ADMIN` — Supervision Resilience4j, Benchmark GraphQL, Sécurité JWT |

---

## Plan Chronométré des 6 Actes

| Acte | Thème & Protocoles démontrés | Durée |
|---|---|---|
| **Acte 1** | Accueil Multi-Vendeurs Web + Mobile PWA & Inscription Boutique Isolée | ~1 min 30 |
| **Acte 2** | Expérience Client Web (REST) & Mobile (Bottom Nav + GraphQL anti over-fetching) | ~2 min 00 |
| **Acte 3** | Scénario Nominal SAGA (gRPC -> SOAP -> RabbitMQ -> MongoDB) + Annulation & Remboursement | ~2 min 30 |
| **Acte 4** | Scénarios d’Échec Bancaire SOAP Fault (`0002` & `0009`) & Compensation Automatique | ~2 min 00 |
| **Acte 5** | Panne Réelle Docker (`payment-service`), Fallback Resilience4j `202` & Validation Vendeur | ~2 min 30 |
| **Acte 6** | Console Admin SOA : Circuit Breaker, REST vs GraphQL (octets), JWT 401/RBAC & Zipkin | ~2 min 30 |

---

## Acte 1 — Accueil Multi-Vendeurs Web + Mobile PWA (`0:00 – 1:30`)

### Actions à l’écran
1. Afficher côte à côte le **navigateur Desktop** (`http://localhost:3001`) et la **vue Mobile** (`DevTools 390×844` ou smartphone PWA).
2. Montrer la page d’accueil **MOSAIK Market** :
   - Visuel **3D multi-catégories** (Informatique, Smartphones, Audio, Accessoires, Maison).
   - Les 3 accès rapides démo (`Client Acheteur`, `Vendeur Boutique`, `Administrateur`).
3. Cliquer sur l’onglet **`Créer un compte`**, sélectionner le rôle **`Vendeur Boutique`** et montrer l’apparition dynamique du champ **`Nom de votre boutique`**.
4. Mentionner le support **PWA** (`/manifest.webmanifest` installable sur mobile).

### Discours clé (à dire à Mme Ghada)
> *« Voici MOSAIK Market, notre marketplace multi-vendeurs. Chaque vendeur s’inscrit avec son nom de boutique : la Gateway génère un jeton JWT signé HS256 et isole automatiquement son catalogue. L’interface est également une Progressive Web App prête pour mobile. »*

---

## Acte 2 — Expérience Client Web (REST) & Mobile (GraphQL) (`1:30 – 3:30`)

### Actions à l’écran
1. Se connecter avec **`client` / `client123`** sur Web et Mobile.
2. Sur **Mobile (`< 768 px`)** :
   - Montrer la **Bottom Navigation Bar** native en bas de l’écran (`Boutique`, `Commandes`, `Alertes`, `Panier`).
   - Expliquer que le frontend bascule **automatiquement** en mode **`/graphql`** sur mobile (`window.innerWidth < 768`) pour éviter l’over-fetching réseau sur 4G/5G.
3. Sur **Web** (mode **`REST`** via `/api/v1/products`) :
   - Constater les **20 articles** multi-vendeurs en grille 3D interactive.
   - Tester le **tri par prix** (ex. Prix croissant / décroissant) et le filtre par catégorie ou boutique.
   - Cliquer sur un article (ex. *MacBook Air M4 Silver Edition* ou *iPad Mini Starlight Studio*) pour ouvrir la **Fiche Produit Détaillée** (`ProductDetailModal`) : points forts, stock en temps réel et **3 recommandations similaires**.
   - Cliquer sur **`Ajouter au panier`**.

### Discours clé
> *« Côté client, la version Desktop consomme l’API REST classique, tandis que la version Mobile bascule automatiquement sur GraphQL (`/graphql`) pour ne récupérer que les champs strictement nécessaires à l’écran. »*

---

## Acte 3 — Scénario Nominal SAGA & Remboursement (`3:30 – 6:00`)

### Actions à l’écran
1. Ouvrir le panier (`Mon Panier`), vérifier le moyen de paiement sélectionné : **`Carte Bancaire Visa •••• 4242`**.
2. Cliquer sur **`Valider & Payer`**.
3. Montrer le résultat immédiat :
   - Statut **`Confirmée & Payée`** (`CONFIRMED`).
   - Chaîne exécutée en temps réel :
     1. **API Gateway** valide le JWT (`ROLE_CLIENT`).
     2. **Order Service** réserve le stock via **gRPC** (`ReserveStock` sur `product-service:9091`).
     3. **Order Service** appelle le paiement **SOAP** (`processPayment` sur `payment-service:8082/ws`, persisté dans MySQL).
     4. **Order Service** publie l’événement asynchrone `OrderPaid` sur **RabbitMQ** (`order.paid`).
     5. **Notification Service** consomme l’événement et stocke l’alerte dans **MongoDB**.
4. Aller dans **`Notifications`** (ou `Alertes` sur mobile) pour montrer la notification fraîchement créée par MongoDB.
5. Aller dans **`Mes Commandes`**, repérer la commande `Confirmée & Payée`, puis cliquer sur **`Annuler & Rembourser`** -> **`Oui, rembourser`**.
   - Observer la transition instantanée vers **`Annulée · Remboursée`** (`COMPENSATED`) : appel SOAP de remboursement + **gRPC `ReleaseStock`** qui recrédite automatiquement le stock dans PostgreSQL/Redis !

### Discours clé
> *« Nous avons implémenté une SAGA orchestrée synchrone sur la partie critique (réservation gRPC + paiement SOAP), suivie d’une chorégraphie asynchrone RabbitMQ vers MongoDB pour les notifications. En cas d’annulation client, la SAGA exécute la compensation inverse et libère immédiatement le stock via gRPC. »*

---

## Acte 4 — Scénarios d’Échec Bancaire SOAP Fault (`6:00 – 8:00`)

### Actions à l’écran
1. Ajouter un article au panier (noter son **stock actuel** sur la carte produit, ex. `16`).
2. **Cas 4A — Carte Expirée** : dans `Mon Panier`, choisir **`Carte Expirée •••• 0002`** puis cliquer sur **`Valider & Payer`**.
   - Observer l’alerte client propre, **sans aucun jargon technique** :  
     *« Carte bancaire expirée · Aucun montant débité »*.
3. **Cas 4B — Solde / Plafond Insuffisant** : choisir **`Carte Plafond Atteint •••• 0009`** puis cliquer sur **`Valider & Payer`**.
   - Alerte propre : *« Autorisation refusée par votre banque · Aucun montant débité »*.
4. Revenir sur le catalogue et rafraîchir : **le stock est intact** (réservé puis immédiatement libéré par gRPC `ReleaseStock`), et dans `Mes Commandes` les tentatives refusées apparaissent en **`Annulée · Remboursée`** (`COMPENSATED`).

### Discours clé
> *« Quand le service SOAP renvoie un `SoapFault` métier (`CARD_EXPIRED` ou `INSUFFICIENT_FUNDS`), Order Service déclenche automatiquement l’action compensatoire gRPC `ReleaseStock`, passe la commande en `COMPENSATED` et traduit l’erreur en message clair pour l’acheteur sans exposer de stacktrace. »*

---

## Acte 5 — Panne Réelle Docker, Fallback Resilience4j & Portail Vendeur (`8:00 – 10:30`)

### Actions à l’écran
1. Dans un terminal visible par le jury, provoquer une **panne réelle** du microservice bancaire :
   ```powershell
   docker stop payment-service
   ```
2. Retourner dans le navigateur Client, ajouter un article de **NovaTech Studio** (ex. *iPad Mini Starlight Studio*) au panier et payer avec **`Visa •••• 4242`**.
   - Observer le comportement **zéro crash** grâce à **Resilience4j** (`Retry` + `CircuitBreaker` + Fallback) :
     - HTTP **`202 Accepted`**, statut **`Validation en cours`** (`PENDING_PAYMENT_RETRY`).
     - Le stock reste réservé, aucun message d’erreur brutal n’apparaît.
3. Redémarrer le conteneur de paiement :
   ```powershell
   docker start payment-service
   ```
4. Basculer sur le compte **Vendeur Boutique** (`seller` / `seller123`) via le menu profil en haut à droite :
   - Dans **`Ma Boutique`**, montrer l’isolation stricte : **5 articles uniquement** appartenant à *NovaTech Studio*.
   - Aller dans **`Ventes & Suivi`** : le bandeau ambre signale les commandes **`En attente de validation`**.
   - **Cas 5A — Accepter une commande (`Valider la commande`)** : clique **`Valider la commande`** sur la 1ʳᵉ commande en attente (`POST /api/v1/orders/{id}/approve`) ➔ passe en **`Confirmée & Payée`** (`CONFIRMED`), déclenche RabbitMQ -> MongoDB et notifie le client !
   - **Cas 5B — Refuser une commande en attente (`Refuser & Rembourser`)** : sur une autre commande en attente, cliquer sur **`Refuser & Rembourser`** (`POST /api/v1/orders/{id}/cancel`) ➔ libère immédiatement le stock via gRPC `ReleaseStock` et passe la commande en **`Annulée · Remboursée`** (`COMPENSATED`).

### Discours clé
> *« Même si le conteneur `payment-service` tombe en pleine charge, la plateforme ne crashe jamais : Resilience4j isole la panne et bascule la commande en mode dégradé `202 PENDING_PAYMENT_RETRY`. Dès que le service revient, le vendeur NovaTech Studio peut valider la commande en un clic depuis son portail isolé. »*

---

## Acte 6 — Console Admin SOA : Supervision, GraphQL, JWT & Zipkin (`10:30 – 13:00`)

### Actions à l’écran
1. Basculer sur le compte **Administrateur** (`admin` / `admin123`) -> arrivée sur l’onglet **`Supervision`**.
   - Montrer les KPIs temps réel (Catalogue PostgreSQL/Redis, Commandes, Compensations SAGA, Notifications MongoDB, état du **Circuit Breaker `paymentService`**).
   - Montrer la section **Outils SOA** (Swagger REST, GraphiQL, WSDL, RabbitMQ, Zipkin).
2. Aller sur l’onglet **`Catalogue`** (en tant qu’Admin, le panneau technique est ouvert) :
   - Cliquer sur le comparateur **REST vs GraphQL** (`Comparer REST vs GraphQL`).
   - Décocher quelques champs GraphQL (ex. garder `id`, `name`, `price`) et montrer le gain mesuré en **octets (Bytes)** et en latence.
3. Aller sur l’onglet **`Sécurité JWT`** :
   - Cliquer sur **`Tester un appel sans JWT (401)`** -> prouver que l’API Gateway bloque `GET /api/v1/orders` avec **`HTTP 401 Unauthorized`** (et applique le RBAC par rôle sur les routes protégées).
   - Montrer le décodeur JWT en direct (Header, Payload, rôle, compte à rebours d’expiration).
4. Ouvrir **Zipkin** (`http://localhost:9411`) dans un onglet :
   - Cliquer sur **`Run Query`** -> ouvrir une trace `POST /api/v1/orders` montrant la traversée distribuée `api-gateway` -> `order-service` -> `product-service` (gRPC) -> `payment-service` (SOAP) -> `notification-service` (RabbitMQ).

### Discours clé
> *« Pour conclure, l’espace Administrateur expose toute l’observabilité SOA : état du Circuit Breaker, mesure exacte de l’anti over-fetching GraphQL en octets face à REST, validation stricte de la sécurité JWT/RBAC à la Gateway et traçabilité distribuée de bout en bout dans Zipkin. »*

---

## Checklist de Secours (en cas d’imprévu pendant la soutenance)

- **Une commande reste bloquée si `payment-service` vient tout juste de redémarrer** : attendre ~10–15 secondes que Spring Boot écoute sur `:8082` (`docker logs --tail 15 payment-service`) puis re-cliquer sur **`Valider la commande`**.
- **Vérifier RabbitMQ en live** : `http://localhost:15672` (`guest` / `guest`) -> onglet *Queues and Streams* -> `order.paid` & `order.paid.dlq`.
- **Relancer la vérification globale** à tout moment :
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts/demo-soutenance-check.ps1
  ```
