# PRD — Rivo (1 trang)

> Rivo: "mọi nguồn tin, một dòng đọc" (Every feed, one stream). Ứng dụng đọc RSS dạng PWA.
> Mock UI đã duyệt: https://claude.ai/artifact/JGCoG1Zuk3m59EEaKCtBM2

## 1. Vấn đề
Người đọc theo dõi tin từ nhiều nơi (blog, báo, YouTube, podcast, Reddit, Mastodon…) nên phải mở nhiều app và trang, bị quảng cáo và thuật toán đề xuất làm phân tâm. Các RSS reader hiện có thường phải trả phí, bắt buộc tài khoản, không chạy offline tốt, hoặc không có tiếng Việt.

## 2. Người dùng mục tiêu
- **Người đọc tin cá nhân:** đọc trên điện thoại lúc di chuyển, cần đọc offline và giao diện dễ đọc. Dùng tiếng Việt hoặc tiếng Anh.
- **Người làm kỹ thuật/nội dung:** theo dõi nhiều blog, kênh YouTube, subreddit. Dùng desktop và mobile, muốn đồng bộ giữa các máy nhưng không bắt buộc có tài khoản.

## 3. MVP — User stories

### US-1: Thêm và quản lý nguồn tin
Là người đọc, tôi muốn thêm nguồn bằng URL trang web, URL RSS, OPML hoặc từ nền tảng phổ biến, để gom mọi nguồn vào một nơi.
- Given URL trang web có thẻ `<link rel="alternate">` When tôi dán URL và bấm Tìm Then app liệt kê các feed RSS/Atom tìm được để chọn.
- Given URL kênh YouTube, subreddit, hồ sơ Mastodon/Bluesky/Medium… When tôi thêm Then app tự đổi sang URL RSS gốc của nền tảng.
- Given file OPML hợp lệ When tôi nhập Then các nguồn và thư mục được tạo, nguồn trùng bị bỏ qua. Given đã có nguồn When tôi xuất Then nhận được file OPML.
- Given nguồn bị lỗi When tôi mở chi tiết Then thấy mã lỗi, lần tải thành công gần nhất và các nút Thử lại / Sửa URL / Xoá.

### US-2: Đọc danh sách và đọc bài
Là người đọc, tôi muốn xem bài mới theo dòng thời gian và đọc nội dung sạch, để đọc nhanh và tập trung.
- Given có bài mới When mở app Then danh sách hiện bài mới nhất trước; bài chưa đọc có chấm teal và tiêu đề đậm.
- Given danh sách When chọn bộ lọc Tất cả / Chưa đọc / Đã lưu hoặc chọn dòng tin (thư mục, Video & Podcast, Mạng xã hội) Then danh sách lọc đúng.
- Given bài viết When mở Then nội dung HTML đã được làm sạch (không script). Có chủ đề Sáng/Sepia/Tối, cỡ chữ, font, thanh tiến độ và nút Bài tiếp.
- Given bài đang mở When đọc Then bài được đánh dấu đã đọc. Vuốt phải trên danh sách = đã đọc; vuốt trái = lưu/ẩn; luôn có Hoàn tác.

### US-3: Video và podcast
Là người đọc, tôi muốn xem video YouTube và nghe podcast ngay trong app, để không phải chuyển app.
- Given bài từ YouTube When mở Then hiện trình phát nhúng (youtube-nocookie) và danh sách chương nếu có.
- Given bài có `enclosure` audio When mở Then hiện trình phát có tua ±15/30 giây, tốc độ phát, hẹn giờ tắt. Vị trí nghe được nhớ lại.
- Given đang nghe When chuyển màn hình Then thanh phát nhỏ (mini player) vẫn hiển thị.
- Given đang xem video When rời màn video Then video phát tiếp trong thẻ nổi (khung ≥ 200 px cao, phát/dừng, đóng); quay lại màn video thì về đúng ô, không tải lại. Một lúc chỉ một nguồn tiếng (video ↔ podcast).

### US-4: Đọc offline
Là người đọc, tôi muốn đọc bài đã tải khi mất mạng, để đọc được trên tàu xe.
- Given đã mở app có mạng ít nhất 1 lần When mất mạng và mở lại app Then app mở được, danh sách bài đã tải vẫn hiển thị và có thông báo "Đang offline".
- Given đang offline When đánh dấu đọc/lưu Then thay đổi được lưu trên máy và tự đồng bộ khi có mạng.
- Given app đủ điều kiện When người dùng đọc tới lần thứ 3 Then hiện lời mời cài PWA ("Để sau" ẩn 14 ngày).

### US-5: Tìm kiếm và lưu bài
Là người đọc, tôi muốn tìm trong bài đã tải và lưu bài để đọc sau.
- Given từ khoá When tìm Then trả kết quả từ dữ liệu trên máy, từ khoá được tô sáng, tìm được cả khi offline.
- Given không có kết quả Then hiện gợi ý sửa chính tả và nút thêm nguồn tin.
- Given bài đã lưu Then bài nằm ở tab Đã lưu, có nhãn "Offline" và không bị dọn theo hạn giữ bài.

### US-6: Tài khoản và đồng bộ (không bắt buộc)
Là người dùng nhiều thiết bị, tôi muốn đăng nhập để đồng bộ dữ liệu, nhưng vẫn dùng được khi không có tài khoản.
- Given chưa đăng nhập Then mọi tính năng (trừ đồng bộ) vẫn hoạt động.
- Given đăng nhập bằng email + mật khẩu hoặc Google When máy đã có dữ liệu Then hỏi Gộp cả hai (khuyên dùng) hay Dùng dữ liệu tài khoản, và sao lưu dữ liệu máy trước khi xử lý.
- Given đã đăng nhập Then nguồn, thư mục, trạng thái đọc, bài lưu, vị trí nghe và cài đặt đồng bộ giữa các máy (không đồng bộ nội dung bài; riêng bài đã lưu đồng bộ kèm tóm tắt để máy khác hiện được bài — ADR-021). Xung đột: bản ghi sửa sau thắng.
- Given màn Tài khoản Then xem được thiết bị đang đăng nhập, đăng xuất từng máy, xuất dữ liệu, xoá tài khoản.

### US-7: Cá nhân hoá và đa ngôn ngữ
- Given Cài đặt When đổi ngôn ngữ Tiếng Việt / English Then toàn bộ giao diện đổi ngay, không tải lại.
- Given Cài đặt When chọn chủ đề Sáng/Sepia/Tối/Tự động và 1 trong 8 màu chủ đạo Then giao diện đổi; mọi màu đạt tương phản ≥ 4.5:1.

## 4. Non-goals (KHÔNG làm trong v1)
- Nguồn cần deploy RSSHub: Facebook, Instagram, X, Threads, Telegram.
- Số like/upvote/bình luận của mạng xã hội; đăng bài hoặc bình luận từ app.
- Xác minh email, quên mật khẩu (chờ chọn dịch vụ gửi mail).
- Thông báo đẩy (push notification), đồng bộ nội dung bài, gợi ý bằng AI, chia sẻ dòng tin công khai.
- App native trên cửa hàng ứng dụng (chỉ PWA).

## 5. Tiêu chí thành công
- Thêm nguồn đầu tiên và đọc bài đầu tiên trong < 60 giây kể từ lần mở đầu.
- Mở app (đã cài, có cache) < 1,5 giây trên điện thoại tầm trung; Lighthouse Performance, Accessibility, Best Practices và PWA ≥ 90.
- Mở được và đọc bài đã tải khi offline hoàn toàn.
- Thay đổi trên máy A xuất hiện trên máy B trong ≤ 10 giây khi cả hai online.
- Giao diện đúng ở 360 px → 1440 px, hai ngôn ngữ, ba chủ đề.

## 6. Ràng buộc
- **Bảo mật / dữ liệu cá nhân:** nội dung feed là dữ liệu không tin cậy, phải làm sạch HTML. CORS proxy không được thành open proxy. Tài khoản chỉ lưu email, tên hiển thị và dữ liệu đồng bộ; có xoá tài khoản.
- **Hiệu năng:** bundle JS ban đầu gọn (mục tiêu < 100 KB gzip), danh sách dài phải mượt.
- **Hosting:** Coolify tự host (proxy + PocketBase), frontend là file tĩnh.
- **Ngôn ngữ giao diện:** Tiếng Việt (mặc định) và English.

## 7. Câu hỏi mở
- Domain chính thức cho app, proxy và PocketBase?
- Dịch vụ gửi mail (để bật xác minh email và quên mật khẩu) — để sau.
- Hạn giữ bài mặc định: 30 ngày (đề xuất).
