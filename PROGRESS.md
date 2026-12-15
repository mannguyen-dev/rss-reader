# PROGRESS

## Current phase
Phase 6 — Release v1.0.0 (G3 duyệt 2026-12-13) · Phase 7 Operate

## Gates
- [x] G1 — PRD duyệt (tính năng duyệt 2026-12-12; PRD viết lại từ các quyết định đã duyệt)
- [x] G2 — Architecture + Stack + UI direction duyệt (stack và mock UI duyệt 2026-12-12)
- [x] G3 — Release duyệt (2026-12-13, domain https://rivo.mndev.io)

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
- [x] **S9 — Video YouTube nhúng + podcast + mini player + nhớ vị trí.** → US-3
  - YouTube qua youtube-nocookie, chỉ nạp iframe khi bấm phát, điều khiển bằng postMessage (không tải script YouTube); chương đọc từ mô tả; "Tiếp theo từ kênh này". Podcast: một `<audio>` dùng chung, tốc độ, lùi 15/tới 30 giây, hẹn giờ tắt, Media Session (màn khoá); mini player khi rời màn; nhớ vị trí theo giây (lưu mỗi 15 giây và khi dừng); tiến độ nghe/xem trên thẻ.
- [x] **S10 — Mạng xã hội: thẻ bài Reddit/Mastodon/Bluesky, bình luận Reddit, thêm từ nền tảng.** → US-1, US-2
  - Thẻ bài MXH (ảnh đại diện, tên, handle, nhãn nền tảng, ảnh; không có số like/upvote), lọc theo nền tảng trong dòng Mạng xã hội; bình luận Reddit tải từ RSS của bài khi mở (không lưu máy, lỗi/offline có báo và thử lại); bảng "Thêm từ nền tảng phổ biến" cho 12 nền tảng (kiểm tra ô nhập, xem trước URL RSS, Reddit chọn Nổi bật/Mới/Top tuần, Hacker News chọn mục qua hnrss.org).

### Bước 3.5 — Tài khoản & đồng bộ
- [x] **S11 — PocketBase: collections + API rules + Dockerfile + test quyền.** → US-6
  - 6 collection (folders, feeds, item_states, watermarks, settings, devices), rule chỉ chủ sở hữu, cấm đổi owner, cascade khi xoá tài khoản, rate limit, batch ≤ 50; 10 test quyền trên PocketBase thật (CI job `pocketbase`). Preview: https://rivo-pb.mndev.io (app `rivo-pb-preview`, volume `rivo-pb-data`).
- [x] **S12 — Đăng nhập email/Google, gộp dữ liệu lần đầu, màn Tài khoản.** → US-6
  - `/login` (email + mật khẩu, Google khi server có `GOOGLE_CLIENT_ID/SECRET`), lỗi hiển thị theo i18n; lần đầu: sao lưu JSON → tự chọn nếu một bên trống, không thì hỏi Gộp / Dùng dữ liệu tài khoản; `/account`: trạng thái đồng bộ + Đồng bộ ngay, số liệu, thiết bị (đăng xuất từng máy), xuất OPML + JSON, tải bản sao lưu, đăng xuất (giữ dữ liệu máy), xoá tài khoản (xác nhận). SDK tải lười (ADR-015).
- [x] **S13 — Sync engine: outbox, pull, realtime, xung đột.** → US-6
  - Kéo theo con trỏ `updated`, đẩy theo lô với id cố định, realtime, bản sửa sau thắng (bỏ thay đổi chờ gửi cũ hơn), gộp nguồn trùng URL, bỏ qua bản ghi server từ chối, lỗi mạng giữ outbox; e2e 3 trình duyệt với PocketBase thật.

### Bổ sung trước G3
- [x] **S14 — Tải toàn bài** (ADR-017): nút "Tải toàn bài" khi nguồn chỉ có tóm tắt; tuỳ chọn theo nguồn: tự tải khi mở / tải sẵn để đọc offline (Wi-Fi, ≤ 20 bài mỗi lần làm mới), đồng bộ giữa các máy; Readability + `articleBody` schema.org, DOMPurify, URL tuyệt đối; lỗi/offline có thông báo + thử lại. Fetcher giải mã theo charset.

### Phase 5 — Harden
- [x] **H1 — Bảo mật:** HSTS trên app/proxy/PocketBase; IP thật sau Cloudflare (`CF-Connecting-IP`) cho rate limit proxy + PocketBase (ADR-016); iframe YouTube có `sandbox`; thêm 10 payload XSS vào test sanitize; Dependabot; audit prod 0 lỗi.
- [x] **H2 — Dữ liệu:** backup PocketBase tự động 03:17 hằng ngày, giữ 7 bản; đã thử restore trên PocketBase cục bộ; runbook `docs/OPERATIONS.md`.
- [x] **H3 — UI/UX:** Lighthouse 99–100 (Perf/A11y/BP), sửa thứ tự heading, nhãn nút Aa, ảnh hỏng tự ẩn, `/search` tràn ở 360 px, robots.txt; quét responsive + bàn phím.
- [x] **H4 — Tổng kết:** cập nhật `SECURITY.md`, `RELEASE.md`, `OPERATIONS.md`, ADR-016.

### Phase 6 — Release (sau G3)
- [ ] Chốt domain production, env, Google OAuth, backup S3, firewall chỉ nhận IP Cloudflare, error tracking, privacy policy, ảnh OG, CHANGELOG + tag v0.1.0, deploy + smoke test.

## Session log
<!-- Mới nhất ở trên. 3–5 dòng/phiên -->
- 2026-12-15: Production chuyển sang deploy từ `main` (Coolify: rivo, rivo-proxy, rivo-pb), bỏ bước `release`. Deploy f0ef1e8 (PR #25: màn bắt đầu đúng khổ trên desktop, icon nguồn gợi ý).
- 2026-12-15: Sửa header dính trong suốt trên desktop (≥1200 px, bài lộ qua tiêu đề), đọc tập trung bị ép cột 260 px (lưới khung app đè `.focus-mode`); bảng phím tắt rộng hơn, hàng đều 40 px, bố cục Điều hướng | Màn đọc bài + Danh sách bài trải ngang. Thêm e2e cho header và độ rộng đọc tập trung.
- 2026-12-15: Deploy production 79ce1fa (PR #26). Kiểm tra trên cả 2 domain: header nền kính, bảng phím tắt 880 px hàng 40 px, đọc tập trung rộng 680 px, 0 lỗi JS.
- 2026-12-15: Trình phát nhỏ không còn đè nút Cài đặt: desktop (≥1200 px) đặt thẻ "Đang phát" trong sidebar ngay trên dòng đồng bộ (có −15/+30, phát/dừng, tắt); tablet nổi ở góc phải (trước bị lệch sang trái do quy tắc kính). Mock cập nhật (Sidebar + Desktop Video & Podcast, bản 1797346223-e90d). Thêm e2e ở 1440 và 1000 px.
- 2026-12-15: Deploy production f9d8527 (PR #27). Kiểm tra trên cả 2 domain với podcast Syntax: 1440 px thẻ "Đang phát" nằm trong sidebar, trên chân sidebar; 1000 px trình phát nổi góc phải, không đè rail; 0 lỗi JS.
- 2026-12-15: Màn đọc trên desktop cũng dùng thẻ "Đang phát" trong sidebar; thanh chân màn đọc chỉ còn trạng thái và nút (tablet/điện thoại giữ trình phát trong thanh chân). Mock "6 · Desktop 3 cột" cập nhật trước (bản 1797347051-2bff).
- 2026-12-15: Mock thêm artboard "18b · Tablet ngang — màn đọc có trình phát" (trình phát trong thanh chân, khớp code ở 768–1199 px), bản 1797347441-b0b7.
- 2026-12-15: Sửa bài đã lưu không hiện trên máy khác (ADR-021): trạng thái bài đang lưu đồng bộ kèm tóm tắt (tiêu đề, link, nguồn, ngày, ảnh, tóm tắt ≤ 300 ký tự, media; không toàn văn) trong trường JSON `article` của `item_states` (migration 1766016000, chỉ thêm trường). Máy nhận dựng bài từ tóm tắt; bài lưu trước đó được gửi bù một lần. Test: unit sync, rules PocketBase, e2e hai máy với PocketBase thật. Deploy cần cả `rivo-pb` (migration) lẫn `rivo`.
- 2026-12-15: Video phát nền (ADR-022): rời màn video thì video xem tiếp ở thẻ nổi (điện thoại: trên thanh dưới/thanh chân màn đọc; tablet/desktop: góc phải dưới), không tải lại; bấm thẻ về đúng ô video; phím p điều khiển video nền; video và podcast loại trừ nhau. Mock thêm "7c" và "16b" trước (bản 1797348539-f1ad). Unit 247, e2e 86 xanh.
- 2026-12-15: Deploy production a707e5b (PR #28: đồng bộ tóm tắt bài đã lưu + video phát nền), rivo-pb (migration) trước rồi rivo. Kiểm tra trên cả 2 domain, điện thoại và desktop: video phủ đúng ô, rời màn thành thẻ nổi vẫn là khung cũ, quay lại không tải lại, 0 lỗi JS.
- 2026-12-15: Sửa lỗi production: trang trần (chào mừng, đăng nhập) trên ≥768 px bị ép vào cột rail/sidebar do CSS Liquid Glass đè `.shell-bare` → giới hạn lưới cho `.shell:not(.shell-bare)`, thêm e2e. Nguồn gợi ý có icon riêng khi host feed không có favicon (Tuổi Trẻ, BBC, NYT, Al Jazeera, DW, The Verge, Syntax, Lex Fridman). Unit 236, e2e 79 xanh.
- 2026-12-15: Deploy production `release` 47ab833 (PR #23 → main, #24 → release): RSS Reader + giao diện macOS. Domain rss-reader.mndev.io chạy song song rivo.mndev.io (thêm fqdn, PROXY_ALLOWED_ORIGINS, PB_ORIGINS, router Traefik riêng — thiếu router gây 526). Smoke test 2 domain: tải 20 bài HN qua proxy, không lỗi JS, PocketBase CORS đúng từng domain. Chờ tag v1.1.0. CI: PR vào release không mở lượt CI (hết check "skipped" trùng).
- 2026-12-15: Rà lần 2 phong cách macOS: mock (sidebar/rail nổi, nút capsule/tròn, mini player kính, 31 màn) rồi app (thanh trượt kiểu macOS, icon nguồn squircle, nút Aa một dòng, font khung "Tải toàn bài", toast không đè FAB). Lint/typecheck/unit 235/e2e 75 xanh.
- 2026-12-15: Giao diện phong cách macOS mới (ADR-020): dock/rail/sidebar/sheet bằng kính mờ, dock nổi dạng viên nang, nút capsule, icon nét 1.8; mock UI cập nhật (gồm icon thương hiệu ở màn thêm nền tảng). Lint/typecheck/unit/e2e xanh.
- 2026-12-15 — Thêm từ nền tảng: icon thương hiệu thật (Simple Icons, CC0, chép vào `features/social/icons.ts`), màu nền tảng theo thương hiệu (đậm vừa đủ 4.5:1). Thử thật qua proxy production: Mastodon, Bluesky, Medium, Substack, WordPress (kể cả thư mục con như wordpress.org/news), Blogger (kể cả tên miền riêng), Tumblr, GitHub, Hacker News, DEV đều OK. **Reddit (403/404/429) và YouTube (503) chặn IP máy chủ** — không vượt chặn; thêm thông báo lỗi riêng "trang đang chặn/giới hạn truy cập tự động" cho 403/429.
- 2026-12-15 — Logo mới kiểu icon macOS (squircle, nền cam chuyển sắc, viền sáng như kính, glyph nổi có bóng) cho favicon, icon PWA, logo trong app, ảnh OG; `logo.ts` là nguồn duy nhất, test kiểm file SVG khớp. Màu lỗi đổi sang `#be123c` (sepia `#9f1239`, tối `#fda4af`). Màn đọc bài: "Mở bài gốc" sang trái, nút bài trước nằm cạnh "Bài tiếp" để khỏi nhầm với nút quay lại. Mock UI cập nhật theo (bỏ màu xanh lá còn sót).
- 2026-12-15 — Thêm domain `rss-reader.mndev.io` (chính: canonical, OG), giữ `rivo.mndev.io` song song, không redirect (dữ liệu cục bộ theo domain). Sentry coi cả hai là production. Hạ tầng (fqdn Coolify, `PROXY_ALLOWED_ORIGINS`, `PB_ORIGINS`) chờ duyệt.
- 2026-12-15 — Màn bắt đầu: nguồn gợi ý mới theo tab Việt Nam / Quốc tế / Công nghệ / Video & Podcast (VnExpress, Tuổi Trẻ, Thanh Niên, Dân trí, VnEconomy, CafeF, BBC, NYT, Guardian, Al Jazeera, DW, Tinh tế, GenK, The Verge…; đã kiểm tra qua proxy production). Sửa lỗi URL vừa thêm không được tính ở nút "Bắt đầu đọc" (đếm cả URL đã thêm và URL đang gõ, có danh sách "Đã thêm"). Thêm màn mời tạo tài khoản sau khi thêm nguồn (Tạo tài khoản → /login?mode=register, Để sau). Màu chủ đạo mặc định đổi sang cam #b8460f khớp logo; link Điều khoản/Quyền riêng tư căn giữa.
- 2026-12-15 — Đổi tên hiển thị thành "RSS Reader" (manifest, tiêu đề, OG, i18n vi/en, Chính sách/Điều khoản cập nhật 2026-12-15) + logo RSS trắng trên ô cam #ea580c cố định ở favicon, icon PWA, logo trong app (không theo màu chủ đạo). Giữ định danh nội bộ `rivo` (IndexedDB, localStorage, header, Coolify). ADR-019.
- 2026-12-14 — Tắt staging (preview) để tiết kiệm RAM: stop rivo-preview, rivo-proxy-preview, rivo-pb-preview (giữ cấu hình + volume, bật lại được). Production kiểm tra lại: health 200 (app, proxy, PB), đăng nhập (mật khẩu + Google), thêm nguồn + tải toàn bài OK. Quy trình phát hành mới: PR vào `main` (CI) → `main` → `release` → deploy production → kiểm tra ngay. Chưa xoá app/volume (giai đoạn 2, chờ duyệt).
- 2026-12-13 — Phát hành v1.0.4 lên production (release c361fca): deploy rivo; smoke test: phím n = ↓ = 40 px, bundle 1.0.4, health 200 (app, proxy, PB). CI của PR main → release đã ở trạng thái skipped.
- 2026-12-13 — CI: PR có nguồn là `main` (vd. main → release) không chạy lại CI vì commit đã được kiểm tra khi push lên main (job bị bỏ qua, vẫn hiện trạng thái).
- 2026-12-13 — Chuẩn bị v1.0.4: CHANGELOG + version (phím n / u cuộn như mũi tên, CI không chạy trùng).
- 2026-12-13 — CI: bỏ chạy khi push nhánh `claude/**` (đã chạy qua PR, trước đây mỗi commit chạy 2 lượt); thêm concurrency huỷ lượt cũ khi PR có commit mới.
- 2026-12-13 — Phím n / u trong màn đọc cuộn từng bước 40 px như phím ↓ / ↑ (giữ phím thì cuộn liên tục); Space / Shift+Space vẫn cuộn một trang. Bảng phím tắt tách "Cuộn xuống/lên" (n ↓, u ↑) và "Cuộn một trang" (Space). E2E so sánh trực tiếp với phím ↓.
- 2026-12-13 — Phát hành v1.0.3 lên production (release fdce06e): deploy rivo; smoke test: ảnh bìa + thumbnail vneconomy hiển thị, bundle 1.0.3, health 200 (app, proxy, PB).
- 2026-12-13 — Chuẩn bị v1.0.3: CHANGELOG + version (sửa ảnh bìa lỗi / lặp ảnh).
- 2026-12-13 — Sửa ảnh bìa lỗi (vd. vneconomy.vn: máy chủ ảnh trả 403 cho kích thước thumbnail mà chính feed ghi): ảnh hỏng thử lại một lần bằng ảnh gốc (bỏ tham số thu phóng) rồi mới ẩn; quy tắc `[hidden]` thắng `display` của class (trước đây ảnh bìa hỏng không ẩn được); không hiện ảnh bìa khi toàn bài đã có ảnh. Unit + e2e.
- 2026-12-13 — Phát hành v1.0.2 lên production (release 5c9b1bf): deploy rivo-proxy + rivo; smoke test: bài vneconomy qua proxy 0 ký tự lỗi, bundle 1.0.2, health 200 (app, proxy, PB). Preview chạy main bdc8985.
- 2026-12-13 — Chuẩn bị v1.0.2: CHANGELOG + version (sửa ký tự rác khi tải toàn bài, phím tắt danh sách bài).
- 2026-12-13 — Sửa lỗi ký tự rác khi tải toàn bài (vd. vneconomy.vn): máy chủ nén gzip dù proxy xin identity; proxy giờ giải nén gzip/br/deflate/zstd (giới hạn 25 MB sau giải nén), app bỏ qua bản toàn bài hỏng đã lưu để tải lại.
- 2026-12-13 — Phím tắt danh sách bài: j/k chọn, Enter/o mở (chưa chọn thì bài đầu), s lưu, m đã đọc, Shift+A đọc hết, Esc bỏ chọn; quay lại từ màn đọc thì chọn sẵn bài vừa đọc. Bảng phím tắt có mục "Danh sách bài". Unit + e2e (desktop, mobile).
- 2026-12-13 — PR #9 đã merge vào `main`. Coolify: preview deploy từ `main`, production từ `release` (tạo từ main 30f5cdb).
- 2026-12-13 — Tag v1.0.1 (b4e50cc) đã có trên GitHub. Phase 7: Vận hành & cải tiến.
- 2026-12-13 — Phát hành v1.0.1: CHANGELOG, version 1.0.1 (legal, Sentry, OG, backup R2, chỉ nhận traffic Cloudflare).
- 2026-12-13 — Ảnh Open Graph 1200×630 + thẻ og/twitter, canonical, title đầy đủ; ảnh không vào precache. Test `deploy/og.test.ts`.
- 2026-12-13 — Chỉ nhận traffic từ Cloudflare: 6 app Rivo có middleware Traefik `ipAllowList` dải IP Cloudflare (`scripts/cf-allowlist.py`). Đã kiểm: middleware chặn được (thử dải 127.0.0.1 → 403 qua Cloudflare), dải thật → 200; production app/proxy/PB/Google OAuth OK sau restart; nhãn giữ nguyên sau deploy.
- 2026-12-13 — Sentry chạy trên production: source map upload lúc build, lỗi thử được nhận (200 + event id), file .map không phục vụ công khai (404). Plugin dùng `sourcemaps.delete` thay tuỳ chọn cũ.
- 2026-12-13 — Theo dõi lỗi bằng Sentry (ADR-018): tải lười ~29 KB gzip khi có `VITE_SENTRY_DSN`, lọc URL/query/người dùng, tắt được trong Cài đặt, source map tuỳ chọn; thêm vào Chính sách quyền riêng tư. Chờ DSN.
- 2026-12-13 — Backup R2 chạy trên production: S3 bật (bucket rivo-backups, region auto), lịch 03:17 UTC giữ 7 bản, bản thử test.zip (~346 KB) có trên R2.
- 2026-12-13 — Backup PocketBase lên Cloudflare R2: hook `backups.pb.js` bật S3 từ env `BACKUP_S3_*` (khoá chỉ ở Coolify), test với S3 giả (cấu hình + upload thật + từ chối thiếu biến/http). Chờ người dùng tạo bucket + token R2.
- 2026-12-13 — Trang Chính sách quyền riêng tư & Điều khoản sử dụng (`/privacy`, `/terms`, vi/en), link ở Chào mừng/Đăng nhập/Cài đặt, dòng đồng ý khi đăng ký; e2e legal.spec. Nội dung cần người dùng soát lại (không phải tư vấn pháp lý).
- 2026-12-13 — G3 duyệt. Phát hành v1.0.0: tạo 3 app production trên Coolify (rivo → rivo.mndev.io, rivo-proxy → rivo-fetch.mndev.io, rivo-pb → rivo-api.mndev.io, volume riêng), secret PB sinh ngẫu nhiên chỉ ở Coolify; CHANGELOG, tag v1.0.0.
- 2026-12-13 — Ẩn nguồn khỏi dòng chung (trường `muted` đồng bộ, migration PB chỉ thêm trường): bật/tắt bằng nút mắt ở đầu dòng tin của nguồn, công tắc trong tuỳ chọn nguồn, hoàn tác trên thông báo. Nguồn ẩn không góp bài/số chưa đọc vào Tất cả, Chưa đọc, Media, MXH, thư mục; dòng riêng vẫn đọc được (có dải báo + Hiện lại); Đã lưu và Tìm kiếm vẫn có.
- 2026-12-13 — Phím tắt: 1–5 dòng tin, g f/g s/g a, / tìm kiếm, ? bảng phím tắt (cũng có trong Cài đặt), n/u/Space cuộn bài, p phát/tạm dừng video-podcast; cột danh sách desktop cuộn theo bài khi j/k.
- 2026-12-13 — Phím tắt T: tải toàn bài (hoặc thử lại khi lỗi) cho bài chỉ có tóm tắt; nút hiện gợi ý phím T trên máy có chuột.
- 2026-12-13 — Đọc tập trung (desktop ≥1024 px): nút trên thanh màn đọc hoặc phím F; ẩn thanh bên, cột danh sách, thanh chân; cột bài 680 px, chữ lớn hơn một bậc; xin toàn màn hình nếu được; thanh công cụ trên tự ẩn sau 2 giây (rê chuột lên mép trên/bấm phím để hiện); thoát bằng Esc, F, nút "Thoát tập trung" hoặc khi rời màn đọc.
- 2026-12-13 — Cài đặt › Giao diện: công tắc "Icon của nguồn tin" (mặc định bật; tắt thì dùng chữ cái đầu). Đồng bộ theo tuỳ chọn giao diện như các mục khác.
- 2026-12-13 — Icon nguồn tin: tải ảnh thật (ảnh kênh trong feed, rồi favicon.ico của trang; chỉ https, bỏ ảnh quá dẹt), hỏng thì về chữ cái như cũ. Sửa test đồng bộ chờ cứng 1,5 s (chập chờn) sang chờ tới khi có kết quả.
- 2026-12-13 — Desktop: thanh bên có cây thư mục → nguồn tin (PA A trong mock, artboard 30): mở/thu gọn từng thư mục (nhớ trên máy), nhóm "Chưa xếp thư mục", ô "Lọc nguồn…" khi có hơn 6 nguồn, số chưa đọc từng nguồn. Đầu danh sách hiện "Thư mục ›" khi đang xem một nguồn trong thư mục.
- 2026-12-13 — Video YouTube: thêm nút "Mở trên YouTube" (kèm mốc thời gian) dưới trình phát, làm đường dự phòng khi YouTube chặn trình phát nhúng ("Sign in to confirm you’re not a bot", thường do VPN/IP bị gắn cờ; đăng nhập không có tác dụng với youtube-nocookie).
- 2026-12-13 — Sửa: quay lại từ bài về danh sách thì danh sách cuộn theo vị trí của bài (mọi màn dùng chung khung `.content`). Nhớ vị trí cuộn theo từng đường dẫn; màn mới lên đầu. Thêm e2e.
- 2026-12-13 — Màn Nguồn tin: bấm tên thư mục mở danh sách bài của thư mục (`/s/folder/:id`); nút mũi tên riêng để thu gọn/mở rộng.
- 2026-12-13 — Bảng chọn dòng tin: chọn một mục là mở luôn (bỏ nút "Xem …").
- 2026-12-13 — Màn Nguồn tin: bấm vào nguồn mở danh sách bài của nguồn (`/s/feed/:id`), nút ⋮ mới mở bảng chỉnh sửa. Thư mục có nút ⋮: đổi tên, xem bài trong thư mục, xoá (nguồn chuyển sang "Chưa xếp thư mục", đồng bộ qua outbox). Thư mục rỗng vẫn hiện để quản lý được.
- 2026-12-13 — Trình phát trên màn đọc: desktop/tablet gộp thành một hàng dẹp trong thanh chân (trình phát phẳng · tiến độ · nút, vạch tiến độ nghe ở mép trên); điện thoại giữ trình phát dưới các nút như trước. Trình phát nổi ở các màn khác trên desktop gọn hơn (340 px).
- 2026-12-13 — Sửa: tiến độ đọc luôn 0% và không nhớ vị trí (app cuộn trong `.content`, code đọc window.scrollY); kéo để làm mới kích hoạt giữa danh sách; thanh chân màn đọc nổi lên giữa màn và bị trình phát nhỏ che. Thêm e2e màn đọc + trình phát (desktop, điện thoại).
- 2026-12-13 — S14 tải toàn bài: thử trên bài thật Tuổi Trẻ, VnExpress; sửa lỗi ảnh tương đối trong Chrome (DOMParser không theo <base>). Migration PocketBase thêm trường `feeds.fullText`.
- 2026-12-13 — Logo trong app và favicon trên tab đổi theo màu chủ đạo (sắc đậm, cả chủ đề tối). Icon màn hình chính (manifest) vẫn cố định màu teal.
- 2026-12-13 — Cập nhật PWA: không tự tải lại nữa, hiện "Đã có bản mới · Cập nhật"; app tự hỏi bản mới khi mở lại từ nền (cách nhau ≥ 1 phút) và mỗi 60 phút. Kiểm tra trên trình duyệt thật với 2 bản build.
- 2026-12-13 — Sửa lỗi đồng bộ "Server từ chối" trên máy thật: rate limit mặc định của PocketBase (`*:create` 20/5 giây) tính từng bản ghi trong lô → lô 50 bị 429 ở bản ghi 21. Thêm rule riêng cho collection đồng bộ (người đã đăng nhập, 600/10 giây, create + update); client nhận 429 trong lô, engine chờ 1→16 giây rồi gửi lại. E2E tắt rate limit nên không bắt được; đã thêm test trên PocketBase thật bật rate limit.
- 2026-12-13 — Phase 5 Harden: HSTS 3 dịch vụ, IP thật sau Cloudflare, backup PB hằng ngày + thử restore, sandbox iframe, test XSS mở rộng, Dependabot, sửa a11y/responsive theo Lighthouse. 187 unit + 35 proxy + 12 quyền PB + 48 e2e xanh.
- 2026-12-13 — Bước 3.5: S11 PocketBase (schema, rule, Docker, 10 test quyền, deploy rivo-pb.mndev.io), S12 đăng nhập/gộp/màn Tài khoản, S13 engine đồng bộ. 176 unit + 34 proxy + 10 quyền PB + 48 e2e xanh (có e2e đồng bộ 3 máy). Còn: bật Google (cần OAuth client), backup volume PB, rate limit sau Cloudflare (IP).
- 2026-12-13 — Bước 3.4: S9 video/podcast/mini player, S10 mạng xã hội + bình luận Reddit + thêm từ nền tảng. 148 unit test + 34 test proxy + 47 e2e xanh (1 bỏ qua có chủ đích). Deploy lại preview.
- 2026-12-12 — Bước 3.3: S4–S8 (quản lý nguồn + OPML, danh sách bài + vuốt, màn đọc, đã lưu/tìm kiếm/offline/cài app, cài đặt đọc + hạn giữ bài). 134 unit test + 34 test proxy + 39 e2e xanh (1 bỏ qua có chủ đích). JS ~59 KB gzip. Deploy lại preview.
- 2026-12-12 — Bước 3.2: S1 IndexedDB, S2 feed engine, S3 CORS proxy (deploy preview rivo-proxy.mndev.io, tải thật HN + YouTube OK, chặn 169.254.169.254/localhost). 112 unit test + 34 test proxy xanh. Test feed chạy dưới jsdom (ADR-011).
- 2026-12-12 — Deploy preview lên Coolify (Dockerfile nginx). Kiểm tra trên site thật: header CSP/nosniff, manifest, SW, mở lại offline đều OK.
- 2026-12-12 — S0: khung app, PWA, bố cục 3 kiểu, tokens, i18n, Cài đặt, CSP, Docker, CI. 22 unit test + 9 e2e xanh (1 bỏ qua có chủ đích). JS ban đầu ~19 KB gzip.
- 2026-12-12 — Tạo tài liệu dự án (PRD, ARCHITECTURE, DECISIONS, PROGRESS, CLAUDE.md, CI, SECURITY, RELEASE). Kiểm tra phiên bản thư viện trên npm.
- 2026-12-12 — Duyệt tính năng, stack, mock UI (29 màn + logo): https://claude.ai/artifact/JGCoG1Zuk3m59EEaKCtBM2

## Next step
G3 (chờ duyệt): chốt các việc Phase 6 (domain, OAuth Google, backup S3, firewall, error tracking, privacy policy) rồi deploy production.

## Backlog / Ideas (ngoài MVP)
- RSSHub cho Facebook/Instagram/X/Threads/Telegram.
- Xác minh email, quên mật khẩu (khi có dịch vụ gửi mail).
- Push notification, quy tắc lọc/từ khoá tắt tiếng, chia sẻ dòng tin.

## Known issues / Tech debt
- Domain production: rivo.mndev.io (app), rivo-fetch.mndev.io (proxy), rivo-api.mndev.io (PocketBase).
- Đồng bộ: đăng xuất máy khác là đăng xuất mềm (JWT còn hạn vẫn dùng được tới khi hết hạn); lần gộp đầu gửi toàn bộ trạng thái bài (nhiều lô 50).
- Google đăng nhập chưa bật trên preview: cần OAuth client Google (redirect `https://rivo-pb.mndev.io/api/oauth2-redirect`) + `GOOGLE_CLIENT_ID/SECRET` trong env Coolify của `rivo-pb-preview`.
- Rate limit dựa vào `CF-Connecting-IP`: app chỉ nhận traffic từ dải IP Cloudflare (Traefik ipAllowList); Cloudflare đổi dải IP thì chạy lại `scripts/cf-allowlist.py`.
- Backup PocketBase hằng ngày lên Cloudflare R2 (bucket `rivo-backups`).
- `pnpm audit`: 7 lỗi moderate ở công cụ build (workbox-build, preset-vite), không vào bundle; chờ bản cập nhật upstream.
- Ghi IndexedDB là lạc quan: tải lại trang ngay sau khi bấm (trong vài ms) có thể mất thao tác đó.
- Trong container cloud không có Docker daemon → Dockerfile proxy chỉ kiểm tra qua build của Coolify.
- Reddit chặn IP máy chủ (429/404) nên proxy không tải được feed Reddit. Feed và bình luận Reddit chỉ chạy khi trình duyệt tải thẳng được (Reddit có gửi CORS cho .rss tuỳ thời điểm); lỗi thì hiện thông báo + nút mở Reddit. Chưa có cách khác không cần RSSHub.
- Bình luận Reddit không lưu offline; Hacker News mục Mới/Hay nhất/Ask/Show dùng hnrss.org (dịch vụ bên thứ ba, không phải RSSHub).
- Ảnh trong bài chưa được cache offline (chỉ chữ); bài đã lưu đọc offline được phần chữ.
- Tuỳ chọn "Lưu nội dung để đọc offline" trong mock chưa làm: nội dung bài luôn được lưu trên máy.
- Coolify không tự deploy khi push: gọi `POST /api/v1/deploy` sau mỗi bước.
- Playwright trong repo 1.66; container cloud có Chromium của 1.63 → chạy e2e với `PW_CHROMIUM_PATH`.
