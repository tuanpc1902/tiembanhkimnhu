# Kiến trúc

Next.js 16 (App Router, Turbopack, `output: 'standalone'`), React 19, TypeScript strict, Tailwind v4, Drizzle ORM + better-sqlite3, sharp. Đọc tài liệu Next đi kèm trong `node_modules/next/dist/docs/` trước khi dùng API (xem `AGENTS.md`).

## Lớp (một chiều)
```
src/app/            route, layout, metadata, server actions (mỏng)
src/components/     UI công khai; components/admin/ = UI admin (client)
src/lib/content/    truy vấn + quy tắc nghiệp vụ (menu, menu-browse, posts, pages, settings, messages…)
src/lib/uploads/    lưu/ phục vụ ảnh (path, process, resize, release)
src/lib/auth/       mật khẩu, phiên admin, rate limit, đăng nhập chung (`attemptSignIn`)
src/lib/customer/   tài khoản khách: accounts, session (bảng + cookie riêng), favourites, current (đọc phiên từ cookie)
src/lib/orders.ts   đặt hàng (giá đọc từ DB, cách nhận + ngày giờ cần bánh), tra cứu/huỷ bằng mã + số điện thoại, lịch sử, danh sách/lịch làm bánh/trạng thái/ghi chú nội bộ cho admin
src/lib/orders-csv.ts  xuất CSV (BOM cho Excel, vô hiệu công thức)
src/lib/customer/admin.ts  danh sách khách (không kèm hash mật khẩu), đặt mật khẩu mới cho khách
src/lib/import/     import từ WordPress (products, pages, posts)
src/lib/i18n/       chuỗi giao diện + localize()
src/db/             schema Drizzle; migrations ở /drizzle (tự chạy khi khởi động)
```
- `menu.ts` = ghi/đọc cơ bản; `menu-browse.ts` = truy vấn phía khách (section, tile, chi tiết, liên quan, tìm kiếm).
- Bộ đọc input không tin cậy (`firstString`, `intParam`, `str`) ở `lib/request-input.ts`, dùng chung cho site công khai và admin.
- Không có API HTTP ngoài: trang server đọc DB trực tiếp; thay đổi qua server actions. Vì vậy không có lớp `api/` client.

## Luồng dữ liệu tiêu biểu
- **Tìm món:** URL `?q&cat&sort` → `menu/page.tsx` (server) đọc tham số bằng `request-input` → `searchMenuItems` → `MenuCard`.
- **Hiện món theo từng đợt:** `menu/page.tsx` (server) tự render toàn bộ `<MenuCard>` (cần `makeT()` → đọc DB, chỉ chạy được ở server) rồi truyền **mảng phần tử JSX đã render** cho `LazyMenuGrid` (`'use client'`) — component này chỉ cắt mảng theo `shown`, không tự import `MenuCard`. Nếu một client component import thẳng `MenuCard`, Next phải gộp cả chuỗi `makeT → db/client → better-sqlite3` vào bundle trình duyệt và vỡ (`Module not found: Can't resolve 'fs'`); đây là lý do bắt buộc phải truyền JSX đã render thay vì dữ liệu thô qua ranh giới server/client này.
- **Ảnh:** upload → `saveImage` (WebP ≤1600px, tên = hash) → DB lưu đường dẫn; hiển thị `SmartImage` → `/uploads/…?w=` → `getResizedImage` (cache ở thư mục tạm).
- **Xoá ảnh:** `releaseImage` chỉ xoá file khi không còn hàng nào dùng (món, ảnh phụ, bìa bài, thư viện, ảnh trang chủ, hoặc nhúng trong nội dung Markdown).
- **Liên hệ:** form (client) → `submitContactAction` (server) → honeypot → rate limit → `saveMessage`.

## State
URL (bộ lọc, trang), server (DB), local `useState` (UI), `localStorage` (giỏ đặt hàng, đọc qua `parseBasket` có kiểm tra). Không có store toàn cục.

## Route & quyền
Ba vai trò: khách vãng lai (đặt hàng, liên hệ), khách có tài khoản (`/account/*`, yêu thích, lịch sử — mỗi page/action gọi `requireCustomer`; test `customer-guard`), admin (`/admin/*`). Cookie riêng: `kn_admin`, `kn_customer`.
Công khai: `/[locale]/*`; `/track` không cần tài khoản nhưng yêu cầu mã đơn + số điện thoại và bị giới hạn theo IP. Admin: `/admin/*`, mọi page/action **và route tải về** (backup, CSV đơn) gọi `requireAdmin()`; test `admin-guard-coverage` liệt kê tất cả action/page/route. `src/proxy.ts` chỉ lo redirect URL cũ và loại trừ `/admin`, `/uploads` khỏi matcher (proxy cắt body >10MB).

## Giao diện sáng/tối
`globals.css` khai báo màu bằng biến CSS (`--color-cream`, `--color-cocoa`, `--color-butter`, `--color-caramel`, `--color-caramel-dark`, `--color-berry`, `--color-surface`, cùng vài mã màu mặc định của Tailwind như `blue-100/900`, `green-50/100/700/800/900`). Khối `:root[data-theme="dark"]` đổi giá trị các biến này; mọi lớp Tailwind (`bg-cream`, `text-cocoa`…) tự động đổi theo vì chúng đọc từ biến, không cần class `dark:` rải khắp component. `data-theme` được một script nhỏ trong `<head>` (`lib/theme-script.ts`) gán lên `<html>` **trước khi trang vẽ**, dựa vào `localStorage` hoặc `prefers-color-scheme`; nút bấm là `components/ThemeToggle.tsx` (đọc/ghi qua `useSyncExternalStore`, không dùng `useEffect`+`setState` để tránh cảnh báo React và tránh nháy màu). Cả hai layout gốc (`[locale]/layout.tsx`, `admin/layout.tsx`) đều nhúng script này và đặt `suppressHydrationWarning` trên `<html>` vì thuộc tính đó cố ý khác giữa HTML server và client.

Hai điều cần nhớ khi thêm giao diện mới:
- Nền thẻ/form dùng `bg-surface`, **không dùng `bg-white`** — `white` vẫn giữ nguyên nghĩa "trắng thật" (chữ/khung trên nút màu như `bg-caramel-dark text-white`), còn `surface` mới là nền thẻ đổi màu theo theme.
- Thanh trên cùng, nút "lên đầu trang" và mảnh cố định khác dùng `bg-espresso` (một hằng số nâu cố định, không đổi theo theme) thay vì `bg-cocoa`, vì bản thân chúng luôn phải là thanh nâu đậm bất kể theme — `bg-cocoa`/`text-cream` mới là cặp đổi màu theo theme.

## Bảo mật (tóm tắt, chi tiết trong `qa-report.md`)
CSP (`src/lib/security-headers.ts`, áp dụng qua `next.config.ts`), Permissions-Policy, nosniff, Referrer-Policy; HSTS ở Caddy; cookie phiên `httpOnly`; markdown được sanitize sau khi render; upload kiểm tra magic bytes + re-encode.
