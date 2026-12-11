FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY . .

FROM deps AS site-build
ARG DANGER_PLAYER_ORIGIN
ARG DANGER_APP_ID
ARG DANGER_APP_SLUG=link-bouquet-saves-pilot-b516376b
ENV VITE_DANGER_APP_SLUG=$DANGER_APP_SLUG
ENV VITE_DANGER_APP_ID=$DANGER_APP_ID
ENV VITE_DANGER_PLAYER_ORIGIN=$DANGER_PLAYER_ORIGIN
RUN npm run build

FROM nginx:stable-alpine AS site
ARG DANGER_APP_SLUG=link-bouquet-saves-pilot-b516376b
ENV DANGER_APP_SLUG=$DANGER_APP_SLUG
COPY --from=site-build /app/out/ /usr/share/nginx/html/
COPY staging/nginx.conf.template /etc/nginx/templates/default.conf.template
ENV NGINX_ENVSUBST_FILTER="^(DANGER_PLAYER_ORIGIN|DANGER_APP_SLUG)$"
EXPOSE 8080
