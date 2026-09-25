# Design system

Nguồn duy nhất: `src/app/globals.css` (Tailwind v4 `@theme`).

## Token
| Nhóm | Giá trị |
|---|---|
| Màu | `cream #fbf5ea` (nền), `butter #f3e3c3`, `caramel #c68b4b`, `caramel-dark #8a5522` (nút/link; chữ trắng trên nền này 6.2:1), `cocoa #4a2f22` (chữ; 11.2:1), `berry #b5483a` (lỗi/cảnh báo) |
| Chữ phụ | `text-cocoa/75` (≥ 4.7:1 trên kem/trắng/butter). **Không dùng `/50`–`/70`**: dưới 4.5:1 (axe báo lỗi contrast) |
| Font | serif = Playfair Display (tiêu đề), sans = Be Vietnam Pro; fallback hệ thống |
| Cỡ chữ | `xs` 13px, `sm` 14.4px, `base` 16px; `xl`…`5xl` dùng `clamp()` (co giãn); line-height tiêu đề 1.25–1.35 |
| Điều khiển | input/select/textarea ≥ 16px (iOS không tự phóng to) |
| Breakpoint | Tailwind mặc định; menu ngang riêng ở `min-[1440px]` |
| Ảnh | `IMAGE_SIZES` trong `SmartImage` (card/tile/post/hero/cover/thumb) cho `sizes` của srcset |

## Thành phần công khai (`src/components/`)
`SiteHeader`, `MobileNav`, `LanguageSwitcher`, `TopBar`, `SiteFooter`, `FloatingContact`, `MenuCard`, `SmartImage`, `ItemGallery`, `GalleryGrid`, `Pagination`, `ShareButtons`, `ContactButtons`, `ContactForm`, `MapEmbed`, `ContentPage`, `basket/*`.

## Thành phần admin (`src/components/admin/`)
`AdminForm` (submit qua onSubmit), `SubmitButton`, `FormMessage`, `ConfirmButton`, `LocaleTabs`, `Field/Check/Select`, `SortableList`, `MarkdownEditor`, `SavedNotice`, `AdminMobileNav`. Style dùng chung: `styles.ts`.

## Quy tắc
- Không dùng màu/cỡ chữ thô trong component nếu đã có token; chữ phụ dùng `text-cocoa/75`.
- Mọi phần tử tương tác có focus rõ (mặc định trình duyệt + outline), cỡ mục tiêu ≥ 24px (axe `target-size` sạch).
- Ảnh tải lên luôn qua `SmartImage` (srcset + lazy) trừ ảnh đầu trang dùng `priority`.
