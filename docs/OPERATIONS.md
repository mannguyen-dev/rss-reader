# Vận hành (runbook)

## Dịch vụ (Coolify, project Rivo)
| Vai trò | Production | Preview (đã tắt 2026-12-14) | Thư mục build | Health |
|---|---|---|---|---|
| App (nginx, bản build tĩnh) | `rivo` · https://rss-reader.mndev.io (chính) + https://rivo.mndev.io (giữ cho người dùng cũ) | `rivo-preview` · https://rivo-preview.mndev.io | `/` (`Dockerfile`) | `/` |
| CORS proxy Node | `rivo-proxy` · https://rivo-fetch.mndev.io | `rivo-proxy-preview` · https://rivo-proxy.mndev.io | `/proxy` | `/health` |
| PocketBase 0.43.1 | `rivo-pb` · https://rivo-api.mndev.io (volume `rivo-pb-prod-data`) | `rivo-pb-preview` · https://rivo-pb.mndev.io (volume `rivo-pb-data`) | `/pocketbase` | `/api/health` |

- **Preview đã tắt (2026-12-14)** để tiết kiệm RAM server: 3 app preview ở trạng thái Stopped (giữ cấu hình và volume, bật lại bằng Start trong Coolify hoặc `POST /api/v1/applications/{uuid}/start`). Production không phụ thuộc gì vào preview (tên miền, dữ liệu riêng).
- **Hai domain cho app production** (ADR-019): `rss-reader.mndev.io` là domain chính (canonical, OG), `rivo.mndev.io` vẫn phục vụ cùng bản build, không redirect, vì IndexedDB/localStorage gắn theo domain: redirect sẽ làm người dùng chưa đăng nhập "mất" dữ liệu cục bộ. Cả hai domain phải có trong fqdn của `rivo`, `PROXY_ALLOWED_ORIGINS` và `PB_ORIGINS`. App `rivo` dùng nhãn Traefik tuỳ chỉnh (firewall chỉ nhận IP Cloudflare), nên Coolify **không tự sinh router** khi thêm domain: mỗi domain cần cặp router `http-N`/`https-N` (cùng middleware `cf-only`, `tls.certresolver=letsencrypt`) trong Custom Labels, thiếu thì Cloudflare báo 526. Muốn chuyển dữ liệu sang domain mới: đăng nhập ở domain cũ (đồng bộ lên), rồi đăng nhập ở domain mới.
- Nhánh deploy: **production ← `main`** (từ 2026-12-15, bỏ nhánh `release` cho gọn; cả 3 app `rivo`, `rivo-proxy`, `rivo-pb`). Quy trình: nhánh tính năng → PR vào `main` (CI: lint, typecheck, unit, proxy, PocketBase, e2e) → merge → deploy production → kiểm tra ngay trên production (health, đăng nhập, tải bài) → tag `vX.Y.Z` trên `main`. Chỉ deploy lại `rivo-proxy`/`rivo-pb` khi `proxy/` hoặc `pocketbase/` đổi. Nếu bật lại preview thì cho preview chạy nhánh khác (vd. nhánh tính năng), không dùng chung `main`.
- Không có bước thử trên preview: thay đổi PocketBase (migration, hook) hoặc hạ tầng thì bật tạm preview lên thử trước. Lỗi sau deploy: deploy lại commit trước của `main` trong Coolify (rollback).
- Production và preview **dữ liệu PocketBase tách riêng**. Tài khoản preview không chuyển sang production; dữ liệu trên máy người dùng được gộp lên ở lần đăng nhập đầu.
- Coolify không tự deploy khi push: deploy bằng nút Deploy hoặc API `POST /api/v1/deploy {"uuid": …}`. Production chỉ deploy khi phát hành (tag `vX.Y.Z`), theo thứ tự PocketBase → proxy → app.
- Tài khoản quản trị PocketBase production: `PB_ADMIN_EMAIL` / `PB_ADMIN_PASSWORD` trong env Coolify của `rivo-pb` (sinh ngẫu nhiên, không có trong repo). Trang quản trị: https://rivo-api.mndev.io/_/

## Biến môi trường (không commit giá trị thật)
| App | Biến | Ghi chú |
|---|---|---|
| frontend | `VITE_PROXY_URL`, `VITE_PB_URL` | build-time, URL công khai |
| proxy | `PROXY_ALLOWED_ORIGINS` | domain app, phân tách bằng dấu phẩy |
| PocketBase | `PB_ORIGINS` (bắt buộc), `PB_APP_URL`, `PB_ADMIN_EMAIL`, `PB_ADMIN_PASSWORD`, `PB_ENCRYPTION_KEY` | 3 biến cuối là secret, chỉ ở Coolify |
| PocketBase | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | tuỳ chọn; có thì bật nút Google (hook `pb_hooks/google.pb.js`) |

## Bật đăng nhập Google
1. Google Cloud Console → APIs & Services → Credentials → OAuth client ID (Web application).
2. Authorized redirect URI: `https://<domain PocketBase>/api/oauth2-redirect`.
3. Thêm `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` vào env của app PocketBase → Deploy lại.

## Backup & restore PocketBase
- Tự động: 03:17 UTC hằng ngày, giữ 7 bản, trong `pb_data/backups` (cùng volume `rivo-pb-data`).
- **Bản ngoài máy chủ (Cloudflare R2)**: hook `pocketbase/pb_hooks/backups.pb.js` bật S3 khi app `rivo-pb` có đủ env:
  `BACKUP_S3_ENDPOINT` (`https://<account-id>.r2.cloudflarestorage.com`), `BACKUP_S3_BUCKET`, `BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` (tuỳ chọn `BACKUP_S3_REGION`, mặc định `auto`).
  Khi bật, backup hằng ngày và backup thủ công đều lên R2 (giữ 7 bản), không còn lưu trong volume.
  Thiết lập R2: tạo bucket riêng tư `rivo-backups` → R2 → Manage API tokens → token *Object Read & Write* chỉ cho bucket đó → dán 4 giá trị vào env Coolify (đánh dấu secret) → redeploy `rivo-pb` → admin `/_/` → Settings → Backups → "Test S3 connection" và "Initialize new backup".
  Bỏ 4 biến thì hook không đụng vào cấu hình (cấu hình đã lưu vẫn còn; tắt trong admin nếu cần).
- Thủ công: admin `/_/` → Settings → Backups → "Initialize new backup"; tải file zip về.
- Restore: admin `/_/` → Backups → chọn bản → Restore (PocketBase tự khởi động lại). Đã thử cục bộ: tạo backup → xoá dữ liệu → restore → dữ liệu trở lại (2026-12-13).
- Restore từ file ngoài: upload zip trong trang Backups rồi Restore.

## Rollback
- Frontend / proxy: Coolify → app → Deployments → chọn bản trước → Redeploy (image cũ còn trong cache), hoặc deploy commit trước.
- PocketBase: migration chỉ thêm, không phá huỷ. Nếu bản mới lỗi: deploy lại commit trước; dữ liệu hỏng thì restore backup gần nhất.
- Người dùng PWA tự nhận bản mới ở lần mở sau (service worker `autoUpdate`).

## Rate limit & IP
- Cloudflare → Traefik → dịch vụ. Proxy và PocketBase lấy IP người dùng từ `CF-Connecting-IP`, không có thì mục cuối `X-Forwarded-For`.
- Giả định: máy chủ chỉ nhận traffic qua Cloudflare (nếu origin mở trực tiếp, ai đó có thể đặt `CF-Connecting-IP` để né rate limit; không ảnh hưởng phân quyền). Đã khoá (2026-12-13): 6 app Rivo (3 production + 3 preview, preview đang tắt) có middleware Traefik `cf-only-<uuid>` (`ipAllowList` = dải IP Cloudflare) trên mọi router; gọi thẳng IP server với Host Rivo → 403. Không ảnh hưởng Coolify và app khác.
  - Cập nhật khi Cloudflare đổi dải IP hoặc sau khi đổi domain app: `COOLIFY_TOKEN=… python3 scripts/cf-allowlist.py <uuid…>` rồi restart app.
  - App đã tắt "Readonly labels" trong Coolify (để nhãn không bị ghi đè): đổi domain trong Coolify sẽ **không** tự cập nhật nhãn → bật lại Readonly, lưu, rồi chạy lại script.
  - Thêm (tuỳ chọn, ở nhà cung cấp VPS): firewall chặn mọi cổng trừ 22 (chỉ IP của bạn), 80/443.

## Kiểm tra sau deploy (smoke)
- `/api/health` của PocketBase 200; `/health` của proxy 200; trang chủ 200 có CSP + HSTS.
- Đăng ký tài khoản thử → đồng bộ sang trình duyệt thứ hai → xoá tài khoản.

## Theo dõi lỗi (Sentry)
- App `rivo` trên Coolify (biến build): `VITE_SENTRY_DSN` (DSN của project Browser JavaScript). Tuỳ chọn source map: `SENTRY_AUTH_TOKEN` (secret, quyền `project:releases`), `SENTRY_ORG`, `SENTRY_PROJECT`.
- Trong Sentry → Project Settings → Security & Privacy: bật "Prevent Storing of IP Addresses" (Chính sách quyền riêng tư cam kết điều này).
- Release = `rivo@<version trong package.json>`; environment = production/preview theo tên miền.
- Không đặt DSN thì không có gì được tải hay gửi.
