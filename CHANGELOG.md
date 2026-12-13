# Changelog

## v1.0.4 — 2026-12-13

- Đổi: phím n / u trong màn đọc cuộn từng bước như phím ↓ / ↑ (giữ phím thì cuộn liên tục) thay vì cả trang. Space / Shift+Space vẫn cuộn một trang. Bảng phím tắt ghi riêng hai loại cuộn.
- CI: không chạy hai lượt cho cùng một commit trên nhánh có PR.

## v1.0.3 — 2026-12-13

- Sửa: ảnh bìa và ảnh thu nhỏ của một số nguồn (vd. vneconomy.vn) hiện khung đen có dấu "?". Máy chủ ảnh từ chối kích thước ảnh mà feed ghi; app giờ thử lại bằng ảnh gốc, vẫn hỏng thì ẩn hẳn.
- Sửa: không lặp ảnh bìa khi toàn bài đã có ảnh.

## v1.0.2 — 2026-12-13

- Sửa: bài "tải toàn bài" từ một số trang (vd. vneconomy.vn) hiện toàn ký tự rác. Máy chủ nén trang dù proxy xin không nén; proxy giờ tự giải nén (gzip, br, deflate, zstd; giới hạn 25 MB sau giải nén). Bản toàn bài hỏng đã lưu trên máy sẽ được tải lại.
- Mới: phím tắt trên danh sách bài: j/k chọn bài, Enter/o mở (chưa chọn thì mở bài đầu), s lưu, m đã đọc/chưa đọc, Shift+A đánh dấu tất cả đã đọc, Esc bỏ chọn. Bảng phím tắt có mục "Danh sách bài".
- Vận hành: bản preview deploy từ nhánh `main`, production từ nhánh `release`.

## v1.0.1 — 2026-12-13

Hoàn tất các việc còn lại sau khi phát hành v1.0.0.

- Thêm trang Chính sách quyền riêng tư (`/privacy`) và Điều khoản sử dụng (`/terms`), song ngữ, có link ở Chào mừng, Đăng nhập, Cài đặt; dòng đồng ý khi tạo tài khoản.
- Theo dõi lỗi bằng Sentry: tải lười, lọc địa chỉ nguồn tin, query và thông tin tài khoản trước khi gửi; tắt được trong Cài đặt → Dữ liệu → Gửi báo cáo lỗi.
- Ảnh xem trước khi chia sẻ link (Open Graph 1200×630) và thẻ meta cho mạng xã hội.
- Vận hành: backup PocketBase hằng ngày lên Cloudflare R2 (giữ 7 bản); app, proxy và PocketBase chỉ nhận traffic qua Cloudflare.

## v1.0.0 — 2026-12-13

Bản phát hành đầu tiên của Rivo — "Mọi nguồn tin, một dòng đọc".

- Đọc RSS/Atom local-first, đọc offline, song ngữ Việt/Anh, 3 chủ đề giao diện, PWA cài được.
- Thêm nguồn từ URL trang hoặc RSS, gợi ý theo chủ đề, nền tảng có RSS sẵn (YouTube, Reddit, Mastodon, Bluesky, Medium, Substack…), nhập/xuất OPML, thư mục.
- Dòng tin: Tất cả, Chưa đọc, Đã lưu, Video & Podcast, Mạng xã hội, theo thư mục, theo nguồn; ẩn một nguồn khỏi dòng chung.
- Màn đọc: tuỳ chọn hiển thị, tải toàn bài từ trang gốc, nhớ vị trí đọc, đọc tập trung trên desktop, phím tắt.
- Video YouTube nhúng, podcast có trình phát nền, tốc độ, hẹn giờ tắt.
- Tài khoản tuỳ chọn (PocketBase) để đồng bộ nguồn, thư mục, trạng thái đọc/lưu, vị trí phát, cài đặt giữa nhiều máy.
