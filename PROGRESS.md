# PROGRESS

## Current phase
Phase 4 — Build loop · Bước 3.3 xong (S4–S8), chờ duyệt Bước 3.4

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
  - [x] Deploy preview trên Coolify: https://rivo-preview.mndev.io (app `rivo-preview`, project Rivo; build từ nhánh `claude/loving-mendel-ilje4y`, deploy bằng API)

### Bước 3.2 — Dữ liệu & feed
- [x] **S1 — IndexedDB:** schema v1 + migration, repository ghi bản ghi + outbox trong cùng transaction, watermark "đã đọc hết", dọn bài cũ (giữ bài đã lưu), tuỳ chọn giao diện lưu vào store settings. → nền cho mọi US
- [x] **S2 — Feed engine:** parse RSS 2.0/RDF/Atom/JSON Feed, DOMPurify (iframe chỉ YouTube nocookie), ID bài SHA-256, dò feed từ trang web + đường dẫn phổ biến, quy tắc URL 12 nền tảng, báo nền tảng chưa hỗ trợ, thử lại giãn 1→24 giờ, làm mới 4 luồng. → US-1
- [x] **S3 — CORS proxy:** Node thuần + Dockerfile, chặn SSRF (DNS → chặn IP nội bộ → kết nối đúng IP, kiểm lại sau redirect), Origin allowlist, rate limit, 25 MB/20 giây (feed podcast lớn), health. Preview: https://rivo-proxy.mndev.io. → US-1

### Bước 3.3 — Màn hình chính
- [x] **S4 — Thêm/quản lý nguồn + OPML + lỗi nguồn + lần đầu mở app.** → US-1
  - Thêm từ URL trang/feed/nền tảng, chọn feed khi trang có nhiều feed, thư mục; nhập/xuất OPML; bảng lỗi nguồn (thử lại, sửa URL, dò lại, xoá); màn chào mừng với gợi ý nguồn.
- [x] **S5 — Danh sách bài + bảng chọn dòng tin + lọc + vuốt/hoàn tác + đã đọc hết.** → US-2
  - Dòng tin: tất cả, chưa đọc, media, MXH, thư mục, nguồn; lọc Tất cả/Chưa đọc/Đã lưu; vuốt phải = đọc, vuốt trái = Ẩn/Lưu, luôn có Hoàn tác (bàn phím/trình đọc màn hình dùng nút); đánh dấu tất cả; màn "Đã đọc hết"; kéo để làm mới; số chưa đọc ở sidebar.
- [x] **S6 — Đọc bài: chủ đề, cỡ chữ, tiến độ, bài tiếp.** → US-2
  - `/a/:id`: SafeHtml sanitize lại khi hiển thị, tự đánh dấu đọc, chủ đề đọc riêng (theo app/sáng/sepia/tối), cỡ chữ 15–22, font có chân/không chân, thanh tiến độ + phút còn lại, nhớ vị trí, bài trước/tiếp, chia sẻ; desktop chia đôi danh sách + bài, phím j/k/s/m/o. Font tự host (ADR-013).
- [x] **S7 — Đã lưu + tìm kiếm + offline + mời cài PWA.** → US-4, US-5
  - Đã lưu (mới lưu trước, lọc bài viết/media, tiến độ đọc); tìm không dấu trên IndexedDB có tô sáng, lọc chưa đọc/đã lưu/nguồn; báo offline và không làm mới khi offline; mời cài sau bài thứ 3, "Để sau" ẩn 14 ngày, hướng dẫn iOS.
- [x] **S8 — Cài đặt: ngôn ngữ, chủ đề, màu chủ đạo, hạn giữ bài.** → US-7
  - Thêm: chủ đề/cỡ chữ/font khi đọc, tự làm mới khi mở app, giữ bài đã đọc 7/30/90 ngày (bài chưa đọc tối đa 180 ngày, không xoá bài đã lưu), xuất OPML, dọn ngay, dung lượng đã dùng, mục cài app.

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
- 2026-12-12 — Bước 3.3: S4–S8 (quản lý nguồn + OPML, danh sách bài + vuốt, màn đọc, đã lưu/tìm kiếm/offline/cài app, cài đặt đọc + hạn giữ bài). 134 unit test + 34 test proxy + 39 e2e xanh (1 bỏ qua có chủ đích). JS ~59 KB gzip. Deploy lại preview.
- 2026-12-12 — Bước 3.2: S1 IndexedDB, S2 feed engine, S3 CORS proxy (deploy preview rivo-proxy.mndev.io, tải thật HN + YouTube OK, chặn 169.254.169.254/localhost). 112 unit test + 34 test proxy xanh. Test feed chạy dưới jsdom (ADR-011).
- 2026-12-12 — Deploy preview lên Coolify (Dockerfile nginx). Kiểm tra trên site thật: header CSP/nosniff, manifest, SW, mở lại offline đều OK.
- 2026-12-12 — S0: khung app, PWA, bố cục 3 kiểu, tokens, i18n, Cài đặt, CSP, Docker, CI. 22 unit test + 9 e2e xanh (1 bỏ qua có chủ đích). JS ban đầu ~19 KB gzip.
- 2026-12-12 — Tạo tài liệu dự án (PRD, ARCHITECTURE, DECISIONS, PROGRESS, CLAUDE.md, CI, SECURITY, RELEASE). Kiểm tra phiên bản thư viện trên npm.
- 2026-12-12 — Duyệt tính năng, stack, mock UI (29 màn + logo): https://claude.ai/artifact/JGCoG1Zuk3m59EEaKCtBM2

## Next step
Bước 3.4 (chờ duyệt): S9 video YouTube nhúng + podcast + mini player + nhớ vị trí → S10 mạng xã hội (Reddit/Mastodon/Bluesky, bình luận Reddit).

## Backlog / Ideas (ngoài MVP)
- RSSHub cho Facebook/Instagram/X/Threads/Telegram.
- Xác minh email, quên mật khẩu (khi có dịch vụ gửi mail).
- Push notification, quy tắc lọc/từ khoá tắt tiếng, chia sẻ dòng tin.

## Known issues / Tech debt
- Chưa chốt domain chính thức cho app, proxy, PocketBase (preview đang dùng rivo-preview.mndev.io).
- Outbox ghi cả khi chưa đăng nhập → S13 cần gộp/xoá mục trùng và không đẩy khi chưa có tài khoản.
- Trong container cloud không có Docker daemon → Dockerfile proxy chỉ kiểm tra qua build của Coolify.
- Reddit chặn IP máy chủ (429/404) nên proxy không tải được feed Reddit → cần cách khác ở S10.
- Ảnh trong bài chưa được cache offline (chỉ chữ); bài đã lưu đọc offline được phần chữ.
- Tuỳ chọn "Lưu nội dung để đọc offline" trong mock chưa làm: nội dung bài luôn được lưu trên máy.
- Mục "Đăng nhập để đồng bộ" trong Cài đặt để S12.
- Coolify không tự deploy khi push: gọi `POST /api/v1/deploy` sau mỗi bước.
- Playwright trong repo 1.66; container cloud có Chromium của 1.63 → chạy e2e với `PW_CHROMIUM_PATH`.
