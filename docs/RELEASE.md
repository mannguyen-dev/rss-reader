# Release checklist

Lần chạy gần nhất: 2026-12-13 (Phase 5 xong, chờ G3). `[x]` = đạt, `[ ]` = còn việc.

## Chất lượng
- [x] CI xanh (lint, typecheck, unit, e2e, quyền PocketBase, audit, gitleaks)
- [x] E2E bao phủ mọi user story trong PRD — US-1…US-7, có e2e đồng bộ 3 trình duyệt với PocketBase thật
- [x] Lighthouse: Performance ≥ 90, Accessibility ≥ 90, Best Practices ≥ 90 — 99–100 ở mọi màn đã đo (chào mừng, danh sách, đọc, đã lưu, tìm, thêm nguồn, cài đặt, đăng nhập)
- [x] Responsive 360 / 768 / 1280px, dark mode, keyboard navigation — quét 13 route × 3 cỡ × sáng/tối không tràn ngang; mọi phần tử focus có viền
- [x] Trạng thái loading / empty / error ở mọi màn hình
- [ ] `docs/SECURITY.md` đã tick hết — còn backup ngoài máy chủ (S3)

## Hạ tầng
- [ ] Env vars production đã cấu hình trên nền tảng deploy — preview đã có; production chờ chốt domain (xem `docs/OPERATIONS.md`)
- [x] Migration DB đã chạy thử trên bản sao / staging — chạy trong test quyền (CI) và trên preview
- [ ] Backup tự động + đã thử restore — tự động hằng ngày, giữ 7 bản, đã thử restore; chưa có bản ngoài máy chủ
- [ ] Error tracking (Sentry) + health check endpoint — health có (proxy `/health`, PocketBase `/api/health`); chưa có error tracking
- [ ] Domain + HTTPS, redirect www/non-www — HTTPS + HSTS có trên preview; domain production chưa chốt
- [x] Trang 404/500 thân thiện — trang 404 trong app; lỗi tải hiện thông báo i18n

## Nội dung & pháp lý
- [ ] Title, meta description, favicon, Open Graph image — có title, description, favicon, robots.txt; chưa có ảnh OG
- [ ] Privacy policy / Terms (nếu có dữ liệu người dùng) — cần vì có tài khoản
- [x] Analytics tôn trọng quyền riêng tư — không cookie theo dõi; Cloudflare Web Analytics đã tắt (script vẫn được CSP cho phép nếu bật lại)

## Phát hành
- [ ] Cập nhật CHANGELOG, tag `vX.Y.Z`
- [ ] Deploy production (sau khi người dùng xác nhận G3)
- [ ] Smoke test trên production — các bước trong `docs/OPERATIONS.md`
- [x] Kế hoạch rollback đã rõ — `docs/OPERATIONS.md`
