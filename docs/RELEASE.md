# Release checklist

## Chất lượng
- [ ] CI xanh (lint, typecheck, unit, e2e)
- [ ] E2E bao phủ mọi user story trong PRD
- [ ] Lighthouse: Performance ≥ 90, Accessibility ≥ 90, Best Practices ≥ 90
- [ ] Responsive 360 / 768 / 1280px, dark mode, keyboard navigation
- [ ] Trạng thái loading / empty / error ở mọi màn hình
- [ ] `docs/SECURITY.md` đã tick hết

## Hạ tầng
- [ ] Env vars production đã cấu hình trên nền tảng deploy
- [ ] Migration DB đã chạy thử trên bản sao / staging
- [ ] Backup tự động + đã thử restore
- [ ] Error tracking (Sentry) + health check endpoint
- [ ] Domain + HTTPS, redirect www/non-www
- [ ] Trang 404/500 thân thiện

## Nội dung & pháp lý
- [ ] Title, meta description, favicon, Open Graph image
- [ ] Privacy policy / Terms (nếu có dữ liệu người dùng)
- [ ] Analytics tôn trọng quyền riêng tư

## Phát hành
- [ ] Cập nhật CHANGELOG, tag `vX.Y.Z`
- [ ] Deploy production (sau khi người dùng xác nhận G3)
- [ ] Smoke test trên production
- [ ] Kế hoạch rollback đã rõ
