# Decisions (áp dụng bộ skill `website-builder` vào repo này)

Cập nhật: 2026-09-29. Dự án: website Tiệm Bánh Kim Như (Tây Ninh), thay thế site WordPress/WooCommerce `tiembanhkimnhu.com`.

## Phân loại
**Catalog + showcase** (không thanh toán online) kèm admin cho chủ tiệm. Khách **đặt bánh không cần đăng nhập**; đăng nhập là tuỳ chọn để dùng thêm các tính năng dành cho thành viên. Tiệm xác nhận giá/lịch nhận qua điện thoại/Zalo.

## Assumptions (mình đã chọn, chỉnh nếu sai)
- A1. Không thanh toán online, không giỏ hàng kiểu WooCommerce: dùng **giỏ đặt hàng** tạo sẵn nội dung đơn để dán vào Zalo/gửi email. Chủ tiệm xác nhận giá và lịch nhận bánh.
- A2. Ngôn ngữ chính tiếng Việt, kèm tiếng Anh (`/vi`, `/en`); trường tiếng Anh để trống thì dùng tiếng Việt.
- A3. Một tài khoản admin (chủ tiệm) và **tài khoản khách tuỳ chọn** (đăng ký bằng email + mật khẩu). Một form đăng nhập chung: email admin → vào `/admin`; email khác → tra trong danh sách khách. Hai loại phiên tách biệt (bảng và cookie riêng), cookie `httpOnly`.
- A3b. Tính năng cần đăng nhập (mình chọn, chỉnh nếu muốn khác): lịch sử đơn, món yêu thích ♥, lưu thông tin nhận bánh (điền sẵn khi đặt), đổi mật khẩu, xoá tài khoản. Đơn của khách chưa đăng nhập vẫn được lưu (không gắn tài khoản).
- A3c. Chưa có "quên mật khẩu" qua email (chưa có dịch vụ gửi mail): trang đăng nhập hướng dẫn nhắn tiệm; chủ tiệm đặt mật khẩu mới cho khách ở **Admin → Khách hàng** và báo qua điện thoại (mọi thiết bị của khách bị đăng xuất).
- A3d. Mật khẩu tối thiểu **8 ký tự** cho cả admin và khách (tối đa 72 byte vì bcrypt). Ngắn hơn 10 ký tự ban đầu theo yêu cầu của chủ dự án; site thật nên dùng mật khẩu admin dài hơn nhiều.
- A8. Đơn có "nhận tại tiệm/giao tận nơi" (mặc định nhận tại tiệm; giao tận nơi bắt buộc địa chỉ) và ngày giờ cần bánh không bắt buộc (từ bây giờ đến 1 năm tới, giờ Việt Nam). Tiệm vẫn xác nhận lại qua điện thoại; không kiểm tra giờ mở cửa hay số lượng đơn mỗi ngày.
- A9. Khách tra cứu/huỷ đơn bằng **mã đơn + số điện thoại** (không cần tài khoản). Ai biết cả hai thì huỷ được đơn **chỉ khi tiệm chưa xác nhận**; sau đó phải gọi tiệm. Trang tra cứu không hiện địa chỉ, ghi chú hay ghi chú nội bộ. Giới hạn 10 lần/15 phút/IP để không dò được mã.
- A10. Ghi chú nội bộ của tiệm trên đơn không bao giờ hiện cho khách. CSV đơn hàng chứa dữ liệu cá nhân (xem P9): chỉ chủ tiệm tải được, và nên xoá sau khi dùng.
- A11. Logo và favicon nhận JPG/PNG/WebP/GIF (được đổi sang WebP như mọi ảnh); **chưa nhận SVG**. Chưa đặt logo thì header chỉ hiện tên tiệm; chưa đặt favicon thì dùng biểu tượng mặc định của Next.
- A12. **Giao diện sáng/tối**: nút chuyển ở đầu trang (site công khai) và trong sidebar admin. Mặc định theo cài đặt hệ điều hành của trình duyệt ở lần vào đầu tiên; lựa chọn sau đó lưu ở `localStorage` (không phải cookie, nên chưa đồng bộ giữa các thiết bị và chưa có ở bản HTML render trên máy chủ trước khi JS chạy — một script nhỏ ở `<head>` gán trước khi trang vẽ nên không bị nháy sai màu). Kỹ thuật: chỉ đổi giá trị các biến màu CSS (`--color-*`), không thêm class `dark:` vào từng component, nên áp dụng cho toàn bộ site kể cả admin mà không phải sửa từng trang. Thanh trên cùng, nút "lên đầu trang" và khối màu cố định luôn giữ nguyên màu nâu đậm ở cả hai chế độ (không phải màu nền trang, nên không đổi theo).
- A13. **Tải ảnh chậm (lazy load)**: đã có sẵn cho ảnh công khai từ trước (chỉ ảnh đầu trang chủ tải ngay, còn lại tải khi cuộn tới; bản đồ Google cũng lazy); bổ sung thêm cho ảnh thu nhỏ trong admin (trước đó tải ngay hết dù ở ngoài màn hình).
- A14. **Trang Thực đơn hiện món theo từng đợt (20 món/lần)** thay vì render hết một lúc — một danh mục có thể có hơn 100 món. Đợt đầu vẫn nằm sẵn trong HTML (không đổi gì với SEO/không JS); nút "Xem thêm" bấm tay để hiện thêm (không tự tải khi cuộn — bản đầu có làm vậy nhưng gây xung đột với click tay, đổi lại thành chỉ bấm tay cho đơn giản và chắc chắn). Áp dụng cho cả chế độ duyệt theo danh mục và chế độ tìm/lọc.
- A4. Hạ tầng: 1 VPS, Docker Compose + Caddy, SQLite. Chưa có VPS, chưa build Docker.
- A5. Ảnh tải lên được chuyển sang WebP tối đa 1600px, đặt tên theo hash; phục vụ thêm các cỡ 320–1280px theo yêu cầu (`?w=`), có cache.
- A6. Nút menu ngang chỉ hiện từ 1440px; dưới đó dùng nút ☰ (tránh chật/đè logo).
- A7. Nội dung trang chính sách và 226 bài blog được import từ site cũ; các trang chính sách cần chủ tiệm đọc lại.

## Placeholder / dữ liệu chủ tiệm phải xác nhận trước khi công khai
- P1. Logo, favicon: **tải lên ở Admin → Thông tin tiệm** (chưa có file nào; favicon đang là mặc định của Next cho đến khi tải lên).
- P2. Giờ mở cửa, link Zalo / Facebook / TikTok / bản đồ.
- P3. Địa chỉ trong bản preview đang là địa chỉ cũ ("Phường 2"); địa chỉ mới trong seed: 30A Nguyễn Thái Học, Phường Tân Ninh.
- P4. Tên tiếng Anh của ~143 món (trang **Dịch món sang tiếng Anh** trong admin).
- P5. Thông tin công ty/ISO trong `SEED_SETTINGS_TEXT` là dữ liệu mẫu từ site cũ: chủ tiệm xác nhận từng dòng.
- P6. Trang "Cung cấp bánh cho quán cà phê…" có tiêu đề 83 ký tự (dài hơn khuyến nghị 60): nên rút gọn.
- P7. **25 file PDF ở trang Hồ sơ công bố** vẫn nằm trên site cũ, sẽ hỏng khi đổi tên miền: phải tải về và đưa lên chỗ khác.
- P8. 3 bài blog còn trỏ ảnh về site cũ (ảnh không tải được lúc import).

- P9. Dữ liệu khách (tên, số điện thoại, địa chỉ, đơn) là dữ liệu cá nhân: cần trang chính sách bảo mật do chủ tiệm cung cấp; bản sao dữ liệu tải từ admin cũng chứa dữ liệu này.

## Câu hỏi còn mở
- Q1 (chặn cutover): khi nào chuyển DNS? Cần VPS và tên miền trỏ về.
- Q2: có muốn thêm thanh toán online không? (Hiện: không. Đơn chỉ là yêu cầu đặt, tiệm xác nhận.)
- Q4: có cần email xác nhận đơn / quên mật khẩu qua email? Cần chọn dịch vụ gửi mail (SMTP hoặc nhà cung cấp).
- Q3: có cần Google Analytics / pixel Facebook? (Hiện: không có; nếu thêm phải có thông báo cookie.)

## Bước bỏ qua / rút gọn (kèm lý do)
- Requirements/UX/Design system/Architecture viết **sau khi làm** (từ mã nguồn thực tế), ngắn gọn, để phiên sau tiếp tục được.
- Stage API integration/Authentication: không có API bên ngoài; dùng server actions + DB nội bộ (xem `04-architecture.md`).
- Lighthouse CI chưa cấu hình; đo hiệu năng bằng script Playwright có giả lập mạng 4G chậm + CPU 4× (xem `qa-report.md`).
