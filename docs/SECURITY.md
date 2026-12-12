# Security checklist (chạy ở Phase 5 và trước mỗi release)

## Input & dữ liệu
- [ ] Mọi input từ client được validate bằng schema ở server (Zod/Pydantic)
- [ ] Query dùng ORM/parameterized, không nối chuỗi SQL
- [ ] Output render an toàn (không `dangerouslySetInnerHTML` với dữ liệu người dùng)
- [ ] Upload file: giới hạn kích thước, kiểm tra MIME, không lưu trong thư mục thực thi

## Auth & phân quyền
- [ ] Dùng thư viện auth chuẩn, không tự viết hash/session
- [ ] Mọi endpoint có ID kiểm tra ownership (chống IDOR)
- [ ] Cookie: HttpOnly, Secure, SameSite; CSRF được xử lý
- [ ] Rate limit cho login, đăng ký, reset mật khẩu, API công khai

## Secrets & cấu hình
- [ ] `.env*` trong `.gitignore`; có `.env.example` không chứa giá trị thật
- [ ] Gitleaks / secret scanning bật trên repo
- [ ] Không log token, mật khẩu, PII

## Hạ tầng & headers
- [ ] HTTPS bắt buộc, HSTS
- [ ] Content-Security-Policy, X-Content-Type-Options, Referrer-Policy, frame-ancestors
- [ ] CORS chỉ cho origin cần thiết
- [ ] Error trả về client không lộ stack trace

## Dependency
- [ ] `npm audit` / `pip-audit` không còn lỗi high/critical
- [ ] Dependabot / Renovate bật

## Dữ liệu người dùng
- [ ] Chỉ thu thập dữ liệu cần thiết; có cách xoá tài khoản/dữ liệu
- [ ] Backup DB tự động và đã thử restore 1 lần

## Riêng cho Rivo
- [ ] Mọi HTML từ feed qua DOMPurify trước khi lưu và trước khi hiển thị; có test với payload XSS (script, onerror, `javascript:` URL, SVG)
- [ ] Iframe chỉ cho `youtube-nocookie.com`, có `sandbox` phù hợp
- [ ] CSP: `script-src 'self' https://static.cloudflareinsights.com` (ADR-012), `frame-src https://www.youtube-nocookie.com`, `connect-src` chỉ proxy + PocketBase + https:
- [ ] Proxy: chỉ http/https; chặn IP private/loopback/link-local/metadata sau khi resolve DNS và sau mỗi redirect; tối đa 25 MB, timeout 20 s, tối đa 3 redirect
- [ ] Proxy: kiểm tra Origin thuộc danh sách cho phép, rate limit theo IP, không chuyển tiếp cookie/Authorization, không log URL đầy đủ
- [ ] PocketBase: API rule `owner = @request.auth.id` trên mọi collection; test e2e 2 tài khoản không đọc được dữ liệu của nhau
- [ ] PocketBase: tắt đăng ký admin công khai, đổi mật khẩu superuser, backup volume định kỳ
- [ ] Xoá tài khoản xoá toàn bộ bản ghi của người dùng
