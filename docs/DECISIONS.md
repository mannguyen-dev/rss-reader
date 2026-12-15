# Decisions (ADR rút gọn)

<!-- Mỗi quyết định 3–5 dòng. Mới nhất ở trên. -->

## ADR-022 — Video phát nền bằng một khung phát dùng chung  (2026-12-15)
- Bối cảnh: video (iframe YouTube / `<video>`) nằm trong màn bài nên rời màn là bị gỡ, phải xem lại; podcast thì phát nền được nhờ `<audio>` toàn cục.
- Quyết định: khung phát sống ở `VideoHost` trong khung app, không bao giờ chuyển cha (chuyển iframe là tải lại). Màn video chỉ có ô giữ chỗ; khung được đặt `fixed` phủ đúng ô (cắt phần bị thanh trên/thanh chân che). Rời màn thì thành thẻ nổi (khung ≥ 200 px cao theo yêu cầu kích thước tối thiểu của YouTube; không phát kiểu ẩn hình/chỉ tiếng). Video và podcast loại trừ nhau. Không thêm thư viện.
- Giới hạn: tắt màn hình/chuyển tab thì trình duyệt (nhất là trên điện thoại) thường dừng video nhúng; đó là chính sách của trình duyệt/YouTube, app không vượt qua.

## ADR-021 — Đồng bộ tóm tắt của bài đã lưu  (2026-12-15)
- Bối cảnh: chỉ trạng thái "đã lưu" được đồng bộ. Mỗi máy tự tải feed, feed chỉ giữ vài chục bài mới nhất, nên bài lưu trên máy A thường không có trên máy B: tab Đã lưu của B không hiện bài (chỉ số đếm tăng).
- Quyết định: khi đẩy trạng thái của bài đang lưu, gửi kèm trường JSON `article` trong `item_states`: feedId, tiêu đề, link, tác giả, ngày đăng, ảnh, tóm tắt ≤ 300 ký tự, media (giới hạn 8 KB phía server). Không gửi toàn văn. Bỏ lưu thì gửi `article: null`. Máy nhận chưa có bài thì dựng bài từ tóm tắt (kiểm tra lại link http(s), tóm tắt là văn bản thuần, qua DOMPurify); mở bài thì tải toàn văn từ trang gốc như "Tải toàn bài".
- Bài đã lưu trước bản này: mỗi máy gửi bù tóm tắt một lần khi bắt đầu đồng bộ (giữ nguyên updatedAt).
- Hệ quả: thay đổi nhỏ so với ADR "không đồng bộ nội dung bài": chỉ đồng bộ phần tóm tắt của bài đã lưu. Migration PocketBase chỉ thêm trường.

## ADR-020 — Giao diện theo phong cách macOS mới (Liquid Glass)  (2026-12-15)
- Bối cảnh: logo đã theo icon macOS mới; chủ dự án muốn dock, panel, nút và icon trong app đồng bộ phong cách đó.
- Quyết định: chỉ bằng CSS (khối cuối `src/core/ui/global.css`), không thêm dependency. Vật liệu kính (`backdrop-filter: blur saturate`, nền surface trong mờ, viền sáng) cho thanh dock, rail, sidebar, header, sheet, mini player, toast. Dock mobile là viên nang nổi, mục đang chọn có nền "pill"; rail/sidebar nổi, bo 24 px. Nút bấm dạng capsule, nút chính có vệt sáng + bóng; nút icon tròn; segmented capsule; switch 50×30. Icon nét 1.8 (giống SF Symbols).
- Trình duyệt không có `backdrop-filter` hoặc người dùng bật `prefers-reduced-transparency` → nền đặc, giữ đủ tương phản. Sheet giữ nền 95% để chữ phía sau không lộ.
- Hệ quả: mock UI cập nhật tương ứng; màu, token chủ đề và 3 chủ đề giữ nguyên.
- Rà lần 2: sidebar/rail nổi (mock + app), mọi nút chữ/icon trong mock thành capsule/tròn, mini player kính; app thêm thanh trượt kiểu macOS (núm trắng có bóng, rãnh tô màu nhấn qua biến `--range-fill`), ô icon nguồn bo squircle 28%, nút Aa không xuống dòng, thông báo không đè nút nổi.

## ADR-019 — Đổi tên thành "RSS Reader", logo RSS màu cam  (2026-12-15)
- Bối cảnh: chủ dự án muốn tên nói rõ app làm gì; logo cũ (teal, theo màu chủ đạo) không gợi ngay tới RSS.
- Quyết định: tên hiển thị "RSS Reader" (manifest, tiêu đề trang, Open Graph, chuỗi i18n, Chính sách/Điều khoản), giữ khẩu hiệu "Mọi nguồn tin, một dòng đọc". Logo là biểu tượng RSS cổ điển trắng trên khối squircle cam theo phong cách icon macOS mới (Liquid Glass: nền chuyển sắc `#fb923c` → `#c2410c`, vệt sáng, viền sáng, glyph có bóng đổ; nguồn duy nhất `src/core/ui/logo.ts`, file SVG sinh bằng `scripts/gen-logo-svg.mjs`), cố định ở mọi nơi (favicon tab, icon PWA, logo trong app), không đổi theo màu chủ đạo nữa. Màu chủ đạo mặc định đổi sang cam `#b8460f` (đậm hơn logo để chữ trắng trên nút đạt 4.5:1); ai đã chọn màu khác vẫn giữ. Màu báo lỗi đổi sang đỏ hồng (`#be123c` sáng, `#9f1239` sepia, `#fda4af` tối) để tách hẳn khỏi màu cam.
- Không đổi định danh nội bộ để không mất dữ liệu hay phá tương thích: tên IndexedDB, khoá localStorage `rivo.*`, header `X-Rivo-Error`, tên migration PocketBase, tên app trong Coolify, release Sentry `rivo@…`.
- Domain: thêm `rss-reader.mndev.io` làm domain chính (canonical, OG), **giữ** `rivo.mndev.io` phục vụ song song, không redirect: dữ liệu cục bộ (IndexedDB, localStorage) gắn theo domain, redirect sẽ làm người chưa đăng nhập không thấy dữ liệu cũ. Sentry coi cả hai là production.
- Hệ quả: người đã cài PWA thấy tên/icon mới khi trình duyệt cập nhật manifest (có thể trễ vài ngày, hoặc cài lại). Thay ADR-001 về tên và màu logo.

## ADR-018 — Theo dõi lỗi bằng Sentry (`@sentry/browser` 11.27.0, `@sentry/vite-plugin` 11.27.0)  (2026-12-13)
- Bối cảnh: production cần biết khi app lỗi trên máy người dùng; tự viết client gửi envelope Sentry dễ sai và khó bảo trì.
- Quyết định: chỉ bật khi có `VITE_SENTRY_DSN` lúc build; SDK tải lười, chỉ import `init` + `breadcrumbsIntegration` (~29 KB gzip, không vào bundle chính). Không tracing, không replay, `dataCollection` tắt user/cookie/header/body/query; bỏ breadcrumb fetch/xhr/console; `beforeSend` thay URL bằng tên miền, bỏ query trang app. Người dùng tắt được trong Cài đặt → Dữ liệu (riêng từng máy). Source map chỉ tạo khi có `SENTRY_AUTH_TOKEN` + `SENTRY_ORG` + `SENTRY_PROJECT` lúc build, upload rồi xoá khỏi `dist`. Chưa gắn Sentry cho proxy và PocketBase (lỗi ở đó xem log Coolify).
- Hệ quả: thêm Sentry vào danh sách bên thứ ba trong Chính sách quyền riêng tư; project Sentry phải bật "Prevent Storing of IP Addresses".

## ADR-017 — Tải toàn bài bằng `@mozilla/readability` 0.6.0 trên máy người dùng  (2026-12-13)
- Bối cảnh: nhiều báo (Tuổi Trẻ…) chỉ gửi tóm tắt trong RSS; người dùng muốn đọc toàn bài trong app và offline.
- Quyết định: tải trang gốc qua proxy sẵn có, tách nội dung bằng Readability (thư viện chế độ đọc của Firefox, Apache-2.0, chunk tải lười ~11 KB gzip), ưu tiên thân bài `itemprop="articleBody"` (schema.org) nếu trang có, tự đổi URL tương đối thành tuyệt đối, rồi DOMPurify trước khi lưu và khi hiển thị. Toàn bài chỉ lưu trên máy; tuỳ chọn theo nguồn (`fullText`: khi mở / tải trước trên Wi-Fi, tối đa 20 bài mỗi lần làm mới) được đồng bộ. Fetcher giải mã theo charset của trang.
- Phương án loại: tách trên proxy (chạy HTML lạ trên server, tốn tài nguyên), quy tắc riêng từng trang (dễ hỏng), nhúng iframe (báo chặn, không offline).
- Hệ quả: trang cần đăng nhập / chỉ hiện bằng JavaScript không tách được → báo lỗi + mở bài gốc. Mỗi bài thêm một lượt qua proxy (giới hạn 60/phút/IP).

## ADR-016 — Harden: IP thật sau Cloudflare, HSTS, backup PocketBase tự động  (2026-12-13)
- Bối cảnh: mọi dịch vụ đứng sau Cloudflare + Traefik; rate limit theo X-Forwarded-For gộp người dùng theo IP edge, proxy lấy mục đầu XFF (client tự đặt được).
- Quyết định: proxy và PocketBase lấy IP từ `CF-Connecting-IP`, không có thì mục cuối XFF. Thêm HSTS (1 năm) cho cả 3 dịch vụ. PocketBase backup hằng ngày, giữ 7 bản (migration `1765670400_harden.js`).
- Hệ quả: nếu origin nhận traffic không qua Cloudflare thì header có thể bị giả để né rate limit → đã khoá bằng Traefik `ipAllowList` dải IP Cloudflare cho từng app Rivo (`scripts/cf-allowlist.py`, OPERATIONS.md) thay vì firewall máy chủ (không đụng Coolify/app khác trên cùng server). Backup cùng volume cho tới khi cấu hình S3.

## ADR-015 — SDK `pocketbase` 0.29 tải lười; đồng bộ id cố định + bản sửa sau thắng  (2026-12-13)
- Bối cảnh: cần đăng nhập email/Google, đẩy/kéo/realtime với PocketBase; app phải chạy đủ khi không đăng nhập.
- Quyết định: dùng SDK chính thức `pocketbase` 0.29.0 (đã có trong stack G2), chỉ `import()` khi mở màn đăng nhập hoặc đã có phiên (chunk ~11 KB gzip). Engine đồng bộ (`core/sync`) không phụ thuộc SDK, test bằng server giả. Id bản ghi server = SHA-256(owner, collection, khoá) → upsert theo lô (≤ 50) không cần tra trước. Kéo theo con trỏ `updated >= cursor`; xung đột: `clientUpdatedAt` lớn hơn thắng, thay đổi chờ gửi cũ hơn bị bỏ. Nguồn trùng URL khác id được gộp về id của tài khoản.
- Đăng xuất máy khác = xoá bản ghi `devices`; máy đó tự đăng xuất (qua realtime hoặc lần mở app sau). Token JWT vẫn hợp lệ tới khi hết hạn (đăng xuất mềm).
- Phương án đã loại: tự viết client REST (phải tự làm OAuth2 popup + SSE realtime); CRDT (quá nặng cho dữ liệu đơn giản).
- Hệ quả: lần gộp đầu gửi toàn bộ trạng thái bài (nhiều lô); Google cần `GOOGLE_CLIENT_ID/SECRET` trong env PocketBase (hook `pb_hooks/google.pb.js`).

## ADR-014 — PocketBase 0.43.1 build từ mã nguồn qua Go module proxy  (2026-12-13)
- Bối cảnh: PocketBase đã chuyển khỏi GitHub; module mới là `ganigeorgiev.com/pocketbase/pocketbase` (theo pocketbase.io), file zip tải từ ganigeorgiev.com. Không có image Docker chính thức.
- Quyết định: Dockerfile nhiều bước `go install …/examples/base@v0.43.1` (Go 1.27, CGO tắt) qua proxy.golang.org, checksum do sum.golang.org xác minh; image chạy alpine 3.25, user không phải root, `--dev=false`, `--automigrate=false`, CORS chỉ domain app (`PB_ORIGINS`), mã hoá cài đặt bằng `PB_ENCRYPTION_KEY`.
- Lược đồ + API rules nằm trong `pocketbase/pb_migrations/` (JS migration); superuser đầu tiên lấy từ env Coolify. Test quyền chạy trên PocketBase thật trong CI (job `pocketbase`).
- Hệ quả: build image lâu hơn (~1 phút); nâng cấp = đổi `PB_VERSION`. Volume `/pb/pb_data` cần backup.

## ADR-013 — Tự host font Inter + Source Serif 4 qua @fontsource-variable  (2026-12-12)
- Bối cảnh: thiết kế dùng Inter (giao diện) và Source Serif 4 (nội dung bài). CSP `font-src 'self'` không cho tải Google Fonts, và app phải đọc được offline.
- Quyết định: `@fontsource-variable/inter` 5.3 và `@fontsource-variable/source-serif-4` 5.3 (OFL-1.1). Font được Vite đóng gói cùng app; service worker chỉ precache bộ ký tự latin, latin-ext, vietnamese (~300 KB), bộ cyrillic/greek tải khi cần theo `unicode-range`.
- Phương án đã loại: Google Fonts (vi phạm CSP, lộ IP người đọc cho bên thứ ba, không offline); tự tải file woff2 vào repo (khó cập nhật).
- Hệ quả: thêm ~300 KB vào precache lần cài đầu. Font hệ thống vẫn là dự phòng.

## ADR-012 — Cho phép script Cloudflare Web Analytics trong CSP  (2026-12-12)
- Bối cảnh: Cloudflare tự chèn `beacon.min.js` vào domain; CSP `script-src 'self'` chặn nên báo lỗi console.
- Quyết định (người dùng chọn): thêm `https://static.cloudflareinsights.com` vào `script-src`. Beacon gửi về `cloudflareinsights.com` đã nằm trong `connect-src https:`.
- Phương án đã loại: tắt Web Analytics cho zone.
- Hệ quả: thêm một nguồn script bên thứ ba (Cloudflare) được tin; số liệu truy cập đi qua Cloudflare. Xem lại khi phát hành (G3).

## ADR-011 — Thư viện cho S1–S2: idb, dompurify, fake-indexeddb, jsdom  (2026-12-12)
- Bối cảnh: S1 cần IndexedDB có kiểu và test được trong Node; S2 cần sanitize HTML và test parser/sanitizer đúng như trình duyệt.
- Quyết định: `idb` 8 (wrapper Promise ~1 KB, đã chọn ở kiến trúc), `dompurify` 3.5 (ADR-003). Dev: `fake-indexeddb` 6 cho test store; `jsdom` 31 làm môi trường test cho `src/core/feed` (`// @vitest-environment jsdom`), vì happy-dom cho kết quả DOMPurify sai (mất phần tử đầu) — không tin được cho test bảo mật.
- Phương án đã loại: chạy test sanitize trong Playwright — chậm, khó debug; giữ happy-dom cho các test UI còn lại vì nhanh hơn.
- Hệ quả: test feed chạy dưới jsdom; e2e trên Chromium vẫn là lớp kiểm tra cuối.

## ADR-009 — TypeScript 6.0 thay vì 7.0  (2026-12-12)
- Bối cảnh: TypeScript 7.0 (bản viết lại bằng Go) đã ra, nhưng typescript-eslint 8.75 chỉ hỗ trợ TS < 6.1.
- Quyết định: dùng `typescript@~6.0.3`; nâng lên 7 khi typescript-eslint hỗ trợ.
- Hệ quả: không ảnh hưởng code; chỉ đổi phiên bản trong package.json.

## ADR-010 — Tuỳ chọn giao diện tạm lưu localStorage  (2026-12-12)
- Bối cảnh: cần đọc ngôn ngữ/chủ đề đồng bộ ngay khi khởi động để không nháy màu; IndexedDB là bất đồng bộ.
- Quyết định: `rivo.prefs` trong localStorage (đã validate khi đọc); S1 ghi thêm vào store `settings` để đồng bộ tài khoản.
- Hệ quả: localStorage là bản đệm khởi động, IndexedDB là nguồn sự thật từ S1.

## ADR-008 — Chỉ hỗ trợ nền tảng có RSS sẵn trong v1  (2026-12-12)
- Bối cảnh: Facebook, Instagram, X, Threads, Telegram không có RSS công khai.
- Quyết định: v1 chỉ hỗ trợ Reddit, YouTube, Mastodon, Bluesky, Medium, Substack, WordPress, Blogger, Tumblr, GitHub, Hacker News, DEV. Không hiện số like/upvote.
- Phương án đã loại: tự deploy RSSHub — thêm một dịch vụ phải vận hành, dễ bị nền tảng chặn.
- Hệ quả: quy tắc đổi URL nền tảng → URL RSS nằm trong `core/feed/platforms.ts`.

## ADR-007 — i18n tự viết, không dùng thư viện  (2026-12-12)
- Bối cảnh: chỉ 2 ngôn ngữ (vi mặc định, en), chuỗi đơn giản.
- Quyết định: từ điển TypeScript có kiểu (`vi.ts` là chuẩn, `en.ts` phải đủ khoá) + signal ngôn ngữ + `Intl` cho ngày giờ/số.
- Phương án đã loại: i18next / lingui — nặng hơn mức cần.
- Hệ quả: thiếu khoá bị typecheck báo lỗi.

## ADR-006 — Tài khoản không bắt buộc, PocketBase trên Coolify  (2026-12-12)
- Bối cảnh: cần đồng bộ nhiều thiết bị nhưng app phải dùng được không cần tài khoản.
- Quyết định: PocketBase (email + mật khẩu, Google OAuth2). Đồng bộ nguồn, thư mục, trạng thái đọc, bài lưu, vị trí nghe, cài đặt; không đồng bộ nội dung bài. Xác minh email và quên mật khẩu để sau khi có dịch vụ gửi mail.
- Phương án đã loại: Firebase/Supabase cloud — phụ thuộc bên thứ ba; tự viết backend — tốn công.
- Hệ quả: cần backup volume PocketBase; API rule phải được test.

## ADR-005 — Local-first, đồng bộ bằng outbox + last-write-wins  (2026-12-12)
- Bối cảnh: phải chạy offline; dữ liệu đồng bộ ít xung đột (cờ đọc/lưu, cấu hình).
- Quyết định: IndexedDB là nguồn sự thật; mọi thay đổi vào `outbox`, đẩy khi online; pull theo cursor + realtime. Xung đột: `clientUpdatedAt` lớn hơn thắng. Xoá là soft delete. "Đánh dấu tất cả đã đọc" lưu dạng watermark theo nguồn. ID bài = hash(feedUrl + guid) để mọi máy trùng nhau.
- Phương án đã loại: CRDT — phức tạp không cần thiết cho dữ liệu dạng cờ.
- Hệ quả: hai máy sửa cùng lúc thì bản sửa sau thắng (chấp nhận được).

## ADR-004 — CORS proxy tự host, gọi trực tiếp trước  (2026-12-12)
- Bối cảnh: nhiều feed không bật CORS nên trình duyệt không đọc được.
- Quyết định: thử fetch trực tiếp; lỗi thì gọi proxy Node trên Coolify và nhớ lựa chọn theo nguồn. Proxy chặn SSRF, giới hạn kích thước/thời gian/loại nội dung, kiểm tra Origin, rate limit.
- Phương án đã loại: proxy công cộng (allorigins…) — không ổn định, lộ dữ liệu; tải feed hoàn toàn ở server — mất tính local-first.
- Hệ quả: thêm một dịch vụ nhỏ cần deploy và giám sát.

## ADR-003 — Parse feed bằng DOMParser, làm sạch bằng DOMPurify  (2026-12-12)
- Bối cảnh: cần đọc RSS 2.0, Atom, JSON Feed, OPML trong trình duyệt; nội dung feed không tin cậy.
- Quyết định: dùng `DOMParser` có sẵn (không thêm thư viện parse); `dompurify` để làm sạch HTML trước khi lưu và hiển thị.
- Phương án đã loại: rss-parser / fast-xml-parser — thêm dung lượng, phần lớn viết cho Node.
- Hệ quả: parser chạy ở main thread; nếu chậm với feed lớn sẽ chuyển sang Web Worker.

## ADR-002 — Vite + Preact + TypeScript + signals  (2026-12-12)
- Bối cảnh: PWA cần nhẹ, khởi động nhanh trên điện thoại.
- Quyết định: Preact (API giống React, ~4 KB), `@preact/signals` cho state, `preact-iso` cho router và lazy route, `vite-plugin-pwa` cho service worker.
- Phương án đã loại: React (nặng hơn), SvelteKit/Next (cần server hoặc thêm khái niệm không cần).
- Hệ quả: một số thư viện React cần `preact/compat`; hạn chế dùng.

## ADR-001 — Tên Rivo, màu teal, 3 chủ đề đọc  (2026-12-12)
- Bối cảnh: cần tên dễ đọc cả tiếng Việt và tiếng Anh; màu dễ chịu khi đọc lâu.
- Quyết định: tên Rivo (từ "river"); chủ đạo teal `#0F766E`; chủ đề Sáng, Sepia, Tối; 8 màu chủ đạo đạt tương phản ≥ 4.5:1.
- Phương án đã loại: xanh dương mặc định (phổ biến, ít nhận diện).
- Hệ quả: tokens màu nằm trong `core/ui/tokens.ts`, đổi màu chủ đạo bằng CSS variables.
