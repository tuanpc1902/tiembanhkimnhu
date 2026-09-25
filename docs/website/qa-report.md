# QA report — 2026-09-25

Bản kiểm: nhánh `feat/parity` (chưa push), **bản production** (`next build` → `next start`) trên cổng 3460 với dữ liệu preview (227 bài, 144 món, 11 trang chính sách), cộng bản dev cho e2e.

## 1. Tự động
| Kiểm tra | Lệnh | Kết quả |
|---|---|---|
| Kiểu | `npx tsc --noEmit` | ✅ 0 lỗi |
| Lint | `npx eslint src tests scripts` | ✅ 0 lỗi, 0 cảnh báo |
| Unit/integration | `npx vitest run` | ✅ 48 file, 401 test |
| E2E | `npx playwright test` | ✅ 45 test (Chromium) |
| Build | `next build` | ✅ |
| npm audit | `npm audit --omit=dev` | ✅ 0 lỗ hổng |
| Crawl | `qa-crawl.mjs` (60 trang, 390px) | ✅ 0 link hỏng, 0 ảnh hỏng, 0 lỗi console/page |
| Layout | `check-layout.mjs` (16 trang × 12 độ rộng 320–1920px) | ✅ không tràn, không chồng header |
| A11y | `a11y-audit.mjs` (built-in + axe WCAG 2.2 AA, 16 trang @390px, 8 trang @1440px) | ✅ 0 lỗi |
| A11y (e2e) | axe trên 7 trang công khai × 2 độ rộng + 8 trang admin | ✅ |
| SEO | `seo-audit.mjs` | ⚠️ 1 trang: tiêu đề 83 ký tự (nội dung của chủ tiệm, P6) |

## 2. Lỗi tìm thấy và đã sửa trong đợt này
| Mức | Vấn đề | Cách sửa | Test |
|---|---|---|---|
| Cao (an toàn) | Site công khai chưa có CSP/Permissions-Policy; admin chỉ có `frame-ancestors` | `src/lib/security-headers.ts` + `next.config.ts`; HSTS ở Caddy | `security-headers.test.ts`, e2e CSP (bản đồ không bị chặn) |
| Trung bình (hiệu năng) | Ảnh phục vụ nguyên bản 1600px: 573KB cho ô danh mục 200px; LCP trang chủ 4.9s (4G chậm) | `?w=` (320–1280px) + `srcset/sizes` + ảnh đầu trang tải ngay | `image-variants.test.ts`, e2e "several sizes" |
| Trung bình (a11y) | Chữ phụ `text-cocoa/50–70` contrast 3.4–4.7:1 (axe: serious) | đổi thành `/75` (≥ 4.7:1) | e2e axe |
| Trung bình (a11y) | 2–3 thẻ `nav` không có nhãn | `aria-label` (menu chính, danh mục thực đơn) | audit script + e2e axe |
| Trung bình (SEO) | Trang nội dung không có meta description riêng; mô tả mặc định 44 ký tự | `metaDescription()` từ nội dung; mô tả mặc định = khẩu hiệu + ghi chú giao hàng | `plain-text.test.ts` |
| Thấp | Site công khai import helper từ lib admin; `dateTime` trùng ở 2 trang; `menu.ts` 305 dòng | `lib/request-input.ts`, `formatDateTime`, tách `menu-browse.ts` | `request-input.test.ts`, `site.test.ts` |
| Thấp | 2 e2e cũ giả định menu ngang ở 1280px | đặt viewport 1440px | — |

Bài học ghi lại: một lần đo "bản production" chạy nhầm trên server cũ (build mới đã xoá file CSS cũ → 500), nên kết quả axe/target-size khi đó vô nghĩa; đã kill server cũ theo cổng, chạy lại tất cả trên server mới.

## 3. Hiệu năng (di động 390px, DPR 2, 4G chậm 1.6Mbps/150ms, CPU 4×)
| Trang | LCP trước (ảnh gốc) | LCP sau, lần đầu (phải tạo bản ảnh nhỏ) | LCP sau, đã có cache | Ảnh tải trước → sau |
|---|---|---|---|---|
| Trang chủ | 4888ms | 2268ms | 344ms | 991KB → 241KB |
| Thực đơn | 588ms | 1580ms | — | 1254KB → 302KB |
| Chi tiết món | 344ms | 368ms | — | 485KB → 240KB |

Ghi chú: các lượt đo là một lần cho mỗi ô, không lặp lại nhiều lần, nên chỉ dùng để so sánh thô. Lần đầu sau mỗi lần build phải tạo các bản ảnh nhỏ (cache trong thư mục tạm), nên có thể chậm hơn bản gốc; lượng ảnh tải luôn giảm rõ rệt.
CLS = 0 ở mọi trang đo.
JS mỗi trang ≈ 458KB (chưa nén). Chưa chạy Lighthouse chính thức.

## 4. Bảo mật (checklist `wb-security`)
- ✅ Input: validate ở server (schema/`normalizeTranslations`, `parseWidth` cho `?w=`, `intParam`, giới hạn giá/độ dài); Drizzle tham số hoá.
- ✅ XSS: markdown → sanitize-html (thẻ/thuộc tính/scheme cho phép), JSON-LD escape `<`, CSP, `javascript:` bị loại (test).
- ✅ Truy cập: mọi page/action admin có `requireAdmin` (test liệt kê); `/admin/backup`, `/admin/news/[id]/preview` chuyển về đăng nhập khi chưa có phiên (e2e).
- ✅ Phiên: token ngẫu nhiên, lưu hash, `httpOnly`, `SameSite=Lax`, `Secure` ở production; đổi mật khẩu thu hồi phiên khác; rate limit đăng nhập, đổi mật khẩu/email, form liên hệ.
- ✅ Upload: kiểm tra magic bytes, decode + re-encode WebP, tên = hash; thử `..%2f` bị từ chối (e2e).
- ✅ Bí mật: không có `.env`/`.db` trong git; `.env.example` chỉ placeholder; quét chuỗi khoá/mật khẩu không thấy.
- ✅ Header: CSP, Permissions-Policy, nosniff, Referrer-Policy; admin thêm `X-Frame-Options: DENY`, `no-store`; HSTS (Caddyfile).
- ⚠️ `script-src 'unsafe-inline'` (Next cần cho script khởi tạo); muốn chặt hơn phải dùng nonce.
- ⚠️ Rate limit theo IP chỉ đúng khi đứng sau Caddy đã cấu hình (xem `DEPLOY.md`).
- ⚠️ Bản sao dữ liệu tải từ admin chứa hash mật khẩu (đã cảnh báo trên giao diện).

## 5. Chưa kiểm chứng
- Docker build/deploy thật, HSTS/CSP `upgrade-insecure-requests` sau HTTPS thật.
- iOS Safari và Android thật; trình đọc màn hình (NVDA/VoiceOver); kiểm tra bàn phím thủ công từng trang.
- Gửi email thật; Zalo mở đúng cuộc trò chuyện.
- Lighthouse/PageSpeed chính thức; tải cao.
- Nội dung chính sách/pháp lý do chủ tiệm chịu trách nhiệm (P5–P8).
