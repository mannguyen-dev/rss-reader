# Release checklist

Lần chạy gần nhất: 2026-12-13 (Phase 5 xong, chờ G3). `[x]` = đạt, `[ ]` = còn việc.

## Chất lượng
- [x] CI xanh (lint, typecheck, unit, e2e, quyền PocketBase, audit, gitleaks)
- [x] E2E bao phủ mọi user story trong PRD — US-1…US-7, có e2e đồng bộ 3 trình duyệt với PocketBase thật
- [x] Lighthouse: Performance ≥ 90, Accessibility ≥ 90, Best Practices ≥ 90 — 99–100 ở mọi màn đã đo (chào mừng, danh sách, đọc, đã lưu, tìm, thêm nguồn, cài đặt, đăng nhập)
- [x] Responsive 360 / 768 / 1280px, dark mode, keyboard navigation — quét 13 route × 3 cỡ × sáng/tối không tràn ngang; mọi phần tử focus có viền
- [x] Trạng thái loading / empty / error ở mọi màn hình
- [x] `docs/SECURITY.md` đã tick hết (2026-12-13)

## Hạ tầng
- [x] Env vars production đã cấu hình trên nền tảng deploy — `rivo`, `rivo-proxy`, `rivo-pb` (xem `docs/OPERATIONS.md`)
- [x] Migration DB đã chạy thử trên bản sao / staging — chạy trong test quyền (CI) và trên preview (preview đã tắt từ 2026-12-14: thay đổi DB thì bật tạm preview để thử)
- [x] Backup tự động + đã thử restore — tự động hằng ngày, giữ 7 bản, đã thử restore; bản ngoài máy chủ lên Cloudflare R2 qua env `BACKUP_S3_*` — đã bật và kiểm tra trên production
- [x] Error tracking (Sentry) + health check endpoint — health có (proxy `/health`, PocketBase `/api/health`); Sentry (ADR-018) đã chạy trên production, có source map
- [x] Domain + HTTPS — https://rivo.mndev.io (HSTS, CSP); API https://rivo-api.mndev.io, proxy https://rivo-fetch.mndev.io
- [x] Trang 404/500 thân thiện — trang 404 trong app; lỗi tải hiện thông báo i18n

## Nội dung & pháp lý
- [x] Title, meta description, favicon, Open Graph image — `public/og.png` 1200×630 (`scripts/og.html` → `node scripts/gen-og.mjs`), thẻ og/twitter trong index.html
- [x] Privacy policy / Terms — `/privacy`, `/terms` (vi/en), link ở Chào mừng, Đăng nhập, Cài đặt; liên hệ qua `VITE_CONTACT_EMAIL` hoặc GitHub Issues
- [x] Analytics tôn trọng quyền riêng tư — không cookie theo dõi; Cloudflare Web Analytics đã tắt (script vẫn được CSP cho phép nếu bật lại)

## Phát hành
- [x] Cập nhật CHANGELOG, tag `v1.0.0` (tag tạo ở máy; cần đẩy lên GitHub từ máy người dùng)
- [x] Deploy production (G3 duyệt 2026-12-13)
- [x] Smoke test trên production (2026-12-13): health 200, CSP + HSTS, proxy chặn origin lạ, tài khoản thử đăng ký → ghi nguồn → khách không đọc được → xoá; thêm nguồn và đọc trên trình duyệt
- [x] Kế hoạch rollback đã rõ — `docs/OPERATIONS.md`
