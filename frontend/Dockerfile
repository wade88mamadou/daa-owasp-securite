# --- Étape 1 : build de l'application React ---
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
# npm ci : installe exactement les versions du package-lock (A03 – chaîne d'approvisionnement)
RUN npm ci
COPY . .
RUN npm run build

# --- Étape 2 : image d'exécution légère, utilisateur non-root ---
FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
