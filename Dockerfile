# syntax=docker/dockerfile:1
# The web image (spec 012-web-image): the CMS SPA, built in the same-origin http mode and served by Caddy on :8080 as a
# non-root user. The edge proxy in front terminates TLS and sends /api/* to the API container. No secrets, no runtime
# settings. Build:  docker build -t cl-cms-web .            (or --build-arg BUILD_MODE=cms-prod)
# Run:            docker run --rm --read-only --tmpfs /tmp --cap-drop ALL -p 127.0.0.1:5714:8080 cl-cms-web

# ── Build: the same Node as CI (ci.yml NODE_VERSION 22.23.3) and package.json engines (>=22.18) ────────────────────
FROM node:22.23.3-alpine@sha256:0a7108bf6c7bf5de370ffb1a3ed6be93d405b43ff159f681a8d18c0e2bc2e402 AS build
WORKDIR /app
# Which .env.<mode> settings the bundle is built with. cms-test: VITE_API_MODE=http, empty VITE_API_BASE_URL (same origin).
ARG BUILD_MODE=cms-test
ENV CI=true
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build -- --mode "${BUILD_MODE}"

# ── Serve: Caddy, pinned by digest (multi-arch index) ───────────────────────────────────────────────────────────────
FROM caddy:2.11.7-alpine@sha256:d8542f48d34a9cf4e4c11a478865229840e87e4c96ea3f439101f31a5d35f75f
# Caddy keeps no state here (admin off, persist_config off, auto_https off); its config and data dirs go to /tmp so
# the root filesystem can be read-only.
ENV XDG_CONFIG_HOME=/tmp XDG_DATA_HOME=/tmp
COPY docker/web/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
# The base image grants caddy cap_net_bind_service=+ep (for ports below 1024). :8080 doesn't need it, and with the file
# capability set the binary can't start as a non-root user whose capabilities are dropped (cap_drop: [ALL]).
RUN setcap -r /usr/bin/caddy
USER 10001:10001
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
