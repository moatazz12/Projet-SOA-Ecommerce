# Kubernetes (Kind) & Docker — Guide de Lancement, Test & Nettoyage

> Runbook opérationnel pour déployer, tester et nettoyer la plateforme **Projet-SOA-Ecommerce** en local avec **Kubernetes (Kind)** ou **Docker Compose**.

---

## 0. Prérequis : Installer `kubectl` et `kind` (Linux, sans `sudo`)

```bash
mkdir -p "$HOME/.local/bin"
KUBECTL_VER=$(curl -fsSL https://dl.k8s.io/release/stable.txt)
curl -fsSL -o "$HOME/.local/bin/kubectl" "https://dl.k8s.io/release/${KUBECTL_VER}/bin/linux/amd64/kubectl"
curl -fsSL -o "$HOME/.local/bin/kind" "https://kind.sigs.k8s.io/dl/v0.25.0/kind-linux-amd64"
chmod +x "$HOME/.local/bin/kubectl" "$HOME/.local/bin/kind"
export PATH="$HOME/.local/bin:$PATH"
```

*(Optionnel, pour l'avoir automatiquement dans tous les futurs terminaux :)*
```bash
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc && source ~/.bashrc
```

---

## 1. Déployer le cluster Kubernetes complet de zéro (`Kind`)

Depuis la racine du dépôt (`Projet-SOA-Ecommerce`) :

```bash
# 1. Créer le cluster Kind
kind create cluster --name soa-ecommerce

# 2. Construire les 6 images locales
for svc in api-gateway product-service order-service payment-service notification-service; do
  docker build -t "soa/${svc}:latest" -f "${svc}/Dockerfile" .
done
docker build -t soa/frontend:latest ./frontend

# 3. Charger les 6 images dans Kind
for img in soa/api-gateway:latest soa/product-service:latest soa/order-service:latest soa/payment-service:latest soa/notification-service:latest soa/frontend:latest; do
  kind load docker-image "$img" --name soa-ecommerce
done

# 4. (Optionnel) Importer les images infra déjà en cache Docker pour accélérer le boot
for img in postgres:16-alpine mysql:8.0 mongo:7 rabbitmq:3-management-alpine redis:7-alpine openzipkin/zipkin:latest; do
  docker save --platform linux/amd64 "$img" | docker exec -i soa-ecommerce-control-plane ctr --namespace=k8s.io images import -
done

# 5. Valider et appliquer tous les manifestes k8s/
kubectl apply --dry-run=client -f k8s/
kubectl apply -f k8s/

# 6. Suivre le démarrage jusqu'à 16/16 Running (0 restarts)
kubectl get pods -n soa-ecommerce -w
```

---

## 2. Ouvrir les interfaces web du cluster (`port-forward`)

### Vérifier l'état des pods et services
```bash
kubectl get pods,svc -n soa-ecommerce
```

### Exposer les services sur `localhost` (terminaux séparés)
```bash
# Front-End React/Nginx -> http://localhost:3000  (proxifie aussi /api, /graphql, /actuator)
kubectl port-forward -n soa-ecommerce svc/frontend 3000:3000

# API Gateway -> http://localhost:8080/actuator/health
kubectl port-forward -n soa-ecommerce svc/api-gateway-service 8080:8080

# Zipkin Tracing UI -> http://localhost:9411
kubectl port-forward -n soa-ecommerce svc/zipkin 9411:9411

# RabbitMQ Management UI -> http://localhost:15672 (guest / guest)
kubectl port-forward -n soa-ecommerce svc/rabbitmq 15672:15672
```

### Ou tout lancer en arrière-plan
```bash
kubectl port-forward -n soa-ecommerce svc/frontend 3000:3000 >/tmp/pf-frontend.log 2>&1 &
kubectl port-forward -n soa-ecommerce svc/api-gateway-service 8080:8080 >/tmp/pf-gateway.log 2>&1 &
kubectl port-forward -n soa-ecommerce svc/zipkin 9411:9411 >/tmp/pf-zipkin.log 2>&1 &
kubectl port-forward -n soa-ecommerce svc/rabbitmq 15672:15672 >/tmp/pf-rabbit.log 2>&1 &
```

### Arrêter uniquement les `port-forward`
```bash
pkill -f "kubectl port-forward"
```

---

## 3. Diagnostic & Smoke Tests rapides

```bash
# Logs d'un microservice
kubectl logs -n soa-ecommerce deploy/api-gateway --tail=50
kubectl logs -n soa-ecommerce deploy/order-service --tail=50
kubectl logs -n soa-ecommerce deploy/product-service --tail=50
kubectl logs -n soa-ecommerce deploy/notification-service --tail=50

# Détails d'un pod en cas de problème
kubectl describe pod -n soa-ecommerce <nom-du-pod>

# Test rapide santé + Login JWT (avec port-forward 3000 actif)
curl -i http://localhost:3000/healthz
curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"admin123"}'
```

---

## 4. Nettoyage complet (Cleanup)

### Option A — Garder le cluster Kind, supprimer uniquement les pods/ressources du projet
```bash
pkill -f "kubectl port-forward" || true
kubectl delete namespace soa-ecommerce
```

### Option B — Supprimer complètement le cluster Kind (libère toute la RAM & CPU)
```bash
pkill -f "kubectl port-forward" || true
kind delete cluster --name soa-ecommerce
```

### Option C — Nettoyage Docker supplémentaire (optionnel)
```bash
# Supprimer les conteneurs/réseaux arrêtés sans perdre les images
docker system prune

# Supprimer les 6 images soa/* locales si besoin de tout reconstruire proprement
docker rmi soa/api-gateway:latest soa/product-service:latest soa/order-service:latest soa/payment-service:latest soa/notification-service:latest soa/frontend:latest
```

---

## 5. Variante Windows (PowerShell + Docker Desktop Kubernetes ou Kind)

> Sous Windows avec **Docker Desktop**, activez simplement **Settings → Kubernetes → Enable Kubernetes** : `kubectl` est déjà installé et le cluster partage directement les images Docker locales (inutile de faire `kind load`). Arrêtez d'abord Docker Compose (`docker compose stop`) pour libérer les ports `3000`, `8080`, `9411` et `15672`.

```powershell
# 1. (Optionnel, uniquement si vous préférez Kind au lieu de Docker Desktop K8s)
# winget install Kubernetes.kind
# kind create cluster --name soa-ecommerce

# 2. Construire les 6 images locales
foreach ($svc in @("api-gateway","product-service","order-service","payment-service","notification-service")) {
  docker build -t "soa/${svc}:latest" -f "${svc}/Dockerfile" .
}
docker build -t soa/frontend:latest ./frontend

# 3. Valider et déployer les 16 pods dans le namespace soa-ecommerce
kubectl apply --dry-run=client -f k8s/
kubectl apply -f k8s/
kubectl get pods -n soa-ecommerce -w

# 4. Exposer les interfaces (dans des terminaux PowerShell séparés)
kubectl port-forward -n soa-ecommerce svc/frontend 3000:3000
kubectl port-forward -n soa-ecommerce svc/api-gateway-service 8080:8080
kubectl port-forward -n soa-ecommerce svc/zipkin 9411:9411
kubectl port-forward -n soa-ecommerce svc/rabbitmq 15672:15672

# 5. Arrêter les port-forward et nettoyer le namespace
Get-Process kubectl -ErrorAction SilentlyContinue | Stop-Process -Force
kubectl delete namespace soa-ecommerce
```

---

## 6. Rappel — Basculer sur Docker Compose

> Toujours arrêter les `port-forward` Kubernetes (ou supprimer le cluster Kind) avant de lancer Docker Compose afin d'éviter tout conflit de ports (`3000`, `8080`, `9411`, `15672`).

```bash
pkill -f "kubectl port-forward" || true
docker compose up -d --build
docker compose ps

# Arrêter Docker Compose en conservant les volumes DB :
docker compose stop

# Arrêter et tout réinitialiser (supprime les volumes DB) :
docker compose down -v
```
