# Rivo PocketBase (tài khoản + đồng bộ). Build từ mã nguồn qua Go module proxy: checksum do sum.golang.org xác minh.
FROM golang:1.27-alpine3.25 AS build
ARG PB_VERSION=0.43.1
ENV CGO_ENABLED=0 GOBIN=/out GOFLAGS=-trimpath
RUN go install -ldflags="-s -w" ganigeorgiev.com/pocketbase/pocketbase/examples/base@v${PB_VERSION}

FROM alpine:3.25
RUN apk add --no-cache ca-certificates \
  && adduser -D -H -u 10001 pb \
  && mkdir -p /pb/pb_data \
  && chown pb:pb /pb/pb_data
COPY --from=build /out/base /pb/pocketbase
COPY pb_migrations /pb/pb_migrations
COPY pb_hooks /pb/pb_hooks
USER pb
WORKDIR /pb
# Dữ liệu (SQLite + file) nằm trong volume /pb/pb_data: cần backup.
VOLUME /pb/pb_data
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -qO- http://127.0.0.1:8090/api/health || exit 1
# GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET: bật đăng nhập Google (pb_hooks/google.pb.js).
# PB_ORIGINS: domain của app (CORS). PB_ENCRYPTION_KEY (32 ký tự): mã hoá cài đặt (khoá OAuth) trong DB.
# BACKUP_S3_ENDPOINT/_BUCKET/_ACCESS_KEY_ID/_SECRET_ACCESS_KEY: backup lên Cloudflare R2 (pb_hooks/backups.pb.js).
CMD ["sh", "-c", "exec /pb/pocketbase serve --http=0.0.0.0:8090 --dir=/pb/pb_data --migrationsDir=/pb/pb_migrations --hooksDir=/pb/pb_hooks --hooksWatch=false --automigrate=false --dev=false --origins=\"${PB_ORIGINS:?PB_ORIGINS is required}\" ${PB_ENCRYPTION_KEY:+--encryptionEnv=PB_ENCRYPTION_KEY}"]
