# ============================================
# Stage 1 — Build React / Vite / TypeScript
# ============================================
FROM node:20-alpine AS builder
WORKDIR /app

ENV NODE_OPTIONS="--dns-result-order=ipv4first"

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi

COPY . .
RUN npm run build

# ============================================
# Stage 2 — Serveur Nginx Alpine + Reverse Proxy
# ============================================
FROM nginx:1.27-alpine
LABEL org.opencontainers.image.title="Aetheria SOA Frontend"
LABEL org.opencontainers.image.description="React 18 + Vite + Tailwind Multi-Vendor SOA Cockpit"

RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
