# Security checklist (chạy ở Phase 5 và trước mỗi release)

Lần chạy gần nhất: 2026-12-13 (Phase 5). `[x]` = đạt, `[ ]` = còn việc, ghi chú sau dấu `—`.

## Input & dữ liệu
- [x] Mọi input từ client được validate ở server — PocketBase: kiểu, pattern, độ dài, kích thước JSON từng trường; proxy: `validateTarget`
- [x] Query parameterized — client dùng `pb.filter()` (bind tham số), không nối chuỗi filter
- [x] Output render an toàn — HTML feed chỉ vào DOM qua `SafeHtml` (DOMPurify lại khi hiển thị)
- [x] Upload file — không có tính năng upload (OPML đọc tại máy, không gửi server)

## Auth & phân quyền
- [x] Dùng thư viện auth chuẩn — PocketBase (bcrypt, JWT), SDK chính thức
- [x] Mọi endpoint có ID kiểm tra ownership (chống IDOR) — API rule `owner = @request.auth.id`; 12 test trên PocketBase thật (CI)
- [x] Cookie / CSRF — không dùng cookie; token gửi qua header `Authorization` nên không có CSRF. Token ở localStorage: giảm rủi ro XSS bằng CSP chặt + DOMPurify
- [x] Rate limit — PocketBase (đăng nhập 2 lần/3 giây/IP…), proxy 60 request/phút/IP; IP thật từ `CF-Connecting-IP` (ADR-016). Chưa có quên mật khẩu

## Secrets & cấu hình
- [x] `.env*` trong `.gitignore`; có `.env.example`
- [x] Gitleaks chạy trong CI
- [x] Không log token, mật khẩu, PII — PocketBase `logIP = false`; proxy chỉ log hostname; frontend không `console.*`

## Hạ tầng & headers
- [x] HTTPS bắt buộc, HSTS — Cloudflare chuyển http → https; HSTS 1 năm trên app, proxy, PocketBase
- [x] CSP, X-Content-Type-Options, Referrer-Policy, frame-ancestors — app: CSP đầy đủ + `frame-ancestors 'none'`; proxy: `default-src 'none'; sandbox`; PocketBase: nosniff + `X-Frame-Options: SAMEORIGIN`
- [x] CORS chỉ cho origin cần thiết — proxy `PROXY_ALLOWED_ORIGINS`, PocketBase `PB_ORIGINS`
- [x] Error không lộ stack trace — proxy trả mã lỗi JSON; app ánh xạ lỗi sang thông báo i18n

## Dependency
- [x] Không còn lỗi high/critical — `pnpm audit --prod`: 0. Còn 7 lỗi moderate ở công cụ build (workbox-build → glob/minimatch, preset-vite → css-what), không vào bundle
- [x] Dependabot bật — npm, GitHub Actions, Docker (`.github/dependabot.yml`)

## Dữ liệu người dùng
- [x] Chỉ thu thập dữ liệu cần thiết; có cách xoá tài khoản/dữ liệu — email, tên hiển thị, dữ liệu đọc; Xoá tài khoản ở màn Tài khoản
- [ ] Backup DB tự động và đã thử restore 1 lần — tự động hằng ngày + đã thử restore cục bộ; **còn thiếu bản ngoài máy chủ (S3)**

## Riêng cho Rivo
- [x] Mọi HTML từ feed qua DOMPurify trước khi lưu và trước khi hiển thị; test payload XSS (script, onerror, `javascript:`, SVG, data:, mXSS, srcdoc, base/meta…)
- [x] Iframe chỉ `youtube-nocookie.com`, có `sandbox`
- [x] CSP: `script-src 'self' https://static.cloudflareinsights.com`, `frame-src https://www.youtube-nocookie.com`, `connect-src 'self' https:` (cần `https:` để tải feed trực tiếp)
- [x] Proxy: chỉ http/https; chặn IP nội bộ sau DNS và sau mỗi redirect; 25 MB, 20 s, tối đa 3 redirect
- [x] Proxy: kiểm tra Origin, rate limit theo IP, không chuyển tiếp cookie/Authorization, không log URL đầy đủ
- [x] PocketBase: rule chủ sở hữu trên mọi collection; test 2 tài khoản không đọc/sửa/xoá/lọc được dữ liệu của nhau
- [x] PocketBase: không có trang cài đặt admin công khai (superuser tạo từ env, mật khẩu ngẫu nhiên), backup hằng ngày — xem dòng backup ở trên
- [x] Xoá tài khoản xoá toàn bộ bản ghi của người dùng (cascade, có test)

## Giả định cần giữ
- Máy chủ chỉ nhận traffic qua Cloudflare (khoá firewall theo dải IP Cloudflare), nếu không `CF-Connecting-IP` có thể bị giả để né rate limit.
