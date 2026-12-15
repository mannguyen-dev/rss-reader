# CLAUDE.md — Hiến pháp dự án

> File này được AI đọc đầu mỗi phiên. Giữ ngắn (< 150 dòng), chỉ ghi điều AI cần để làm đúng.

## Project
- Tên: **RSS Reader** (trước đây Rivo, ADR-019; định danh nội bộ vẫn là `rivo`) — "Mọi nguồn tin, một dòng đọc" / "Every feed, one stream"
- Một câu mô tả: PWA đọc RSS local-first, đọc được offline, song ngữ Việt/Anh, đồng bộ nhiều máy nếu đăng nhập (không bắt buộc).
- Nền tảng: web (PWA) cho mobile, tablet, desktop
- Stack: Vite + Preact + TypeScript strict + @preact/signals + preact-iso · IndexedDB (idb) · DOMPurify · vite-plugin-pwa · CORS proxy Node (Coolify) · PocketBase (Coolify). Chi tiết: `docs/ARCHITECTURE.md`
- Mock UI (nguồn sự thật cho giao diện): https://claude.ai/artifact/JGCoG1Zuk3m59EEaKCtBM2
- Trạng thái hiện tại: xem `PROGRESS.md`

## Workflow (skill: solo-dev-init)
Discover → Design → Plan → Build loop → Harden → Release → Operate.
Cổng người duyệt: G1 (PRD), G2 (Architecture), G3 (Release). Dừng tại cổng, chờ xác nhận.
**Người dùng duyệt từng bước 3.x** (xem PROGRESS.md): xong một bước thì dừng, báo cáo, chờ duyệt.
Trả lời người dùng bằng tiếng Việt, ngắn gọn, ưu tiên bảng.

## Đầu mỗi phiên
1. Đọc `PROGRESS.md` → xác định phase + task tiếp theo.
2. Đọc tài liệu liên quan (`docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`) khi cần.

## Cuối mỗi phiên
- Cập nhật `PROGRESS.md`. Báo cáo: **Đã làm / Trạng thái test / Bước tiếp theo**.

## Commands
- Cài đặt: `pnpm install`
- Dev: `pnpm dev`
- Lint: `pnpm lint` · Typecheck: `pnpm typecheck`
- Test: `pnpm test` · E2E: `pnpm test:e2e` (trong container cloud: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm test:e2e`; thêm `PB_BIN=<pocketbase>` để chạy e2e đồng bộ)
- Build: `pnpm build` · Xem bản build: `pnpm preview`
- Proxy (từ S3): `pnpm --dir proxy test` · `node proxy/server.mjs`
- PocketBase (từ S11): `PB_BIN=<pocketbase> node --test pocketbase/test/rules.test.mjs pocketbase/test/backups.test.mjs` (build: `go install ganigeorgiev.com/pocketbase/pocketbase/examples/base@v0.43.1`)
- Icon/logo: sửa `src/core/ui/logo.ts` → `node --experimental-strip-types scripts/gen-logo-svg.mjs` → `node scripts/gen-icons.mjs` · Ảnh OG: sửa `scripts/og.html` rồi `node scripts/gen-og.mjs`

## Definition of Done (mọi task)
- [ ] Acceptance criteria đạt, có test tương ứng
- [ ] lint + typecheck + test xanh
- [ ] Input được validate ở biên (URL người dùng nhập, dữ liệu feed, dữ liệu từ server), lỗi được xử lý, không lộ stack trace
- [ ] Nội dung feed luôn đi qua sanitize trước khi lưu/hiển thị
- [ ] Kiểm tra authorization (API rule PocketBase: chỉ chủ sở hữu)
- [ ] UI: đúng mock, responsive 360–1440 px, có loading/empty/error/offline, 3 chủ đề, dùng design tokens, vùng chạm ≥ 44 px
- [ ] Chuỗi giao diện qua i18n (có đủ vi + en), không viết cứng
- [ ] Không secrets/PII trong code, log, commit
- [ ] Commit theo Conventional Commits, PROGRESS.md đã cập nhật

## Coding conventions
- TypeScript strict. Không `any` trừ khi có comment giải thích.
- Hàm nhỏ, tên rõ nghĩa; comment giải thích "tại sao", không phải "cái gì".
- Cấu trúc theo feature: `src/features/*`, phần dùng chung ở `src/core/*`.
- State bằng signals trong store của feature; component không gọi IndexedDB trực tiếp.
- Mọi ghi dữ liệu cần đồng bộ đi qua repository để tự thêm vào outbox.
- Màu/khoảng cách/bo góc lấy từ tokens (CSS variables), không hard-code hex trong component.
- Không thêm dependency mới khi chưa ghi lý do vào `docs/DECISIONS.md`.

## Tuyệt đối không
- Đọc/in nội dung file `.env*`, commit secrets.
- Render HTML từ feed mà chưa qua DOMPurify.
- Thêm nguồn phụ thuộc RSSHub trong v1 (ADR-008).
- Deploy production, xoá dữ liệu, chạy migration phá huỷ, `git push --force` khi chưa được đồng ý.
- Tắt test/lint để "cho qua".
- Đoán phiên bản API thư viện — hãy tra docs.
