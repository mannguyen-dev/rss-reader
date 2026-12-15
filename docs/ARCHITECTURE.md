# Architecture — Rivo

Local-first PWA: dữ liệu nằm trong IndexedDB trên máy, mạng chỉ dùng để tải feed và (nếu đăng nhập) đồng bộ.

## Stack
| Lớp | Lựa chọn | Phiên bản (npm, 2026-12-12) |
|---|---|---|
| Build | Vite + `@preact/preset-vite` | vite 8.4.x · preset 2.10.x |
| UI | Preact + `@preact/signals` + `preact-iso` (router) | preact 11.3.x · signals 2.12.x · preact-iso 2.12.x |
| Ngôn ngữ | TypeScript strict | 6.0.x (ADR-009) |
| PWA | `vite-plugin-pwa` (Workbox `generateSW`; chuyển `injectManifest` khi cần logic riêng) | 2.0.x |
| Lưu trữ | IndexedDB qua `idb` | 8.0.x |
| Làm sạch HTML | `dompurify` | 3.5.x |
| Parse RSS/Atom/OPML | `DOMParser` có sẵn của trình duyệt (không thêm thư viện) | — |
| i18n | Module tự viết (từ điển vi/en + signal), không thư viện | — |
| CORS proxy | Node 22, một file, chỉ dùng thư viện chuẩn; Docker trên Coolify | node 22 LTS |
| Tài khoản + đồng bộ | PocketBase trên Coolify (ADR-014); SDK `pocketbase` | server 0.43.1 · sdk 0.29.x |
| Test | Vitest + happy-dom (+ fake-indexeddb từ S1); Playwright cho e2e trên bản build | vitest 5.1.x · playwright 1.66.x |
| Lint | ESLint (flat config) + typescript-eslint | eslint 10.x |
| Deploy | Frontend: Docker (build Node → nginx, `deploy/nginx.conf`); proxy + PocketBase cũng trên Coolify | nginx 1.27 |

> Phiên bản ghi theo npm ngày 2026-12-12. Khi cài ở S0 phải kiểm tra lại peer dependency (đặc biệt preset-vite với vite 8, vite-plugin-pwa với vite 8).

## Sơ đồ thành phần
```mermaid
flowchart LR
  subgraph Browser["Trình duyệt / PWA"]
    UI[Preact UI\nscreens + components] --> ST[Stores\nsignals]
    ST --> DB[(IndexedDB\nidb)]
    ST --> FE[Feed engine\nfetch · parse · sanitize]
    ST --> SY[Sync engine\noutbox · pull · realtime]
    SW[Service Worker\napp shell + ảnh] -.cache.- UI
  end
  FE -->|1. fetch trực tiếp| SITES[(Feed RSS/Atom)]
  FE -->|2. lỗi CORS → qua proxy| PX[CORS proxy\nCoolify]
  PX --> SITES
  SY <-->|REST + realtime| PB[(PocketBase\nCoolify)]
  PB --> G[Google OAuth]
```

## Cấu trúc thư mục (theo feature)
```
src/
  app/            khởi động, router, layout (bottom nav / rail / sidebar)
  features/
    articles/     danh sách, đọc bài, vuốt, tiến độ đọc
    feeds/        thêm nguồn, dò feed, OPML, lỗi nguồn
    media/        trình phát video/audio, mini player
    search/       tìm kiếm trên IndexedDB
    saved/
    settings/     ngôn ngữ, chủ đề, màu chủ đạo, cỡ chữ
    account/      đăng nhập, gộp dữ liệu, thiết bị
    onboarding/   lần đầu mở, mời cài PWA
  core/
    db/           schema IndexedDB, migration
    feed/         fetcher (direct → proxy), parser RSS/Atom/JSON Feed, sanitize, platform URL rules
    sync/         outbox, pull, realtime, merge
    i18n/         vi.ts, en.ts, t()
    ui/           design tokens, components dùng chung
  sw.ts           service worker
proxy/            CORS proxy (server.mjs, Dockerfile, test)
pocketbase/       pb_migrations/ (schema + API rules), Dockerfile, test/ (test quyền với server thật)
e2e/              Playwright
```

## Data model

### IndexedDB (trên máy — nguồn sự thật)
| Store | Khoá | Cột chính | Ghi chú |
|---|---|---|---|
| `folders` | `id` | name, order, updatedAt, deletedAt | đồng bộ |
| `feeds` | `id` | url, siteUrl, title, iconUrl, folderId, kind (rss/atom/json), platform, lastFetchedAt, lastOkAt, errorCount, lastError, viaProxy, updatedAt, deletedAt | đồng bộ phần cấu hình (url, title, folderId); trạng thái tải chỉ ở máy |
| `articles` | `id` = hash(feedUrl + guid) | feedId, guid, url, title, author, publishedAt, summary, contentHtml (đã sanitize), media {type, url, duration, chapters}, thumbUrl, fetchedAt | chỉ ở máy, dọn theo hạn giữ bài |
| `states` | `articleId` | read, saved, savedAt, hidden, position (giây/% đọc), updatedAt | đồng bộ |
| `watermarks` | `feedId` | readBefore (thời điểm), updatedAt | "đánh dấu tất cả đã đọc" theo nguồn, đồng bộ |
| `settings` | `key` | value, updatedAt | đồng bộ (trừ khoá cục bộ) |
| `outbox` | `seq` (auto) | collection, recordId, op (upsert/delete), payload, createdAt, tries | hàng chờ đẩy lên server |
| `meta` | `key` | value | syncCursor, deviceId, readCount (mời cài PWA), dismissInstallUntil |

Index: `articles.by_feed_published [feedId, publishedAt]`, `articles.by_published`, `states.by_saved`.

### PocketBase (chỉ khi đăng nhập)
| Collection | Trường | API rule |
|---|---|---|
| `users` (auth) | email, name, avatar | mặc định của PocketBase; chỉ chính chủ đọc/sửa |
| `folders` | owner → users, clientId, name, order, deleted | `owner = @request.auth.id` cho list/view/create/update/delete |
| `feeds` | owner, clientId, url, title, folderClientId, deleted | như trên |
| `item_states` | owner, articleId, read, saved, savedAt, hidden, position, article (JSON tóm tắt bài đã lưu, ≤ 8 KB, ADR-021) | như trên; unique (owner, articleId) |
| `watermarks` | owner, feedClientId, readBefore, deleted | như trên; unique (owner, feedClientId) |
| `settings` | owner, key, value | như trên; unique (owner, key) |
| `devices` | owner, clientId, name, platform, lastSeen | như trên |

Mọi bản ghi có `created`/`updated` (autodate của server, index (owner, updated) để kéo theo con trỏ) và `clientUpdatedAt`; create chỉ khi `@request.body.owner = @request.auth.id`, update cấm đổi owner (`@request.body.owner:changed = false`); xoá tài khoản xoá luôn dữ liệu (cascade). Server bật rate limit, batch API (≤ 50 lệnh/lô), không ghi IP vào log; xung đột: `clientUpdatedAt` lớn hơn thắng (last-write-wins). Xoá là soft delete (`deleted = true`) để các máy khác nhận được.

## Luồng chính
- **Tải feed:** fetch trực tiếp với `cache: 'no-cache'` (trình duyệt tự gửi request có điều kiện từ HTTP cache; không tự thêm If-None-Match vì header đó gây preflight CORS) → nếu lỗi mạng/CORS thì gọi proxy và nhớ `viaProxy = true` cho lần sau → parse → sanitize → ghi `articles` (bỏ trùng theo id) → cập nhật trạng thái nguồn. Lỗi: thử lại giãn dần 1 → 24 giờ; lỗi 404/410 thì dò lại trang chủ để gợi ý URL mới.
- **Làm mới:** khi mở app, kéo xuống để làm mới, và định kỳ khi app đang mở (mặc định 30 phút). Giới hạn 4 request song song.
- **Đồng bộ (ADR-015):** mỗi thay đổi ghi IndexedDB và thêm vào `outbox` → ~1,5 giây sau (hoặc khi có mạng lại / quay lại app) engine kéo bản ghi có `updated >= cursor` theo từng collection (`applyRemote`: không tạo outbox, `clientUpdatedAt` lớn hơn thắng, bỏ thay đổi chờ gửi cũ hơn) rồi đẩy outbox (gộp theo bản ghi, upsert theo lô 50, id cố định) → realtime subscribe để nhận thay đổi gần như tức thì. Lần đăng nhập đầu: sao lưu JSON vào `meta` → máy trống thì dùng dữ liệu tài khoản, tài khoản trống thì đẩy dữ liệu máy, cả hai có dữ liệu thì hỏi Gộp (đã đọc/đã lưu ở đâu cũng giữ, nguồn trùng URL gộp một) hoặc Dùng dữ liệu tài khoản. Không đăng nhập thì outbox được dọn khi mở app.
- **Offline:** service worker cache app shell (precache) và ảnh bài (runtime cache có giới hạn). Dữ liệu bài nằm ở IndexedDB nên không cần cache API.

## Routes (client, preact-iso)
| Path | Màn | Ghi chú |
|---|---|---|
| `/` | Danh sách bài (Tất cả) | `?filter=unread|saved` |
| `/s/:stream` | Dòng tin: `unread`, `saved`, `media`, `social`, `folder/:id` | bảng chọn dòng tin trên mobile, sidebar desktop; `social?p=reddit|mastodon|…` lọc theo nền tảng |
| `/a/:id` | Đọc bài / video / audio | |
| `/feeds`, `/feeds/add`, `/feeds/add/platform`, `/feeds/:id` | Quản lý, thêm, thêm theo nền tảng, chi tiết + lỗi nguồn | |
| `/a/:id#comments` | Bài Reddit, cuộn tới bình luận | bình luận tải từ `…/comments/<id>/.rss`, không lưu IndexedDB |
| `/saved`, `/search` | Đã lưu, Tìm kiếm | |
| `/settings`, `/account`, `/login` | Cài đặt, Tài khoản, Đăng nhập | |
| `/welcome` | Lần đầu mở app | |

## API
| Method | Path | Auth | Mô tả |
|---|---|---|---|
| GET | `proxy/fetch?url=<https-url>` | Không (giới hạn bằng Origin + rate limit) | Lấy feed hộ khi bị CORS. Chỉ http/https, chặn IP nội bộ, tối đa 25 MB (feed podcast thường 10–20 MB), timeout 20 giây, chỉ trả XML/RSS/Atom/JSON/HTML, chuyển tiếp ETag/Last-Modified |
| GET | `proxy/health` | Không | Health check cho Coolify |

Lỗi riêng của proxy có header `X-Rivo-Error` (`origin`, `bad-url`, `blocked`, `rate`, `timeout`, `too-large`, `type`, `upstream`); lỗi của máy chủ feed giữ nguyên status, không có header này. Env: `PROXY_ALLOWED_ORIGINS`, `PROXY_PORT` (8080), `PROXY_RATE_LIMIT` (60/phút/IP), `TRUST_PROXY`.
| * | `pb/api/collections/*` | Token PocketBase | REST + realtime của PocketBase, quyền theo API rules ở trên |

## Header bảo mật
`security-headers.json` là nguồn duy nhất: `vite preview` dùng nó (e2e chạy dưới đúng CSP) và `deploy/nginx.conf` phải khớp (test `deploy/nginx.test.ts`).

## Security (threat model rút gọn)
| Tài sản cần bảo vệ | Mối đe doạ | Biện pháp |
|---|---|---|
| Trình duyệt người dùng | XSS từ nội dung feed (HTML, link `javascript:`, SVG) | DOMPurify với allowlist thẻ, bỏ style/script/iframe (trừ youtube-nocookie), `rel="noopener noreferrer"`; CSP chặt (`script-src 'self'`, `frame-src` chỉ youtube-nocookie) |
| CORS proxy | Bị dùng làm open proxy, SSRF tới mạng nội bộ Coolify | Kiểm tra Origin là domain app; chặn IP private/loopback/link-local sau khi resolve DNS (và sau redirect); giới hạn kích thước, timeout, content-type; rate limit theo IP; không chuyển tiếp cookie/auth |
| Tài khoản | Brute-force, đánh cắp token | Auth của PocketBase; rate limit; Google OAuth2 PKCE; token trong localStorage của origin riêng + CSP; đăng xuất từng thiết bị |
| Dữ liệu đồng bộ | IDOR (đọc dữ liệu người khác) | API rule `owner = @request.auth.id` trên mọi collection; test e2e với 2 tài khoản |
| Secrets | Lộ trong repo/log | Chỉ ở env của Coolify; Google client secret chỉ trên PocketBase; gitleaks trong CI |
| Quyền riêng tư | Lộ danh sách nguồn qua proxy log | Proxy không log URL đầy đủ ở mức mặc định; nhúng YouTube qua youtube-nocookie |

## UI direction
- **Phong cách:** gọn, nhiều khoảng trắng, ưu tiên đọc; card bo tròn; thanh điều hướng 4 tab dưới (mobile), rail (tablet), sidebar 3 cột (desktop). Cài đặt luôn là bánh răng cuối thanh điều hướng.
- **Màu:** chủ đạo teal `#0F766E` (dark `#5EEAD4`); 8 màu chủ đạo cho người dùng chọn: Teal, Lam `#1D4ED8`, Chàm `#4338CA`, Tím `#7E22CE`, Hồng `#BE185D`, Cam đất `#A7400F`, Lục `#15703A`, Than chì `#374151` — đều ≥ 4.5:1 trên nền Sáng, Sepia và Tối.
- **Chủ đề đọc:** Sáng `#FBFAF7`/`#1F2328`, Sepia `#F4ECD8`/`#3B3024`, Tối `#15171A`/`#D7DADF`, Tự động theo hệ thống.
- **Font:** Inter cho giao diện; Source Serif 4 cho nội dung bài (chọn được Sans); tự host qua `@fontsource-variable` (ADR-013), precache bộ latin/latin-ext/vietnamese, font hệ thống làm dự phòng.
- **Tokens:** radius 10/12/14/22 px, spacing bội số 4 px, vùng chạm ≥ 44 px.
- **Trạng thái:** loading (skeleton), trống, offline, lỗi nguồn, đã đọc hết — theo mock UI.
- **Bài đã đọc / chưa đọc:** chưa đọc = chấm teal + tiêu đề 700; đã đọc = vòng tròn rỗng, tiêu đề 500, ảnh mờ 70%.
