FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY vendor/ vendor/
RUN npm ci --no-fund --no-audit
COPY . .

FROM deps AS site-build
ARG DANGER_PLAYER_ORIGIN
ENV NEXT_PUBLIC_DANGER_PLAYER_ORIGIN=$DANGER_PLAYER_ORIGIN
RUN npm run build:staging

FROM deps AS companion-build
RUN npm run build:companion

FROM node:24-alpine AS companion
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=companion-build /app/staging/companion/.next/standalone/ ./
USER node
CMD ["node", "staging/companion/server.js"]

FROM nginx:stable-alpine AS site
COPY --from=site-build /app/staging/site/out/ /usr/share/nginx/html/
COPY staging/site/nginx.conf.template /etc/nginx/templates/default.conf.template
ENV BOUQUET_COMPANION=bouquet-companion:3000
ENV NGINX_ENVSUBST_FILTER="^(DANGER_PLAYER_ORIGIN|BOUQUET_COMPANION)$"
EXPOSE 8080
