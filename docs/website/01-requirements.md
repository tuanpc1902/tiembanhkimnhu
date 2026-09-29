# Yêu cầu

## Mục tiêu
Khách ở Tây Ninh tìm thấy bánh phù hợp và **gọi/nhắn Zalo đặt bánh**; chủ tiệm tự cập nhật thực đơn, ảnh, tin tức, trang chính sách mà không cần lập trình viên.

## Người dùng
| Người dùng | Ngữ cảnh | Việc cần làm |
|---|---|---|
| Khách mới | điện thoại, mạng di động | xem bánh, giá, giao hàng; liên hệ nhanh |
| Khách quen | điện thoại | đặt lại, xem giờ mở cửa/khuyến mãi |
| Chủ tiệm | laptop/điện thoại | sửa thực đơn/ảnh/tin/trang, đọc tin nhắn khách |

## User stories và acceptance criteria (đối chiếu test)
| # | Story | Tiêu chí nghiệm thu | Kiểm chứng |
|---|---|---|---|
| U1 | Khách xem thực đơn, lọc/tìm/sắp xếp | `?q=`, `?cat=`, `?sort=`; tham số hỏng bị bỏ qua | e2e "menu search…", `menu-detail.test.ts` |
| U2 | Khách xem chi tiết món nhiều ảnh | trang `/menu/[id]`, ảnh phụ, món cùng loại, JSON-LD | e2e "item page…" |
| U3 | Khách thêm món vào giỏ đặt và gửi qua Zalo/điện thoại/email | giỏ lưu qua lần tải lại; localStorage hỏng không gây lỗi | `basket.test.ts`, e2e |
| U4 | Khách đọc tin tức có phân trang, chia sẻ | 12 bài/trang; địa chỉ bài cũ giữ nguyên | e2e "post can be shared" |
| U5 | Khách gửi tin nhắn cho tiệm | validate, honeypot, giới hạn 5 tin/giờ/IP | `contact-action.test.ts`, e2e |
| U6 | Người dùng cũ vào URL của site WordPress | 301 sang trang tương ứng | `redirects.test.ts`, e2e |
| U7 | Chủ tiệm quản lý món (ảnh chính + ảnh phụ, xoá hàng loạt) | ảnh dùng chung không bị xoá nhầm | `admin-menu-actions.test.ts` |
| U8 | Chủ tiệm viết/hẹn giờ/xem trước bài | bài hẹn giờ ẩn với khách | e2e "post can be scheduled" |
| U9 | Chủ tiệm sửa trang nội dung, cài đặt, bản dịch | | `admin-content-actions.test.ts` |
| U10 | Chủ tiệm đổi email/mật khẩu, tải bản sao dữ liệu | cần mật khẩu hiện tại | `account.test.ts`, `backup.test.ts` |
| U11 | Khách đặt bánh **không cần đăng nhập** | form tên + số điện thoại; giá đọc từ server, không tin trình duyệt; mã đơn KN-xxxxxx | `orders.test.ts`, `customer-actions.test.ts`, e2e "guest can send" |
| U12 | Khách đăng ký/đăng nhập, xem lịch sử đơn, lưu yêu thích, điền sẵn thông tin | tài khoản tuỳ chọn; xoá được tài khoản | `customers.test.ts`, e2e "shopper can register" |
| U13 | Admin đăng nhập ở form chung thì vào thẳng `/admin`; đường dẫn `next` chỉ nhận trang trong site | | `safe-next.test.ts`, e2e "one sign-in form" |
| U14 | Chủ tiệm xem và xử lý đơn (Mới → Đã xác nhận → Hoàn tất/Huỷ), thấy số đơn mới | | e2e "guest can send" |
| U15 | Khách chọn nhận tại tiệm hay giao tận nơi và ngày giờ cần bánh (không bắt buộc) | giao tận nơi cần địa chỉ; ngày giờ phải từ bây giờ đến 1 năm tới; sai thì báo lỗi và giữ dữ liệu đã nhập | `order-fulfilment.test.ts`, e2e "pickup or delivery", "date in the past" |
| U16 | Khách (kể cả không đăng nhập) tra cứu đơn bằng mã + số điện thoại và tự huỷ khi tiệm chưa xác nhận | không lộ địa chỉ/ghi chú nội bộ; sai mã và sai số điện thoại cho cùng một thông báo; giới hạn 10 lần/15 phút/IP | `order-fulfilment.test.ts`, `track-action.test.ts`, e2e "pickup or delivery" |
| U17 | Khách đăng nhập đặt lại đơn cũ (giá và tên hiện tại) và huỷ đơn mới gửi | món đã ngừng bán bị bỏ qua và có báo | `basket.test.ts` (mergeLines), e2e "reset a shopper password" |
| U18 | Chủ tiệm xem lịch làm bánh (đơn đang chờ, cần sớm nhất lên đầu), ghi chú nội bộ, in đơn, tải CSV | CSV mở đúng tiếng Việt trong Excel; công thức (`=`, `+`, `-`, `@`) trong tên/ghi chú bị vô hiệu | `admin-orders.test.ts`, `admin-guard-coverage.test.ts`, e2e "pickup or delivery" |
| U19 | Chủ tiệm quản lý tài khoản khách: tìm, xem số đơn, đặt mật khẩu mới cho khách quên, xoá tài khoản | mật khẩu mới theo cùng quy tắc (8–72 byte); khách bị đăng xuất mọi thiết bị | `customers-admin.test.ts`, e2e "reset a shopper password" |
| U20 | Chủ tiệm tự đặt logo và biểu tượng tab (favicon) | logo hiện ở đầu trang và trong JSON-LD; ảnh không còn dùng thì bị xoá khỏi ổ đĩa | `settings.test.ts`, `release-image.test.ts`, `admin-content-actions.test.ts`, `seo.test.ts` |
| U21 | Khách chuyển giao diện sáng/tối | mặc định theo hệ điều hành; không nháy sai màu; lựa chọn được nhớ lại | kiểm tra bằng mắt qua dev server (chưa có test tự động cho theme) |
| U22 | Trang Thực đơn hiện món theo từng đợt, không render hết cùng lúc | đợt đầu (20 món) vẫn có trong HTML ban đầu; "Xem thêm" tự tải khi cuộn tới hoặc bấm tay | e2e "reveals items a page at a time" |

## Phi chức năng
- Responsive từ 320px, không tràn/đè: `scripts/check-layout.mjs` (12 độ rộng) + e2e (320–1600px).
- Accessibility WCAG 2.2 AA: axe trong e2e (trang công khai + admin) và script.
- SEO: canonical, hreflang, OG, sitemap, JSON-LD (Bakery, Product), 301 từ URL cũ.
- Hiệu năng (di động, 4G chậm): LCP trang chủ 4.9s → 2.3s (lần đầu, cache lạnh) và ~0.35s khi đã có cache; ảnh trang chủ 991KB → 241KB.
- Bảo mật: CSP + Permissions-Policy, HSTS (Caddy), cookie httpOnly, mật khẩu bcrypt, rate limit, kiểm tra ảnh theo nội dung, `npm audit` sạch.
- Trình duyệt: Chromium, Firefox, WebKit (Playwright); iOS Safari thật chưa kiểm.

## Ngoài phạm vi (hiện tại)
Thanh toán online, email xác nhận đơn và quên mật khẩu qua email (cần dịch vụ gửi mail; hiện chủ tiệm đặt lại mật khẩu cho khách), đánh giá/bình luận, đồng bộ giỏ hàng giữa các thiết bị, thông báo đơn mới qua Zalo/SMS (hiện chỉ có số đơn mới trong admin).
