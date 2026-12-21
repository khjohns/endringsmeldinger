# Stage 1: Build SvelteKit static SPA
FROM node:22-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build \
 && node scripts/skriptsummer.ts build/index.html > skriptsummer.envsh \
 && chmod 755 skriptsummer.envsh

# Trinn 2: nginx serverer SPA-en og ruter /api til TS-serveren (#376, #1026).
# Bildet setter inn KOE_TS_SERVEREN (vert:port) og navnetjenerne fra
# /etc/resolv.conf (NGINX_LOCAL_RESOLVERS) i malen ved oppstart.
FROM nginx:1.27-alpine
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
# Uten HSTS bare når containeren startes med APP_ENV=development (#1807).
ENV APP_ENV=production
COPY --from=build /app/build /usr/share/nginx/html
# Oppstarten av bildet leser .envsh-filene i rekkefølge før malen fylles ut
# (20-envsubst-on-templates.sh), som 15-local-resolvers.envsh, når de er kjørbare.
COPY --from=build /app/skriptsummer.envsh /docker-entrypoint.d/16-skriptsummer.envsh
COPY nginx.conf /etc/nginx/templates/default.conf.template
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
