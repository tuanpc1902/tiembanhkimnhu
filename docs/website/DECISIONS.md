# Decisions (áp dụng bộ skill `website-builder` vào repo này)

Cập nhật: 2026-09-25. Dự án: website Tiệm Bánh Kim Như (Tây Ninh), thay thế site WordPress/WooCommerce `tiembanhkimnhu.com`.

## Phân loại
**Catalog + showcase** (không thanh toán online) kèm admin cho chủ tiệm. Khách **đặt bánh không cần đăng nhập**; đăng nhập là tuỳ chọn để dùng thêm các tính năng dành cho thành viên. Tiệm xác nhận giá/lịch nhận qua điện thoại/Zalo.

## Assumptions (mình đã chọn, chỉnh nếu sai)
- A1. Không thanh toán online, không giỏ hàng kiểu WooCommerce: dùng **giỏ đặt hàng** tạo sẵn nội dung đơn để dán vào Zalo/gửi email. Chủ tiệm xác nhận giá và lịch nhận bánh.
- A2. Ngôn ngữ chính tiếng Việt, kèm tiếng Anh (`/vi`, `/en`); trường tiếng Anh để trống thì dùng tiếng Việt.
- A3. Một tài khoản admin (chủ tiệm) và **tài khoản khách tuỳ chọn** (đăng ký bằng email + mật khẩu). Một form đăng nhập chung: email admin → vào `/admin`; email khác → tra trong danh sách khách. Hai loại phiên tách biệt (bảng và cookie riêng), cookie `httpOnly`.
- A3b. Tính năng cần đăng nhập (mình chọn, chỉnh nếu muốn khác): lịch sử đơn, món yêu thích ♥, lưu thông tin nhận bánh (điền sẵn khi đặt), đổi mật khẩu, xoá tài khoản. Đơn của khách chưa đăng nhập vẫn được lưu (không gắn tài khoản).
- A3c. Chưa có "quên mật khẩu" qua email (chưa có dịch vụ gửi mail): trang đăng nhập hướng dẫn nhắn tiệm để được hỗ trợ.
- A4. Hạ tầng: 1 VPS, Docker Compose + Caddy, SQLite. Chưa có VPS, chưa build Docker.
- A5. Ảnh tải lên được chuyển sang WebP tối đa 1600px, đặt tên theo hash; phục vụ thêm các cỡ 320–1280px theo yêu cầu (`?w=`), có cache.
- A6. Nút menu ngang chỉ hiện từ 1440px; dưới đó dùng nút ☰ (tránh chật/đè logo).
- A7. Nội dung trang chính sách và 226 bài blog được import từ site cũ; các trang chính sách cần chủ tiệm đọc lại.

## Placeholder / dữ liệu chủ tiệm phải xác nhận trước khi công khai
- P1. Logo, favicon (đang là mặc định của Next).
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
