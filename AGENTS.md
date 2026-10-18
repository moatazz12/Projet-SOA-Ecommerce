# Projet SOA E-Commerce — Directives Agents

## Contexte

Ce dépôt contient une **plateforme e-commerce multi-vendeurs** en architecture **microservices** avec :
- **Product Service** (REST) — Port 8081
- **Order Service** (gRPC) — Port 9090
- **Payment Service** (SOAP) — Port 8082
- **Notification Service** (REST + RabbitMQ) — Port 8083
- **API Gateway** (Spring Cloud Gateway) — Port 8080

**Stack** : Java 17, Spring Boot 3.3.x, Maven, Docker, packages `jakarta.*`.

## Règles Impératives

1. **Ne jamais utiliser `javax.*`** — toujours `jakarta.*` (Spring Boot 3.x).
2. **Ne jamais mettre de secrets en dur** dans le code — utiliser les variables d'environnement.
3. **Toujours vérifier** que `docker compose up` fonctionne après chaque modification.
4. **Conventional Commits** obligatoires : `feat(scope):`, `fix(scope):`, `docs(scope):`, `test(scope):`, `chore(scope):`.
5. **Tests obligatoires** pour toute nouvelle logique métier.
