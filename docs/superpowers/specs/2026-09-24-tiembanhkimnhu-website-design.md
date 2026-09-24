# Tiệm Bánh Kim Như — Website Design

Date: 2026-09-24
Status: Draft for review

## 1. Goal and scope

A bilingual (Vietnamese + English) **bakery showcase website** for Tiệm Bánh Kim Như
(30A Nguyễn Thái Học, Phường 2, TP Tây Ninh), with an **admin area** where the owner manages
all content and translations. It **replaces** the existing WordPress/WooCommerce site on
`tiembanhkimnhu.com`.

**In scope**
- Public site: home, menu, gallery, news, teabreak (catering), wholesale (bánh bao sỉ), about, contact.
- Admin area: menu items, categories, gallery, news posts, shop info, UI-string translations.
- Two languages: `vi` (default, required) and `en` (optional per item, falls back to `vi`).
- One-off import of selected products/photos from the old site, and redirects for old URLs.
- Self-hosted deployment on a VPS.

**Out of scope (YAGNI)**
- Cart, checkout, online payments, customer accounts. Customers order by phone, Zalo or Facebook.
- More than two languages. "Add translation" means adding UI strings or content translations for vi/en.
- Multiple admin roles. A single admin account.

**Assumptions**
- Vietnamese is the default language; English is optional per item.
- Traffic is small; one server and SQLite are sufficient.

## 2. Stack

- Next.js (App Router), TypeScript, Tailwind CSS.
- SQLite via Drizzle ORM (single file, easy backup).
- Images stored on disk in `uploads/`, resized to WebP on upload.
- Auth: single admin account, hashed password (argon2/bcrypt), HTTP-only session cookie.
- Deployment: Docker Compose (app container) + Caddy (automatic HTTPS) on the VPS.

## 3. Public site

Routes are prefixed by locale: `/vi/...` and `/en/...`, with a language switcher.

| Page | Content |
|---|---|
| Home | Hero + tagline, featured items, short about, latest news, opening hours, optional seasonal banner (e.g. Trung Thu) |
| Menu | Items grouped by category; photo, price, description |
| Gallery | Photo grid with lightbox |
| News | Post list and post detail |
| Teabreak | Catering page (editable content, contact button) |
| Wholesale | Bánh bao sỉ page (editable content, contact button) |
| About / Contact | Address, map link, phone, email, Zalo, Facebook, TikTok, 12 km free-delivery note, food-safety certification badges |

- Server-rendered for SEO and speed; mobile-first.
- Visual style: **warm & cozy artisan** — cream / caramel / cocoa palette, serif headings,
  large food photography. (The old site is pastel; this is a deliberate change.)
- Missing English text falls back to Vietnamese.

## 4. Data model

Translatable content uses a parent table + `*_translations` table `(parent_id, locale, fields…)`.

- `categories` (id, sort_order, is_seasonal, is_active) + `category_translations` (name)
  - Seeded from the old navigation: bánh kem (with subcategories: women, men, children,
    tiramisu, bento, mini, wedding), bakery/bánh ngọt, bánh bao sỉ, bánh Trung Thu, teabreak.
  - Subcategories via `parent_id`.
- `menu_items` (id, category_id, price, image, is_available, is_featured, sort_order)
  + `menu_item_translations` (name, description)
- `gallery_images` (id, image, sort_order) + `gallery_image_translations` (caption, optional)
- `posts` (id, slug, cover_image, published_at, status draft|published)
  + `post_translations` (title, excerpt, body)
- `pages` (id, key: teabreak|wholesale|about) + `page_translations` (title, body) — editable
  content pages.
- `shop_settings` (key/value): phone, email, Zalo, Facebook, TikTok, address, map link,
  opening hours, delivery note, certification badges; translated text (tagline, about text,
  delivery note) in `shop_setting_translations`.
- `ui_strings` (key, locale, value): buttons, headings, labels.
- `admin_users` (id, email, password_hash), `sessions`.

**UI strings.** The code ships default keys with vi/en defaults; a seed script loads them on
first run. Strings are cached in memory and reloaded when the admin saves, so edits appear
immediately.

**Images.** Stored at `uploads/<yyyy>/<mm>/<hash>.webp`; the database stores only the path.

## 5. Admin area (`/admin`)

**Access**
- Single account created by the seed script from `ADMIN_EMAIL` / `ADMIN_PASSWORD`
  environment variables (no default password in code).
- Login attempts are rate-limited. Every admin route and every write action checks the
  session on the server.

**Sections**
- **Menu:** list with search + category filter; create/edit form with vi/en tabs, price,
  category, photo upload, available/featured toggles; drag to reorder.
- **Categories:** add, rename (vi/en), reorder, seasonal toggle.
- **Gallery:** multi-file upload, reorder, optional captions, delete.
- **News:** list; create/edit with vi/en tabs and a simple rich-text editor; cover image;
  draft/published.
- **Pages:** edit teabreak, wholesale and about content (vi/en).
- **Shop info:** contact details, hours, tagline, about text, seasonal banner on/off.
- **Translations:** table with one row per UI-string key and vi/en columns; search,
  "missing English only" filter, inline editing.

**Behavior**
- Clear success/error messages on save; confirmation before delete.
- Uploads: images only, under 10 MB, validated by file content, not just extension.
- Public pages use cache revalidation so admin changes appear right after saving.

## 6. Deployment

- `docker-compose.yml`: app container + Caddy; HTTPS for `tiembanhkimnhu.com`.
- Mounted volumes: `data/` (SQLite) and `uploads/`.
- Nightly backup script archives both volumes.
- Update flow: pull, rebuild, restart; DB migrations run on start-up.

## 7. Migration from the old WordPress site

- One-off import script (or CSV) for products and photos the owner wants to keep.
- Old site stays online until the new one is verified.
- Redirects from old URLs to the new equivalents where they map, to preserve search rankings.
- Content from the old site (product names, prices, certification claims) must be confirmed
  by the owner before publishing; they are taken from a summary of the live site.

## 8. Testing

- Unit tests: translation fallback, upload validation.
- Integration tests: admin auth guard, CRUD actions.
- Playwright smoke test: language switch, menu browsing, an admin edit appearing on the
  public site.

## 9. Open items

- Confirm which products/photos to import.
- Provide logo and brand photos (or approve using imported photos).
- VPS details (OS, access) needed at deployment time.
