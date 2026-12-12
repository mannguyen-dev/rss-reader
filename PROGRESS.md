# PROGRESS

## Current phase
Phase 4 — Build loop · S0 xong, chờ duyệt Bước 3.2

## Gates
- [x] G1 — PRD duyệt (tính năng duyệt 2026-12-12; PRD viết lại từ các quyết định đã duyệt)
- [x] G2 — Architecture + Stack + UI direction duyệt (stack và mock UI duyệt 2026-12-12)
- [ ] G3 — Release duyệt

## Slices
<!-- Mỗi slice: mục tiêu · acceptance criteria (link US-x) · trạng thái. Dừng chờ duyệt sau mỗi bước 3.x -->

### Bước 3.1 — Nền móng
- [x] **S0 — Walking skeleton:** → US-4 (mở offline), US-7
  - [x] Vite 8 + Preact 11 + TS 6 strict, ESLint, Vitest, Playwright
  - [x] PWA: manifest, icon (kể cả maskable), service worker; e2e kiểm tra mở được khi offline
  - [x] Router + bố cục 3 kiểu: thanh dưới (< 768 px), rail (768–1199), sidebar (≥ 1200)
  - [x] Design tokens: 3 chủ đề + tự động, 8 màu chủ đạo; test tương phản WCAG AA cho mọi tổ hợp
  - [x] i18n vi/en, đổi tức thì, giữ sau khi tải lại; màn Cài đặt (ngôn ngữ, chủ đề, màu)
  - [x] CSP + header bảo mật (vite preview và nginx dùng chung), Dockerfile nginx cho Coolify
  - [x] CI: lint, typecheck, test, build, audit, gitleaks, e2e
  - [x] Deploy preview trên Coolify: https://rivo-preview.mndev.io (app `rivo-preview`, project Rivo; tự build từ nhánh `claude/loving-mendel-ilje4y`)

### Bước 3.2 — Dữ liệu & feed
- [ ] **S1 — IndexedDB:** schema + migration, store cho folders/feeds/articles/states/settings. → nền cho mọi US
- [ ] **S2 — Feed engine:** parse RSS/Atom/JSON Feed, sanitize, ID bài, dò feed từ trang web, quy tắc URL 12 nền tảng. → US-1
- [ ] **S3 — CORS proxy:** Node + Dockerfile, chặn SSRF, rate limit, health; fetch trực tiếp → proxy. → US-1

### Bước 3.3 — Màn hình chính
- [ ] **S4 — Thêm/quản lý nguồn + OPML + lỗi nguồn + lần đầu mở app.** → US-1
- [ ] **S5 — Danh sách bài + bảng chọn dòng tin + lọc + vuốt/hoàn tác + đã đọc hết.** → US-2
- [ ] **S6 — Đọc bài: chủ đề, cỡ chữ, tiến độ, bài tiếp.** → US-2
- [ ] **S7 — Đã lưu + tìm kiếm + offline + mời cài PWA.** → US-4, US-5
- [ ] **S8 — Cài đặt: ngôn ngữ, chủ đề, màu chủ đạo, hạn giữ bài.** → US-7

### Bước 3.4 — Media & nền tảng
- [ ] **S9 — Video YouTube nhúng + podcast + mini player + nhớ vị trí.** → US-3
- [ ] **S10 — Mạng xã hội: thẻ bài Reddit/Mastodon/Bluesky, bình luận Reddit, thêm từ nền tảng.** → US-1, US-2

### Bước 3.5 — Tài khoản & đồng bộ
- [ ] **S11 — PocketBase: collections + API rules + Dockerfile + test quyền.** → US-6
- [ ] **S12 — Đăng nhập email/Google, gộp dữ liệu lần đầu, màn Tài khoản.** → US-6
- [ ] **S13 — Sync engine: outbox, pull, realtime, xung đột.** → US-6

### Phase 5–6
- [ ] Harden theo `docs/SECURITY.md` + `docs/RELEASE.md` → G3

## Session log
<!-- Mới nhất ở trên. 3–5 dòng/phiên -->
- 2026-12-12 — Deploy preview lên Coolify (Dockerfile nginx). Kiểm tra trên site thật: header CSP/nosniff, manifest, SW, mở lại offline đều OK.
- 2026-12-12 — S0: khung app, PWA, bố cục 3 kiểu, tokens, i18n, Cài đặt, CSP, Docker, CI. 22 unit test + 9 e2e xanh (1 bỏ qua có chủ đích). JS ban đầu ~19 KB gzip.
- 2026-12-12 — Tạo tài liệu dự án (PRD, ARCHITECTURE, DECISIONS, PROGRESS, CLAUDE.md, CI, SECURITY, RELEASE). Kiểm tra phiên bản thư viện trên npm.
- 2026-12-12 — Duyệt tính năng, stack, mock UI (29 màn + logo): https://claude.ai/artifact/JGCoG1Zuk3m59EEaKCtBM2

## Next step
Bước 3.2 (chờ duyệt): S1 IndexedDB → S2 Feed engine → S3 CORS proxy.

## Backlog / Ideas (ngoài MVP)
- RSSHub cho Facebook/Instagram/X/Threads/Telegram.
- Xác minh email, quên mật khẩu (khi có dịch vụ gửi mail).
- Push notification, quy tắc lọc/từ khoá tắt tiếng, chia sẻ dòng tin.

## Known issues / Tech debt
- Chưa chốt domain chính thức cho app, proxy, PocketBase (preview đang dùng rivo-preview.mndev.io).
- Cloudflare tự chèn script `beacon.min.js` (Web Analytics) vào site → bị CSP chặn, báo lỗi console. Chờ người dùng chọn: tắt Web Analytics cho zone, hoặc mở CSP.
- Font Inter/Source Serif chưa tự host (đang dùng font hệ thống) — làm ở S6.
- Playwright trong repo 1.66; container cloud có Chromium của 1.63 → chạy e2e với `PW_CHROMIUM_PATH`.
