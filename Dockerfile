# Frontend RSS Reader: build bằng Node, phục vụ bằng nginx. Dùng cho Coolify.
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# URL công khai, không phải secret: được nhúng vào bundle lúc build.
ARG VITE_PROXY_URL
ARG VITE_PB_URL
ARG VITE_CONTACT_EMAIL
ARG VITE_SENTRY_DSN
ENV VITE_PROXY_URL=$VITE_PROXY_URL VITE_PB_URL=$VITE_PB_URL VITE_CONTACT_EMAIL=$VITE_CONTACT_EMAIL VITE_SENTRY_DSN=$VITE_SENTRY_DSN
# Tuỳ chọn: upload source map lên Sentry (chỉ ở bước build, không vào image nginx). Token là secret: đặt trong Coolify.
ARG SENTRY_AUTH_TOKEN
ARG SENTRY_ORG
ARG SENTRY_PROJECT
ARG SENTRY_URL
RUN SENTRY_AUTH_TOKEN=$SENTRY_AUTH_TOKEN SENTRY_ORG=$SENTRY_ORG SENTRY_PROJECT=$SENTRY_PROJECT SENTRY_URL=$SENTRY_URL pnpm build

FROM nginx:1.27-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
