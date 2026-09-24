# Tiệm Bánh Kim Như Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a bilingual (vi/en) bakery showcase website with an admin area for menu, categories, gallery, news, pages, shop info and UI-string translations, self-hosted on a VPS.

**Architecture:** One Next.js App Router app serves the public site (`/vi/...`, `/en/...`) and `/admin`. Content and translations live in SQLite (Drizzle, synchronous better-sqlite3); uploaded photos are resized to WebP on disk and served by a route handler. Content services in `src/lib/content/*` hold all logic and are unit-tested; pages and server actions are thin wrappers around them.

**Tech Stack:** Next.js (App Router) + TypeScript + Tailwind CSS, Drizzle ORM + better-sqlite3, sharp, bcryptjs, marked + sanitize-html, @dnd-kit, Vitest, Playwright, Docker Compose + Caddy.

**Spec:** `docs/superpowers/specs/2026-09-24-tiembanhkimnhu-website-design.md`

## Global Constraints

- Project root is `C:\Users\tuanp\Documents\tiembanhkimnhu` (inside the parent `Documents` git repo). Run git commands from this folder and stage with `git add -- .`. **Never** `git add -A` from the parent: it has many unrelated untracked folders.
- Every commit message ends with the trailer `Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>` (pass it as a second `-m`).
- Stack: Next.js App Router, TypeScript, Tailwind CSS; SQLite via Drizzle ORM; images stored at `uploads/<yyyy>/<mm>/<hash>.webp`, database stores only the path.
- Public routes are prefixed by locale: `/vi/...` and `/en/...`. `vi` is the default and required; `en` is optional per item and falls back to `vi` field by field.
- No cart, checkout, payments or customer accounts. Customers order by phone, Zalo or Facebook.
- Single admin account created by the seed script from `ADMIN_EMAIL` / `ADMIN_PASSWORD`; no default password in code. Login attempts are rate-limited. Every admin route **and** every write action checks the session on the server.
- Uploads: images only, under 10 MB, validated by file content (magic bytes), not by extension.
- Style: warm and cozy artisan: cream / caramel / cocoa palette, serif headings, large food photography, mobile-first.
- Deployment: Docker Compose (app container) + Caddy with automatic HTTPS for `tiembanhkimnhu.com`; volumes `data/` (SQLite) and `uploads/`; nightly backup script.
- Admin UI text is Vietnamese. Public UI text comes from `ui_strings` (code defaults + admin overrides).
- Old-site facts (products, prices, ISO 22000 / VSATTP claims) come from a summary of the live site and must be confirmed by the owner before publishing.

## Spec Interpretations (deliberate, tell the owner)

1. **"Simple rich-text editor"** is implemented as a Markdown textarea with a toolbar and a server-rendered, sanitized preview. No WYSIWYG dependency.
2. **UI strings:** defaults live in code (`default-strings.ts`) and the DB stores only admin overrides. New keys added in code appear in the admin table automatically. This replaces "seed loads them on first run".
3. **"Cache revalidation":** public pages use `dynamic = 'force-dynamic'` (SQLite reads are cheap), so admin edits appear immediately. Admin actions also call `revalidatePath('/', 'layout')`.
4. **Pages table:** an extra `pages` table holds the teabreak / wholesale / about content.
5. **Price `0`** means "contact for price" and is shown as "Liên hệ" / "Contact us".

## Review Focus

- Vietnamese names with diacritics, `Đ`, or only symbols must produce ASCII, non-empty, unique slugs (Task 6 slug tests).
- An upload that lies about being an image (SVG/HTML renamed `.jpg`), an empty file, or a file over 10 MB is rejected with a Vietnamese message and nothing is written to disk (Task 5).
- Requests like `/uploads/..%2F..%2Fdata%2Fapp.db` return 404 and never leak the database (Task 5).
- English text that is blank or whitespace-only falls back to Vietnamese per field, never rendering an empty heading (Tasks 3 and 6).
- News/page bodies with `<script>` or `javascript:` links, and shop-setting URLs like `javascript:alert(1)`, are neutralised on render or rejected on save (Tasks 6 and 7).

## File Structure

```
package.json  next.config.ts  drizzle.config.ts  vitest.config.ts  playwright.config.ts
Dockerfile  docker-compose.yml  Caddyfile  .env.example  DEPLOY.md
drizzle/                         generated SQL migrations
scripts/  seed.ts  import-wordpress.ts  backup.sh
src/db/  schema.ts  client.ts
src/lib/  config.ts  site.ts  slug.ts  markdown.ts  seed.ts  seed-data.ts  redirects.ts
src/lib/i18n/  locales.ts  localize.ts  default-strings.ts  ui-strings.ts  route.ts
src/lib/auth/  password.ts  session.ts  rate-limit.ts  users.ts  login.ts  guard.ts
src/lib/uploads/  validate.ts  path.ts  process.ts
src/lib/content/  translations.ts  categories.ts  menu.ts  gallery.ts  posts.ts  pages.ts  settings.ts
src/lib/admin/  form.ts  action-helpers.ts
src/lib/import/  wordpress.ts
src/proxy.ts                     (or middleware.ts on Next 15)
src/app/globals.css  src/app/sitemap.ts  src/app/uploads/[...path]/route.ts
src/app/[locale]/  layout.tsx not-found.tsx page.tsx menu/ gallery/ news/ news/[slug]/ teabreak/ wholesale/ about/ contact/
src/app/admin/  layout.tsx  login/  (panel)/ layout.tsx page.tsx menu/ categories/ gallery/ news/ pages/[key]/ settings/ translations/ preview/
src/components/  (public) SiteHeader SiteFooter LanguageSwitcher MenuCard SmartImage GalleryGrid ContactButtons ContentPage
src/components/admin/  styles.ts fields.tsx ui.tsx SortableList.tsx MarkdownEditor.tsx
tests/  setup.ts and one *.test.ts per unit
```

---

### Task 1: Scaffold, tooling and config

**Files:**
- Create: project scaffold, `vitest.config.ts`, `drizzle.config.ts`, `tests/setup.ts`, `.env.example`, `src/lib/config.ts`
- Modify: `next.config.ts`, `package.json`, `.gitignore`
- Test: `tests/config.test.ts`

**Interfaces:**
- Produces: `getConfig(env?) => { databasePath: string; uploadsDir: string; sessionDays: number; maxUploadBytes: number; siteUrl: string }`

- [ ] **Step 1: Scaffold Next.js in the existing folder**

```bash
cd C:\Users\tuanp\Documents\tiembanhkimnhu
npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --disable-git --yes
```

Expected: `package.json`, `src/app`, `next.config.ts` created; `docs/` untouched. Check the installed version with `node -e "console.log(require('next/package.json').version)"` and note it (Task 9 depends on it).

- [ ] **Step 2: Install dependencies**

```bash
npm i drizzle-orm better-sqlite3 bcryptjs sharp marked sanitize-html @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
npm i -D drizzle-kit vitest tsx @types/better-sqlite3 @types/bcryptjs @types/sanitize-html @playwright/test
npm pkg set scripts.test="vitest run" scripts.seed="tsx scripts/seed.ts" "scripts.db:generate=drizzle-kit generate" scripts.e2e="playwright test" "scripts.import:fetch=tsx scripts/import-wordpress.ts fetch" "scripts.import:apply=tsx scripts/import-wordpress.ts apply"
```

- [ ] **Step 3: Write config files**

`next.config.ts`:
```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  serverExternalPackages: ['better-sqlite3', 'sharp'],
  experimental: { serverActions: { bodySizeLimit: '40mb' } },
};

export default nextConfig;
```
(Verify the `bodySizeLimit` option name against the installed Next docs; the goal is that a multi-photo gallery upload of up to ~40 MB is accepted.)

`vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'node', include: ['tests/**/*.test.ts'], setupFiles: ['tests/setup.ts'] },
});
```

`tests/setup.ts`:
```ts
import os from 'node:os';
import path from 'node:path';

process.env.DATABASE_PATH = ':memory:';
process.env.UPLOADS_DIR = path.join(os.tmpdir(), `kn-uploads-test-${process.pid}`);
```

`drizzle.config.ts`:
```ts
import { defineConfig } from 'drizzle-kit';

export default defineConfig({ dialect: 'sqlite', schema: './src/db/schema.ts', out: './drizzle' });
```

`.env.example`:
```
ADMIN_EMAIL=owner@example.com
ADMIN_PASSWORD=change-me-to-a-long-random-password
DATABASE_PATH=./data/app.db
UPLOADS_DIR=./uploads
SITE_URL=https://tiembanhkimnhu.com
```

Append to `.gitignore`:
```
/data
/uploads
/uploads-e2e
/backups
/import
.env
/playwright-report
/test-results
```

- [ ] **Step 4: Write the failing test**

`tests/config.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { getConfig } from '@/lib/config';

describe('getConfig', () => {
  it('defaults to ./data and ./uploads under the working directory', () => {
    const c = getConfig({});
    expect(c.databasePath).toBe(path.join(process.cwd(), 'data', 'app.db'));
    expect(c.uploadsDir).toBe(path.join(process.cwd(), 'uploads'));
    expect(c.maxUploadBytes).toBe(10 * 1024 * 1024);
    expect(c.siteUrl).toBe('http://localhost:3000');
  });

  it('honours environment overrides', () => {
    const c = getConfig({ DATABASE_PATH: '/x/db.sqlite', UPLOADS_DIR: '/x/up', SITE_URL: 'https://a.example' });
    expect(c).toMatchObject({ databasePath: '/x/db.sqlite', uploadsDir: '/x/up', siteUrl: 'https://a.example' });
  });
});
```

- [ ] **Step 5: Run it to see it fail**

Run: `npx vitest run tests/config.test.ts`
Expected: FAIL, cannot resolve `@/lib/config`.

- [ ] **Step 6: Implement**

`src/lib/config.ts`:
```ts
import path from 'node:path';

export function getConfig(env: NodeJS.ProcessEnv = process.env) {
  return {
    databasePath: env.DATABASE_PATH ?? path.join(process.cwd(), 'data', 'app.db'),
    uploadsDir: env.UPLOADS_DIR ?? path.join(process.cwd(), 'uploads'),
    sessionDays: 7,
    maxUploadBytes: 10 * 1024 * 1024,
    siteUrl: env.SITE_URL ?? 'http://localhost:3000',
  };
}
```

- [ ] **Step 7: Verify**

Run: `npx vitest run tests/config.test.ts && npm run build`
Expected: 2 tests pass; build succeeds.

- [ ] **Step 8: Commit**

```bash
git add -- .
git commit -m "chore: scaffold Next.js app with tooling and config" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 2: Database schema, migrations and client

**Files:**
- Create: `src/db/schema.ts`, `src/db/client.ts`, `drizzle/*` (generated)
- Test: `tests/db.test.ts`

**Interfaces:**
- Consumes: `getConfig()` from Task 1.
- Produces: tables `categories, categoryTranslations, menuItems, menuItemTranslations, galleryImages, galleryImageTranslations, posts, postTranslations, pages, pageTranslations, shopSettings, shopSettingTranslations, uiStrings, adminUsers, sessions`; `type Db`; `createDb(file: string): Db`; `getDb(): Db` (process-wide singleton, migrates on first use); `resetDbForTests(): Db` (fresh in-memory DB).

- [ ] **Step 1: Write the failing test**

`tests/db.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { eq } from 'drizzle-orm';
import { getDb, resetDbForTests } from '@/db/client';
import { categories, categoryTranslations, menuItems } from '@/db/schema';

describe('database', () => {
  beforeEach(() => {
    resetDbForTests();
  });

  it('migrates on creation and cascades translations when a category is deleted', () => {
    const db = getDb();
    const { id } = db.insert(categories).values({ slug: 'a' }).returning({ id: categories.id }).get();
    db.insert(categoryTranslations).values({ categoryId: id, locale: 'vi', name: 'A' }).run();
    db.delete(categories).where(eq(categories.id, id)).run();
    expect(db.select().from(categoryTranslations).all()).toHaveLength(0);
  });

  it('refuses to delete a category that still has menu items', () => {
    const db = getDb();
    const { id } = db.insert(categories).values({ slug: 'b' }).returning({ id: categories.id }).get();
    db.insert(menuItems).values({ categoryId: id, price: 1000 }).run();
    expect(() => db.delete(categories).where(eq(categories.id, id)).run()).toThrow();
  });

  it('rejects duplicate category slugs', () => {
    const db = getDb();
    db.insert(categories).values({ slug: 'dup' }).run();
    expect(() => db.insert(categories).values({ slug: 'dup' }).run()).toThrow();
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/db.test.ts`
Expected: FAIL, cannot resolve `@/db/client`.

- [ ] **Step 3: Write the schema**

`src/db/schema.ts`:
```ts
import { sqliteTable, text, integer, primaryKey, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  parentId: integer('parent_id').references((): AnySQLiteColumn => categories.id, { onDelete: 'restrict' }),
  slug: text('slug').notNull().unique(),
  sortOrder: integer('sort_order').notNull().default(0),
  isSeasonal: integer('is_seasonal', { mode: 'boolean' }).notNull().default(false),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

export const categoryTranslations = sqliteTable(
  'category_translations',
  {
    categoryId: integer('category_id').notNull().references(() => categories.id, { onDelete: 'cascade' }),
    locale: text('locale').notNull(),
    name: text('name').notNull(),
  },
  (t) => [primaryKey({ columns: [t.categoryId, t.locale] })],
);

export const menuItems = sqliteTable('menu_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  categoryId: integer('category_id').notNull().references(() => categories.id, { onDelete: 'restrict' }),
  price: integer('price').notNull().default(0),
  image: text('image'),
  isAvailable: integer('is_available', { mode: 'boolean' }).notNull().default(true),
  isFeatured: integer('is_featured', { mode: 'boolean' }).notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const menuItemTranslations = sqliteTable(
  'menu_item_translations',
  {
    menuItemId: integer('menu_item_id').notNull().references(() => menuItems.id, { onDelete: 'cascade' }),
    locale: text('locale').notNull(),
    name: text('name').notNull().default(''),
    description: text('description').notNull().default(''),
  },
  (t) => [primaryKey({ columns: [t.menuItemId, t.locale] })],
);

export const galleryImages = sqliteTable('gallery_images', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  image: text('image').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const galleryImageTranslations = sqliteTable(
  'gallery_image_translations',
  {
    galleryImageId: integer('gallery_image_id').notNull().references(() => galleryImages.id, { onDelete: 'cascade' }),
    locale: text('locale').notNull(),
    caption: text('caption').notNull().default(''),
  },
  (t) => [primaryKey({ columns: [t.galleryImageId, t.locale] })],
);

export const posts = sqliteTable('posts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  coverImage: text('cover_image'),
  publishedAt: integer('published_at'),
  status: text('status', { enum: ['draft', 'published'] }).notNull().default('draft'),
});

export const postTranslations = sqliteTable(
  'post_translations',
  {
    postId: integer('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
    locale: text('locale').notNull(),
    title: text('title').notNull().default(''),
    excerpt: text('excerpt').notNull().default(''),
    body: text('body').notNull().default(''),
  },
  (t) => [primaryKey({ columns: [t.postId, t.locale] })],
);

export const pages = sqliteTable('pages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(),
});

export const pageTranslations = sqliteTable(
  'page_translations',
  {
    pageId: integer('page_id').notNull().references(() => pages.id, { onDelete: 'cascade' }),
    locale: text('locale').notNull(),
    title: text('title').notNull().default(''),
    body: text('body').notNull().default(''),
  },
  (t) => [primaryKey({ columns: [t.pageId, t.locale] })],
);

export const shopSettings = sqliteTable('shop_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export const shopSettingTranslations = sqliteTable(
  'shop_setting_translations',
  {
    key: text('key').notNull(),
    locale: text('locale').notNull(),
    value: text('value').notNull(),
  },
  (t) => [primaryKey({ columns: [t.key, t.locale] })],
);

export const uiStrings = sqliteTable(
  'ui_strings',
  {
    key: text('key').notNull(),
    locale: text('locale').notNull(),
    value: text('value').notNull(),
  },
  (t) => [primaryKey({ columns: [t.key, t.locale] })],
);

export const adminUsers = sqliteTable('admin_users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
});

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => adminUsers.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at').notNull(),
});
```

- [ ] **Step 4: Generate the migration**

Run: `npm run db:generate`
Expected: a `drizzle/0000_*.sql` file plus `drizzle/meta/`.

- [ ] **Step 5: Write the client**

`src/db/client.ts`:
```ts
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { getConfig } from '@/lib/config';
import * as schema from './schema';

export type Db = BetterSQLite3Database<typeof schema>;

export function createDb(file: string): Db {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle') });
  return db;
}

const g = globalThis as unknown as { __knDb?: Db };

export function getDb(): Db {
  if (!g.__knDb) g.__knDb = createDb(getConfig().databasePath);
  return g.__knDb;
}

export function resetDbForTests(): Db {
  try {
    g.__knDb?.$client.close();
  } catch {
    /* already closed */
  }
  g.__knDb = createDb(':memory:');
  return g.__knDb;
}
```

- [ ] **Step 6: Run tests**

Run: `npx vitest run tests/db.test.ts`
Expected: 3 passed.

- [ ] **Step 7: Commit**

```bash
git add -- .
git commit -m "feat: add SQLite schema, migrations and db client" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 3: i18n core (locales, field fallback, UI strings)

**Files:**
- Create: `src/lib/i18n/locales.ts`, `localize.ts`, `default-strings.ts`, `ui-strings.ts`, `route.ts`
- Test: `tests/localize.test.ts`, `tests/ui-strings.test.ts`

**Interfaces:**
- Consumes: `getDb`, `uiStrings` (Task 2).
- Produces:
  - `LOCALES = ['vi','en'] as const`, `type Locale`, `DEFAULT_LOCALE: Locale`, `isLocale(v: string): v is Locale`
  - `localize<F extends string>(rows: Array<{locale: string} & Record<F, string | null>>, locale: Locale, fields: readonly F[]): Record<F, string>`
  - `DEFAULT_STRINGS: Record<string, {vi: string; en: string}>`
  - `getStrings(locale): Record<string,string>`, `t(locale, key): string`, `makeT(locale): (key: string) => string`, `invalidateStringsCache(): void`
  - `type StringRow = {key: string; vi: string; en: string; enMissing: boolean}`, `listStringRows(): StringRow[]`, `saveStringRows(rows: Array<{key: string; vi: string; en: string}>): void`
  - `resolveLocale(params: Promise<{locale: string}>): Promise<Locale>` (calls `notFound()` if invalid)

- [ ] **Step 1: Write failing tests**

`tests/localize.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { localize } from '@/lib/i18n/localize';
import { isLocale } from '@/lib/i18n/locales';

const rows = [
  { locale: 'vi', name: 'Bánh kem', description: 'Mô tả' },
  { locale: 'en', name: 'Cake', description: '' },
];

describe('localize', () => {
  it('returns the requested locale when present', () => {
    expect(localize(rows, 'en', ['name'])).toEqual({ name: 'Cake' });
  });

  it('falls back to Vietnamese per field when English is empty', () => {
    expect(localize(rows, 'en', ['name', 'description'])).toEqual({ name: 'Cake', description: 'Mô tả' });
  });

  it('treats whitespace-only English as missing', () => {
    const r = [{ locale: 'vi', name: 'Bánh' }, { locale: 'en', name: '   ' }];
    expect(localize(r, 'en', ['name'])).toEqual({ name: 'Bánh' });
  });

  it('falls back when there is no English row at all', () => {
    expect(localize([rows[0]], 'en', ['name'])).toEqual({ name: 'Bánh kem' });
  });

  it('returns empty strings when nothing exists', () => {
    expect(localize([], 'vi', ['name'])).toEqual({ name: '' });
  });

  it('validates locales', () => {
    expect(isLocale('vi')).toBe(true);
    expect(isLocale('fr')).toBe(false);
  });
});
```

`tests/ui-strings.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { t, invalidateStringsCache, listStringRows, saveStringRows } from '@/lib/i18n/ui-strings';

describe('ui strings', () => {
  beforeEach(() => {
    resetDbForTests();
    invalidateStringsCache();
  });

  it('serves code defaults in both languages', () => {
    expect(t('vi', 'nav.menu')).toBe('Thực đơn');
    expect(t('en', 'nav.menu')).toBe('Menu');
  });

  it('returns the key itself for unknown keys', () => {
    expect(t('vi', 'no.such.key')).toBe('no.such.key');
  });

  it('applies admin overrides immediately after saving', () => {
    expect(t('vi', 'nav.menu')).toBe('Thực đơn');
    saveStringRows([{ key: 'nav.menu', vi: 'Bánh của tiệm', en: '' }]);
    expect(t('vi', 'nav.menu')).toBe('Bánh của tiệm');
    expect(t('en', 'nav.menu')).toBe('Menu');
  });

  it('clearing an override restores the default', () => {
    saveStringRows([{ key: 'nav.menu', vi: 'X', en: 'Y' }]);
    saveStringRows([{ key: 'nav.menu', vi: '', en: '' }]);
    expect(t('vi', 'nav.menu')).toBe('Thực đơn');
    expect(t('en', 'nav.menu')).toBe('Menu');
  });

  it('supports custom keys and falls back to Vietnamese when English is missing', () => {
    saveStringRows([{ key: 'promo.title', vi: 'Khuyến mãi', en: '' }]);
    expect(t('en', 'promo.title')).toBe('Khuyến mãi');
    const row = listStringRows().find((r) => r.key === 'promo.title');
    expect(row).toMatchObject({ vi: 'Khuyến mãi', en: '', enMissing: true });
  });

  it('lists all default keys', () => {
    const rows = listStringRows();
    expect(rows.find((r) => r.key === 'nav.home')).toMatchObject({ vi: 'Trang chủ', en: 'Home', enMissing: false });
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/localize.test.ts tests/ui-strings.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement locales, localize and route helper**

`src/lib/i18n/locales.ts`:
```ts
export const LOCALES = ['vi', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'vi';

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}
```

`src/lib/i18n/localize.ts`:
```ts
import { DEFAULT_LOCALE, type Locale } from './locales';

type Row<F extends string> = { locale: string } & { [K in F]: string | null };

export function localize<F extends string>(rows: Row<F>[], locale: Locale, fields: readonly F[]): Record<F, string> {
  const primary = rows.find((r) => r.locale === locale);
  const fallback = rows.find((r) => r.locale === DEFAULT_LOCALE);
  const out = {} as Record<F, string>;
  for (const f of fields) {
    const v = primary?.[f];
    out[f] = v && v.trim() !== '' ? v : (fallback?.[f] ?? '');
  }
  return out;
}
```

`src/lib/i18n/route.ts`:
```ts
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from './locales';

export async function resolveLocale(params: Promise<{ locale: string }>): Promise<Locale> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return locale;
}
```

- [ ] **Step 4: Implement default strings**

`src/lib/i18n/default-strings.ts`:
```ts
export const DEFAULT_STRINGS: Record<string, { vi: string; en: string }> = {
  'nav.home': { vi: 'Trang chủ', en: 'Home' },
  'nav.menu': { vi: 'Thực đơn', en: 'Menu' },
  'nav.gallery': { vi: 'Hình ảnh', en: 'Gallery' },
  'nav.news': { vi: 'Tin tức', en: 'News' },
  'nav.teabreak': { vi: 'Teabreak', en: 'Teabreak' },
  'nav.wholesale': { vi: 'Bánh bao sỉ', en: 'Wholesale' },
  'nav.about': { vi: 'Giới thiệu', en: 'About us' },
  'nav.contact': { vi: 'Liên hệ', en: 'Contact' },
  'nav.open': { vi: 'Mở menu', en: 'Open menu' },
  'lang.label': { vi: 'Ngôn ngữ', en: 'Language' },
  'common.callNow': { vi: 'Gọi ngay', en: 'Call now' },
  'common.zalo': { vi: 'Nhắn Zalo', en: 'Message on Zalo' },
  'common.facebook': { vi: 'Facebook', en: 'Facebook' },
  'common.tiktok': { vi: 'TikTok', en: 'TikTok' },
  'common.email': { vi: 'Gửi email', en: 'Send email' },
  'common.readMore': { vi: 'Xem thêm', en: 'Read more' },
  'common.contactPrice': { vi: 'Liên hệ', en: 'Contact us' },
  'common.unavailable': { vi: 'Tạm hết', en: 'Sold out' },
  'home.viewMenu': { vi: 'Xem thực đơn', en: 'View the menu' },
  'home.featured': { vi: 'Món nổi bật', en: 'Featured' },
  'home.latestNews': { vi: 'Tin mới', en: 'Latest news' },
  'home.hours': { vi: 'Giờ mở cửa', en: 'Opening hours' },
  'home.aboutTitle': { vi: 'Về tiệm', en: 'About the shop' },
  'home.seasonalCta': { vi: 'Xem ngay', en: 'See more' },
  'menu.title': { vi: 'Thực đơn', en: 'Our menu' },
  'menu.empty': { vi: 'Thực đơn đang được cập nhật.', en: 'The menu is being updated.' },
  'menu.orderHint': { vi: 'Đặt bánh qua điện thoại, Zalo hoặc Facebook.', en: 'Order by phone, Zalo or Facebook.' },
  'gallery.title': { vi: 'Hình ảnh', en: 'Gallery' },
  'gallery.empty': { vi: 'Chưa có hình ảnh.', en: 'No photos yet.' },
  'gallery.close': { vi: 'Đóng', en: 'Close' },
  'news.title': { vi: 'Tin tức', en: 'News' },
  'news.empty': { vi: 'Chưa có bài viết.', en: 'No posts yet.' },
  'news.back': { vi: '← Tất cả tin tức', en: '← All news' },
  'contact.title': { vi: 'Liên hệ', en: 'Contact' },
  'contact.address': { vi: 'Địa chỉ', en: 'Address' },
  'contact.phone': { vi: 'Điện thoại', en: 'Phone' },
  'contact.email': { vi: 'Email', en: 'Email' },
  'contact.map': { vi: 'Xem bản đồ', en: 'View on map' },
  'contact.hours': { vi: 'Giờ mở cửa', en: 'Opening hours' },
  'contact.delivery': { vi: 'Giao hàng', en: 'Delivery' },
  'about.certifications': { vi: 'Chứng nhận', en: 'Certifications' },
  'footer.rights': { vi: 'Bảo lưu mọi quyền.', en: 'All rights reserved.' },
  'notfound.title': { vi: 'Không tìm thấy trang', en: 'Page not found' },
  'notfound.back': { vi: 'Về trang chủ', en: 'Back to home' },
};
```

- [ ] **Step 5: Implement ui-strings**

`src/lib/i18n/ui-strings.ts`:
```ts
import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { uiStrings } from '@/db/schema';
import { DEFAULT_STRINGS } from './default-strings';
import { LOCALES, type Locale } from './locales';

type Overrides = Map<string, Partial<Record<Locale, string>>>;

const cache = new Map<Locale, Record<string, string>>();

export function invalidateStringsCache(): void {
  cache.clear();
}

function loadOverrides(): Overrides {
  const map: Overrides = new Map();
  for (const r of getDb().select().from(uiStrings).all()) {
    if (r.locale !== 'vi' && r.locale !== 'en') continue;
    const entry = map.get(r.key) ?? {};
    entry[r.locale] = r.value;
    map.set(r.key, entry);
  }
  return map;
}

const nonEmpty = (v: string | undefined): string | undefined => (v && v.trim() !== '' ? v : undefined);

export function getStrings(locale: Locale): Record<string, string> {
  const hit = cache.get(locale);
  if (hit) return hit;
  const overrides = loadOverrides();
  const keys = new Set([...Object.keys(DEFAULT_STRINGS), ...overrides.keys()]);
  const out: Record<string, string> = {};
  for (const key of keys) {
    const ov = overrides.get(key);
    const def = DEFAULT_STRINGS[key];
    out[key] = nonEmpty(ov?.[locale]) ?? nonEmpty(def?.[locale]) ?? nonEmpty(ov?.vi) ?? nonEmpty(def?.vi) ?? key;
  }
  cache.set(locale, out);
  return out;
}

export function t(locale: Locale, key: string): string {
  return getStrings(locale)[key] ?? key;
}

export function makeT(locale: Locale): (key: string) => string {
  const strings = getStrings(locale);
  return (key) => strings[key] ?? key;
}

export type StringRow = { key: string; vi: string; en: string; enMissing: boolean };

export function listStringRows(): StringRow[] {
  const overrides = loadOverrides();
  const keys = new Set([...Object.keys(DEFAULT_STRINGS), ...overrides.keys()]);
  return [...keys].sort().map((key) => {
    const ov = overrides.get(key);
    const def = DEFAULT_STRINGS[key];
    const vi = nonEmpty(ov?.vi) ?? nonEmpty(def?.vi) ?? '';
    const en = nonEmpty(ov?.en) ?? nonEmpty(def?.en) ?? '';
    return { key, vi, en, enMissing: en === '' };
  });
}

export function saveStringRows(rows: Array<{ key: string; vi: string; en: string }>): void {
  getDb().transaction((tx) => {
    for (const row of rows) {
      for (const locale of LOCALES) {
        const value = row[locale].trim();
        if (value === '') {
          tx.delete(uiStrings).where(and(eq(uiStrings.key, row.key), eq(uiStrings.locale, locale))).run();
        } else {
          tx.insert(uiStrings)
            .values({ key: row.key, locale, value })
            .onConflictDoUpdate({ target: [uiStrings.key, uiStrings.locale], set: { value } })
            .run();
        }
      }
    }
  });
  invalidateStringsCache();
}
```

- [ ] **Step 6: Run tests**

Run: `npx vitest run tests/localize.test.ts tests/ui-strings.test.ts`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add -- .
git commit -m "feat: add locale fallback and editable UI strings" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 4: Admin authentication

**Files:**
- Create: `src/lib/auth/password.ts`, `session.ts`, `rate-limit.ts`, `users.ts`, `login.ts`, `guard.ts`
- Test: `tests/auth.test.ts`, `tests/auth-guard.test.ts`

**Interfaces:**
- Consumes: `getDb`, `adminUsers`, `sessions`, `getConfig().sessionDays`.
- Produces:
  - `hashPassword(pw): Promise<string>`, `verifyPassword(pw, hash): Promise<boolean>`
  - `SESSION_COOKIE = 'kn_admin'`, `createSession(userId, now?): {token: string; expiresAt: number}`, `validateSession(token: string | undefined, now?): {userId: number; email: string} | null`, `deleteSession(token: string): void`
  - `createRateLimiter({max, windowMs, now?}) => {attempt(key): boolean; reset(key): void}`
  - `findAdminByEmail(email)`, `ensureAdmin(email, password): Promise<{created: boolean}>` (password min 10 chars)
  - `attemptLogin({email, password, ip}): Promise<{ok: true; token: string; expiresAt: number} | {ok: false; reason: 'invalid' | 'limited'}>`, `resetLoginLimiters(): void`
  - `getAdmin(): Promise<{userId; email} | null>`, `requireAdmin(): Promise<{userId; email}>` (redirects to `/admin/login`)

- [ ] **Step 1: Write failing tests**

`tests/auth.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { createSession, validateSession, deleteSession } from '@/lib/auth/session';
import { createRateLimiter } from '@/lib/auth/rate-limit';
import { ensureAdmin, findAdminByEmail } from '@/lib/auth/users';
import { attemptLogin, resetLoginLimiters } from '@/lib/auth/login';

describe('password', () => {
  it('hashes and verifies', async () => {
    const h = await hashPassword('correct horse battery');
    expect(h).not.toContain('correct horse');
    expect(await verifyPassword('correct horse battery', h)).toBe(true);
    expect(await verifyPassword('wrong', h)).toBe(false);
  });
});

describe('rate limiter', () => {
  it('blocks after max attempts inside the window and recovers after it', () => {
    let now = 0;
    const rl = createRateLimiter({ max: 2, windowMs: 1000, now: () => now });
    expect(rl.attempt('k')).toBe(true);
    expect(rl.attempt('k')).toBe(true);
    expect(rl.attempt('k')).toBe(false);
    now = 1001;
    expect(rl.attempt('k')).toBe(true);
  });

  it('reset clears the counter', () => {
    const rl = createRateLimiter({ max: 1, windowMs: 1000 });
    rl.attempt('k');
    rl.reset('k');
    expect(rl.attempt('k')).toBe(true);
  });
});

describe('sessions and login', () => {
  beforeEach(async () => {
    resetDbForTests();
    resetLoginLimiters();
    await ensureAdmin('Owner@Example.com', 'a-long-password-1');
  });

  it('rejects short admin passwords', async () => {
    await expect(ensureAdmin('x@example.com', 'short')).rejects.toThrow();
  });

  it('stores emails lower-cased and updates the password on re-run', async () => {
    expect(findAdminByEmail('owner@example.com')).toBeTruthy();
    const again = await ensureAdmin('owner@example.com', 'another-long-pass-2');
    expect(again.created).toBe(false);
    const ok = await attemptLogin({ email: 'owner@example.com', password: 'another-long-pass-2', ip: '1.1.1.1' });
    expect(ok.ok).toBe(true);
  });

  it('creates, validates, expires and deletes sessions', () => {
    const user = findAdminByEmail('owner@example.com')!;
    const { token, expiresAt } = createSession(user.id, 1000);
    expect(validateSession(token, 1001)).toEqual({ userId: user.id, email: 'owner@example.com' });
    expect(validateSession(token, expiresAt + 1)).toBeNull();
    const second = createSession(user.id).token;
    deleteSession(second);
    expect(validateSession(second)).toBeNull();
    expect(validateSession(undefined)).toBeNull();
    expect(validateSession('not-a-token')).toBeNull();
  });

  it('logs in with correct credentials', async () => {
    const r = await attemptLogin({ email: ' OWNER@example.com ', password: 'a-long-password-1', ip: '2.2.2.2' });
    expect(r.ok).toBe(true);
  });

  it('gives the same failure for unknown email and wrong password', async () => {
    const a = await attemptLogin({ email: 'nobody@example.com', password: 'x', ip: '3.3.3.3' });
    const b = await attemptLogin({ email: 'owner@example.com', password: 'x', ip: '3.3.3.3' });
    expect(a).toEqual({ ok: false, reason: 'invalid' });
    expect(b).toEqual({ ok: false, reason: 'invalid' });
  });

  it('locks out after 5 bad attempts even if the next password is correct', async () => {
    for (let i = 0; i < 5; i++) {
      await attemptLogin({ email: 'owner@example.com', password: 'bad', ip: '4.4.4.4' });
    }
    const r = await attemptLogin({ email: 'owner@example.com', password: 'a-long-password-1', ip: '4.4.4.4' });
    expect(r).toEqual({ ok: false, reason: 'limited' });
  });

  it('a successful login resets the per-account counter', async () => {
    for (let i = 0; i < 4; i++) {
      await attemptLogin({ email: 'owner@example.com', password: 'bad', ip: '5.5.5.5' });
    }
    expect((await attemptLogin({ email: 'owner@example.com', password: 'a-long-password-1', ip: '5.5.5.5' })).ok).toBe(true);
    expect((await attemptLogin({ email: 'owner@example.com', password: 'bad', ip: '5.5.5.5' })).ok).toBe(false);
  });
});
```

`tests/auth-guard.test.ts`:
```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ensureAdmin, findAdminByEmail } from '@/lib/auth/users';
import { createSession, SESSION_COOKIE } from '@/lib/auth/session';

let cookieValue: string | undefined;

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === SESSION_COOKIE && cookieValue ? { name, value: cookieValue } : undefined),
  }),
}));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

import { requireAdmin, getAdmin } from '@/lib/auth/guard';

describe('requireAdmin', () => {
  beforeEach(async () => {
    resetDbForTests();
    cookieValue = undefined;
    await ensureAdmin('owner@example.com', 'a-long-password-1');
  });

  it('redirects to the login page without a session cookie', async () => {
    await expect(requireAdmin()).rejects.toThrow('NEXT_REDIRECT:/admin/login');
    expect(await getAdmin()).toBeNull();
  });

  it('redirects with an invalid cookie', async () => {
    cookieValue = 'garbage';
    await expect(requireAdmin()).rejects.toThrow('NEXT_REDIRECT:/admin/login');
  });

  it('returns the admin with a valid session', async () => {
    const user = findAdminByEmail('owner@example.com')!;
    cookieValue = createSession(user.id).token;
    await expect(requireAdmin()).resolves.toEqual({ userId: user.id, email: 'owner@example.com' });
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/auth.test.ts tests/auth-guard.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement password, rate-limit, session**

`src/lib/auth/password.ts`:
```ts
import bcrypt from 'bcryptjs';

export const hashPassword = (password: string): Promise<string> => bcrypt.hash(password, 12);
export const verifyPassword = (password: string, hash: string): Promise<boolean> => bcrypt.compare(password, hash);
```

`src/lib/auth/rate-limit.ts`:
```ts
export function createRateLimiter(opts: { max: number; windowMs: number; now?: () => number }) {
  const now = opts.now ?? (() => Date.now());
  const hits = new Map<string, number[]>();
  return {
    /** Records an attempt. Returns false when the key is over the limit. */
    attempt(key: string): boolean {
      const t = now();
      const recent = (hits.get(key) ?? []).filter((x) => t - x < opts.windowMs);
      if (recent.length >= opts.max) {
        hits.set(key, recent);
        return false;
      }
      recent.push(t);
      hits.set(key, recent);
      return true;
    },
    reset(key: string): void {
      hits.delete(key);
    },
  };
}
```

`src/lib/auth/session.ts`:
```ts
import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { adminUsers, sessions } from '@/db/schema';
import { getConfig } from '@/lib/config';

export const SESSION_COOKIE = 'kn_admin';

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export function createSession(userId: number, now = Date.now()): { token: string; expiresAt: number } {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = now + getConfig().sessionDays * 24 * 60 * 60 * 1000;
  getDb().insert(sessions).values({ id: hashToken(token), userId, expiresAt }).run();
  return { token, expiresAt };
}

export function validateSession(token: string | undefined, now = Date.now()): { userId: number; email: string } | null {
  if (!token) return null;
  const db = getDb();
  const id = hashToken(token);
  const row = db
    .select({ userId: sessions.userId, email: adminUsers.email, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(adminUsers, eq(adminUsers.id, sessions.userId))
    .where(eq(sessions.id, id))
    .get();
  if (!row) return null;
  if (row.expiresAt <= now) {
    db.delete(sessions).where(eq(sessions.id, id)).run();
    return null;
  }
  return { userId: row.userId, email: row.email };
}

export function deleteSession(token: string): void {
  getDb().delete(sessions).where(eq(sessions.id, hashToken(token))).run();
}
```

- [ ] **Step 4: Implement users, login, guard**

`src/lib/auth/users.ts`:
```ts
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { adminUsers } from '@/db/schema';
import { hashPassword } from './password';

export function findAdminByEmail(email: string) {
  return getDb().select().from(adminUsers).where(eq(adminUsers.email, email.trim().toLowerCase())).get();
}

export async function ensureAdmin(email: string, password: string): Promise<{ created: boolean }> {
  if (password.length < 10) throw new Error('ADMIN_PASSWORD must be at least 10 characters.');
  const normalized = email.trim().toLowerCase();
  const passwordHash = await hashPassword(password);
  const db = getDb();
  const existing = findAdminByEmail(normalized);
  if (existing) {
    db.update(adminUsers).set({ passwordHash }).where(eq(adminUsers.id, existing.id)).run();
    return { created: false };
  }
  db.insert(adminUsers).values({ email: normalized, passwordHash }).run();
  return { created: true };
}
```

`src/lib/auth/login.ts`:
```ts
import { createRateLimiter } from './rate-limit';
import { hashPassword, verifyPassword } from './password';
import { createSession } from './session';
import { findAdminByEmail } from './users';

const WINDOW = 15 * 60 * 1000;
let perAccount = createRateLimiter({ max: 5, windowMs: WINDOW });
let perIp = createRateLimiter({ max: 30, windowMs: WINDOW });
let dummyHash: string | undefined;

export type LoginResult =
  | { ok: true; token: string; expiresAt: number }
  | { ok: false; reason: 'invalid' | 'limited' };

export function resetLoginLimiters(): void {
  perAccount = createRateLimiter({ max: 5, windowMs: WINDOW });
  perIp = createRateLimiter({ max: 30, windowMs: WINDOW });
}

export async function attemptLogin(input: { email: string; password: string; ip: string }): Promise<LoginResult> {
  const email = input.email.trim().toLowerCase();
  const accountKey = `${input.ip}|${email}`;
  if (!perIp.attempt(input.ip) || !perAccount.attempt(accountKey)) return { ok: false, reason: 'limited' };

  const user = findAdminByEmail(email);
  dummyHash ??= await hashPassword('dummy-password-for-timing');
  const valid = await verifyPassword(input.password, user?.passwordHash ?? dummyHash);
  if (!user || !valid) return { ok: false, reason: 'invalid' };

  perAccount.reset(accountKey);
  return { ok: true, ...createSession(user.id) };
}
```

`src/lib/auth/guard.ts`:
```ts
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE, validateSession } from './session';

export async function getAdmin() {
  const store = await cookies();
  return validateSession(store.get(SESSION_COOKIE)?.value);
}

export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect('/admin/login');
  return admin;
}
```

- [ ] **Step 5: Run tests**

Run: `npx vitest run tests/auth.test.ts tests/auth-guard.test.ts`
Expected: all pass. (bcrypt at cost 12 makes this take a few seconds; that is expected.)

- [ ] **Step 6: Commit**

```bash
git add -- .
git commit -m "feat: add admin auth (sessions, rate-limited login, guard)" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 5: Image upload validation, processing and serving

**Files:**
- Create: `src/lib/uploads/validate.ts`, `path.ts`, `process.ts`, `src/app/uploads/[...path]/route.ts`
- Test: `tests/uploads.test.ts`

**Interfaces:**
- Consumes: `getConfig()`.
- Produces:
  - `class UploadError extends Error`, `detectImageType(buf: Uint8Array): 'jpeg'|'png'|'webp'|'gif'|null`, `assertValidImage(buf: Uint8Array, maxBytes?): void`
  - `isUploadPath(rel: string): boolean`, `resolveUploadPath(rel: string, root?: string): string | null`, `imageUrl(rel: string | null | undefined): string | null`
  - `saveImage(input: Uint8Array, opts?: {uploadsDir?: string; now?: Date}): Promise<string>` (returns `yyyy/mm/hash.webp`), `deleteImage(rel: string | null | undefined, uploadsDir?: string): Promise<void>`
  - `GET /uploads/<yyyy>/<mm>/<hash>.webp`

- [ ] **Step 1: Write failing tests**

`tests/uploads.test.ts`:
```ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { UploadError, assertValidImage, detectImageType } from '@/lib/uploads/validate';
import { isUploadPath, resolveUploadPath, imageUrl } from '@/lib/uploads/path';
import { saveImage, deleteImage } from '@/lib/uploads/process';
import { GET } from '@/app/uploads/[...path]/route';

let dir: string;
let png: Buffer;

beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kn-up-'));
  process.env.UPLOADS_DIR = dir;
  png = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#c68b4b' } }).png().toBuffer();
});
afterAll(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

describe('validation', () => {
  it('detects real image types by magic bytes', async () => {
    expect(detectImageType(png)).toBe('png');
    const jpg = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } }).jpeg().toBuffer();
    expect(detectImageType(jpg)).toBe('jpeg');
    const webp = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } }).webp().toBuffer();
    expect(detectImageType(webp)).toBe('webp');
    expect(detectImageType(Buffer.from('GIF89a....'))).toBe('gif');
  });

  it('rejects SVG/HTML pretending to be an image, empty and oversize files', () => {
    expect(() => assertValidImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toThrow(UploadError);
    expect(() => assertValidImage(Buffer.from('<html><script>alert(1)</script></html>'))).toThrow(UploadError);
    expect(() => assertValidImage(Buffer.alloc(0))).toThrow(UploadError);
    expect(() => assertValidImage(Buffer.concat([png, Buffer.alloc(11 * 1024 * 1024)]))).toThrow(/10 MB/);
  });
});

describe('saveImage', () => {
  it('stores a resized WebP at yyyy/mm/hash.webp and returns the relative path', async () => {
    const big = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#4a2f22' } }).png().toBuffer();
    const rel = await saveImage(big, { now: new Date(Date.UTC(2026, 8, 24)) });
    expect(rel).toMatch(/^2026\/09\/[a-f0-9]{16}\.webp$/);
    const meta = await sharp(path.join(dir, rel)).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(1600);
    expect(isUploadPath(rel)).toBe(true);
    expect(imageUrl(rel)).toBe(`/uploads/${rel}`);
  });

  it('writes nothing when validation fails', async () => {
    const before = await fs.readdir(dir);
    await expect(saveImage(Buffer.from('<svg/>'))).rejects.toThrow(UploadError);
    expect(await fs.readdir(dir)).toEqual(before);
  });

  it('deleteImage removes the file and ignores unsafe or missing paths', async () => {
    const rel = await saveImage(png);
    await deleteImage(rel);
    await expect(fs.stat(path.join(dir, rel))).rejects.toThrow();
    await expect(deleteImage('../../etc/passwd')).resolves.toBeUndefined();
    await expect(deleteImage(null)).resolves.toBeUndefined();
  });
});

describe('path safety and serving', () => {
  it('only accepts the exact generated path shape', () => {
    expect(isUploadPath('2026/09/0123456789abcdef.webp')).toBe(true);
    for (const bad of ['../x.webp', '2026/09/../../data/app.db', '2026/09/abc.webp', '2026/09/0123456789abcdef.png', '/etc/passwd', '']) {
      expect(isUploadPath(bad)).toBe(false);
      expect(resolveUploadPath(bad, dir)).toBeNull();
    }
  });

  it('serves a saved image with immutable caching', async () => {
    const rel = await saveImage(png);
    const res = await GET(new Request('http://x/uploads/' + rel), { params: Promise.resolve({ path: rel.split('/') }) });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/webp');
    expect(res.headers.get('cache-control')).toContain('immutable');
  });

  it('returns 404 for traversal attempts and missing files', async () => {
    const attempts = [
      ['..', '..', 'data', 'app.db'],
      ['..%2F..%2Fdata%2Fapp.db'],
      ['2026', '09', '..%2F..%2Fapp.db'],
      ['2026', '09', '0123456789abcdef.webp'],
    ];
    for (const parts of attempts) {
      const res = await GET(new Request('http://x/uploads/' + parts.join('/')), { params: Promise.resolve({ path: parts }) });
      expect(res.status).toBe(404);
    }
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run tests/uploads.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement validation and path helpers**

`src/lib/uploads/validate.ts`:
```ts
import { getConfig } from '@/lib/config';

export class UploadError extends Error {}

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.slice(from, to));

export function detectImageType(b: Uint8Array): 'jpeg' | 'png' | 'webp' | 'gif' | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 8 && b[0] === 0x89 && ascii(b, 1, 4) === 'PNG') return 'png';
  if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return 'webp';
  if (b.length >= 6 && (ascii(b, 0, 6) === 'GIF87a' || ascii(b, 0, 6) === 'GIF89a')) return 'gif';
  return null;
}

export function assertValidImage(buf: Uint8Array, maxBytes = getConfig().maxUploadBytes): void {
  if (buf.length === 0) throw new UploadError('Tệp trống.');
  if (buf.length > maxBytes) throw new UploadError('Ảnh vượt quá 10 MB.');
  if (!detectImageType(buf)) throw new UploadError('Chỉ chấp nhận ảnh JPG, PNG, WebP hoặc GIF.');
}
```

`src/lib/uploads/path.ts`:
```ts
import path from 'node:path';
import { getConfig } from '@/lib/config';

const SHAPE = /^\d{4}\/\d{2}\/[a-f0-9]{16}\.webp$/;

export const isUploadPath = (rel: string): boolean => SHAPE.test(rel);

export function resolveUploadPath(rel: string, root = getConfig().uploadsDir): string | null {
  if (!isUploadPath(rel)) return null;
  const base = path.resolve(root);
  const abs = path.resolve(base, rel);
  return abs.startsWith(base + path.sep) ? abs : null;
}

export const imageUrl = (rel: string | null | undefined): string | null => (rel ? `/uploads/${rel}` : null);
```

- [ ] **Step 4: Implement processing and the serving route**

`src/lib/uploads/process.ts`:
```ts
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { getConfig } from '@/lib/config';
import { resolveUploadPath } from './path';
import { assertValidImage } from './validate';

export async function saveImage(input: Uint8Array, opts: { uploadsDir?: string; now?: Date } = {}): Promise<string> {
  assertValidImage(input);
  const out = await sharp(input).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  const hash = crypto.createHash('sha1').update(out).digest('hex').slice(0, 16);
  const now = opts.now ?? new Date();
  const rel = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${hash}.webp`;
  const abs = path.join(opts.uploadsDir ?? getConfig().uploadsDir, rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, out);
  return rel;
}

export async function deleteImage(rel: string | null | undefined, uploadsDir?: string): Promise<void> {
  if (!rel) return;
  const abs = resolveUploadPath(rel, uploadsDir);
  if (abs) await fs.rm(abs, { force: true });
}
```

`src/app/uploads/[...path]/route.ts`:
```ts
import fs from 'node:fs/promises';
import { resolveUploadPath } from '@/lib/uploads/path';

export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await ctx.params;
  const abs = resolveUploadPath(parts.join('/'));
  if (!abs) return new Response('Not found', { status: 404 });
  try {
    const data = await fs.readFile(abs);
    return new Response(new Uint8Array(data), {
      headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
```

- [ ] **Step 5: Run tests**

Run: `npx vitest run tests/uploads.test.ts`
Expected: all pass. (The oversize test allocates ~11 MB; that is fine.)

- [ ] **Step 6: Commit**

```bash
git add -- .
git commit -m "feat: add validated image upload, WebP processing and safe serving" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 6: Text utilities and content services for categories and menu

**Files:**
- Create: `src/lib/slug.ts`, `src/lib/markdown.ts`, `src/lib/content/translations.ts`, `src/lib/content/categories.ts`, `src/lib/content/menu.ts`
- Test: `tests/slug.test.ts`, `tests/markdown.test.ts`, `tests/categories.test.ts`, `tests/menu.test.ts`

**Interfaces:**
- Consumes: `getDb`, schema tables, `localize`, `Locale`/`LOCALES`, `isUploadPath`.
- Produces:
  - `foldText(s): string` (lower-case, no diacritics), `slugify(s): string` (ASCII, never empty), `uniqueSlug(base: string, taken: (s: string) => boolean): string`
  - `renderMarkdown(src: string): string` (sanitized HTML)
  - `class ValidationError extends Error`; `type TranslationInput<F extends string> = Record<Locale, Record<F, string>>`; `type TranslationRow<F> = {locale: Locale} & Record<F, string>`; `normalizeTranslations(input, fields, required, label): TranslationRow<F>[]` (vi required fields must be non-empty; en kept only if any field non-empty); `toTranslationInput(rows, fields): TranslationInput<F>`
  - Categories: `type CategoryInput = {id?: number; slug?: string; parentId: number | null; isSeasonal: boolean; isActive: boolean; name: TranslationInput<'name'>}`, `type LocalizedCategory = {id; parentId: number|null; slug; name; isSeasonal; isActive; children: LocalizedCategory[]}`, `saveCategory(input): number`, `listCategoryTree(locale, {includeInactive?}): LocalizedCategory[]`, `flattenCategoryTree(tree): Array<{id: number; label: string}>`, `getCategoryForEdit(id)`, `findCategoryIdBySlug(slug): number | undefined`, `deleteCategory(id): void`, `reorderCategories(ids: number[]): void`
  - Menu: `type MenuItemInput = {id?: number; categoryId: number; price: number; image: string | null; isAvailable: boolean; isFeatured: boolean; text: TranslationInput<'name'|'description'>}`, `type LocalizedMenuItem = {id; categoryId; price; image: string|null; isAvailable; isFeatured; name; description}`, `type MenuSection = {categoryId; slug; title; isSeasonal; items: LocalizedMenuItem[]}`, `saveMenuItem(input): number`, `listMenuItems(locale, {categoryId?, featuredOnly?, includeUnavailable?, limit?}): LocalizedMenuItem[]`, `getMenuSections(locale): MenuSection[]`, `listMenuItemsAdmin({q?, categoryId?}): Array<LocalizedMenuItem & {categoryName: string}>`, `getMenuItemForEdit(id)`, `deleteMenuItem(id): string | null` (returns the image path to delete), `reorderMenuItems(ids)`, `findMenuItemByName(categoryId, viName): number | undefined`

- [ ] **Step 1: Write failing tests for slug and markdown**

`tests/slug.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { foldText, slugify, uniqueSlug } from '@/lib/slug';

describe('slugify', () => {
  it('removes Vietnamese diacritics and maps Đ/đ', () => {
    expect(slugify('Bánh Mì Cốm Dừa')).toBe('banh-mi-com-dua');
    expect(slugify('Đường Đen & Sữa Đặc')).toBe('duong-den-sua-dac');
    expect(slugify('Tiramisu Premium!')).toBe('tiramisu-premium');
  });

  it('never returns an empty slug', () => {
    expect(slugify('***')).toBe('muc');
    expect(slugify('')).toBe('muc');
  });

  it('caps the length without leaving a trailing dash', () => {
    const s = slugify('a'.repeat(79) + ' b' + 'c'.repeat(50));
    expect(s.length).toBeLessThanOrEqual(80);
    expect(s.endsWith('-')).toBe(false);
  });

  it('uniqueSlug appends a counter until free', () => {
    const taken = new Set(['banh-kem', 'banh-kem-2']);
    expect(uniqueSlug('Bánh Kem', (s) => taken.has(s))).toBe('banh-kem-3');
    expect(uniqueSlug('Tart', (s) => taken.has(s))).toBe('tart');
  });

  it('foldText keeps spaces but drops accents and case', () => {
    expect(foldText('  Bánh Ngọt ')).toBe('banh ngot');
  });
});
```

`tests/markdown.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { renderMarkdown } from '@/lib/markdown';

describe('renderMarkdown', () => {
  it('renders basic formatting', () => {
    const html = renderMarkdown('## Tiêu đề\n\n**đậm** và *nghiêng*\n\n- một\n- hai');
    expect(html).toContain('<h2>Tiêu đề</h2>');
    expect(html).toContain('<strong>đậm</strong>');
    expect(html).toContain('<li>hai</li>');
  });

  it('strips script tags and inline handlers', () => {
    const html = renderMarkdown('hi <script>alert(1)</script> <img src="/uploads/x.webp" onerror="alert(2)">');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).toContain('<img src="/uploads/x.webp"');
  });

  it('drops javascript: links but keeps http and tel links', () => {
    expect(renderMarkdown('[x](javascript:alert(1))')).not.toContain('javascript:');
    expect(renderMarkdown('[x](https://example.com)')).toContain('href="https://example.com"');
    expect(renderMarkdown('[x](tel:0344777818)')).toContain('href="tel:0344777818"');
  });

  it('adds rel="noopener noreferrer" to links', () => {
    expect(renderMarkdown('[x](https://example.com)')).toContain('rel="noopener noreferrer"');
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run tests/slug.test.ts tests/markdown.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement slug and markdown**

`src/lib/slug.ts`:
```ts
export function foldText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

export function slugify(input: string): string {
  const slug = foldText(input)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '');
  return slug || 'muc';
}

export function uniqueSlug(base: string, taken: (slug: string) => boolean): string {
  const root = slugify(base);
  if (!taken(root)) return root;
  for (let i = 2; ; i++) {
    const candidate = `${root}-${i}`;
    if (!taken(candidate)) return candidate;
  }
}
```

`src/lib/markdown.ts`:
```ts
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

export function renderMarkdown(source: string): string {
  const html = marked.parse(source, { async: false, gfm: true, breaks: true }) as string;
  return sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'blockquote', 'a', 'img', 'hr', 'code', 'pre'],
    allowedAttributes: { a: ['href', 'title'], img: ['src', 'alt', 'title'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['http', 'https'] },
    transformTags: { a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }) },
  });
}
```

- [ ] **Step 4: Run and commit**

Run: `npx vitest run tests/slug.test.ts tests/markdown.test.ts` → all pass.
```bash
git add -- .
git commit -m "feat: add slugify and sanitized markdown rendering" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

- [ ] **Step 5: Write failing tests for translation helpers, categories and menu**

`tests/categories.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import {
  saveCategory, listCategoryTree, flattenCategoryTree, getCategoryForEdit,
  findCategoryIdBySlug, deleteCategory, reorderCategories,
} from '@/lib/content/categories';
import { saveMenuItem } from '@/lib/content/menu';

const name = (vi: string, en = '') => ({ vi: { name: vi }, en: { name: en } });

describe('categories', () => {
  beforeEach(() => {
    resetDbForTests();
  });

  it('creates a category with a slug from the Vietnamese name; English is optional', () => {
    const id = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('Bánh Kem') });
    expect(findCategoryIdBySlug('banh-kem')).toBe(id);
    const edit = getCategoryForEdit(id)!;
    expect(edit.name).toEqual({ vi: { name: 'Bánh Kem' }, en: { name: '' } });
  });

  it('requires a Vietnamese name', () => {
    expect(() => saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('  ', 'Cakes') })).toThrow(ValidationError);
  });

  it('gives duplicate names unique slugs', () => {
    saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('Tart') });
    saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('Tart') });
    expect(findCategoryIdBySlug('tart-2')).toBeDefined();
  });

  it('builds a localized tree with English fallback, hiding inactive by default', () => {
    const cake = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('Bánh kem', 'Cakes') });
    saveCategory({ parentId: cake, isSeasonal: false, isActive: true, name: name('Bento') });
    saveCategory({ parentId: null, isSeasonal: false, isActive: false, name: name('Ẩn') });
    const en = listCategoryTree('en');
    expect(en).toHaveLength(1);
    expect(en[0].name).toBe('Cakes');
    expect(en[0].children[0].name).toBe('Bento');
    expect(listCategoryTree('vi', { includeInactive: true })).toHaveLength(2);
    expect(flattenCategoryTree(listCategoryTree('vi'))).toEqual([
      { id: cake, label: 'Bánh kem' },
      { id: en[0].children[0].id, label: 'Bánh kem › Bento' },
    ]);
  });

  it('refuses more than two levels and self-parenting', () => {
    const a = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('A') });
    const b = saveCategory({ parentId: a, isSeasonal: false, isActive: true, name: name('B') });
    expect(() => saveCategory({ parentId: b, isSeasonal: false, isActive: true, name: name('C') })).toThrow(ValidationError);
    expect(() => saveCategory({ id: a, parentId: a, isSeasonal: false, isActive: true, name: name('A') })).toThrow(ValidationError);
  });

  it('refuses to delete a category that has items or children', () => {
    const a = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('A') });
    saveCategory({ parentId: a, isSeasonal: false, isActive: true, name: name('B') });
    expect(() => deleteCategory(a)).toThrow(ValidationError);
    const c = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('C') });
    saveMenuItem({ categoryId: c, price: 1000, image: null, isAvailable: true, isFeatured: false, text: { vi: { name: 'X', description: '' }, en: { name: '', description: '' } } });
    expect(() => deleteCategory(c)).toThrow(ValidationError);
    const d = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('D') });
    deleteCategory(d);
    expect(getCategoryForEdit(d)).toBeUndefined();
  });

  it('reorders siblings', () => {
    const a = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('A') });
    const b = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('B') });
    reorderCategories([b, a]);
    expect(listCategoryTree('vi').map((c) => c.id)).toEqual([b, a]);
  });

  it('updates in place and keeps the slug', () => {
    const a = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('Cũ') });
    saveCategory({ id: a, parentId: null, isSeasonal: true, isActive: true, name: name('Mới', 'New') });
    const edit = getCategoryForEdit(a)!;
    expect(edit.slug).toBe('cu');
    expect(edit.isSeasonal).toBe(true);
    expect(edit.name.en.name).toBe('New');
  });
});
```

`tests/menu.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { saveCategory } from '@/lib/content/categories';
import {
  saveMenuItem, listMenuItems, getMenuSections, listMenuItemsAdmin, getMenuItemForEdit,
  deleteMenuItem, reorderMenuItems, findMenuItemByName, type MenuItemInput,
} from '@/lib/content/menu';

let catA: number;
let catB: number;

const item = (over: Partial<MenuItemInput> & { vi: string; en?: string; desc?: string; enDesc?: string }): MenuItemInput => ({
  categoryId: catA,
  price: 10000,
  image: null,
  isAvailable: true,
  isFeatured: false,
  text: { vi: { name: over.vi, description: over.desc ?? '' }, en: { name: over.en ?? '', description: over.enDesc ?? '' } },
  ...over,
});

beforeEach(() => {
  resetDbForTests();
  catA = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh kem' }, en: { name: 'Cakes' } } });
  catB = saveCategory({ parentId: catA, isSeasonal: false, isActive: true, name: { vi: { name: 'Bento' }, en: { name: '' } } });
});

describe('menu items', () => {
  it('saves and localizes with per-field fallback, including whitespace-only English', () => {
    saveMenuItem(item({ vi: 'Tiramisu', en: '   ', desc: 'Mô tả', enDesc: 'Desc' }));
    const [en] = listMenuItems('en');
    expect(en).toMatchObject({ name: 'Tiramisu', description: 'Desc' });
    const [vi] = listMenuItems('vi');
    expect(vi.description).toBe('Mô tả');
  });

  it('validates price, category, image path and Vietnamese name', () => {
    expect(() => saveMenuItem(item({ vi: 'X', price: -1 }))).toThrow(ValidationError);
    expect(() => saveMenuItem(item({ vi: 'X', price: 1.5 }))).toThrow(ValidationError);
    expect(() => saveMenuItem(item({ vi: 'X', categoryId: 9999 }))).toThrow(ValidationError);
    expect(() => saveMenuItem(item({ vi: 'X', image: '../../etc/passwd' }))).toThrow(ValidationError);
    expect(() => saveMenuItem(item({ vi: ' ' }))).toThrow(ValidationError);
    expect(() => saveMenuItem(item({ vi: 'Free', price: 0 }))).not.toThrow();
  });

  it('filters featured and hides unavailable items by default', () => {
    saveMenuItem(item({ vi: 'A', isFeatured: true }));
    saveMenuItem(item({ vi: 'B', isFeatured: true, isAvailable: false }));
    saveMenuItem(item({ vi: 'C' }));
    expect(listMenuItems('vi', { featuredOnly: true }).map((i) => i.name)).toEqual(['A']);
    expect(listMenuItems('vi', { includeUnavailable: true }).map((i) => i.name)).toEqual(['A', 'B', 'C']);
    expect(listMenuItems('vi', { limit: 1 })).toHaveLength(1);
  });

  it('groups items into sections titled with the category path, skipping empty categories', () => {
    saveMenuItem(item({ vi: 'Tiramisu', categoryId: catA }));
    saveMenuItem(item({ vi: 'Bento hoa', categoryId: catB }));
    const sections = getMenuSections('en');
    expect(sections.map((s) => s.title)).toEqual(['Cakes', 'Cakes › Bento']);
    expect(sections[1].items[0].name).toBe('Bento hoa');
    saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Rỗng' }, en: { name: '' } } });
    expect(getMenuSections('vi')).toHaveLength(2);
  });

  it('marks unavailable items in sections instead of dropping them', () => {
    saveMenuItem(item({ vi: 'Hết hàng', isAvailable: false }));
    expect(getMenuSections('vi')[0].items[0].isAvailable).toBe(false);
  });

  it('admin search ignores accents and case and can filter by category', () => {
    saveMenuItem(item({ vi: 'Bánh Mì Cốm' }));
    saveMenuItem(item({ vi: 'Tart', categoryId: catB }));
    expect(listMenuItemsAdmin({ q: 'BANH mi' }).map((i) => i.name)).toEqual(['Bánh Mì Cốm']);
    expect(listMenuItemsAdmin({ categoryId: catB }).map((i) => i.name)).toEqual(['Tart']);
    expect(listMenuItemsAdmin()[0].categoryName).toBe('Bánh kem');
  });

  it('updates, reorders, finds by name and deletes returning the image path', () => {
    const a = saveMenuItem(item({ vi: 'A', image: '2026/09/0123456789abcdef.webp' }));
    const b = saveMenuItem(item({ vi: 'B' }));
    saveMenuItem(item({ id: a, vi: 'A2', price: 5 }));
    expect(getMenuItemForEdit(a)!.text.vi.name).toBe('A2');
    reorderMenuItems([b, a]);
    expect(listMenuItems('vi').map((i) => i.id)).toEqual([b, a]);
    expect(findMenuItemByName(catA, 'A2')).toBe(a);
    expect(findMenuItemByName(catA, 'nope')).toBeUndefined();
    expect(deleteMenuItem(a)).toBe('2026/09/0123456789abcdef.webp');
    expect(getMenuItemForEdit(a)).toBeUndefined();
  });
});
```

- [ ] **Step 6: Run to verify failure**

Run: `npx vitest run tests/categories.test.ts tests/menu.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 7: Implement translation helpers**

`src/lib/content/translations.ts`:
```ts
import { LOCALES, type Locale } from '@/lib/i18n/locales';

export class ValidationError extends Error {}

export type TranslationInput<F extends string> = Record<Locale, Record<F, string>>;
export type TranslationRow<F extends string> = { locale: Locale } & Record<F, string>;

export function normalizeTranslations<F extends string>(
  input: TranslationInput<F>,
  fields: readonly F[],
  required: readonly F[],
  label: string,
): TranslationRow<F>[] {
  const rows: TranslationRow<F>[] = [];
  for (const locale of LOCALES) {
    const src = (input[locale] ?? {}) as Partial<Record<F, string>>;
    const clean = Object.fromEntries(fields.map((f) => [f, (src[f] ?? '').trim()])) as Record<F, string>;
    if (locale === 'vi') {
      for (const f of required) {
        if (!clean[f]) throw new ValidationError(`${label}: vui lòng nhập "${f}" bằng tiếng Việt.`);
      }
      rows.push({ locale, ...clean });
    } else if (fields.some((f) => clean[f])) {
      rows.push({ locale, ...clean });
    }
  }
  return rows;
}

export function toTranslationInput<F extends string>(
  rows: Array<{ locale: string } & Record<F, string | null>>,
  fields: readonly F[],
): TranslationInput<F> {
  const out = {} as TranslationInput<F>;
  for (const locale of LOCALES) {
    const row = rows.find((r) => r.locale === locale);
    out[locale] = Object.fromEntries(fields.map((f) => [f, row?.[f] ?? ''])) as Record<F, string>;
  }
  return out;
}
```

- [ ] **Step 8: Implement categories**

`src/lib/content/categories.ts`:
```ts
import { asc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { categories, categoryTranslations, menuItems } from '@/db/schema';
import { localize } from '@/lib/i18n/localize';
import type { Locale } from '@/lib/i18n/locales';
import { uniqueSlug } from '@/lib/slug';
import { normalizeTranslations, toTranslationInput, ValidationError, type TranslationInput } from './translations';

const FIELDS = ['name'] as const;

export type CategoryInput = {
  id?: number;
  slug?: string;
  parentId: number | null;
  isSeasonal: boolean;
  isActive: boolean;
  name: TranslationInput<'name'>;
};

export type LocalizedCategory = {
  id: number;
  parentId: number | null;
  slug: string;
  name: string;
  isSeasonal: boolean;
  isActive: boolean;
  children: LocalizedCategory[];
};

export function saveCategory(input: CategoryInput): number {
  const rows = normalizeTranslations(input.name, FIELDS, ['name'], 'Danh mục');
  return getDb().transaction((tx) => {
    if (input.parentId !== null) {
      if (input.parentId === input.id) throw new ValidationError('Danh mục không thể là con của chính nó.');
      const parent = tx.select().from(categories).where(eq(categories.id, input.parentId)).get();
      if (!parent) throw new ValidationError('Danh mục cha không tồn tại.');
      if (parent.parentId !== null) throw new ValidationError('Chỉ hỗ trợ tối đa hai cấp danh mục.');
      if (input.id !== undefined) {
        const child = tx.select({ id: categories.id }).from(categories).where(eq(categories.parentId, input.id)).get();
        if (child) throw new ValidationError('Danh mục đang có danh mục con nên không thể trở thành danh mục con.');
      }
    }
    let id = input.id;
    if (id !== undefined) {
      tx.update(categories)
        .set({ parentId: input.parentId, isSeasonal: input.isSeasonal, isActive: input.isActive })
        .where(eq(categories.id, id))
        .run();
    } else {
      const slug = uniqueSlug(
        input.slug || rows[0].name,
        (s) => !!tx.select({ id: categories.id }).from(categories).where(eq(categories.slug, s)).get(),
      );
      const max = tx.select({ m: sql<number>`coalesce(max(${categories.sortOrder}), 0)` }).from(categories).get()?.m ?? 0;
      id = tx
        .insert(categories)
        .values({ slug, parentId: input.parentId, sortOrder: max + 1, isSeasonal: input.isSeasonal, isActive: input.isActive })
        .returning({ id: categories.id })
        .get().id;
    }
    tx.delete(categoryTranslations).where(eq(categoryTranslations.categoryId, id)).run();
    tx.insert(categoryTranslations).values(rows.map((r) => ({ categoryId: id as number, locale: r.locale, name: r.name }))).run();
    return id;
  });
}

export function listCategoryTree(locale: Locale, opts: { includeInactive?: boolean } = {}): LocalizedCategory[] {
  const db = getDb();
  const cats = db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)).all();
  const trans = db.select().from(categoryTranslations).all();
  const nodes = new Map<number, LocalizedCategory>();
  for (const c of cats) {
    if (!opts.includeInactive && !c.isActive) continue;
    const { name } = localize(trans.filter((t) => t.categoryId === c.id), locale, FIELDS);
    nodes.set(c.id, { id: c.id, parentId: c.parentId, slug: c.slug, name, isSeasonal: c.isSeasonal, isActive: c.isActive, children: [] });
  }
  const roots: LocalizedCategory[] = [];
  for (const node of nodes.values()) {
    if (node.parentId === null) roots.push(node);
    else nodes.get(node.parentId)?.children.push(node);
  }
  return roots;
}

export function flattenCategoryTree(tree: LocalizedCategory[]): Array<{ id: number; label: string }> {
  return tree.flatMap((root) => [
    { id: root.id, label: root.name },
    ...root.children.map((c) => ({ id: c.id, label: `${root.name} › ${c.name}` })),
  ]);
}

export function getCategoryForEdit(id: number) {
  const db = getDb();
  const c = db.select().from(categories).where(eq(categories.id, id)).get();
  if (!c) return undefined;
  const rows = db.select().from(categoryTranslations).where(eq(categoryTranslations.categoryId, id)).all();
  return { id: c.id, slug: c.slug, parentId: c.parentId, isSeasonal: c.isSeasonal, isActive: c.isActive, name: toTranslationInput(rows, FIELDS) };
}

export function findCategoryIdBySlug(slug: string): number | undefined {
  return getDb().select({ id: categories.id }).from(categories).where(eq(categories.slug, slug)).get()?.id;
}

export function deleteCategory(id: number): void {
  const db = getDb();
  if (db.select({ id: menuItems.id }).from(menuItems).where(eq(menuItems.categoryId, id)).get()) {
    throw new ValidationError('Danh mục đang có món. Hãy chuyển hoặc xoá các món trước.');
  }
  if (db.select({ id: categories.id }).from(categories).where(eq(categories.parentId, id)).get()) {
    throw new ValidationError('Danh mục đang có danh mục con.');
  }
  db.delete(categories).where(eq(categories.id, id)).run();
}

export function reorderCategories(ids: number[]): void {
  getDb().transaction((tx) => {
    ids.forEach((id, i) => tx.update(categories).set({ sortOrder: i }).where(eq(categories.id, id)).run());
  });
}
```

- [ ] **Step 9: Implement menu**

`src/lib/content/menu.ts`:
```ts
import { and, asc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { categories, menuItemTranslations, menuItems } from '@/db/schema';
import { localize } from '@/lib/i18n/localize';
import type { Locale } from '@/lib/i18n/locales';
import { foldText } from '@/lib/slug';
import { isUploadPath } from '@/lib/uploads/path';
import { flattenCategoryTree, listCategoryTree } from './categories';
import { normalizeTranslations, toTranslationInput, ValidationError, type TranslationInput } from './translations';

const FIELDS = ['name', 'description'] as const;

export type MenuItemInput = {
  id?: number;
  categoryId: number;
  price: number;
  image: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  text: TranslationInput<'name' | 'description'>;
};

export type LocalizedMenuItem = {
  id: number;
  categoryId: number;
  price: number;
  image: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  name: string;
  description: string;
};

export type MenuSection = { categoryId: number; slug: string; title: string; isSeasonal: boolean; items: LocalizedMenuItem[] };

export function saveMenuItem(input: MenuItemInput): number {
  if (!Number.isInteger(input.price) || input.price < 0) throw new ValidationError('Giá phải là số nguyên không âm (VND). Nhập 0 để hiển thị "Liên hệ".');
  if (input.image !== null && !isUploadPath(input.image)) throw new ValidationError('Ảnh không hợp lệ.');
  const rows = normalizeTranslations(input.text, FIELDS, ['name'], 'Món');
  return getDb().transaction((tx) => {
    if (!tx.select({ id: categories.id }).from(categories).where(eq(categories.id, input.categoryId)).get()) {
      throw new ValidationError('Danh mục không tồn tại.');
    }
    const values = {
      categoryId: input.categoryId,
      price: input.price,
      image: input.image,
      isAvailable: input.isAvailable,
      isFeatured: input.isFeatured,
    };
    let id = input.id;
    if (id !== undefined) {
      tx.update(menuItems).set(values).where(eq(menuItems.id, id)).run();
    } else {
      const max = tx.select({ m: sql<number>`coalesce(max(${menuItems.sortOrder}), 0)` }).from(menuItems).get()?.m ?? 0;
      id = tx.insert(menuItems).values({ ...values, sortOrder: max + 1 }).returning({ id: menuItems.id }).get().id;
    }
    tx.delete(menuItemTranslations).where(eq(menuItemTranslations.menuItemId, id)).run();
    tx.insert(menuItemTranslations)
      .values(rows.map((r) => ({ menuItemId: id as number, locale: r.locale, name: r.name, description: r.description })))
      .run();
    return id;
  });
}

function loadLocalized(locale: Locale): LocalizedMenuItem[] {
  const db = getDb();
  const items = db.select().from(menuItems).orderBy(asc(menuItems.sortOrder), asc(menuItems.id)).all();
  const trans = db.select().from(menuItemTranslations).all();
  return items.map((i) => ({
    id: i.id,
    categoryId: i.categoryId,
    price: i.price,
    image: i.image,
    isAvailable: i.isAvailable,
    isFeatured: i.isFeatured,
    ...localize(trans.filter((t) => t.menuItemId === i.id), locale, FIELDS),
  }));
}

export function listMenuItems(
  locale: Locale,
  opts: { categoryId?: number; featuredOnly?: boolean; includeUnavailable?: boolean; limit?: number } = {},
): LocalizedMenuItem[] {
  let items = loadLocalized(locale);
  if (opts.categoryId !== undefined) items = items.filter((i) => i.categoryId === opts.categoryId);
  if (opts.featuredOnly) items = items.filter((i) => i.isFeatured);
  if (!opts.includeUnavailable) items = items.filter((i) => i.isAvailable);
  return opts.limit ? items.slice(0, opts.limit) : items;
}

export function getMenuSections(locale: Locale): MenuSection[] {
  const items = loadLocalized(locale);
  const sections: MenuSection[] = [];
  for (const root of listCategoryTree(locale)) {
    const entries = [
      { cat: root, title: root.name },
      ...root.children.map((c) => ({ cat: c, title: `${root.name} › ${c.name}` })),
    ];
    for (const { cat, title } of entries) {
      const inCat = items.filter((i) => i.categoryId === cat.id);
      if (inCat.length) sections.push({ categoryId: cat.id, slug: cat.slug, title, isSeasonal: cat.isSeasonal, items: inCat });
    }
  }
  return sections;
}

export function listMenuItemsAdmin(opts: { q?: string; categoryId?: number } = {}): Array<LocalizedMenuItem & { categoryName: string }> {
  const names = new Map(flattenCategoryTree(listCategoryTree('vi', { includeInactive: true })).map((c) => [c.id, c.label]));
  const needle = foldText(opts.q ?? '');
  return loadLocalized('vi')
    .filter((i) => (opts.categoryId === undefined || i.categoryId === opts.categoryId) && (!needle || foldText(i.name).includes(needle)))
    .map((i) => ({ ...i, categoryName: names.get(i.categoryId) ?? '' }));
}

export function getMenuItemForEdit(id: number) {
  const db = getDb();
  const i = db.select().from(menuItems).where(eq(menuItems.id, id)).get();
  if (!i) return undefined;
  const rows = db.select().from(menuItemTranslations).where(eq(menuItemTranslations.menuItemId, id)).all();
  return { ...i, text: toTranslationInput(rows, FIELDS) };
}

export function deleteMenuItem(id: number): string | null {
  const db = getDb();
  const row = db.select({ image: menuItems.image }).from(menuItems).where(eq(menuItems.id, id)).get();
  db.delete(menuItems).where(eq(menuItems.id, id)).run();
  return row?.image ?? null;
}

export function reorderMenuItems(ids: number[]): void {
  getDb().transaction((tx) => {
    ids.forEach((id, i) => tx.update(menuItems).set({ sortOrder: i }).where(eq(menuItems.id, id)).run());
  });
}

export function findMenuItemByName(categoryId: number, viName: string): number | undefined {
  return getDb()
    .select({ id: menuItems.id })
    .from(menuItems)
    .innerJoin(menuItemTranslations, eq(menuItemTranslations.menuItemId, menuItems.id))
    .where(and(eq(menuItems.categoryId, categoryId), eq(menuItemTranslations.locale, 'vi'), eq(menuItemTranslations.name, viName)))
    .get()?.id;
}
```

- [ ] **Step 10: Run tests**

Run: `npx vitest run tests/categories.test.ts tests/menu.test.ts`
Expected: all pass. If the tree-order assertion in the categories test fails because sibling order differs, check `listCategoryTree` ordering first (it must preserve the `sortOrder, id` order of the query).

- [ ] **Step 11: Commit**

```bash
git add -- .
git commit -m "feat: add category and menu content services" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 7: Content services for gallery, news, pages and shop settings

**Files:**
- Create: `src/lib/content/gallery.ts`, `posts.ts`, `pages.ts`, `settings.ts`
- Test: `tests/gallery.test.ts`, `tests/posts.test.ts`, `tests/pages.test.ts`, `tests/settings.test.ts`

**Interfaces:**
- Consumes: Task 6 helpers (`normalizeTranslations`, `toTranslationInput`, `ValidationError`, `uniqueSlug`), `localize`, `isUploadPath`.
- Produces:
  - Gallery: `type LocalizedGalleryImage = {id: number; image: string; caption: string}`, `addGalleryImage(image: string): number`, `listGallery(locale)`, `listGalleryAdmin(): Array<{id; image; caption: TranslationInput<'caption'>}>`, `saveGalleryCaption(id, caption: TranslationInput<'caption'>): void`, `deleteGalleryImage(id): string | null`, `reorderGallery(ids: number[]): void`
  - Posts: `type PostInput = {id?: number; slug?: string; coverImage: string | null; status: 'draft'|'published'; publishedAt?: number | null; text: TranslationInput<'title'|'excerpt'|'body'>}`, `type LocalizedPost = {id; slug; coverImage: string|null; status; publishedAt: number|null; title; excerpt; body}`, `savePost(input, now?): number`, `listPosts(locale, {publishedOnly?, limit?}, now?): LocalizedPost[]`, `getPostBySlug(locale, slug, now?): LocalizedPost | undefined` (published and not in the future only), `getPostForEdit(id)`, `deletePost(id): string | null`
  - Pages: `PAGE_KEYS = ['teabreak','wholesale','about'] as const`, `type PageKey`, `isPageKey(v: string): v is PageKey`, `pageExists(key): boolean`, `getPage(locale, key): {title: string; body: string} | undefined`, `getPageForEdit(key): {key: PageKey; text: TranslationInput<'title'|'body'>}`, `savePage(key, text): void`
  - Settings: `PLAIN_KEYS`, `TEXT_KEYS`, `type PlainKey`, `type TextKey`, `type Settings = Record<PlainKey, string> & Record<TextKey, string>`, `type SettingsInput = {plain: Record<PlainKey, string>; text: Record<TextKey, TranslationInput<'value'>>}`, `getSettings(locale): Settings`, `getSettingsForEdit(): SettingsInput`, `saveSettings(input: SettingsInput): void`, `telHref(phone: string): string`

- [ ] **Step 1: Write failing tests**

`tests/gallery.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { addGalleryImage, listGallery, listGalleryAdmin, saveGalleryCaption, deleteGalleryImage, reorderGallery } from '@/lib/content/gallery';
import { ValidationError } from '@/lib/content/translations';

const P1 = '2026/09/0000000000000001.webp';
const P2 = '2026/09/0000000000000002.webp';
const cap = (vi: string, en = '') => ({ vi: { caption: vi }, en: { caption: en } });

beforeEach(() => resetDbForTests());

describe('gallery', () => {
  it('adds images in order and rejects invalid paths', () => {
    addGalleryImage(P1);
    addGalleryImage(P2);
    expect(listGallery('vi').map((g) => g.image)).toEqual([P1, P2]);
    expect(() => addGalleryImage('../evil.png')).toThrow(ValidationError);
  });

  it('captions are optional and fall back to Vietnamese', () => {
    const id = addGalleryImage(P1);
    expect(listGallery('en')[0].caption).toBe('');
    saveGalleryCaption(id, cap('Bánh kem dâu'));
    expect(listGallery('en')[0].caption).toBe('Bánh kem dâu');
    saveGalleryCaption(id, cap('Bánh kem dâu', 'Strawberry cake'));
    expect(listGallery('en')[0].caption).toBe('Strawberry cake');
    expect(listGalleryAdmin()[0].caption.en.caption).toBe('Strawberry cake');
    saveGalleryCaption(id, cap('', ''));
    expect(listGallery('vi')[0].caption).toBe('');
  });

  it('reorders and deletes, returning the file path for cleanup', () => {
    const a = addGalleryImage(P1);
    const b = addGalleryImage(P2);
    reorderGallery([b, a]);
    expect(listGallery('vi').map((g) => g.id)).toEqual([b, a]);
    expect(deleteGalleryImage(a)).toBe(P1);
    expect(listGallery('vi')).toHaveLength(1);
    expect(deleteGalleryImage(9999)).toBeNull();
  });
});
```

`tests/posts.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { savePost, listPosts, getPostBySlug, getPostForEdit, deletePost, type PostInput } from '@/lib/content/posts';

const NOW = Date.UTC(2026, 8, 24, 12);
const DAY = 86_400_000;

const post = (over: Partial<PostInput> & { title: string }): PostInput => ({
  coverImage: null,
  status: 'published',
  text: { vi: { title: over.title, excerpt: 'Tóm tắt', body: 'Nội dung' }, en: { title: '', excerpt: '', body: '' } },
  ...over,
});

beforeEach(() => resetDbForTests());

describe('posts', () => {
  it('creates unique slugs from Vietnamese titles', () => {
    const a = savePost(post({ title: 'Bánh Trung Thu 2026' }), NOW);
    const b = savePost(post({ title: 'Bánh Trung Thu 2026' }), NOW);
    expect(getPostForEdit(a)!.slug).toBe('banh-trung-thu-2026');
    expect(getPostForEdit(b)!.slug).toBe('banh-trung-thu-2026-2');
  });

  it('stamps publishedAt when first published and keeps it on later edits', () => {
    const id = savePost(post({ title: 'A' }), NOW);
    expect(getPostForEdit(id)!.publishedAt).toBe(NOW);
    savePost({ ...post({ title: 'A2' }), id }, NOW + DAY);
    expect(getPostForEdit(id)!.publishedAt).toBe(NOW);
  });

  it('never exposes drafts or future-dated posts publicly', () => {
    savePost(post({ title: 'Nháp', status: 'draft' }), NOW);
    savePost(post({ title: 'Tương lai', publishedAt: NOW + DAY }), NOW);
    const ok = savePost(post({ title: 'Đã đăng' }), NOW);
    expect(listPosts('vi', { publishedOnly: true }, NOW).map((p) => p.title)).toEqual(['Đã đăng']);
    expect(getPostBySlug('vi', 'nhap', NOW)).toBeUndefined();
    expect(getPostBySlug('vi', 'tuong-lai', NOW)).toBeUndefined();
    expect(getPostBySlug('vi', 'da-dang', NOW)?.id).toBe(ok);
    expect(getPostBySlug('vi', 'tuong-lai', NOW + 2 * DAY)?.title).toBe('Tương lai');
    expect(listPosts('vi', {}, NOW)).toHaveLength(3);
  });

  it('orders newest first and honours limit; localizes with fallback', () => {
    savePost(post({ title: 'Cũ', publishedAt: NOW - 2 * DAY }), NOW);
    savePost(post({ title: 'Mới', publishedAt: NOW - DAY }), NOW);
    expect(listPosts('en', { publishedOnly: true, limit: 1 }, NOW)[0]).toMatchObject({ title: 'Mới', excerpt: 'Tóm tắt' });
  });

  it('validates title and cover image; deletes returning the cover path', () => {
    expect(() => savePost(post({ title: ' ' }), NOW)).toThrow(ValidationError);
    expect(() => savePost(post({ title: 'X', coverImage: 'http://evil/x.png' }), NOW)).toThrow(ValidationError);
    const id = savePost(post({ title: 'Y', coverImage: '2026/09/0000000000000009.webp' }), NOW);
    expect(deletePost(id)).toBe('2026/09/0000000000000009.webp');
    expect(getPostForEdit(id)).toBeUndefined();
  });
});
```

`tests/pages.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { getPage, getPageForEdit, savePage, pageExists, isPageKey } from '@/lib/content/pages';

const text = (vi: string, en = '') => ({ vi: { title: vi, body: `${vi} body` }, en: { title: en, body: en ? `${en} body` : '' } });

beforeEach(() => resetDbForTests());

describe('pages', () => {
  it('validates keys', () => {
    expect(isPageKey('teabreak')).toBe(true);
    expect(isPageKey('secret')).toBe(false);
  });

  it('is empty until saved, then localized with fallback', () => {
    expect(pageExists('about')).toBe(false);
    expect(getPage('vi', 'about')).toBeUndefined();
    savePage('about', text('Giới thiệu'));
    expect(pageExists('about')).toBe(true);
    expect(getPage('en', 'about')).toEqual({ title: 'Giới thiệu', body: 'Giới thiệu body' });
    savePage('about', text('Giới thiệu', 'About'));
    expect(getPage('en', 'about')).toEqual({ title: 'About', body: 'About body' });
    expect(getPageForEdit('about').text.en.title).toBe('About');
  });

  it('requires a Vietnamese title', () => {
    expect(() => savePage('about', text(' '))).toThrow(ValidationError);
  });
});
```

`tests/settings.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { getSettings, getSettingsForEdit, saveSettings, telHref, PLAIN_KEYS, TEXT_KEYS, type SettingsInput } from '@/lib/content/settings';

function blank(): SettingsInput {
  return {
    plain: Object.fromEntries(PLAIN_KEYS.map((k) => [k, ''])) as SettingsInput['plain'],
    text: Object.fromEntries(TEXT_KEYS.map((k) => [k, { vi: { value: '' }, en: { value: '' } }])) as SettingsInput['text'],
  };
}

beforeEach(() => resetDbForTests());

describe('settings', () => {
  it('returns empty strings for everything on a fresh database', () => {
    const s = getSettings('vi');
    for (const k of [...PLAIN_KEYS, ...TEXT_KEYS]) expect(s[k]).toBe('');
  });

  it('saves plain and translated values; English falls back to Vietnamese', () => {
    const input = blank();
    input.plain.phone = '0344 777 818';
    input.plain.email = 'tiembanhkimnhu@gmail.com';
    input.text.tagline = { vi: { value: 'Bánh tươi mỗi ngày' }, en: { value: '' } };
    input.text.deliveryNote = { vi: { value: 'Giao miễn phí 12 km' }, en: { value: 'Free delivery within 12 km' } };
    saveSettings(input);
    const en = getSettings('en');
    expect(en.phone).toBe('0344 777 818');
    expect(en.tagline).toBe('Bánh tươi mỗi ngày');
    expect(en.deliveryNote).toBe('Free delivery within 12 km');
    expect(getSettingsForEdit().text.deliveryNote.en.value).toBe('Free delivery within 12 km');
  });

  it('rejects non-http(s) URLs, including javascript:', () => {
    for (const key of ['zalo', 'facebook', 'tiktok', 'mapLink'] as const) {
      const bad = blank();
      bad.plain[key] = 'javascript:alert(1)';
      expect(() => saveSettings(bad)).toThrow(ValidationError);
    }
    const good = blank();
    good.plain.facebook = 'https://facebook.com/tiembanhkimnhu';
    expect(() => saveSettings(good)).not.toThrow();
  });

  it('rejects malformed phone and email', () => {
    const p = blank();
    p.plain.phone = 'call me maybe';
    expect(() => saveSettings(p)).toThrow(ValidationError);
    const e = blank();
    e.plain.email = 'not-an-email';
    expect(() => saveSettings(e)).toThrow(ValidationError);
  });

  it('clearing a value removes it', () => {
    const a = blank();
    a.plain.phone = '0344777818';
    saveSettings(a);
    saveSettings(blank());
    expect(getSettings('vi').phone).toBe('');
  });

  it('builds tel: links from formatted numbers', () => {
    expect(telHref('0344 777.818')).toBe('tel:0344777818');
    expect(telHref('+84 344 777 818')).toBe('tel:+84344777818');
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run tests/gallery.test.ts tests/posts.test.ts tests/pages.test.ts tests/settings.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement gallery**

`src/lib/content/gallery.ts`:
```ts
import { asc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { galleryImages, galleryImageTranslations } from '@/db/schema';
import { localize } from '@/lib/i18n/localize';
import type { Locale } from '@/lib/i18n/locales';
import { isUploadPath } from '@/lib/uploads/path';
import { normalizeTranslations, toTranslationInput, ValidationError, type TranslationInput } from './translations';

const FIELDS = ['caption'] as const;

export type LocalizedGalleryImage = { id: number; image: string; caption: string };

export function addGalleryImage(image: string): number {
  if (!isUploadPath(image)) throw new ValidationError('Ảnh không hợp lệ.');
  const db = getDb();
  const max = db.select({ m: sql<number>`coalesce(max(${galleryImages.sortOrder}), 0)` }).from(galleryImages).get()?.m ?? 0;
  return db.insert(galleryImages).values({ image, sortOrder: max + 1 }).returning({ id: galleryImages.id }).get().id;
}

export function listGallery(locale: Locale): LocalizedGalleryImage[] {
  const db = getDb();
  const trans = db.select().from(galleryImageTranslations).all();
  return db
    .select()
    .from(galleryImages)
    .orderBy(asc(galleryImages.sortOrder), asc(galleryImages.id))
    .all()
    .map((g) => ({ id: g.id, image: g.image, ...localize(trans.filter((t) => t.galleryImageId === g.id), locale, FIELDS) }));
}

export function listGalleryAdmin(): Array<{ id: number; image: string; caption: TranslationInput<'caption'> }> {
  const db = getDb();
  const trans = db.select().from(galleryImageTranslations).all();
  return db
    .select()
    .from(galleryImages)
    .orderBy(asc(galleryImages.sortOrder), asc(galleryImages.id))
    .all()
    .map((g) => ({ id: g.id, image: g.image, caption: toTranslationInput(trans.filter((t) => t.galleryImageId === g.id), FIELDS) }));
}

export function saveGalleryCaption(id: number, caption: TranslationInput<'caption'>): void {
  // Captions are optional in both languages, so nothing is required.
  const rows = normalizeTranslations(caption, FIELDS, [], 'Chú thích').filter((r) => r.caption !== '');
  getDb().transaction((tx) => {
    tx.delete(galleryImageTranslations).where(eq(galleryImageTranslations.galleryImageId, id)).run();
    if (rows.length) tx.insert(galleryImageTranslations).values(rows.map((r) => ({ galleryImageId: id, locale: r.locale, caption: r.caption }))).run();
  });
}

export function deleteGalleryImage(id: number): string | null {
  const db = getDb();
  const row = db.select({ image: galleryImages.image }).from(galleryImages).where(eq(galleryImages.id, id)).get();
  db.delete(galleryImages).where(eq(galleryImages.id, id)).run();
  return row?.image ?? null;
}

export function reorderGallery(ids: number[]): void {
  getDb().transaction((tx) => {
    ids.forEach((id, i) => tx.update(galleryImages).set({ sortOrder: i }).where(eq(galleryImages.id, id)).run());
  });
}
```
Note: `normalizeTranslations` with an empty `required` list keeps the `vi` row always, so the `.filter` drops empty-caption rows before insert (this is what makes clearing both captions work).

- [ ] **Step 4: Implement posts**

`src/lib/content/posts.ts`:
```ts
import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { posts, postTranslations } from '@/db/schema';
import { localize } from '@/lib/i18n/localize';
import type { Locale } from '@/lib/i18n/locales';
import { uniqueSlug } from '@/lib/slug';
import { isUploadPath } from '@/lib/uploads/path';
import { normalizeTranslations, toTranslationInput, ValidationError, type TranslationInput } from './translations';

const FIELDS = ['title', 'excerpt', 'body'] as const;

export type PostInput = {
  id?: number;
  slug?: string;
  coverImage: string | null;
  status: 'draft' | 'published';
  publishedAt?: number | null;
  text: TranslationInput<'title' | 'excerpt' | 'body'>;
};

export type LocalizedPost = {
  id: number;
  slug: string;
  coverImage: string | null;
  status: 'draft' | 'published';
  publishedAt: number | null;
  title: string;
  excerpt: string;
  body: string;
};

const visible = (p: { status: string; publishedAt: number | null }, now: number) =>
  p.status === 'published' && p.publishedAt !== null && p.publishedAt <= now;

export function savePost(input: PostInput, now = Date.now()): number {
  if (input.coverImage !== null && !isUploadPath(input.coverImage)) throw new ValidationError('Ảnh bìa không hợp lệ.');
  const rows = normalizeTranslations(input.text, FIELDS, ['title'], 'Bài viết');
  return getDb().transaction((tx) => {
    const existing = input.id !== undefined ? tx.select().from(posts).where(eq(posts.id, input.id)).get() : undefined;
    const publishedAt =
      input.status === 'published' ? (input.publishedAt ?? existing?.publishedAt ?? now) : (existing?.publishedAt ?? null);
    let id = input.id;
    if (existing && id !== undefined) {
      tx.update(posts).set({ coverImage: input.coverImage, status: input.status, publishedAt }).where(eq(posts.id, id)).run();
    } else {
      const slug = uniqueSlug(
        input.slug || rows[0].title,
        (s) => !!tx.select({ id: posts.id }).from(posts).where(eq(posts.slug, s)).get(),
      );
      id = tx.insert(posts).values({ slug, coverImage: input.coverImage, status: input.status, publishedAt }).returning({ id: posts.id }).get().id;
    }
    tx.delete(postTranslations).where(eq(postTranslations.postId, id)).run();
    tx.insert(postTranslations)
      .values(rows.map((r) => ({ postId: id as number, locale: r.locale, title: r.title, excerpt: r.excerpt, body: r.body })))
      .run();
    return id;
  });
}

function toLocalized(p: typeof posts.$inferSelect, trans: Array<typeof postTranslations.$inferSelect>, locale: Locale): LocalizedPost {
  return {
    id: p.id,
    slug: p.slug,
    coverImage: p.coverImage,
    status: p.status,
    publishedAt: p.publishedAt,
    ...localize(trans.filter((t) => t.postId === p.id), locale, FIELDS),
  };
}

export function listPosts(locale: Locale, opts: { publishedOnly?: boolean; limit?: number } = {}, now = Date.now()): LocalizedPost[] {
  const db = getDb();
  const trans = db.select().from(postTranslations).all();
  let list = db.select().from(posts).orderBy(desc(posts.publishedAt), desc(posts.id)).all();
  if (opts.publishedOnly) list = list.filter((p) => visible(p, now));
  if (opts.limit) list = list.slice(0, opts.limit);
  return list.map((p) => toLocalized(p, trans, locale));
}

export function getPostBySlug(locale: Locale, slug: string, now = Date.now()): LocalizedPost | undefined {
  const db = getDb();
  const p = db.select().from(posts).where(eq(posts.slug, slug)).get();
  if (!p || !visible(p, now)) return undefined;
  return toLocalized(p, db.select().from(postTranslations).where(eq(postTranslations.postId, p.id)).all(), locale);
}

export function getPostForEdit(id: number) {
  const db = getDb();
  const p = db.select().from(posts).where(eq(posts.id, id)).get();
  if (!p) return undefined;
  return { ...p, text: toTranslationInput(db.select().from(postTranslations).where(eq(postTranslations.postId, id)).all(), FIELDS) };
}

export function deletePost(id: number): string | null {
  const db = getDb();
  const row = db.select({ cover: posts.coverImage }).from(posts).where(eq(posts.id, id)).get();
  db.delete(posts).where(eq(posts.id, id)).run();
  return row?.cover ?? null;
}
```

- [ ] **Step 5: Implement pages**

`src/lib/content/pages.ts`:
```ts
import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { pages, pageTranslations } from '@/db/schema';
import { localize } from '@/lib/i18n/localize';
import type { Locale } from '@/lib/i18n/locales';
import { normalizeTranslations, toTranslationInput, type TranslationInput } from './translations';

export const PAGE_KEYS = ['teabreak', 'wholesale', 'about'] as const;
export type PageKey = (typeof PAGE_KEYS)[number];
const FIELDS = ['title', 'body'] as const;

export const isPageKey = (v: string): v is PageKey => (PAGE_KEYS as readonly string[]).includes(v);

function rowFor(key: PageKey) {
  return getDb().select().from(pages).where(eq(pages.key, key)).get();
}

export const pageExists = (key: PageKey): boolean => !!rowFor(key);

export function getPage(locale: Locale, key: PageKey): { title: string; body: string } | undefined {
  const row = rowFor(key);
  if (!row) return undefined;
  const trans = getDb().select().from(pageTranslations).where(eq(pageTranslations.pageId, row.id)).all();
  const page = localize(trans, locale, FIELDS);
  return page.title || page.body ? page : undefined;
}

export function getPageForEdit(key: PageKey): { key: PageKey; text: TranslationInput<'title' | 'body'> } {
  const row = rowFor(key);
  const trans = row ? getDb().select().from(pageTranslations).where(eq(pageTranslations.pageId, row.id)).all() : [];
  return { key, text: toTranslationInput(trans, FIELDS) };
}

export function savePage(key: PageKey, text: TranslationInput<'title' | 'body'>): void {
  const rows = normalizeTranslations(text, FIELDS, ['title'], 'Trang');
  getDb().transaction((tx) => {
    tx.insert(pages).values({ key }).onConflictDoNothing().run();
    const id = tx.select({ id: pages.id }).from(pages).where(eq(pages.key, key)).get()!.id;
    tx.delete(pageTranslations).where(eq(pageTranslations.pageId, id)).run();
    tx.insert(pageTranslations).values(rows.map((r) => ({ pageId: id, locale: r.locale, title: r.title, body: r.body }))).run();
  });
}
```

- [ ] **Step 6: Implement settings**

`src/lib/content/settings.ts`:
```ts
import { getDb } from '@/db/client';
import { shopSettings, shopSettingTranslations } from '@/db/schema';
import { localize } from '@/lib/i18n/localize';
import { LOCALES, type Locale } from '@/lib/i18n/locales';
import { normalizeTranslations, toTranslationInput, ValidationError, type TranslationInput } from './translations';
import { and, eq } from 'drizzle-orm';

export const PLAIN_KEYS = ['phone', 'email', 'zalo', 'facebook', 'tiktok', 'address', 'mapLink', 'seasonalBannerEnabled'] as const;
export const TEXT_KEYS = ['tagline', 'aboutText', 'openingHours', 'deliveryNote', 'certifications', 'seasonalBannerTitle', 'seasonalBannerText'] as const;
export type PlainKey = (typeof PLAIN_KEYS)[number];
export type TextKey = (typeof TEXT_KEYS)[number];
export type Settings = Record<PlainKey, string> & Record<TextKey, string>;
export type SettingsInput = { plain: Record<PlainKey, string>; text: Record<TextKey, TranslationInput<'value'>> };

const URL_KEYS: PlainKey[] = ['zalo', 'facebook', 'tiktok', 'mapLink'];
const LABELS: Record<PlainKey, string> = {
  phone: 'Điện thoại', email: 'Email', zalo: 'Zalo', facebook: 'Facebook', tiktok: 'TikTok',
  address: 'Địa chỉ', mapLink: 'Liên kết bản đồ', seasonalBannerEnabled: 'Banner theo mùa',
};

export function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

function validatePlain(plain: Record<PlainKey, string>): void {
  for (const key of URL_KEYS) {
    const v = plain[key].trim();
    if (v && !isHttpUrl(v)) throw new ValidationError(`${LABELS[key]} phải là đường dẫn bắt đầu bằng http:// hoặc https://.`);
  }
  const phone = plain.phone.trim();
  if (phone && !/^[0-9+().\s-]{6,20}$/.test(phone)) throw new ValidationError('Số điện thoại không hợp lệ.');
  const email = plain.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError('Email không hợp lệ.');
}

export function getSettings(locale: Locale): Settings {
  const db = getDb();
  const plainRows = db.select().from(shopSettings).all();
  const textRows = db.select().from(shopSettingTranslations).all();
  const out = {} as Settings;
  for (const k of PLAIN_KEYS) out[k] = plainRows.find((r) => r.key === k)?.value ?? '';
  for (const k of TEXT_KEYS) out[k] = localize(textRows.filter((r) => r.key === k), locale, ['value'] as const).value;
  return out;
}

export function getSettingsForEdit(): SettingsInput {
  const db = getDb();
  const plainRows = db.select().from(shopSettings).all();
  const textRows = db.select().from(shopSettingTranslations).all();
  const plain = Object.fromEntries(PLAIN_KEYS.map((k) => [k, plainRows.find((r) => r.key === k)?.value ?? ''])) as Record<PlainKey, string>;
  const text = Object.fromEntries(
    TEXT_KEYS.map((k) => [k, toTranslationInput(textRows.filter((r) => r.key === k), ['value'] as const)]),
  ) as Record<TextKey, TranslationInput<'value'>>;
  return { plain, text };
}

export function saveSettings(input: SettingsInput): void {
  const plain = Object.fromEntries(PLAIN_KEYS.map((k) => [k, (input.plain[k] ?? '').trim()])) as Record<PlainKey, string>;
  validatePlain(plain);
  getDb().transaction((tx) => {
    for (const k of PLAIN_KEYS) {
      if (plain[k] === '') tx.delete(shopSettings).where(eq(shopSettings.key, k)).run();
      else tx.insert(shopSettings).values({ key: k, value: plain[k] }).onConflictDoUpdate({ target: shopSettings.key, set: { value: plain[k] } }).run();
    }
    for (const k of TEXT_KEYS) {
      const rows = normalizeTranslations(input.text[k], ['value'] as const, [], k);
      for (const locale of LOCALES) {
        const value = rows.find((r) => r.locale === locale)?.value ?? '';
        if (value === '') tx.delete(shopSettingTranslations).where(and(eq(shopSettingTranslations.key, k), eq(shopSettingTranslations.locale, locale))).run();
        else {
          tx.insert(shopSettingTranslations)
            .values({ key: k, locale, value })
            .onConflictDoUpdate({ target: [shopSettingTranslations.key, shopSettingTranslations.locale], set: { value } })
            .run();
        }
      }
    }
  });
}
```

- [ ] **Step 7: Run tests**

Run: `npx vitest run tests/gallery.test.ts tests/posts.test.ts tests/pages.test.ts tests/settings.test.ts`
Expected: all pass.

- [ ] **Step 8: Commit**

```bash
git add -- .
git commit -m "feat: add gallery, news, pages and shop settings services" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 8: Idempotent seed (categories, pages, settings, admin, demo items)

**Files:**
- Create: `src/lib/seed-data.ts`, `src/lib/seed.ts`, `scripts/seed.ts`
- Test: `tests/seed.test.ts`

**Interfaces:**
- Consumes: `saveCategory`, `findCategoryIdBySlug`, `saveMenuItem`, `findMenuItemByName`, `savePage`, `pageExists`, `getSettingsForEdit`, `saveSettings`, `ensureAdmin`.
- Produces: `seedDefaults(opts?: {admin?: {email: string; password: string}; demo?: boolean}): Promise<{categories: number; pages: number; settingsFilled: number; demoItems: number; adminCreated: boolean}>` (counts are what was newly added; a second run returns zeros). CLI: `npx tsx scripts/seed.ts [--demo]`.

- [ ] **Step 1: Write the failing test**

`tests/seed.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { seedDefaults } from '@/lib/seed';
import { listCategoryTree, findCategoryIdBySlug } from '@/lib/content/categories';
import { getPage } from '@/lib/content/pages';
import { getSettings, getSettingsForEdit, saveSettings } from '@/lib/content/settings';
import { listMenuItems } from '@/lib/content/menu';
import { attemptLogin, resetLoginLimiters } from '@/lib/auth/login';

beforeEach(() => {
  resetDbForTests();
  resetLoginLimiters();
});

describe('seedDefaults', () => {
  it('creates the category tree from the old site navigation', async () => {
    await seedDefaults();
    const tree = listCategoryTree('vi');
    expect(tree.map((c) => c.slug)).toEqual(['banh-kem', 'banh-ngot', 'banh-bao-si', 'banh-trung-thu', 'teabreak']);
    expect(tree[0].children.map((c) => c.slug)).toEqual([
      'banh-kem-cho-nu', 'banh-kem-cho-nam', 'banh-kem-tre-em', 'tiramisu', 'bento', 'mini', 'banh-cuoi',
    ]);
    expect(tree.find((c) => c.slug === 'banh-trung-thu')!.isSeasonal).toBe(true);
    expect(listCategoryTree('en')[0].name).toBe('Cakes');
  });

  it('creates pages and fills only missing settings', async () => {
    await seedDefaults();
    for (const key of ['teabreak', 'wholesale', 'about'] as const) expect(getPage('vi', key)).toBeDefined();
    expect(getSettings('vi').phone).toBe('0344777818');
    expect(getSettings('vi').address).toContain('30A Nguyễn Thái Học');
  });

  it('is idempotent and never overwrites admin edits', async () => {
    await seedDefaults();
    const edited = getSettingsForEdit();
    edited.plain.phone = '0900000000';
    saveSettings(edited);
    const second = await seedDefaults();
    expect(second).toEqual({ categories: 0, pages: 0, settingsFilled: 0, demoItems: 0, adminCreated: false });
    expect(getSettings('vi').phone).toBe('0900000000');
    expect(listCategoryTree('vi')).toHaveLength(5);
  });

  it('creates the admin from options so they can log in', async () => {
    const r = await seedDefaults({ admin: { email: 'owner@example.com', password: 'a-long-password-1' } });
    expect(r.adminCreated).toBe(true);
    expect((await attemptLogin({ email: 'owner@example.com', password: 'a-long-password-1', ip: '9.9.9.9' })).ok).toBe(true);
  });

  it('adds demo items only when asked, once', async () => {
    await seedDefaults();
    expect(listMenuItems('vi')).toHaveLength(0);
    const r = await seedDefaults({ demo: true });
    expect(r.demoItems).toBe(5);
    expect((await seedDefaults({ demo: true })).demoItems).toBe(0);
    const tiramisu = listMenuItems('vi').find((i) => i.name === 'Tiramisu Premium')!;
    expect(tiramisu.price).toBe(135000);
    expect(findCategoryIdBySlug('tiramisu')).toBe(tiramisu.categoryId);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run tests/seed.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write seed data**

`src/lib/seed-data.ts`:
```ts
// SAMPLE CONTENT taken from a summary of the live site. The owner must review it in /admin.
export const SEED_CATEGORIES: Array<{ slug: string; parent?: string; vi: string; en: string; seasonal?: boolean }> = [
  { slug: 'banh-kem', vi: 'Bánh kem', en: 'Cakes' },
  { slug: 'banh-kem-cho-nu', parent: 'banh-kem', vi: 'Bánh kem cho nữ', en: 'Cakes for her' },
  { slug: 'banh-kem-cho-nam', parent: 'banh-kem', vi: 'Bánh kem cho nam', en: 'Cakes for him' },
  { slug: 'banh-kem-tre-em', parent: 'banh-kem', vi: 'Bánh kem trẻ em', en: "Children's cakes" },
  { slug: 'tiramisu', parent: 'banh-kem', vi: 'Tiramisu', en: 'Tiramisu' },
  { slug: 'bento', parent: 'banh-kem', vi: 'Bánh bento', en: 'Bento cakes' },
  { slug: 'mini', parent: 'banh-kem', vi: 'Bánh kem mini', en: 'Mini cakes' },
  { slug: 'banh-cuoi', parent: 'banh-kem', vi: 'Bánh cưới', en: 'Wedding cakes' },
  { slug: 'banh-ngot', vi: 'Bánh ngọt & bakery', en: 'Pastries & bakery' },
  { slug: 'banh-bao-si', vi: 'Bánh bao sỉ', en: 'Wholesale baobuns' },
  { slug: 'banh-trung-thu', vi: 'Bánh Trung Thu', en: 'Mid-Autumn mooncakes', seasonal: true },
  { slug: 'teabreak', vi: 'Teabreak', en: 'Teabreak' },
];

export const SEED_PAGES = {
  teabreak: {
    vi: { title: 'Tiệc trà Teabreak', body: 'Tiệm bánh Kim Như nhận đặt tiệc trà (teabreak) cho hội nghị, sự kiện và cuộc họp, với hơn 100 món bánh, món mặn và món ngọt để lựa chọn.\n\nLiên hệ để được tư vấn thực đơn và báo giá theo số lượng khách.' },
    en: { title: 'Teabreak catering', body: 'Tiệm bánh Kim Như caters tea breaks for conferences, events and meetings, with more than 100 pastries, savoury and sweet dishes to choose from.\n\nContact us for menu advice and a quote based on your guest count.' },
  },
  wholesale: {
    vi: { title: 'Bánh bao sỉ', body: 'Cung cấp bánh bao số lượng lớn cho cửa hàng, quán ăn và đại lý.\n\nLiên hệ để nhận bảng giá sỉ và chính sách giao hàng.' },
    en: { title: 'Wholesale baobuns', body: 'Baobuns in bulk for shops, restaurants and resellers.\n\nContact us for wholesale prices and delivery terms.' },
  },
  about: {
    vi: { title: 'Giới thiệu', body: 'Tiệm bánh Kim Như ở Tây Ninh chuyên bánh kem, bánh ngọt, bánh Trung Thu và tiệc trà. Tiệm nhận làm bánh theo yêu cầu, trang trí và in logo lên bánh.' },
    en: { title: 'About us', body: 'Tiệm bánh Kim Như in Tây Ninh specialises in cream cakes, pastries, mooncakes and tea-break catering. We make custom cakes, with decoration and logo printing.' },
  },
} as const;

export const SEED_SETTINGS_PLAIN = {
  phone: '0344777818',
  email: 'Tiembanhkimnhu@gmail.com',
  address: '30A Nguyễn Thái Học, Phường 2, TP Tây Ninh',
} as const;

export const SEED_SETTINGS_TEXT = {
  tagline: { vi: 'Bánh kem, bánh ngọt và tiệc trà tại Tây Ninh', en: 'Cream cakes, pastries and tea-break catering in Tây Ninh' },
  deliveryNote: { vi: 'Miễn phí giao hàng trong bán kính 12 km.', en: 'Free delivery within a 12 km radius.' },
  certifications: { vi: 'ISO 22000:2018\nVSATTP', en: 'ISO 22000:2018\nFood safety compliant (VSATTP)' },
} as const;

export const DEMO_ITEMS: Array<{ category: string; vi: string; en: string; price: number; featured?: boolean }> = [
  { category: 'banh-ngot', vi: 'Bánh mì cốm dừa', en: 'Young rice & coconut bread', price: 28000 },
  { category: 'banh-ngot', vi: 'Tart Trứng Hoa', en: 'Floral egg tart', price: 17000 },
  { category: 'banh-ngot', vi: 'Brownie Cheese', en: 'Cheese brownie', price: 48000, featured: true },
  { category: 'tiramisu', vi: 'Tiramisu Premium', en: 'Tiramisu Premium', price: 135000, featured: true },
  { category: 'banh-ngot', vi: 'Bánh Macaron', en: 'Macarons', price: 65000 },
];
```

- [ ] **Step 4: Implement seed**

`src/lib/seed.ts`:
```ts
import { ensureAdmin } from '@/lib/auth/users';
import { findCategoryIdBySlug, saveCategory } from '@/lib/content/categories';
import { findMenuItemByName, saveMenuItem } from '@/lib/content/menu';
import { pageExists, savePage, type PageKey } from '@/lib/content/pages';
import { getSettingsForEdit, saveSettings, TEXT_KEYS, type PlainKey, type TextKey } from '@/lib/content/settings';
import { DEMO_ITEMS, SEED_CATEGORIES, SEED_PAGES, SEED_SETTINGS_PLAIN, SEED_SETTINGS_TEXT } from './seed-data';

export async function seedDefaults(opts: { admin?: { email: string; password: string }; demo?: boolean } = {}) {
  const summary = { categories: 0, pages: 0, settingsFilled: 0, demoItems: 0, adminCreated: false };

  for (const c of SEED_CATEGORIES) {
    if (findCategoryIdBySlug(c.slug) !== undefined) continue;
    const parentId = c.parent ? (findCategoryIdBySlug(c.parent) ?? null) : null;
    saveCategory({ slug: c.slug, parentId, isSeasonal: !!c.seasonal, isActive: true, name: { vi: { name: c.vi }, en: { name: c.en } } });
    summary.categories++;
  }

  for (const [key, text] of Object.entries(SEED_PAGES) as Array<[PageKey, (typeof SEED_PAGES)[PageKey]]>) {
    if (pageExists(key)) continue;
    savePage(key, { vi: { ...text.vi }, en: { ...text.en } });
    summary.pages++;
  }

  const settings = getSettingsForEdit();
  for (const [key, value] of Object.entries(SEED_SETTINGS_PLAIN) as Array<[PlainKey, string]>) {
    if (settings.plain[key] === '') {
      settings.plain[key] = value;
      summary.settingsFilled++;
    }
  }
  for (const key of TEXT_KEYS) {
    const seed = (SEED_SETTINGS_TEXT as Partial<Record<TextKey, { vi: string; en: string }>>)[key];
    if (!seed) continue;
    for (const locale of ['vi', 'en'] as const) {
      if (settings.text[key][locale].value === '') {
        settings.text[key][locale].value = seed[locale];
        summary.settingsFilled++;
      }
    }
  }
  if (summary.settingsFilled > 0) saveSettings(settings);

  if (opts.demo) {
    for (const d of DEMO_ITEMS) {
      const categoryId = findCategoryIdBySlug(d.category);
      if (categoryId === undefined || findMenuItemByName(categoryId, d.vi) !== undefined) continue;
      saveMenuItem({
        categoryId, price: d.price, image: null, isAvailable: true, isFeatured: !!d.featured,
        text: { vi: { name: d.vi, description: '' }, en: { name: d.en, description: '' } },
      });
      summary.demoItems++;
    }
  }

  if (opts.admin) summary.adminCreated = (await ensureAdmin(opts.admin.email, opts.admin.password)).created;
  return summary;
}
```

`scripts/seed.ts`:
```ts
import { seedDefaults } from '../src/lib/seed';

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) console.warn('ADMIN_EMAIL / ADMIN_PASSWORD not set: skipping admin creation.');
  const result = await seedDefaults({
    admin: email && password ? { email, password } : undefined,
    demo: process.argv.includes('--demo'),
  });
  console.log('Seed complete:', result);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

- [ ] **Step 5: Run tests**

Run: `npx vitest run tests/seed.test.ts`
Expected: all pass. Then run the whole suite: `npx vitest run` → all green.

- [ ] **Step 6: Try the CLI against a real file database**

PowerShell:
```powershell
$env:ADMIN_EMAIL='owner@example.com'; $env:ADMIN_PASSWORD='a-long-password-1'; npx tsx scripts/seed.ts --demo
```
Expected: `Seed complete: { categories: 12, pages: 3, settingsFilled: 9, demoItems: 5, adminCreated: true }` and a `data/app.db` file. Running it again prints zeros and `adminCreated: false`.

- [ ] **Step 7: Commit**

```bash
git add -- .
git commit -m "feat: add idempotent seed with categories, pages, settings and demo items" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 9: Public shell: locale routing, legacy redirects, theme, header/footer

**Files:**
- Create: `src/lib/site.ts`, `src/lib/redirects.ts`, `src/proxy.ts`, `src/components/SiteHeader.tsx`, `SiteFooter.tsx`, `LanguageSwitcher.tsx`, `src/app/[locale]/layout.tsx`, `src/app/[locale]/not-found.tsx`, `src/app/[locale]/[...rest]/page.tsx`
- Modify: `src/app/globals.css`
- Delete: `src/app/layout.tsx`, `src/app/page.tsx` (the public and admin areas each get their own root layout)
- Test: `tests/site.test.ts`, `tests/redirects.test.ts`

**Interfaces:**
- Consumes: `makeT`, `resolveLocale`, `getSettings`, `Settings`, `telHref`, `LOCALES`.
- Produces:
  - `SHOP_NAME`, `localePath(locale, path?)`, `formatPrice(price, locale): string | null` (null when price ≤ 0), `formatDate(ms, locale): string`
  - `pickLocale(acceptLanguage: string | null | undefined): Locale`, `legacyRedirect(pathname): string | null`, `routeRedirect(pathname, search, acceptLanguage): {status: 301 | 307; location: string} | null`
  - `<SiteHeader locale />`, `<SiteFooter locale settings />`, `<LanguageSwitcher locale />`
  - Route layout at `/[locale]` that sets `<html lang>`, loads fonts and renders header/footer around pages; `export const dynamic = 'force-dynamic'`.

- [ ] **Step 1: Write failing tests**

`tests/site.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { localePath, formatPrice, formatDate } from '@/lib/site';

describe('site helpers', () => {
  it('builds locale paths', () => {
    expect(localePath('vi')).toBe('/vi');
    expect(localePath('vi', '/')).toBe('/vi');
    expect(localePath('en', '/menu')).toBe('/en/menu');
    expect(localePath('en', 'menu')).toBe('/en/menu');
  });

  it('formats prices and hides zero prices', () => {
    expect(formatPrice(28000, 'vi')).toMatch(/^28[.,  ]?000₫$/);
    expect(formatPrice(28000, 'en')).toBe('28,000 VND');
    expect(formatPrice(0, 'vi')).toBeNull();
  });

  it('formats dates in the shop time zone', () => {
    expect(formatDate(Date.UTC(2026, 8, 24, 12), 'en')).toContain('2026');
  });
});
```

`tests/redirects.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { pickLocale, legacyRedirect, routeRedirect } from '@/lib/redirects';

describe('pickLocale', () => {
  it('prefers the first supported language in Accept-Language', () => {
    expect(pickLocale('en-US,en;q=0.9')).toBe('en');
    expect(pickLocale('vi-VN,vi;q=0.9,en;q=0.8')).toBe('vi');
    expect(pickLocale('fr-FR,en;q=0.5')).toBe('en');
  });
  it('defaults to Vietnamese', () => {
    expect(pickLocale('fr-FR')).toBe('vi');
    expect(pickLocale('')).toBe('vi');
    expect(pickLocale(null)).toBe('vi');
  });
});

describe('legacyRedirect', () => {
  it.each([
    ['/banh-kem', '/vi/menu#banh-kem'],
    ['/banh-kem/banh-kem-cho-nu/', '/vi/menu#banh-kem'],
    ['/banh-trung-thu', '/vi/menu#banh-trung-thu'],
    ['/banh-bao-si', '/vi/wholesale'],
    ['/gioi-thieu', '/vi/about'],
    ['/teabreak', '/vi/teabreak'],
    ['/lien-he', '/vi/contact'],
    ['/cua-hang-banh', '/vi/menu'],
    ['/product-category/tiramisu', '/vi/menu'],
    ['/san-pham/tiramisu-premium', '/vi/menu'],
    ['/blog/bai-viet', '/vi/news'],
  ])('%s -> %s', (from, to) => {
    expect(legacyRedirect(from)).toBe(to);
  });

  it('ignores new-site paths', () => {
    expect(legacyRedirect('/vi/menu')).toBeNull();
    expect(legacyRedirect('/')).toBeNull();
  });
});

describe('routeRedirect', () => {
  it('redirects the bare root to the visitor language', () => {
    expect(routeRedirect('/', '', 'en-US')).toEqual({ status: 307, location: '/en' });
    expect(routeRedirect('/', '?utm=1', 'vi')).toEqual({ status: 307, location: '/vi?utm=1' });
  });
  it('prefixes unprefixed paths and keeps the query', () => {
    expect(routeRedirect('/menu', '?a=b', 'en')).toEqual({ status: 307, location: '/en/menu?a=b' });
  });
  it('sends legacy WordPress URLs permanently', () => {
    expect(routeRedirect('/gioi-thieu', '', 'en')).toEqual({ status: 301, location: '/vi/about' });
  });
  it('leaves locale paths, admin, uploads, assets and Next internals alone', () => {
    for (const p of ['/vi', '/en/menu', '/admin/login', '/uploads/2026/09/x.webp', '/_next/static/a.js', '/favicon.ico', '/sitemap.xml', '/robots.txt']) {
      expect(routeRedirect(p, '', 'en')).toBeNull();
    }
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run tests/site.test.ts tests/redirects.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement site helpers and redirects**

`src/lib/site.ts`:
```ts
import type { Locale } from '@/lib/i18n/locales';

export const SHOP_NAME = 'Tiệm Bánh Kim Như';

export function localePath(locale: Locale, path = ''): string {
  const clean = path === '' || path === '/' ? '' : path.startsWith('/') ? path : `/${path}`;
  return `/${locale}${clean}`;
}

export function formatPrice(price: number, locale: Locale): string | null {
  if (price <= 0) return null;
  const n = new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US').format(price);
  return locale === 'vi' ? `${n}₫` : `${n} VND`;
}

export function formatDate(ms: number, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'long', timeZone: 'Asia/Ho_Chi_Minh' }).format(ms);
}
```

`src/lib/redirects.ts`:
```ts
import { DEFAULT_LOCALE, isLocale, type Locale } from '@/lib/i18n/locales';

export function pickLocale(acceptLanguage: string | null | undefined): Locale {
  for (const part of (acceptLanguage ?? '').split(',')) {
    const lang = part.split(';')[0].trim().toLowerCase().slice(0, 2);
    if (lang === 'vi' || lang === 'en') return lang;
  }
  return DEFAULT_LOCALE;
}

// Old WordPress/WooCommerce URLs. Reconcile with the real sitemap in Task 14.
export const LEGACY_RULES: Array<{ test: RegExp; to: string }> = [
  { test: /^\/banh-kem(\/|$)/, to: '/vi/menu#banh-kem' },
  { test: /^\/banh-trung-thu(\/|$)/, to: '/vi/menu#banh-trung-thu' },
  { test: /^\/banh-bao-si(\/|$)/, to: '/vi/wholesale' },
  { test: /^\/gioi-thieu(\/|$)/, to: '/vi/about' },
  { test: /^\/teabreak(\/|$)/, to: '/vi/teabreak' },
  { test: /^\/lien-he(\/|$)/, to: '/vi/contact' },
  { test: /^\/(cua-hang-banh|cua-hang|shop|san-pham|product|product-category|danh-muc-san-pham)(\/|$)/, to: '/vi/menu' },
  { test: /^\/(tin-tuc|blog)(\/|$)/, to: '/vi/news' },
];

export function legacyRedirect(pathname: string): string | null {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  for (const rule of LEGACY_RULES) if (rule.test.test(p)) return rule.to;
  return null;
}

const PASS_THROUGH = /^\/(admin|uploads|_next|api)(\/|$)/;

export function routeRedirect(
  pathname: string,
  search: string,
  acceptLanguage: string | null | undefined,
): { status: 301 | 307; location: string } | null {
  if (PASS_THROUGH.test(pathname) || /\.[a-z0-9]+$/i.test(pathname)) return null;
  const legacy = legacyRedirect(pathname);
  if (legacy) return { status: 301, location: legacy };
  const first = pathname.split('/')[1] ?? '';
  if (isLocale(first)) return null;
  const locale = pickLocale(acceptLanguage);
  return { status: 307, location: `/${locale}${pathname === '/' ? '' : pathname}${search}` };
}
```

- [ ] **Step 4: Run tests and commit**

Run: `npx vitest run tests/site.test.ts tests/redirects.test.ts` → all pass.
```bash
git add -- .
git commit -m "feat: add locale and legacy URL redirect logic" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

- [ ] **Step 5: Add the proxy**

Check the Next version noted in Task 1. On Next 16 the file is `src/proxy.ts` exporting `proxy`; on Next 15 it is `src/middleware.ts` exporting `middleware` (same body).

`src/proxy.ts`:
```ts
import { NextResponse, type NextRequest } from 'next/server';
import { routeRedirect } from '@/lib/redirects';

export function proxy(req: NextRequest) {
  const r = routeRedirect(req.nextUrl.pathname, req.nextUrl.search, req.headers.get('accept-language'));
  if (!r) return NextResponse.next();
  return NextResponse.redirect(new URL(r.location, req.url), r.status);
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
```

- [ ] **Step 6: Theme**

Replace `src/app/globals.css`:
```css
@import "tailwindcss";

@theme {
  --color-cream: #fbf5ea;
  --color-butter: #f3e3c3;
  --color-caramel: #c68b4b;
  --color-caramel-dark: #8a5522;
  --color-cocoa: #4a2f22;
  --color-berry: #b5483a;
  --font-serif: var(--font-serif-loaded), Georgia, serif;
  --font-sans: var(--font-sans-loaded), system-ui, sans-serif;
}

body {
  background: var(--color-cream);
  color: var(--color-cocoa);
  font-family: var(--font-sans);
}

h1, h2, h3 {
  font-family: var(--font-serif);
}

.prose-content p { margin: 0 0 1rem; line-height: 1.7; }
.prose-content h2 { font-size: 1.5rem; font-weight: 700; margin: 1.5rem 0 0.75rem; }
.prose-content h3 { font-size: 1.25rem; font-weight: 700; margin: 1.25rem 0 0.5rem; }
.prose-content ul { list-style: disc; padding-left: 1.25rem; margin: 0 0 1rem; }
.prose-content ol { list-style: decimal; padding-left: 1.25rem; margin: 0 0 1rem; }
.prose-content a { color: var(--color-caramel-dark); text-decoration: underline; }
.prose-content img { max-width: 100%; border-radius: 0.75rem; margin: 1rem 0; }
.prose-content blockquote { border-left: 4px solid var(--color-caramel); padding-left: 1rem; font-style: italic; margin: 0 0 1rem; }
```

- [ ] **Step 7: Components**

`src/components/LanguageSwitcher.tsx`:
```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LOCALES, type Locale } from '@/lib/i18n/locales';

const LABELS: Record<Locale, string> = { vi: 'Tiếng Việt', en: 'English' };

export function LanguageSwitcher({ locale }: { locale: Locale }) {
  const pathname = usePathname() ?? '/';
  const rest = pathname.replace(/^\/(vi|en)(?=\/|$)/, '');
  return (
    <div className="flex overflow-hidden rounded-full border border-cocoa/20 text-xs font-semibold">
      {LOCALES.map((l) => (
        <Link
          key={l}
          href={`/${l}${rest}`}
          hrefLang={l}
          aria-label={LABELS[l]}
          aria-current={l === locale ? 'true' : undefined}
          className={`px-3 py-1.5 ${l === locale ? 'bg-cocoa text-cream' : 'hover:bg-butter'}`}
        >
          {l.toUpperCase()}
        </Link>
      ))}
    </div>
  );
}
```

`src/components/SiteHeader.tsx`:
```tsx
import Link from 'next/link';
import type { Locale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { localePath, SHOP_NAME } from '@/lib/site';
import { LanguageSwitcher } from './LanguageSwitcher';

const LINKS = [
  ['', 'nav.home'],
  ['/menu', 'nav.menu'],
  ['/gallery', 'nav.gallery'],
  ['/news', 'nav.news'],
  ['/teabreak', 'nav.teabreak'],
  ['/wholesale', 'nav.wholesale'],
  ['/about', 'nav.about'],
  ['/contact', 'nav.contact'],
] as const;

export function SiteHeader({ locale }: { locale: Locale }) {
  const t = makeT(locale);
  const nav = LINKS.map(([path, key]) => (
    <Link key={key} href={localePath(locale, path)} className="rounded-full px-3 py-1.5 text-sm font-medium hover:bg-butter">
      {t(key)}
    </Link>
  ));
  return (
    <header className="sticky top-0 z-30 border-b border-cocoa/10 bg-cream/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href={localePath(locale)} className="font-serif text-xl font-bold">
          {SHOP_NAME}
        </Link>
        <nav className="hidden items-center gap-1 lg:flex">{nav}</nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher locale={locale} />
          <details className="relative lg:hidden">
            <summary aria-label={t('nav.open')} className="cursor-pointer list-none rounded-full border border-cocoa/20 px-3 py-1.5 text-sm">
              ☰
            </summary>
            <nav className="absolute right-0 mt-2 flex w-56 flex-col rounded-xl border border-cocoa/10 bg-cream p-2 shadow-lg">{nav}</nav>
          </details>
        </div>
      </div>
    </header>
  );
}
```

`src/components/SiteFooter.tsx`:
```tsx
import type { Locale } from '@/lib/i18n/locales';
import { telHref, type Settings } from '@/lib/content/settings';
import { makeT } from '@/lib/i18n/ui-strings';
import { SHOP_NAME } from '@/lib/site';

const SOCIAL = [
  ['zalo', 'common.zalo'],
  ['facebook', 'common.facebook'],
  ['tiktok', 'common.tiktok'],
] as const;

export function SiteFooter({ locale, settings }: { locale: Locale; settings: Settings }) {
  const t = makeT(locale);
  return (
    <footer className="mt-16 border-t border-cocoa/10 bg-butter/50">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 md:grid-cols-3">
        <div>
          <p className="font-serif text-xl font-bold">{SHOP_NAME}</p>
          {settings.tagline && <p className="mt-2 text-sm">{settings.tagline}</p>}
        </div>
        <div className="space-y-1 text-sm">
          {settings.address && <p>{settings.address}</p>}
          {settings.phone && (
            <p>
              <a className="underline" href={telHref(settings.phone)}>
                {settings.phone}
              </a>
            </p>
          )}
          {settings.email && (
            <p>
              <a className="underline" href={`mailto:${settings.email}`}>
                {settings.email}
              </a>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          {SOCIAL.map(([key, label]) =>
            settings[key] ? (
              <a key={key} className="underline" href={settings[key]} target="_blank" rel="noopener noreferrer">
                {t(label)}
              </a>
            ) : null,
          )}
        </div>
      </div>
      <p className="border-t border-cocoa/10 py-4 text-center text-xs">
        © {new Date().getFullYear()} {SHOP_NAME}. {t('footer.rights')}
      </p>
    </footer>
  );
}
```

- [ ] **Step 8: Locale layout, not-found and catch-all**

Delete the scaffold's `src/app/layout.tsx` and `src/app/page.tsx`.

`src/app/[locale]/layout.tsx`:
```tsx
import type { Metadata } from 'next';
import { Be_Vietnam_Pro, Playfair_Display } from 'next/font/google';
import { getSettings } from '@/lib/content/settings';
import { getConfig } from '@/lib/config';
import { resolveLocale } from '@/lib/i18n/route';
import { SHOP_NAME } from '@/lib/site';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import '../globals.css';

export const dynamic = 'force-dynamic';

const serif = Playfair_Display({ subsets: ['latin', 'vietnamese'], variable: '--font-serif-loaded' });
const sans = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600', '700'], variable: '--font-sans-loaded' });

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  return {
    metadataBase: new URL(getConfig().siteUrl),
    title: { default: SHOP_NAME, template: `%s · ${SHOP_NAME}` },
    description: getSettings(locale).tagline || SHOP_NAME,
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const locale = await resolveLocale(params);
  const settings = getSettings(locale);
  return (
    <html lang={locale} className={`${serif.variable} ${sans.variable}`}>
      <body className="min-h-screen antialiased">
        <SiteHeader locale={locale} />
        {children}
        <SiteFooter locale={locale} settings={settings} />
      </body>
    </html>
  );
}
```

`src/app/[locale]/not-found.tsx` (bilingual, because `not-found` cannot read route params):
```tsx
import Link from 'next/link';
import { t } from '@/lib/i18n/ui-strings';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-24 text-center">
      <h1 className="text-3xl font-bold">
        {t('vi', 'notfound.title')} / {t('en', 'notfound.title')}
      </h1>
      <p className="mt-6 flex justify-center gap-4">
        <Link className="underline" href="/vi">{t('vi', 'notfound.back')}</Link>
        <Link className="underline" href="/en">{t('en', 'notfound.back')}</Link>
      </p>
    </main>
  );
}
```

`src/app/[locale]/[...rest]/page.tsx` (turns unknown URLs under a valid locale into the styled 404):
```tsx
import { notFound } from 'next/navigation';

export default function CatchAll() {
  notFound();
}
```

- [ ] **Step 9: Verify**

Run: `npx tsc --noEmit` → no errors. (A temporary error about a missing `[locale]/page.tsx` is fine until Task 10; the type check must not report errors in the files above.)

- [ ] **Step 10: Commit**

```bash
git add -- .
git commit -m "feat: add public shell (locale routing, theme, header, footer)" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 10: Public pages

**Files:**
- Create: `src/components/SmartImage.tsx`, `MenuCard.tsx`, `ContactButtons.tsx`, `GalleryGrid.tsx`, `ContentPage.tsx`, `src/app/[locale]/page.tsx`, `menu/page.tsx`, `gallery/page.tsx`, `news/page.tsx`, `news/[slug]/page.tsx`, `teabreak/page.tsx`, `wholesale/page.tsx`, `about/page.tsx`, `contact/page.tsx`, `src/app/sitemap.ts`, `src/app/robots.ts`

**Interfaces:**
- Consumes: `getMenuSections`, `listMenuItems`, `listCategoryTree`, `listGallery`, `listPosts`, `getPostBySlug`, `getPage`, `getSettings`, `renderMarkdown`, `imageUrl`, `makeT`, `formatPrice`, `formatDate`, `localePath`, `resolveLocale`.
- Produces: the public routes `/[locale]`, `/menu`, `/gallery`, `/news`, `/news/[slug]`, `/teabreak`, `/wholesale`, `/about`, `/contact`, `/sitemap.xml`, `/robots.txt`.

These are server-rendered UI over already-tested services, so the verification is type-check, build, a seeded dev-server check, and the Playwright smoke test in Task 16.

- [ ] **Step 1: Shared components**

`src/components/SmartImage.tsx`:
```tsx
/* eslint-disable @next/next/no-img-element */
export function SmartImage({ src, alt, className = '' }: { src: string | null | undefined; alt: string; className?: string }) {
  if (!src) {
    return (
      <div aria-hidden className={`flex items-center justify-center bg-butter text-caramel-dark ${className}`}>
        <svg viewBox="0 0 64 64" className="h-1/3 w-1/3 max-w-16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 34h44v16a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V34Z" />
          <path d="M10 34c0-6 5-10 11-10h22c6 0 11 4 11 10" />
          <path d="M32 24v-8M32 16c-2-3 0-6 0-6s2 3 0 6Z" />
        </svg>
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" className={`object-cover ${className}`} />;
}
```

`src/components/MenuCard.tsx`:
```tsx
import type { LocalizedMenuItem } from '@/lib/content/menu';
import type { Locale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { formatPrice } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';
import { SmartImage } from './SmartImage';

export function MenuCard({ item, locale }: { item: LocalizedMenuItem; locale: Locale }) {
  const t = makeT(locale);
  const price = formatPrice(item.price, locale);
  return (
    <article className="overflow-hidden rounded-2xl border border-cocoa/10 bg-white shadow-sm">
      <div className="relative">
        <SmartImage src={imageUrl(item.image)} alt={item.name} className="aspect-[4/3] w-full" />
        {!item.isAvailable && (
          <span className="absolute left-3 top-3 rounded-full bg-cocoa px-3 py-1 text-xs text-cream">{t('common.unavailable')}</span>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-serif text-lg font-semibold">{item.name}</h3>
        {item.description && <p className="mt-1 line-clamp-3 text-sm text-cocoa/80">{item.description}</p>}
        <p className="mt-3 font-semibold text-caramel-dark">{price ?? t('common.contactPrice')}</p>
      </div>
    </article>
  );
}
```

`src/components/ContactButtons.tsx`:
```tsx
import { telHref, type Settings } from '@/lib/content/settings';
import type { Locale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';

export function ContactButtons({ locale, settings }: { locale: Locale; settings: Settings }) {
  const t = makeT(locale);
  const items: Array<{ href: string; label: string; primary?: boolean }> = [];
  if (settings.phone) items.push({ href: telHref(settings.phone), label: `${t('common.callNow')} ${settings.phone}`, primary: true });
  if (settings.zalo) items.push({ href: settings.zalo, label: t('common.zalo') });
  if (settings.facebook) items.push({ href: settings.facebook, label: t('common.facebook') });
  if (settings.tiktok) items.push({ href: settings.tiktok, label: t('common.tiktok') });
  if (settings.email) items.push({ href: `mailto:${settings.email}`, label: t('common.email') });
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-3">
      {items.map((i) => (
        <a
          key={i.label}
          href={i.href}
          {...(i.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          className={`rounded-full px-5 py-2.5 text-sm font-semibold ${i.primary ? 'bg-caramel-dark text-white hover:bg-cocoa' : 'border border-cocoa/30 hover:bg-butter'}`}
        >
          {i.label}
        </a>
      ))}
    </div>
  );
}
```

`src/components/GalleryGrid.tsx`:
```tsx
'use client';

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from 'react';

type Img = { id: number; src: string; alt: string; caption: string };

export function GalleryGrid({ images, closeLabel }: { images: Img[]; closeLabel: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState<Img | null>(null);
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {images.map((img) => (
          <li key={img.id}>
            <button
              type="button"
              onClick={() => {
                setActive(img);
                ref.current?.showModal();
              }}
              className="block w-full overflow-hidden rounded-xl"
            >
              <img src={img.src} alt={img.alt} loading="lazy" className="aspect-square w-full object-cover transition hover:scale-105" />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={ref}
        onClose={() => setActive(null)}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
        className="m-auto max-h-[92vh] max-w-[92vw] rounded-xl bg-cocoa p-2 backdrop:bg-black/70"
      >
        {active && (
          <figure>
            <img src={active.src} alt={active.alt} className="max-h-[78vh] max-w-full rounded-lg" />
            {active.caption && <figcaption className="p-2 text-center text-sm text-cream">{active.caption}</figcaption>}
          </figure>
        )}
        <form method="dialog" className="text-center">
          <button className="mt-2 rounded-full bg-cream px-4 py-1 text-sm text-cocoa">{closeLabel}</button>
        </form>
      </dialog>
    </>
  );
}
```

`src/components/ContentPage.tsx`:
```tsx
import { notFound } from 'next/navigation';
import { getPage, type PageKey } from '@/lib/content/pages';
import { getSettings } from '@/lib/content/settings';
import type { Locale } from '@/lib/i18n/locales';
import { renderMarkdown } from '@/lib/markdown';
import { ContactButtons } from './ContactButtons';

export function ContentPage({ locale, pageKey, extra }: { locale: Locale; pageKey: PageKey; extra?: React.ReactNode }) {
  const page = getPage(locale, pageKey);
  if (!page) notFound();
  const settings = getSettings(locale);
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="mb-6 text-4xl font-bold">{page.title}</h1>
      <div className="prose-content" dangerouslySetInnerHTML={{ __html: renderMarkdown(page.body) }} />
      {extra}
      <div className="mt-8">
        <ContactButtons locale={locale} settings={settings} />
      </div>
    </main>
  );
}
```

- [ ] **Step 2: Home page**

`src/app/[locale]/page.tsx`:
```tsx
import Link from 'next/link';
import { ContactButtons } from '@/components/ContactButtons';
import { MenuCard } from '@/components/MenuCard';
import { SmartImage } from '@/components/SmartImage';
import { listCategoryTree } from '@/lib/content/categories';
import { listMenuItems } from '@/lib/content/menu';
import { listPosts } from '@/lib/content/posts';
import { getSettings } from '@/lib/content/settings';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { formatDate, localePath, SHOP_NAME } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const s = getSettings(locale);
  const featured = listMenuItems(locale, { featuredOnly: true, limit: 8 });
  const news = listPosts(locale, { publishedOnly: true, limit: 3 });
  const seasonal = listCategoryTree(locale).find((c) => c.isSeasonal);
  const menuHref = localePath(locale, '/menu');

  return (
    <main>
      <section className="bg-butter/60">
        <div className="mx-auto max-w-6xl px-4 py-16 md:py-24">
          <p className="text-sm font-semibold uppercase tracking-widest text-caramel-dark">{SHOP_NAME}</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-bold leading-tight md:text-5xl">{s.tagline || SHOP_NAME}</h1>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={menuHref} className="rounded-full bg-cocoa px-6 py-3 text-sm font-semibold text-cream hover:bg-caramel-dark">
              {t('home.viewMenu')}
            </Link>
          </div>
          <div className="mt-6">
            <ContactButtons locale={locale} settings={s} />
          </div>
        </div>
      </section>

      {s.seasonalBannerEnabled === '1' && (s.seasonalBannerTitle || s.seasonalBannerText) && (
        <section className="mx-auto mt-8 max-w-6xl px-4">
          <div className="rounded-2xl bg-berry p-6 text-cream md:p-8">
            <h2 className="text-2xl font-bold">{s.seasonalBannerTitle}</h2>
            {s.seasonalBannerText && <p className="mt-2 whitespace-pre-line">{s.seasonalBannerText}</p>}
            <Link href={seasonal ? `${menuHref}#${seasonal.slug}` : menuHref} className="mt-4 inline-block rounded-full bg-cream px-5 py-2 text-sm font-semibold text-cocoa">
              {t('home.seasonalCta')}
            </Link>
          </div>
        </section>
      )}

      {featured.length > 0 && (
        <section className="mx-auto mt-14 max-w-6xl px-4">
          <h2 className="mb-6 text-3xl font-bold">{t('home.featured')}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((item) => (
              <MenuCard key={item.id} item={item} locale={locale} />
            ))}
          </div>
        </section>
      )}

      {(s.aboutText || s.openingHours) && (
        <section className="mx-auto mt-14 grid max-w-6xl gap-8 px-4 md:grid-cols-2">
          {s.aboutText && (
            <div>
              <h2 className="mb-3 text-3xl font-bold">{t('home.aboutTitle')}</h2>
              <p className="whitespace-pre-line leading-relaxed">{s.aboutText}</p>
            </div>
          )}
          {s.openingHours && (
            <div>
              <h2 className="mb-3 text-3xl font-bold">{t('home.hours')}</h2>
              <p className="whitespace-pre-line leading-relaxed">{s.openingHours}</p>
            </div>
          )}
        </section>
      )}

      {news.length > 0 && (
        <section className="mx-auto mt-14 max-w-6xl px-4">
          <h2 className="mb-6 text-3xl font-bold">{t('home.latestNews')}</h2>
          <div className="grid gap-5 md:grid-cols-3">
            {news.map((p) => (
              <Link key={p.id} href={localePath(locale, `/news/${p.slug}`)} className="overflow-hidden rounded-2xl border border-cocoa/10 bg-white shadow-sm">
                <SmartImage src={imageUrl(p.coverImage)} alt={p.title} className="aspect-[16/9] w-full" />
                <div className="p-4">
                  <p className="text-xs text-cocoa/60">{p.publishedAt ? formatDate(p.publishedAt, locale) : ''}</p>
                  <h3 className="mt-1 font-serif text-lg font-semibold">{p.title}</h3>
                  {p.excerpt && <p className="mt-1 line-clamp-2 text-sm text-cocoa/80">{p.excerpt}</p>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
```

- [ ] **Step 3: Menu, gallery and news pages**

`src/app/[locale]/menu/page.tsx`:
```tsx
import type { Metadata } from 'next';
import { ContactButtons } from '@/components/ContactButtons';
import { MenuCard } from '@/components/MenuCard';
import { getMenuSections } from '@/lib/content/menu';
import { getSettings } from '@/lib/content/settings';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: makeT(await resolveLocale(params))('menu.title') };
}

export default async function MenuPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const sections = getMenuSections(locale);
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-4xl font-bold">{t('menu.title')}</h1>
      <p className="mt-2 text-cocoa/80">{t('menu.orderHint')}</p>
      {sections.length === 0 ? (
        <p className="mt-10">{t('menu.empty')}</p>
      ) : (
        <>
          <nav className="mt-6 flex flex-wrap gap-2">
            {sections.map((s) => (
              <a key={s.categoryId} href={`#${s.slug}`} className="rounded-full border border-cocoa/20 px-4 py-1.5 text-sm hover:bg-butter">
                {s.title}
              </a>
            ))}
          </nav>
          {sections.map((s) => (
            <section key={s.categoryId} id={s.slug} className="mt-12 scroll-mt-24">
              <h2 className="mb-5 text-2xl font-bold">{s.title}</h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {s.items.map((item) => (
                  <MenuCard key={item.id} item={item} locale={locale} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
      <div className="mt-14">
        <ContactButtons locale={locale} settings={getSettings(locale)} />
      </div>
    </main>
  );
}
```

`src/app/[locale]/gallery/page.tsx`:
```tsx
import type { Metadata } from 'next';
import { GalleryGrid } from '@/components/GalleryGrid';
import { listGallery } from '@/lib/content/gallery';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { SHOP_NAME } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: makeT(await resolveLocale(params))('gallery.title') };
}

export default async function GalleryPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const images = listGallery(locale).map((g) => ({
    id: g.id,
    src: imageUrl(g.image)!,
    alt: g.caption || SHOP_NAME,
    caption: g.caption,
  }));
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="mb-8 text-4xl font-bold">{t('gallery.title')}</h1>
      {images.length === 0 ? <p>{t('gallery.empty')}</p> : <GalleryGrid images={images} closeLabel={t('gallery.close')} />}
    </main>
  );
}
```

`src/app/[locale]/news/page.tsx`:
```tsx
import type { Metadata } from 'next';
import Link from 'next/link';
import { SmartImage } from '@/components/SmartImage';
import { listPosts } from '@/lib/content/posts';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { formatDate, localePath } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: makeT(await resolveLocale(params))('news.title') };
}

export default async function NewsPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const posts = listPosts(locale, { publishedOnly: true });
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="mb-8 text-4xl font-bold">{t('news.title')}</h1>
      {posts.length === 0 ? (
        <p>{t('news.empty')}</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <Link key={p.id} href={localePath(locale, `/news/${p.slug}`)} className="overflow-hidden rounded-2xl border border-cocoa/10 bg-white shadow-sm">
              <SmartImage src={imageUrl(p.coverImage)} alt={p.title} className="aspect-[16/9] w-full" />
              <div className="p-5">
                <p className="text-xs text-cocoa/60">{p.publishedAt ? formatDate(p.publishedAt, locale) : ''}</p>
                <h2 className="mt-1 font-serif text-xl font-semibold">{p.title}</h2>
                {p.excerpt && <p className="mt-2 text-sm text-cocoa/80">{p.excerpt}</p>}
                <p className="mt-3 text-sm font-semibold text-caramel-dark">{t('common.readMore')}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
```

`src/app/[locale]/news/[slug]/page.tsx`:
```tsx
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SmartImage } from '@/components/SmartImage';
import { getPostBySlug } from '@/lib/content/posts';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { renderMarkdown } from '@/lib/markdown';
import { formatDate, localePath } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = await resolveLocale(Promise.resolve({ locale: raw }));
  const post = getPostBySlug(locale, slug);
  return post ? { title: post.title, description: post.excerpt || undefined } : {};
}

export default async function PostPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const locale = await resolveLocale(Promise.resolve({ locale: raw }));
  const post = getPostBySlug(locale, slug);
  if (!post) notFound();
  const t = makeT(locale);
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Link href={localePath(locale, '/news')} className="text-sm text-caramel-dark underline">
        {t('news.back')}
      </Link>
      <h1 className="mt-4 text-4xl font-bold">{post.title}</h1>
      <p className="mt-2 text-sm text-cocoa/60">{post.publishedAt ? formatDate(post.publishedAt, locale) : ''}</p>
      {post.coverImage && <SmartImage src={imageUrl(post.coverImage)} alt={post.title} className="mt-6 aspect-[16/9] w-full rounded-2xl" />}
      <div className="prose-content mt-8" dangerouslySetInnerHTML={{ __html: renderMarkdown(post.body) }} />
    </main>
  );
}
```

- [ ] **Step 4: Content pages, about and contact**

`src/app/[locale]/teabreak/page.tsx`:
```tsx
import type { Metadata } from 'next';
import { ContentPage } from '@/components/ContentPage';
import { getPage } from '@/lib/content/pages';
import { resolveLocale } from '@/lib/i18n/route';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getPage(await resolveLocale(params), 'teabreak')?.title };
}

export default async function TeabreakPage({ params }: Props) {
  return <ContentPage locale={await resolveLocale(params)} pageKey="teabreak" />;
}
```

`src/app/[locale]/wholesale/page.tsx`: identical, replacing `teabreak` with `wholesale` and `TeabreakPage` with `WholesalePage`.

`src/app/[locale]/about/page.tsx`:
```tsx
import type { Metadata } from 'next';
import { ContentPage } from '@/components/ContentPage';
import { getPage } from '@/lib/content/pages';
import { getSettings } from '@/lib/content/settings';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getPage(await resolveLocale(params), 'about')?.title };
}

export default async function AboutPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const certs = getSettings(locale)
    .certifications.split('\n')
    .map((c) => c.trim())
    .filter(Boolean);
  return (
    <ContentPage
      locale={locale}
      pageKey="about"
      extra={
        certs.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-3 text-2xl font-bold">{t('about.certifications')}</h2>
            <ul className="flex flex-wrap gap-2">
              {certs.map((c) => (
                <li key={c} className="rounded-full border border-caramel-dark px-4 py-1.5 text-sm font-semibold text-caramel-dark">
                  {c}
                </li>
              ))}
            </ul>
          </section>
        )
      }
    />
  );
}
```

`src/app/[locale]/contact/page.tsx`:
```tsx
import type { Metadata } from 'next';
import { ContactButtons } from '@/components/ContactButtons';
import { getSettings } from '@/lib/content/settings';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: makeT(await resolveLocale(params))('contact.title') };
}

export default async function ContactPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const s = getSettings(locale);
  const rows: Array<[string, string]> = [
    [t('contact.address'), s.address],
    [t('contact.phone'), s.phone],
    [t('contact.email'), s.email],
    [t('contact.hours'), s.openingHours],
    [t('contact.delivery'), s.deliveryNote],
  ];
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="mb-8 text-4xl font-bold">{t('contact.title')}</h1>
      <dl className="space-y-5">
        {rows
          .filter(([, v]) => v)
          .map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm font-semibold uppercase tracking-wide text-caramel-dark">{label}</dt>
              <dd className="mt-1 whitespace-pre-line">{value}</dd>
            </div>
          ))}
      </dl>
      {s.mapLink && (
        <p className="mt-6">
          <a href={s.mapLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-caramel-dark underline">
            {t('contact.map')}
          </a>
        </p>
      )}
      <div className="mt-8">
        <ContactButtons locale={locale} settings={s} />
      </div>
    </main>
  );
}
```

- [ ] **Step 5: Sitemap and robots**

`src/app/sitemap.ts`:
```ts
import type { MetadataRoute } from 'next';
import { getConfig } from '@/lib/config';
import { listPosts } from '@/lib/content/posts';
import { LOCALES } from '@/lib/i18n/locales';
import { localePath } from '@/lib/site';

export const dynamic = 'force-dynamic';

const PATHS = ['', '/menu', '/gallery', '/news', '/teabreak', '/wholesale', '/about', '/contact'];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getConfig().siteUrl.replace(/\/$/, '');
  const pages = LOCALES.flatMap((l) => PATHS.map((p) => ({ url: `${base}${localePath(l, p)}` })));
  const posts = listPosts('vi', { publishedOnly: true }).flatMap((p) =>
    LOCALES.map((l) => ({ url: `${base}${localePath(l, `/news/${p.slug}`)}`, lastModified: p.publishedAt ? new Date(p.publishedAt) : undefined })),
  );
  return [...pages, ...posts];
}
```

`src/app/robots.ts`:
```ts
import type { MetadataRoute } from 'next';
import { getConfig } from '@/lib/config';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/uploads-private'] },
    sitemap: `${getConfig().siteUrl.replace(/\/$/, '')}/sitemap.xml`,
  };
}
```

- [ ] **Step 6: Verify types and build**

Run: `npx tsc --noEmit && npm run build`
Expected: no type errors; build succeeds. All `[locale]` routes should be listed as dynamic (`ƒ`).

- [ ] **Step 7: Verify against a seeded dev server**

PowerShell:
```powershell
$env:ADMIN_EMAIL='owner@example.com'; $env:ADMIN_PASSWORD='a-long-password-1'
npx tsx scripts/seed.ts --demo
npm run dev
```
In a second shell (Git Bash):
```bash
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" -H "Accept-Language: en" http://localhost:3000/
curl -s http://localhost:3000/vi/menu | grep -o "Tiramisu Premium" | head -1
curl -s http://localhost:3000/en/menu | grep -o "Menu" | head -1
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:3000/gioi-thieu
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/vi/does-not-exist
curl -s http://localhost:3000/sitemap.xml | head -5
```
Expected, in order: `307 http://localhost:3000/en`; `Tiramisu Premium`; `Menu`; `301 http://localhost:3000/vi/about`; `404`; XML urlset with `/vi` and `/en` URLs. Also open `http://localhost:3000/vi` in a browser at phone width (about 390 px): header collapses to the ☰ menu, no horizontal scrolling. Stop the dev server afterwards.

- [ ] **Step 8: Commit**

```bash
git add -- .
git commit -m "feat: add public pages (home, menu, gallery, news, teabreak, wholesale, about, contact)" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 11: Admin shell, login, form helpers and the translations editor

**Files:**
- Create: `src/lib/admin/form.ts`, `src/lib/admin/action-helpers.ts`, `src/components/admin/styles.ts`, `fields.tsx`, `ui.tsx`, `src/app/admin/layout.tsx`, `src/app/admin/login/page.tsx`, `LoginForm.tsx`, `actions.ts`, `src/app/admin/(panel)/layout.tsx`, `page.tsx`, `translations/page.tsx`, `translations/TranslationsTable.tsx`, `translations/actions.ts`
- Modify: `src/lib/i18n/ui-strings.ts` (`saveStringRows` stores nothing for values equal to the code default)
- Test: `tests/admin-form.test.ts`, `tests/admin-guard-coverage.test.ts`, `tests/admin-translations.test.ts`, plus an added case in `tests/ui-strings.test.ts`

**Interfaces:**
- Consumes: `requireAdmin`, `attemptLogin`, `createSession` cookie name, `saveStringRows`, `listStringRows`, `ValidationError`, `UploadError`.
- Produces:
  - `str(fd, name): string` (trimmed, `''` if absent), `optionalInt(fd, name): number | null`, `bool(fd, name): boolean` (checkbox `on`), `money(fd, name): number` (digits only after removing `. , space`; `NaN` if not digits), `translations<F>(fd, fields): TranslationInput<F>` (reads `<field>_vi` / `<field>_en`), `parseIds(value: unknown): number[]` (throws `ValidationError` unless an array of positive integers), `fileBytes(fd, name): Promise<Uint8Array | null>`, `filesBytes(fd, name): Promise<Uint8Array[]>`
  - `type ActionState = {ok?: boolean; error?: string; message?: string} | undefined`, `guarded(fn): Promise<ActionState>` (turns `ValidationError` / `UploadError` into `{error}`, rethrows everything else including Next redirects), `revalidateSite(): void`
  - Server actions: `loginAction(prev, fd)`, `logoutAction()`, `saveTranslationsAction(prev, fd)`
  - Components: `Field`, `Check`, `Select` (server-safe), `SubmitButton`, `FormMessage`, `ConfirmButton`, `LocaleTabs` (client), style constants `inputCls labelCls btnCls btnGhostCls btnDangerCls cardCls`
- **Rules for every later admin task:** each `page.tsx` under `src/app/admin/(panel)` starts with `await requireAdmin()` (layouts do not re-run on client navigation), and every exported function in an `actions.ts` starts with `await requireAdmin()`. The guard-coverage test in this task enforces both automatically.

- [ ] **Step 1: Write failing tests**

`tests/admin-form.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { ValidationError } from '@/lib/content/translations';
import { str, optionalInt, bool, money, translations, parseIds, fileBytes, filesBytes } from '@/lib/admin/form';

const fd = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

describe('admin form helpers', () => {
  it('str trims and defaults to empty', () => {
    expect(str(fd({ a: '  x ' }), 'a')).toBe('x');
    expect(str(fd({}), 'a')).toBe('');
  });

  it('optionalInt returns null for blank and NaN-safe numbers', () => {
    expect(optionalInt(fd({ a: '' }), 'a')).toBeNull();
    expect(optionalInt(fd({}), 'a')).toBeNull();
    expect(optionalInt(fd({ a: '7' }), 'a')).toBe(7);
    expect(optionalInt(fd({ a: 'abc' }), 'a')).toBeNull();
  });

  it('bool reads checkbox values', () => {
    expect(bool(fd({ a: 'on' }), 'a')).toBe(true);
    expect(bool(fd({}), 'a')).toBe(false);
  });

  it('money strips thousand separators and rejects non-digits', () => {
    expect(money(fd({ p: '28.000' }), 'p')).toBe(28000);
    expect(money(fd({ p: '1,350,000 ' }), 'p')).toBe(1350000);
    expect(money(fd({ p: '0' }), 'p')).toBe(0);
    expect(money(fd({ p: '12abc' }), 'p')).toBeNaN();
    expect(money(fd({ p: '-5' }), 'p')).toBeNaN();
    expect(money(fd({}), 'p')).toBeNaN();
  });

  it('translations reads <field>_<locale> pairs', () => {
    const t = translations(fd({ name_vi: ' Bánh ', name_en: 'Cake', description_vi: 'x' }), ['name', 'description'] as const);
    expect(t).toEqual({ vi: { name: 'Bánh', description: 'x' }, en: { name: 'Cake', description: '' } });
  });

  it('parseIds accepts only arrays of positive integers', () => {
    expect(parseIds([3, 1, 2])).toEqual([3, 1, 2]);
    for (const bad of [null, 'x', [1, 'a'], [0], [-1], [1.5], [[1]]]) expect(() => parseIds(bad)).toThrow(ValidationError);
  });

  it('fileBytes ignores empty file inputs', async () => {
    const f = new FormData();
    f.set('image', new File([], ''));
    expect(await fileBytes(f, 'image')).toBeNull();
    f.set('image', new File([new Uint8Array([1, 2, 3])], 'a.png'));
    expect(Array.from((await fileBytes(f, 'image'))!)).toEqual([1, 2, 3]);
    const many = new FormData();
    many.append('files', new File([new Uint8Array([1])], 'a'));
    many.append('files', new File([], ''));
    many.append('files', new File([new Uint8Array([2])], 'b'));
    expect((await filesBytes(many, 'files')).length).toBe(2);
  });
});
```

`tests/admin-guard-coverage.test.ts`:
```ts
import { describe, it, expect, vi } from 'vitest';

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }),
  headers: async () => new Headers(),
}));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));

const actionModules = import.meta.glob('/src/app/admin/**/actions.ts', { eager: true }) as Record<string, Record<string, unknown>>;
const pageSources = import.meta.glob('/src/app/admin/**/page.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const PUBLIC_ACTIONS = new Set(['loginAction', 'logoutAction']);

describe('every admin server action requires a session', () => {
  it('discovers action modules', () => {
    expect(Object.keys(actionModules).length).toBeGreaterThan(0);
  });

  for (const [file, mod] of Object.entries(actionModules)) {
    for (const [name, fn] of Object.entries(mod)) {
      if (typeof fn !== 'function' || PUBLIC_ACTIONS.has(name)) continue;
      it(`${file.replace('/src/app/admin/', '')} → ${name}`, async () => {
        await expect((fn as (...a: unknown[]) => Promise<unknown>)(undefined, new FormData())).rejects.toThrow('NEXT_REDIRECT:/admin/login');
      });
    }
  }
});

describe('every admin panel page checks the session itself', () => {
  const panelPages = Object.entries(pageSources).filter(([file]) => !file.includes('/admin/login/'));
  it('discovers panel pages', () => {
    expect(panelPages.length).toBeGreaterThan(0);
  });
  for (const [file, source] of panelPages) {
    it(`${file.replace('/src/app/admin/', '')} calls requireAdmin()`, () => {
      expect(source).toContain('await requireAdmin()');
    });
  }
});
```

`tests/admin-translations.test.ts`:
```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resetDbForTests, getDb } from '@/db/client';
import { uiStrings } from '@/db/schema';
import { invalidateStringsCache, t } from '@/lib/i18n/ui-strings';

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/lib/auth/guard', () => ({ requireAdmin: async () => ({ userId: 1, email: 'a@b.c' }) }));

import { saveTranslationsAction } from '@/app/admin/(panel)/translations/actions';

const fd = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

beforeEach(() => {
  resetDbForTests();
  invalidateStringsCache();
});

describe('saveTranslationsAction', () => {
  it('saves edited rows and shows them immediately', async () => {
    const r = await saveTranslationsAction(undefined, fd({ 'vi:nav.menu': 'Bánh của tiệm', 'en:nav.menu': 'Our cakes' }));
    expect(r).toMatchObject({ ok: true });
    expect(t('vi', 'nav.menu')).toBe('Bánh của tiệm');
    expect(t('en', 'nav.menu')).toBe('Our cakes');
  });

  it('does not store values that equal the code default', async () => {
    await saveTranslationsAction(undefined, fd({ 'vi:nav.menu': 'Thực đơn', 'en:nav.menu': 'Menu' }));
    expect(getDb().select().from(uiStrings).all()).toHaveLength(0);
  });

  it('adds a new key with a Vietnamese value', async () => {
    const r = await saveTranslationsAction(undefined, fd({ newKey: 'promo.title', newVi: 'Khuyến mãi', newEn: 'Promotion' }));
    expect(r).toMatchObject({ ok: true });
    expect(t('en', 'promo.title')).toBe('Promotion');
  });

  it('rejects malformed keys and new keys without Vietnamese text', async () => {
    expect(await saveTranslationsAction(undefined, fd({ newKey: 'Bad Key!', newVi: 'x' }))).toHaveProperty('error');
    expect(await saveTranslationsAction(undefined, fd({ newKey: 'promo.title', newVi: '' }))).toHaveProperty('error');
  });
});
```

Add to `tests/ui-strings.test.ts` (inside the existing `describe`):
```ts
  it('stores nothing for values identical to the code default', async () => {
    const { getDb } = await import('@/db/client');
    const { uiStrings } = await import('@/db/schema');
    saveStringRows([{ key: 'nav.menu', vi: 'Thực đơn', en: 'Menu' }]);
    expect(getDb().select().from(uiStrings).all()).toHaveLength(0);
  });
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run tests/admin-form.test.ts tests/admin-translations.test.ts tests/ui-strings.test.ts`
Expected: FAIL (modules not found; the new ui-strings case fails because defaults are stored).

- [ ] **Step 3: Update `saveStringRows`**

In `src/lib/i18n/ui-strings.ts` add `import { DEFAULT_STRINGS } from './default-strings';` if not present (it is) and change the loop body so a value equal to the default is deleted rather than stored:
```ts
      for (const locale of LOCALES) {
        const value = row[locale].trim();
        const isDefault = value === DEFAULT_STRINGS[row.key]?.[locale];
        if (value === '' || isDefault) {
          tx.delete(uiStrings).where(and(eq(uiStrings.key, row.key), eq(uiStrings.locale, locale))).run();
        } else {
          tx.insert(uiStrings)
            .values({ key: row.key, locale, value })
            .onConflictDoUpdate({ target: [uiStrings.key, uiStrings.locale], set: { value } })
            .run();
        }
      }
```

- [ ] **Step 4: Implement form and action helpers**

`src/lib/admin/form.ts`:
```ts
import { ValidationError, type TranslationInput } from '@/lib/content/translations';
import { LOCALES } from '@/lib/i18n/locales';

export function str(fd: FormData, name: string): string {
  const v = fd.get(name);
  return typeof v === 'string' ? v.trim() : '';
}

export function optionalInt(fd: FormData, name: string): number | null {
  const v = str(fd, name);
  if (v === '') return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : null;
}

export const bool = (fd: FormData, name: string): boolean => fd.get(name) === 'on';

export function money(fd: FormData, name: string): number {
  const digits = str(fd, name).replace(/[.,\s]/g, '');
  return /^\d+$/.test(digits) ? Number(digits) : NaN;
}

export function translations<F extends string>(fd: FormData, fields: readonly F[]): TranslationInput<F> {
  const out = {} as TranslationInput<F>;
  for (const locale of LOCALES) {
    out[locale] = Object.fromEntries(fields.map((f) => [f, str(fd, `${f}_${locale}`)])) as Record<F, string>;
  }
  return out;
}

export function parseIds(value: unknown): number[] {
  if (!Array.isArray(value) || !value.every((v) => Number.isInteger(v) && v > 0)) {
    throw new ValidationError('Danh sách sắp xếp không hợp lệ.');
  }
  return value as number[];
}

export async function fileBytes(fd: FormData, name: string): Promise<Uint8Array | null> {
  const v = fd.get(name);
  if (!(v instanceof File) || v.size === 0) return null;
  return new Uint8Array(await v.arrayBuffer());
}

export async function filesBytes(fd: FormData, name: string): Promise<Uint8Array[]> {
  const out: Uint8Array[] = [];
  for (const v of fd.getAll(name)) {
    if (v instanceof File && v.size > 0) out.push(new Uint8Array(await v.arrayBuffer()));
  }
  return out;
}
```

`src/lib/admin/action-helpers.ts`:
```ts
import { revalidatePath } from 'next/cache';
import { ValidationError } from '@/lib/content/translations';
import { UploadError } from '@/lib/uploads/validate';

export type ActionState = { ok?: boolean; error?: string; message?: string } | undefined;

export async function guarded(fn: () => Promise<ActionState | void>): Promise<ActionState> {
  try {
    return (await fn()) ?? { ok: true, message: 'Đã lưu.' };
  } catch (e) {
    if (e instanceof ValidationError || e instanceof UploadError) return { error: e.message };
    throw e; // includes NEXT_REDIRECT
  }
}

export function revalidateSite(): void {
  revalidatePath('/', 'layout');
}
```

- [ ] **Step 5: Shared admin UI**

`src/components/admin/styles.ts`:
```ts
export const inputCls =
  'mt-1 block w-full rounded-lg border border-cocoa/25 bg-white px-3 py-2 text-sm focus:border-caramel-dark focus:outline-none focus:ring-2 focus:ring-caramel/40';
export const labelCls = 'block text-sm font-semibold';
export const btnCls =
  'inline-flex items-center justify-center rounded-full bg-cocoa px-5 py-2 text-sm font-semibold text-cream hover:bg-caramel-dark disabled:opacity-60';
export const btnGhostCls = 'inline-flex items-center justify-center rounded-full border border-cocoa/30 px-4 py-2 text-sm font-semibold hover:bg-butter';
export const btnDangerCls =
  'inline-flex items-center justify-center rounded-full border border-berry px-4 py-2 text-sm font-semibold text-berry hover:bg-berry hover:text-white';
export const cardCls = 'rounded-2xl border border-cocoa/10 bg-white p-5 shadow-sm';
```

`src/components/admin/fields.tsx`:
```tsx
import { inputCls, labelCls } from './styles';

export function Field({
  label, name, defaultValue = '', type = 'text', hint, textarea = false, rows = 4, placeholder,
}: {
  label: string; name: string; defaultValue?: string | number; type?: string; hint?: string; textarea?: boolean; rows?: number; placeholder?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className={labelCls}>{label}</label>
      {textarea ? (
        <textarea id={name} name={name} defaultValue={defaultValue} rows={rows} placeholder={placeholder} className={inputCls} />
      ) : (
        <input id={name} name={name} type={type} defaultValue={defaultValue} placeholder={placeholder} className={inputCls} />
      )}
      {hint && <p className="mt-1 text-xs text-cocoa/60">{hint}</p>}
    </div>
  );
}

export function Check({ label, name, defaultChecked = false }: { label: string; name: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-4 w-4" /> {label}
    </label>
  );
}

export function Select({
  label, name, defaultValue = '', options,
}: {
  label: string; name: string; defaultValue?: string | number; options: Array<{ value: string | number; label: string }>;
}) {
  return (
    <div>
      <label htmlFor={name} className={labelCls}>{label}</label>
      <select id={name} name={name} defaultValue={String(defaultValue)} className={inputCls}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}
```

`src/components/admin/ui.tsx`:
```tsx
'use client';

import { useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import type { ActionState } from '@/lib/admin/action-helpers';
import { btnCls, btnDangerCls } from './styles';

export function SubmitButton({ children = 'Lưu', className = '' }: { children?: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${btnCls} ${className}`}>
      {pending ? 'Đang lưu…' : children}
    </button>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (!state) return null;
  if (state.error) return <p role="alert" className="rounded-lg bg-berry/10 px-3 py-2 text-sm text-berry">{state.error}</p>;
  if (state.ok && state.message) return <p role="status" className="rounded-lg bg-green-100 px-3 py-2 text-sm text-green-900">{state.message}</p>;
  return null;
}

export function ConfirmButton({ message, children }: { message: string; children: ReactNode }) {
  return (
    <button
      type="submit"
      className={btnDangerCls}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

export function LocaleTabs({ vi, en }: { vi: ReactNode; en: ReactNode }) {
  const [tab, setTab] = useState<'vi' | 'en'>('vi');
  return (
    <div>
      <div role="tablist" className="mb-3 flex gap-2">
        {(['vi', 'en'] as const).map((l) => (
          <button
            key={l}
            type="button"
            role="tab"
            aria-selected={tab === l}
            onClick={() => setTab(l)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === l ? 'bg-cocoa text-cream' : 'border border-cocoa/30 hover:bg-butter'}`}
          >
            {l === 'vi' ? 'Tiếng Việt' : 'English'}
          </button>
        ))}
      </div>
      {/* Both panels stay mounted so every field is submitted; do not add HTML `required` (hidden fields cannot be focused). */}
      <div hidden={tab !== 'vi'} className="space-y-4">{vi}</div>
      <div hidden={tab !== 'en'} className="space-y-4">{en}</div>
    </div>
  );
}
```

- [ ] **Step 6: Admin root layout, login and panel shell**

`src/app/admin/layout.tsx`:
```tsx
import type { Metadata } from 'next';
import '../globals.css';

export const metadata: Metadata = { title: 'Quản trị', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
```

`src/app/admin/login/actions.ts`:
```ts
'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ActionState } from '@/lib/admin/action-helpers';
import { str } from '@/lib/admin/form';
import { attemptLogin } from '@/lib/auth/login';
import { SESSION_COOKIE, deleteSession } from '@/lib/auth/session';

export async function loginAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const h = await headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
  const result = await attemptLogin({ email: str(fd, 'email'), password: String(fd.get('password') ?? ''), ip });
  if (!result.ok) {
    return { error: result.reason === 'limited' ? 'Quá nhiều lần thử. Vui lòng thử lại sau 15 phút.' : 'Email hoặc mật khẩu không đúng.' };
  }
  (await cookies()).set(SESSION_COOKIE, result.token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(result.expiresAt),
  });
  redirect('/admin');
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) deleteSession(token);
  store.delete(SESSION_COOKIE);
  redirect('/admin/login');
}
```

`src/app/admin/login/LoginForm.tsx`:
```tsx
'use client';

import { useActionState } from 'react';
import { Field } from '@/components/admin/fields';
import { FormMessage, SubmitButton } from '@/components/admin/ui';
import { loginAction } from './actions';

export function LoginForm() {
  const [state, action] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Email" name="email" type="email" />
      <Field label="Mật khẩu" name="password" type="password" />
      <FormMessage state={state} />
      <SubmitButton className="w-full">Đăng nhập</SubmitButton>
    </form>
  );
}
```
`SubmitButton` shows "Đang lưu…" while pending; that wording is acceptable on the login form.

`src/app/admin/login/page.tsx`:
```tsx
import { redirect } from 'next/navigation';
import { getAdmin } from '@/lib/auth/guard';
import { LoginForm } from './LoginForm';

export default async function LoginPage() {
  if (await getAdmin()) redirect('/admin');
  return (
    <main className="mx-auto mt-24 w-full max-w-sm rounded-2xl border border-cocoa/10 bg-white p-8 shadow-sm">
      <h1 className="mb-6 text-2xl font-bold">Đăng nhập quản trị</h1>
      <LoginForm />
    </main>
  );
}
```

`src/app/admin/(panel)/layout.tsx`:
```tsx
import Link from 'next/link';
import { logoutAction } from '../login/actions';
import { requireAdmin } from '@/lib/auth/guard';

const NAV = [
  ['/admin/menu', 'Món & thực đơn'],
  ['/admin/categories', 'Danh mục'],
  ['/admin/gallery', 'Thư viện ảnh'],
  ['/admin/news', 'Tin tức'],
  ['/admin/pages/teabreak', 'Trang Teabreak'],
  ['/admin/pages/wholesale', 'Trang Bánh bao sỉ'],
  ['/admin/pages/about', 'Trang Giới thiệu'],
  ['/admin/settings', 'Thông tin tiệm'],
  ['/admin/translations', 'Bản dịch giao diện'],
] as const;

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-cocoa/10 bg-butter/50 p-4 md:w-64 md:border-b-0 md:border-r">
        <p className="font-serif text-lg font-bold">Quản trị</p>
        <p className="mb-4 truncate text-xs text-cocoa/60">{admin.email}</p>
        <nav className="flex flex-wrap gap-1 md:flex-col">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-butter">
              {label}
            </Link>
          ))}
          <Link href="/vi" target="_blank" className="rounded-lg px-3 py-2 text-sm text-caramel-dark underline">
            Xem website ↗
          </Link>
        </nav>
        <form action={logoutAction} className="mt-4">
          <button className="rounded-lg border border-cocoa/30 px-3 py-2 text-sm hover:bg-butter">Đăng xuất</button>
        </form>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
```

`src/app/admin/(panel)/page.tsx`:
```tsx
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth/guard';

export default async function AdminHome() {
  await requireAdmin();
  redirect('/admin/menu');
}
```

- [ ] **Step 7: Translations editor**

`src/app/admin/(panel)/translations/actions.ts`:
```ts
'use server';

import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { str } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { ValidationError } from '@/lib/content/translations';
import { saveStringRows } from '@/lib/i18n/ui-strings';

const KEY_RE = /^[a-z][a-zA-Z0-9]*(\.[a-zA-Z0-9]+)+$/;

export async function saveTranslationsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const keys = new Set<string>();
    for (const name of fd.keys()) {
      const m = /^(vi|en):(.+)$/.exec(name);
      if (m) keys.add(m[2]);
    }
    const rows = [...keys].map((key) => ({ key, vi: str(fd, `vi:${key}`), en: str(fd, `en:${key}`) }));

    const newKey = str(fd, 'newKey');
    if (newKey) {
      if (!KEY_RE.test(newKey)) throw new ValidationError('Khoá mới chỉ gồm chữ, số và dấu chấm, ví dụ "promo.title".');
      if (!str(fd, 'newVi')) throw new ValidationError('Nhập nội dung tiếng Việt cho khoá mới.');
      rows.push({ key: newKey, vi: str(fd, 'newVi'), en: str(fd, 'newEn') });
    }

    saveStringRows(rows);
    revalidateSite();
    return { ok: true, message: 'Đã lưu bản dịch.' };
  });
}
```

`src/app/admin/(panel)/translations/TranslationsTable.tsx`:
```tsx
'use client';

import { useActionState, useState } from 'react';
import { FormMessage, SubmitButton } from '@/components/admin/ui';
import { inputCls } from '@/components/admin/styles';
import { foldText } from '@/lib/slug';
import type { StringRow } from '@/lib/i18n/ui-strings';
import { saveTranslationsAction } from './actions';

export function TranslationsTable({ rows }: { rows: StringRow[] }) {
  const [state, action] = useActionState(saveTranslationsAction, undefined);
  const [q, setQ] = useState('');
  const [missingOnly, setMissingOnly] = useState(false);
  const needle = foldText(q);
  const missingCount = rows.filter((r) => r.enMissing).length;

  return (
    <form action={action} className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm khoá hoặc nội dung…" aria-label="Tìm bản dịch" className={`${inputCls} max-w-xs`} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={missingOnly} onChange={(e) => setMissingOnly(e.target.checked)} className="h-4 w-4" />
          Chỉ hiện khoá thiếu tiếng Anh ({missingCount})
        </label>
      </div>
      <FormMessage state={state} />
      <div className="overflow-x-auto rounded-xl border border-cocoa/10 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-butter/60 text-left">
            <tr>
              <th className="p-3">Khoá</th>
              <th className="p-3">Tiếng Việt</th>
              <th className="p-3">English</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const hidden = (missingOnly && !r.enMissing) || (needle !== '' && !foldText(`${r.key} ${r.vi} ${r.en}`).includes(needle));
              return (
                <tr key={r.key} hidden={hidden} className="border-t border-cocoa/10 align-top">
                  <td className="p-3 font-mono text-xs">{r.key}</td>
                  <td className="p-3"><input name={`vi:${r.key}`} defaultValue={r.vi} aria-label={`${r.key} tiếng Việt`} className={inputCls} /></td>
                  <td className="p-3">
                    <input
                      name={`en:${r.key}`}
                      defaultValue={r.en}
                      aria-label={`${r.key} English`}
                      className={`${inputCls} ${r.enMissing ? 'border-berry bg-berry/5' : ''}`}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <fieldset className="rounded-xl border border-cocoa/10 bg-white p-4">
        <legend className="px-2 text-sm font-semibold">Thêm khoá mới</legend>
        <div className="grid gap-3 md:grid-cols-3">
          <input name="newKey" placeholder="vd: promo.title" aria-label="Khoá mới" className={inputCls} />
          <input name="newVi" placeholder="Tiếng Việt" aria-label="Khoá mới tiếng Việt" className={inputCls} />
          <input name="newEn" placeholder="English" aria-label="Khoá mới English" className={inputCls} />
        </div>
      </fieldset>
      <SubmitButton>Lưu bản dịch</SubmitButton>
    </form>
  );
}
```

`src/app/admin/(panel)/translations/page.tsx`:
```tsx
import { requireAdmin } from '@/lib/auth/guard';
import { listStringRows } from '@/lib/i18n/ui-strings';
import { TranslationsTable } from './TranslationsTable';

export default async function TranslationsPage() {
  await requireAdmin();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Bản dịch giao diện</h1>
      <p className="text-sm text-cocoa/80">
        Chỉnh chữ hiển thị trên website (nút, tiêu đề, nhãn). Để trống ô sẽ dùng nội dung mặc định. Nội dung món, tin tức và trang được sửa ở mục riêng.
      </p>
      <TranslationsTable rows={listStringRows()} />
    </div>
  );
}
```

- [ ] **Step 8: Run tests, type-check**

Run: `npx vitest run` then `npx tsc --noEmit`
Expected: all tests pass, including one generated guard test per exported action and one per panel page. If `import.meta.glob` with `?raw` is not accepted by the installed Vitest, replace the pages block with `fs.readdirSync('src/app/admin', { recursive: true })` filtered to `page.tsx` and read each file with `fs.readFileSync`.

- [ ] **Step 9: Manual check**

With the seeded dev database from Task 10: `npm run dev`, open `http://localhost:3000/admin` (redirects to `/admin/login`), sign in with the seed credentials, open **Bản dịch giao diện**, change `nav.menu` (Tiếng Việt) to "Bánh của tiệm", save, then reload `/vi` and confirm the header shows it. Log out and confirm `/admin/translations` redirects to the login page.

- [ ] **Step 10: Commit**

```bash
git add -- .
git commit -m "feat: add admin shell, login, form helpers and translations editor" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 12: Admin menu items and categories

**Files:**
- Create: `src/components/admin/SortableList.tsx`, `src/app/admin/(panel)/menu/actions.ts`, `page.tsx`, `new/page.tsx`, `[id]/page.tsx`, `MenuForm.tsx`, `src/app/admin/(panel)/categories/actions.ts`, `page.tsx`, `CategoryForm.tsx`
- Test: `tests/admin-menu-actions.test.ts`

**Interfaces:**
- Consumes: Task 6 services, Task 11 helpers and components, `saveImage` / `deleteImage`.
- Produces:
  - `<SortableList items={Array<{id: number; content: ReactNode}>} onReorder={(ids: number[]) => Promise<unknown>} disabled? />` (client; parent must pass a `key` that changes when the id list changes)
  - Actions: `saveMenuItemAction(prev, fd)`, `deleteMenuItemAction(fd)`, `reorderMenuAction(ids)`, `saveCategoryAction(prev, fd)`, `deleteCategoryAction(fd)`, `reorderCategoriesAction(ids)`
  - Routes: `/admin/menu`, `/admin/menu/new`, `/admin/menu/[id]`, `/admin/categories?edit=<id>`
  - Form field names: `categoryId`, `price`, `image` (file), `removeImage`, `isAvailable`, `isFeatured`, `name_vi`, `description_vi`, `name_en`, `description_en`, `id` (hidden, edit only)

- [ ] **Step 1: Write failing tests**

`tests/admin-menu-actions.test.ts`:
```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { resetDbForTests } from '@/db/client';
import { getConfig } from '@/lib/config';
import { saveCategory, listCategoryTree } from '@/lib/content/categories';
import { getMenuItemForEdit, listMenuItems } from '@/lib/content/menu';

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock('@/lib/auth/guard', () => ({ requireAdmin: async () => ({ userId: 1, email: 'a@b.c' }) }));

import { saveMenuItemAction, deleteMenuItemAction, reorderMenuAction } from '@/app/admin/(panel)/menu/actions';
import { saveCategoryAction, deleteCategoryAction } from '@/app/admin/(panel)/categories/actions';

let categoryId: number;
let png: Buffer;

const uploadedFiles = (): string[] => {
  const dir = getConfig().uploadsDir;
  return fs.existsSync(dir) ? (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.webp')) : [];
};

function form(entries: Record<string, string | File>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
}

beforeEach(async () => {
  resetDbForTests();
  fs.rmSync(getConfig().uploadsDir, { recursive: true, force: true });
  categoryId = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh' }, en: { name: '' } } });
  png = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#c68b4b' } }).png().toBuffer();
});

const base = () => ({
  categoryId: String(categoryId),
  price: '135.000',
  isAvailable: 'on',
  name_vi: 'Tiramisu',
  name_en: '',
  description_vi: 'Ngon',
  description_en: '',
});

describe('menu actions', () => {
  it('creates an item with a photo and redirects to the list', async () => {
    await expect(saveMenuItemAction(undefined, form({ ...base(), image: new File([png], 'a.png', { type: 'image/png' }) }))).rejects.toThrow('NEXT_REDIRECT:/admin/menu');
    const [item] = listMenuItems('vi');
    expect(item).toMatchObject({ name: 'Tiramisu', price: 135000, isAvailable: true });
    expect(item.image).toMatch(/\.webp$/);
    expect(uploadedFiles()).toHaveLength(1);
  });

  it('returns a Vietnamese error and writes no file when validation fails after upload', async () => {
    const r = await saveMenuItemAction(undefined, form({ ...base(), price: 'abc', image: new File([png], 'a.png') }));
    expect(r).toHaveProperty('error');
    expect(listMenuItems('vi', { includeUnavailable: true })).toHaveLength(0);
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('rejects a non-image upload and a missing category', async () => {
    const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'a.jpg', { type: 'image/jpeg' });
    expect(await saveMenuItemAction(undefined, form({ ...base(), image: svg }))).toHaveProperty('error');
    expect(await saveMenuItemAction(undefined, form({ ...base(), categoryId: '' }))).toHaveProperty('error');
    expect(listMenuItems('vi', { includeUnavailable: true })).toHaveLength(0);
  });

  it('replaces the photo on edit and deletes the old file; removeImage clears it', async () => {
    await expect(saveMenuItemAction(undefined, form({ ...base(), image: new File([png], 'a.png') }))).rejects.toThrow('NEXT_REDIRECT');
    const [item] = listMenuItems('vi');
    const png2 = await sharp({ create: { width: 30, height: 30, channels: 3, background: '#4a2f22' } }).png().toBuffer();
    await expect(saveMenuItemAction(undefined, form({ ...base(), id: String(item.id), image: new File([png2], 'b.png') }))).rejects.toThrow('NEXT_REDIRECT');
    expect(uploadedFiles()).toHaveLength(1);
    expect(getMenuItemForEdit(item.id)!.image).not.toBe(item.image);
    await expect(saveMenuItemAction(undefined, form({ ...base(), id: String(item.id), removeImage: 'on' }))).rejects.toThrow('NEXT_REDIRECT');
    expect(getMenuItemForEdit(item.id)!.image).toBeNull();
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('keeps the existing photo when no new file is chosen', async () => {
    await expect(saveMenuItemAction(undefined, form({ ...base(), image: new File([png], 'a.png') }))).rejects.toThrow('NEXT_REDIRECT');
    const [item] = listMenuItems('vi');
    await expect(saveMenuItemAction(undefined, form({ ...base(), id: String(item.id), name_vi: 'Tiramisu 2' }))).rejects.toThrow('NEXT_REDIRECT');
    expect(getMenuItemForEdit(item.id)!.image).toBe(item.image);
  });

  it('deletes an item and its photo', async () => {
    await expect(saveMenuItemAction(undefined, form({ ...base(), image: new File([png], 'a.png') }))).rejects.toThrow('NEXT_REDIRECT');
    const [item] = listMenuItems('vi');
    await expect(deleteMenuItemAction(form({ id: String(item.id) }))).rejects.toThrow('NEXT_REDIRECT:/admin/menu');
    expect(getMenuItemForEdit(item.id)).toBeUndefined();
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('reorder rejects malformed id lists', async () => {
    await expect(reorderMenuAction('nope' as unknown as number[])).rejects.toThrow();
    await expect(reorderMenuAction([1, -2])).rejects.toThrow();
  });
});

describe('category actions', () => {
  it('creates a category and redirects; missing Vietnamese name returns an error', async () => {
    await expect(saveCategoryAction(undefined, form({ name_vi: 'Bento', name_en: '', parentId: String(categoryId), isActive: 'on' }))).rejects.toThrow('NEXT_REDIRECT:/admin/categories');
    expect(listCategoryTree('vi')[0].children.map((c) => c.name)).toEqual(['Bento']);
    expect(await saveCategoryAction(undefined, form({ name_vi: ' ', name_en: 'X', parentId: '' }))).toHaveProperty('error');
  });

  it('refuses to delete a category in use with a redirect back carrying the reason', async () => {
    await expect(saveMenuItemAction(undefined, form(base()))).rejects.toThrow('NEXT_REDIRECT');
    await expect(deleteCategoryAction(form({ id: String(categoryId) }))).rejects.toThrow(/NEXT_REDIRECT:\/admin\/categories\?error=/);
    expect(listCategoryTree('vi')).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run tests/admin-menu-actions.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Sortable list component**

`src/components/admin/SortableList.tsx`:
```tsx
'use client';

import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useState, useTransition, type ReactNode } from 'react';

type Item = { id: number; content: ReactNode };

function Row({ item, disabled }: { item: Item; disabled: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item.id, disabled });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="flex items-center gap-3 rounded-xl border border-cocoa/10 bg-white p-3"
    >
      {!disabled && (
        <button type="button" aria-label="Kéo để sắp xếp" {...attributes} {...listeners} className="cursor-grab touch-none px-1 text-cocoa/60">
          ⋮⋮
        </button>
      )}
      <div className="min-w-0 flex-1">{item.content}</div>
    </li>
  );
}

export function SortableList({
  items, onReorder, disabled = false,
}: {
  items: Item[]; onReorder: (ids: number[]) => Promise<unknown>; disabled?: boolean;
}) {
  const [order, setOrder] = useState(items);
  const [, startTransition] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const next = arrayMove(order, order.findIndex((i) => i.id === active.id), order.findIndex((i) => i.id === over.id));
    setOrder(next);
    startTransition(async () => {
      await onReorder(next.map((i) => i.id));
    });
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={order.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <ul className="space-y-2">
          {order.map((i) => (
            <Row key={i.id} item={i} disabled={disabled} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
```

- [ ] **Step 4: Menu actions**

`src/app/admin/(panel)/menu/actions.ts`:
```ts
'use server';

import { redirect } from 'next/navigation';
import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { bool, fileBytes, money, optionalInt, parseIds, str, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { ValidationError } from '@/lib/content/translations';
import { deleteMenuItem, getMenuItemForEdit, reorderMenuItems, saveMenuItem } from '@/lib/content/menu';
import { deleteImage, saveImage } from '@/lib/uploads/process';

export async function saveMenuItemAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const id = optionalInt(fd, 'id') ?? undefined;
    const categoryId = optionalInt(fd, 'categoryId');
    if (categoryId === null) throw new ValidationError('Hãy chọn danh mục.');

    const existingImage = id !== undefined ? (getMenuItemForEdit(id)?.image ?? null) : null;
    let image = fd.get('removeImage') === 'on' ? null : existingImage;
    let newImage: string | null = null;
    const upload = await fileBytes(fd, 'image');
    if (upload) {
      newImage = await saveImage(upload);
      image = newImage;
    }

    try {
      saveMenuItem({
        id,
        categoryId,
        price: money(fd, 'price'),
        image,
        isAvailable: bool(fd, 'isAvailable'),
        isFeatured: bool(fd, 'isFeatured'),
        text: translations(fd, ['name', 'description'] as const),
      });
    } catch (e) {
      await deleteImage(newImage);
      throw e;
    }
    if (existingImage && existingImage !== image) await deleteImage(existingImage);
    revalidateSite();
    redirect('/admin/menu');
  });
}

export async function deleteMenuItemAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = optionalInt(fd, 'id');
  if (id !== null) await deleteImage(deleteMenuItem(id));
  revalidateSite();
  redirect('/admin/menu');
}

export async function reorderMenuAction(ids: number[]): Promise<void> {
  await requireAdmin();
  reorderMenuItems(parseIds(ids));
  revalidateSite();
}
```

- [ ] **Step 5: Menu form and pages**

`src/app/admin/(panel)/menu/MenuForm.tsx`:
```tsx
'use client';

/* eslint-disable @next/next/no-img-element */
import { useActionState } from 'react';
import { Check, Field, Select } from '@/components/admin/fields';
import { cardCls } from '@/components/admin/styles';
import { FormMessage, LocaleTabs, SubmitButton } from '@/components/admin/ui';
import { saveMenuItemAction } from './actions';

export type MenuFormItem = {
  id: number;
  categoryId: number;
  price: number;
  image: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  text: { vi: { name: string; description: string }; en: { name: string; description: string } };
};

export function MenuForm({ categories, item }: { categories: Array<{ id: number; label: string }>; item?: MenuFormItem }) {
  const [state, action] = useActionState(saveMenuItemAction, undefined);
  return (
    <form action={action} className={`${cardCls} max-w-2xl space-y-5`}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <Select label="Danh mục" name="categoryId" defaultValue={item?.categoryId ?? ''} options={[{ value: '', label: '— Chọn danh mục —' }, ...categories.map((c) => ({ value: c.id, label: c.label }))]} />
      <Field label="Giá (VND)" name="price" defaultValue={item?.price ?? ''} hint='Nhập 0 để hiển thị "Liên hệ" thay cho giá.' />
      <div>
        <Field label="Ảnh" name="image" type="file" hint="JPG, PNG, WebP hoặc GIF, tối đa 10 MB." />
        {item?.image && (
          <div className="mt-2 flex items-center gap-3">
            <img src={`/uploads/${item.image}`} alt="" className="h-16 w-16 rounded-lg object-cover" />
            <Check label="Xoá ảnh hiện tại" name="removeImage" />
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-6">
        <Check label="Đang bán" name="isAvailable" defaultChecked={item?.isAvailable ?? true} />
        <Check label="Món nổi bật (hiện ở trang chủ)" name="isFeatured" defaultChecked={item?.isFeatured ?? false} />
      </div>
      <LocaleTabs
        vi={
          <>
            <Field label="Tên món" name="name_vi" defaultValue={item?.text.vi.name} />
            <Field label="Mô tả" name="description_vi" defaultValue={item?.text.vi.description} textarea />
          </>
        }
        en={
          <>
            <Field label="Tên món (English)" name="name_en" defaultValue={item?.text.en.name} hint="Để trống sẽ dùng tiếng Việt." />
            <Field label="Mô tả (English)" name="description_en" defaultValue={item?.text.en.description} textarea />
          </>
        }
      />
      <FormMessage state={state} />
      <SubmitButton>Lưu</SubmitButton>
    </form>
  );
}
```

`src/app/admin/(panel)/menu/new/page.tsx`:
```tsx
import { requireAdmin } from '@/lib/auth/guard';
import { flattenCategoryTree, listCategoryTree } from '@/lib/content/categories';
import { MenuForm } from '../MenuForm';

export default async function NewMenuItemPage() {
  await requireAdmin();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Thêm món</h1>
      <MenuForm categories={flattenCategoryTree(listCategoryTree('vi', { includeInactive: true }))} />
    </div>
  );
}
```

`src/app/admin/(panel)/menu/[id]/page.tsx`:
```tsx
import { notFound } from 'next/navigation';
import { ConfirmButton } from '@/components/admin/ui';
import { requireAdmin } from '@/lib/auth/guard';
import { flattenCategoryTree, listCategoryTree } from '@/lib/content/categories';
import { getMenuItemForEdit } from '@/lib/content/menu';
import { MenuForm } from '../MenuForm';
import { deleteMenuItemAction } from '../actions';

export default async function EditMenuItemPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const item = getMenuItemForEdit(Number(id));
  if (!item) notFound();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Sửa món</h1>
      <MenuForm categories={flattenCategoryTree(listCategoryTree('vi', { includeInactive: true }))} item={item} />
      <form action={deleteMenuItemAction} className="max-w-2xl">
        <input type="hidden" name="id" value={item.id} />
        <ConfirmButton message="Xoá món này? Hành động không thể hoàn tác.">Xoá món</ConfirmButton>
      </form>
    </div>
  );
}
```

`src/app/admin/(panel)/menu/page.tsx`:
```tsx
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { SortableList } from '@/components/admin/SortableList';
import { btnCls, btnGhostCls, inputCls } from '@/components/admin/styles';
import { requireAdmin } from '@/lib/auth/guard';
import { flattenCategoryTree, listCategoryTree } from '@/lib/content/categories';
import { listMenuItemsAdmin } from '@/lib/content/menu';
import { formatPrice } from '@/lib/site';
import { reorderMenuAction } from './actions';

export default async function AdminMenuPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const categoryId = sp.category ? Number(sp.category) : undefined;
  const items = listMenuItemsAdmin({ q: sp.q, categoryId });
  const categories = flattenCategoryTree(listCategoryTree('vi', { includeInactive: true }));
  const canReorder = !sp.q && categoryId === undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Món & thực đơn</h1>
        <Link href="/admin/menu/new" className={btnCls}>+ Thêm món</Link>
      </div>
      <form className="flex flex-wrap items-end gap-3" method="get">
        <input name="q" defaultValue={sp.q ?? ''} placeholder="Tìm theo tên…" aria-label="Tìm món" className={`${inputCls} max-w-xs`} />
        <select name="category" defaultValue={sp.category ?? ''} aria-label="Lọc danh mục" className={`${inputCls} max-w-xs`}>
          <option value="">Tất cả danh mục</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
        <button className={btnGhostCls}>Lọc</button>
      </form>
      {!canReorder && <p className="text-sm text-cocoa/60">Bỏ bộ lọc để kéo thả sắp xếp thứ tự.</p>}
      {items.length === 0 ? (
        <p>Chưa có món nào.</p>
      ) : (
        <SortableList
          key={items.map((i) => i.id).join(',')}
          disabled={!canReorder}
          onReorder={reorderMenuAction}
          items={items.map((i) => ({
            id: i.id,
            content: (
              <div className="flex items-center gap-3">
                {i.image ? <img src={`/uploads/${i.image}`} alt="" className="h-12 w-12 rounded-lg object-cover" /> : <div className="h-12 w-12 rounded-lg bg-butter" />}
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/menu/${i.id}`} className="font-semibold hover:underline">{i.name}</Link>
                  <p className="truncate text-xs text-cocoa/60">{i.categoryName} · {formatPrice(i.price, 'vi') ?? 'Liên hệ'}</p>
                </div>
                {!i.isAvailable && <span className="rounded-full bg-cocoa px-2 py-0.5 text-xs text-cream">Tạm hết</span>}
                {i.isFeatured && <span className="rounded-full bg-butter px-2 py-0.5 text-xs">Nổi bật</span>}
              </div>
            ),
          }))}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 6: Category actions, form and page**

`src/app/admin/(panel)/categories/actions.ts`:
```ts
'use server';

import { redirect } from 'next/navigation';
import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { bool, optionalInt, parseIds, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { deleteCategory, reorderCategories, saveCategory } from '@/lib/content/categories';
import { ValidationError } from '@/lib/content/translations';

export async function saveCategoryAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    saveCategory({
      id: optionalInt(fd, 'id') ?? undefined,
      parentId: optionalInt(fd, 'parentId'),
      isSeasonal: bool(fd, 'isSeasonal'),
      isActive: bool(fd, 'isActive'),
      name: translations(fd, ['name'] as const),
    });
    revalidateSite();
    redirect('/admin/categories');
  });
}

export async function deleteCategoryAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = optionalInt(fd, 'id');
  if (id !== null) {
    try {
      deleteCategory(id);
    } catch (e) {
      if (e instanceof ValidationError) redirect(`/admin/categories?error=${encodeURIComponent(e.message)}`);
      throw e;
    }
  }
  revalidateSite();
  redirect('/admin/categories');
}

export async function reorderCategoriesAction(ids: number[]): Promise<void> {
  await requireAdmin();
  reorderCategories(parseIds(ids));
  revalidateSite();
}
```

`src/app/admin/(panel)/categories/CategoryForm.tsx`:
```tsx
'use client';

import { useActionState } from 'react';
import { Check, Field, Select } from '@/components/admin/fields';
import { cardCls } from '@/components/admin/styles';
import { FormMessage, LocaleTabs, SubmitButton } from '@/components/admin/ui';
import { saveCategoryAction } from './actions';

export type CategoryFormModel = {
  id: number;
  parentId: number | null;
  isSeasonal: boolean;
  isActive: boolean;
  name: { vi: { name: string }; en: { name: string } };
};

export function CategoryForm({ category, parents }: { category?: CategoryFormModel; parents: Array<{ id: number; label: string }> }) {
  const [state, action] = useActionState(saveCategoryAction, undefined);
  return (
    <form action={action} key={category?.id ?? 'new'} className={`${cardCls} space-y-4`}>
      <h2 className="text-xl font-bold">{category ? 'Sửa danh mục' : 'Thêm danh mục'}</h2>
      {category && <input type="hidden" name="id" value={category.id} />}
      <LocaleTabs
        vi={<Field label="Tên danh mục" name="name_vi" defaultValue={category?.name.vi.name} />}
        en={<Field label="Tên danh mục (English)" name="name_en" defaultValue={category?.name.en.name} hint="Để trống sẽ dùng tiếng Việt." />}
      />
      <Select label="Danh mục cha" name="parentId" defaultValue={category?.parentId ?? ''} options={[{ value: '', label: '— Không có (cấp cao nhất) —' }, ...parents.map((p) => ({ value: p.id, label: p.label }))]} />
      <Check label="Danh mục theo mùa (ví dụ Trung Thu)" name="isSeasonal" defaultChecked={category?.isSeasonal ?? false} />
      <Check label="Đang hiển thị" name="isActive" defaultChecked={category?.isActive ?? true} />
      <FormMessage state={state} />
      <SubmitButton>Lưu</SubmitButton>
    </form>
  );
}
```

`src/app/admin/(panel)/categories/page.tsx`:
```tsx
import Link from 'next/link';
import { SortableList } from '@/components/admin/SortableList';
import { ConfirmButton } from '@/components/admin/ui';
import { requireAdmin } from '@/lib/auth/guard';
import { getCategoryForEdit, listCategoryTree, type LocalizedCategory } from '@/lib/content/categories';
import { CategoryForm } from './CategoryForm';
import { deleteCategoryAction, reorderCategoriesAction } from './actions';

function Row({ c }: { c: LocalizedCategory }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-semibold">{c.name}</span>
      {c.isSeasonal && <span className="rounded-full bg-berry px-2 py-0.5 text-xs text-white">Theo mùa</span>}
      {!c.isActive && <span className="rounded-full bg-cocoa px-2 py-0.5 text-xs text-cream">Đang ẩn</span>}
      <span className="ml-auto flex items-center gap-2">
        <Link href={`/admin/categories?edit=${c.id}`} className="text-sm text-caramel-dark underline">Sửa</Link>
        <form action={deleteCategoryAction}>
          <input type="hidden" name="id" value={c.id} />
          <ConfirmButton message={`Xoá danh mục "${c.name}"?`}>Xoá</ConfirmButton>
        </form>
      </span>
    </div>
  );
}

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ edit?: string; error?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const tree = listCategoryTree('vi', { includeInactive: true });
  const editing = sp.edit ? getCategoryForEdit(Number(sp.edit)) : undefined;
  const parents = tree.filter((c) => c.id !== editing?.id).map((c) => ({ id: c.id, label: c.name }));

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Danh mục</h1>
      {sp.error && <p role="alert" className="rounded-lg bg-berry/10 px-3 py-2 text-sm text-berry">{sp.error}</p>}
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <SortableList
          key={tree.map((c) => c.id).join(',')}
          onReorder={reorderCategoriesAction}
          items={tree.map((c) => ({
            id: c.id,
            content: (
              <div className="space-y-2">
                <Row c={c} />
                {c.children.length > 0 && (
                  <div className="ml-4">
                    <SortableList
                      key={c.children.map((x) => x.id).join(',')}
                      onReorder={reorderCategoriesAction}
                      items={c.children.map((x) => ({ id: x.id, content: <Row c={x} /> }))}
                    />
                  </div>
                )}
              </div>
            ),
          }))}
        />
        <div>
          <CategoryForm category={editing} parents={parents} />
          {editing && <Link href="/admin/categories" className="mt-3 inline-block text-sm underline">Huỷ, thêm danh mục mới</Link>}
        </div>
      </div>
    </div>
  );
}
```
A category that already has children cannot become a child (the service rejects it), so the parent list offers every top-level category and the service message explains any rejection.

- [ ] **Step 7: Run tests and type-check**

Run: `npx vitest run && npx tsc --noEmit`
Expected: all pass, including the guard-coverage tests, which now also cover the new action modules and pages.

- [ ] **Step 8: Manual check**

`npm run dev`, sign in, then: add a menu item with a JPG photo (appears in `/vi/menu`); on the **English** tab set a name and confirm `/en/menu` shows it; drag an item and reload to confirm the order persisted; try to upload a `.txt` renamed `.jpg` and confirm the red error message; on the categories page, try deleting a category that has items and confirm the error banner.

- [ ] **Step 9: Commit**

```bash
git add -- .
git commit -m "feat: add admin menu and category management" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 13: Admin gallery, news, content pages and shop settings

**Files:**
- Create: `src/components/admin/MarkdownEditor.tsx`, `src/app/admin/(panel)/preview/actions.ts`
- Create: `src/app/admin/(panel)/gallery/actions.ts`, `page.tsx`, `GalleryUploader.tsx`, `CaptionForm.tsx`
- Create: `src/app/admin/(panel)/news/actions.ts`, `page.tsx`, `new/page.tsx`, `[id]/page.tsx`, `PostForm.tsx`
- Create: `src/app/admin/(panel)/pages/[key]/actions.ts`, `page.tsx`, `PageForm.tsx`
- Create: `src/app/admin/(panel)/settings/actions.ts`, `page.tsx`, `SettingsForm.tsx`
- Test: `tests/admin-content-actions.test.ts`

**Interfaces:**
- Consumes: Task 7 services, Task 11 helpers/components, Task 12 `SortableList`, `saveImage` / `deleteImage`, `assertValidImage`.
- Produces:
  - `<MarkdownEditor name label defaultValue? />` (client; toolbar + server-rendered preview)
  - Actions: `previewMarkdownAction(markdown: string): Promise<string>`, `uploadGalleryAction(prev, fd)`, `saveCaptionAction(prev, fd)`, `deleteGalleryImageAction(fd)`, `reorderGalleryAction(ids)`, `savePostAction(prev, fd)`, `deletePostAction(fd)`, `savePageAction(prev, fd)`, `saveSettingsAction(prev, fd)`
  - Routes: `/admin/gallery`, `/admin/news`, `/admin/news/new`, `/admin/news/[id]`, `/admin/pages/[key]`, `/admin/settings`
  - Field names: gallery upload `files` (multiple); caption `id`, `caption_vi`, `caption_en`; post `id`, `status` (`draft`|`published`), `image`, `removeImage`, `title_*`, `excerpt_*`, `body_*`; page `key`, `title_vi`, `body_vi`, `title_en`, `body_en`; settings `phone email zalo facebook tiktok address mapLink seasonalBannerEnabled` plus `<textKey>_vi` / `<textKey>_en` for `tagline aboutText openingHours deliveryNote certifications seasonalBannerTitle seasonalBannerText`

- [ ] **Step 1: Write failing tests**

`tests/admin-content-actions.test.ts`:
```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import sharp from 'sharp';
import { resetDbForTests } from '@/db/client';
import { getConfig } from '@/lib/config';
import { listGallery } from '@/lib/content/gallery';
import { listPosts } from '@/lib/content/posts';
import { getPage } from '@/lib/content/pages';
import { getSettings } from '@/lib/content/settings';

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock('@/lib/auth/guard', () => ({ requireAdmin: async () => ({ userId: 1, email: 'a@b.c' }) }));

import { uploadGalleryAction, saveCaptionAction, deleteGalleryImageAction, reorderGalleryAction } from '@/app/admin/(panel)/gallery/actions';
import { savePostAction, deletePostAction } from '@/app/admin/(panel)/news/actions';
import { savePageAction } from '@/app/admin/(panel)/pages/[key]/actions';
import { saveSettingsAction } from '@/app/admin/(panel)/settings/actions';
import { previewMarkdownAction } from '@/app/admin/(panel)/preview/actions';

let png: Buffer;

const uploadedFiles = (): string[] => {
  const dir = getConfig().uploadsDir;
  return fs.existsSync(dir) ? (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.webp')) : [];
};

function form(entries: Record<string, string | File | File[]>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    if (Array.isArray(v)) v.forEach((file) => f.append(k, file));
    else f.set(k, v);
  }
  return f;
}

const pngFile = async (color: string) =>
  new File([await sharp({ create: { width: 16, height: 16, channels: 3, background: color } }).png().toBuffer()], 'x.png', { type: 'image/png' });

beforeEach(async () => {
  resetDbForTests();
  fs.rmSync(getConfig().uploadsDir, { recursive: true, force: true });
  png = await sharp({ create: { width: 16, height: 16, channels: 3, background: '#fff' } }).png().toBuffer();
});

describe('gallery actions', () => {
  it('uploads several photos at once', async () => {
    const r = await uploadGalleryAction(undefined, form({ files: [await pngFile('#f00'), await pngFile('#0f0')] }));
    expect(r).toMatchObject({ ok: true });
    expect(listGallery('vi')).toHaveLength(2);
    expect(uploadedFiles()).toHaveLength(2);
  });

  it('adds nothing when any file in the batch is not an image', async () => {
    const bad = new File(['<html>'], 'evil.jpg', { type: 'image/jpeg' });
    const r = await uploadGalleryAction(undefined, form({ files: [await pngFile('#f00'), bad] }));
    expect(r).toHaveProperty('error');
    expect(listGallery('vi')).toHaveLength(0);
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('asks for at least one file', async () => {
    expect(await uploadGalleryAction(undefined, form({}))).toHaveProperty('error');
  });

  it('saves captions, reorders and deletes with the file', async () => {
    await uploadGalleryAction(undefined, form({ files: [await pngFile('#f00'), await pngFile('#00f')] }));
    const [a, b] = listGallery('vi');
    expect(await saveCaptionAction(undefined, form({ id: String(a.id), caption_vi: 'Dâu', caption_en: 'Strawberry' }))).toMatchObject({ ok: true });
    expect(listGallery('en')[0].caption).toBe('Strawberry');
    await reorderGalleryAction([b.id, a.id]);
    expect(listGallery('vi').map((g) => g.id)).toEqual([b.id, a.id]);
    await deleteGalleryImageAction(form({ id: String(a.id) }));
    expect(listGallery('vi')).toHaveLength(1);
    expect(uploadedFiles()).toHaveLength(1);
    await expect(reorderGalleryAction('x' as unknown as number[])).rejects.toThrow();
  });
});

describe('news actions', () => {
  const base = { title_vi: 'Bánh Trung Thu', excerpt_vi: 'Tóm tắt', body_vi: '**Đậm**', title_en: '', excerpt_en: '', body_en: '' };

  it('publishes a post with a cover photo and redirects to the list', async () => {
    await expect(savePostAction(undefined, form({ ...base, status: 'published', image: await pngFile('#f00') }))).rejects.toThrow('NEXT_REDIRECT:/admin/news');
    const [post] = listPosts('vi', { publishedOnly: true });
    expect(post.title).toBe('Bánh Trung Thu');
    expect(post.coverImage).toMatch(/\.webp$/);
  });

  it('keeps drafts private', async () => {
    await expect(savePostAction(undefined, form({ ...base, status: 'draft' }))).rejects.toThrow('NEXT_REDIRECT');
    expect(listPosts('vi', { publishedOnly: true })).toHaveLength(0);
    expect(listPosts('vi', {})).toHaveLength(1);
  });

  it('returns an error and cleans the uploaded cover when the Vietnamese title is missing', async () => {
    const r = await savePostAction(undefined, form({ ...base, title_vi: ' ', status: 'published', image: await pngFile('#f00') }));
    expect(r).toHaveProperty('error');
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('deletes a post and its cover', async () => {
    await expect(savePostAction(undefined, form({ ...base, status: 'published', image: await pngFile('#f00') }))).rejects.toThrow('NEXT_REDIRECT');
    const [post] = listPosts('vi', {});
    await expect(deletePostAction(form({ id: String(post.id) }))).rejects.toThrow('NEXT_REDIRECT:/admin/news');
    expect(listPosts('vi', {})).toHaveLength(0);
    expect(uploadedFiles()).toHaveLength(0);
  });
});

describe('page and settings actions', () => {
  it('saves a content page and rejects unknown keys', async () => {
    const ok = await savePageAction(undefined, form({ key: 'about', title_vi: 'Giới thiệu', body_vi: 'Nội dung', title_en: 'About', body_en: 'Text' }));
    expect(ok).toMatchObject({ ok: true });
    expect(getPage('en', 'about')?.title).toBe('About');
    expect(await savePageAction(undefined, form({ key: 'secret', title_vi: 'x', body_vi: '' }))).toHaveProperty('error');
  });

  it('saves settings, mapping the banner checkbox and translated text', async () => {
    const r = await saveSettingsAction(undefined, form({
      phone: '0344 777 818', facebook: 'https://facebook.com/x', seasonalBannerEnabled: 'on',
      tagline_vi: 'Bánh tươi', tagline_en: 'Fresh cakes', certifications_vi: 'ISO 22000:2018\nVSATTP',
    }));
    expect(r).toMatchObject({ ok: true });
    const en = getSettings('en');
    expect(en).toMatchObject({ phone: '0344 777 818', seasonalBannerEnabled: '1', tagline: 'Fresh cakes' });
    expect(en.certifications).toBe('ISO 22000:2018\nVSATTP');
  });

  it('rejects javascript: URLs and saves nothing', async () => {
    const r = await saveSettingsAction(undefined, form({ facebook: 'javascript:alert(1)', phone: '0344777818' }));
    expect(r).toHaveProperty('error');
    expect(getSettings('vi').phone).toBe('');
  });

  it('preview renders sanitized markdown', async () => {
    const html = await previewMarkdownAction('**đậm** <script>alert(1)</script>');
    expect(html).toContain('<strong>đậm</strong>');
    expect(html).not.toContain('<script');
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run tests/admin-content-actions.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Markdown editor and preview action**

`src/app/admin/(panel)/preview/actions.ts`:
```ts
'use server';

import { requireAdmin } from '@/lib/auth/guard';
import { renderMarkdown } from '@/lib/markdown';

export async function previewMarkdownAction(markdown: string): Promise<string> {
  await requireAdmin();
  return renderMarkdown(String(markdown ?? '').slice(0, 100_000));
}
```

`src/components/admin/MarkdownEditor.tsx`:
```tsx
'use client';

import { useRef, useState, useTransition } from 'react';
import { previewMarkdownAction } from '@/app/admin/(panel)/preview/actions';
import { btnGhostCls, inputCls, labelCls } from './styles';

export function MarkdownEditor({ name, label, defaultValue = '' }: { name: string; label: string; defaultValue?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function wrap(before: string, after: string, placeholder: string) {
    const el = ref.current;
    if (!el) return;
    const selected = el.value.slice(el.selectionStart, el.selectionEnd) || placeholder;
    el.setRangeText(before + selected + after, el.selectionStart, el.selectionEnd, 'select');
    el.focus();
  }

  function prefixLines(prefix: string) {
    const el = ref.current;
    if (!el) return;
    const start = el.value.lastIndexOf('\n', el.selectionStart - 1) + 1;
    const end = el.selectionEnd;
    const block = el.value.slice(start, end);
    el.setRangeText(block.split('\n').map((l) => prefix + l).join('\n'), start, end, 'select');
    el.focus();
  }

  const tools: Array<{ text: string; title: string; run: () => void }> = [
    { text: 'B', title: 'In đậm', run: () => wrap('**', '**', 'chữ đậm') },
    { text: 'I', title: 'In nghiêng', run: () => wrap('*', '*', 'chữ nghiêng') },
    { text: 'H2', title: 'Tiêu đề', run: () => prefixLines('## ') },
    { text: '• Danh sách', title: 'Danh sách', run: () => prefixLines('- ') },
    { text: 'Liên kết', title: 'Chèn liên kết', run: () => wrap('[', '](https://)', 'văn bản') },
  ];

  return (
    <div>
      <label htmlFor={name} className={labelCls}>{label}</label>
      <div className="mt-1 flex flex-wrap gap-1">
        {tools.map((t) => (
          <button key={t.text} type="button" title={t.title} onClick={t.run} className={`${btnGhostCls} !px-3 !py-1`}>
            {t.text}
          </button>
        ))}
      </div>
      <textarea id={name} ref={ref} name={name} defaultValue={defaultValue} rows={10} className={inputCls} />
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          disabled={pending}
          className={btnGhostCls}
          onClick={() => (html === null ? startTransition(async () => setHtml(await previewMarkdownAction(ref.current?.value ?? ''))) : setHtml(null))}
        >
          {html === null ? (pending ? 'Đang tạo…' : 'Xem trước') : 'Ẩn xem trước'}
        </button>
        <span className="text-xs text-cocoa/60">Hỗ trợ Markdown: **đậm**, *nghiêng*, ## tiêu đề, - danh sách.</span>
      </div>
      {html !== null && <div className="prose-content mt-3 rounded-lg border border-cocoa/10 bg-white p-4" dangerouslySetInnerHTML={{ __html: html }} />}
    </div>
  );
}
```

- [ ] **Step 4: Gallery**

`src/app/admin/(panel)/gallery/actions.ts`:
```ts
'use server';

import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { filesBytes, optionalInt, parseIds, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { addGalleryImage, deleteGalleryImage, reorderGallery, saveGalleryCaption } from '@/lib/content/gallery';
import { ValidationError } from '@/lib/content/translations';
import { deleteImage, saveImage } from '@/lib/uploads/process';
import { assertValidImage } from '@/lib/uploads/validate';

export async function uploadGalleryAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const files = await filesBytes(fd, 'files');
    if (files.length === 0) throw new ValidationError('Hãy chọn ít nhất một ảnh.');
    files.forEach((f) => assertValidImage(f)); // validate the whole batch before writing anything
    for (const bytes of files) addGalleryImage(await saveImage(bytes));
    revalidateSite();
    return { ok: true, message: `Đã thêm ${files.length} ảnh.` };
  });
}

export async function saveCaptionAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const id = optionalInt(fd, 'id');
    if (id === null) throw new ValidationError('Ảnh không hợp lệ.');
    saveGalleryCaption(id, translations(fd, ['caption'] as const));
    revalidateSite();
    return { ok: true, message: 'Đã lưu chú thích.' };
  });
}

export async function deleteGalleryImageAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = optionalInt(fd, 'id');
  if (id !== null) await deleteImage(deleteGalleryImage(id));
  revalidateSite();
}

export async function reorderGalleryAction(ids: number[]): Promise<void> {
  await requireAdmin();
  reorderGallery(parseIds(ids));
  revalidateSite();
}
```

`src/app/admin/(panel)/gallery/GalleryUploader.tsx`:
```tsx
'use client';

import { useActionState } from 'react';
import { cardCls, inputCls, labelCls } from '@/components/admin/styles';
import { FormMessage, SubmitButton } from '@/components/admin/ui';
import { uploadGalleryAction } from './actions';

export function GalleryUploader() {
  const [state, action] = useActionState(uploadGalleryAction, undefined);
  return (
    <form action={action} className={`${cardCls} space-y-3`}>
      <label htmlFor="files" className={labelCls}>Thêm ảnh</label>
      <input id="files" name="files" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" className={inputCls} />
      <p className="text-xs text-cocoa/60">Có thể chọn nhiều ảnh. Mỗi ảnh tối đa 10 MB; nếu có một tệp không hợp lệ thì không ảnh nào được thêm.</p>
      <FormMessage state={state} />
      <SubmitButton>Tải lên</SubmitButton>
    </form>
  );
}
```

`src/app/admin/(panel)/gallery/CaptionForm.tsx`:
```tsx
'use client';

import { useActionState } from 'react';
import { btnGhostCls, inputCls } from '@/components/admin/styles';
import { FormMessage } from '@/components/admin/ui';
import { saveCaptionAction } from './actions';

export function CaptionForm({ id, vi, en }: { id: number; vi: string; en: string }) {
  const [state, action] = useActionState(saveCaptionAction, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <input name="caption_vi" defaultValue={vi} placeholder="Chú thích (tiếng Việt)" aria-label="Chú thích tiếng Việt" className={inputCls} />
      <input name="caption_en" defaultValue={en} placeholder="Caption (English)" aria-label="Caption English" className={inputCls} />
      <div className="flex items-center gap-3">
        <button className={btnGhostCls}>Lưu chú thích</button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
```

`src/app/admin/(panel)/gallery/page.tsx`:
```tsx
/* eslint-disable @next/next/no-img-element */
import { SortableList } from '@/components/admin/SortableList';
import { ConfirmButton } from '@/components/admin/ui';
import { requireAdmin } from '@/lib/auth/guard';
import { listGalleryAdmin } from '@/lib/content/gallery';
import { CaptionForm } from './CaptionForm';
import { GalleryUploader } from './GalleryUploader';
import { deleteGalleryImageAction, reorderGalleryAction } from './actions';

export default async function AdminGalleryPage() {
  await requireAdmin();
  const images = listGalleryAdmin();
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold">Thư viện ảnh</h1>
      <GalleryUploader />
      {images.length === 0 ? (
        <p>Chưa có ảnh nào.</p>
      ) : (
        <SortableList
          key={images.map((i) => i.id).join(',')}
          onReorder={reorderGalleryAction}
          items={images.map((g) => ({
            id: g.id,
            content: (
              <div className="flex flex-wrap items-start gap-4">
                <img src={`/uploads/${g.image}`} alt="" className="h-24 w-24 rounded-lg object-cover" />
                <div className="min-w-56 flex-1">
                  <CaptionForm id={g.id} vi={g.caption.vi.caption} en={g.caption.en.caption} />
                </div>
                <form action={deleteGalleryImageAction}>
                  <input type="hidden" name="id" value={g.id} />
                  <ConfirmButton message="Xoá ảnh này?">Xoá</ConfirmButton>
                </form>
              </div>
            ),
          }))}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 5: News**

`src/app/admin/(panel)/news/actions.ts`:
```ts
'use server';

import { redirect } from 'next/navigation';
import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { fileBytes, optionalInt, str, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { deletePost, getPostForEdit, savePost } from '@/lib/content/posts';
import { deleteImage, saveImage } from '@/lib/uploads/process';

export async function savePostAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const id = optionalInt(fd, 'id') ?? undefined;
    const existingCover = id !== undefined ? (getPostForEdit(id)?.coverImage ?? null) : null;
    let coverImage = fd.get('removeImage') === 'on' ? null : existingCover;
    let newCover: string | null = null;
    const upload = await fileBytes(fd, 'image');
    if (upload) {
      newCover = await saveImage(upload);
      coverImage = newCover;
    }
    try {
      savePost({
        id,
        coverImage,
        status: str(fd, 'status') === 'published' ? 'published' : 'draft',
        text: translations(fd, ['title', 'excerpt', 'body'] as const),
      });
    } catch (e) {
      await deleteImage(newCover);
      throw e;
    }
    if (existingCover && existingCover !== coverImage) await deleteImage(existingCover);
    revalidateSite();
    redirect('/admin/news');
  });
}

export async function deletePostAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = optionalInt(fd, 'id');
  if (id !== null) await deleteImage(deletePost(id));
  revalidateSite();
  redirect('/admin/news');
}
```

`src/app/admin/(panel)/news/PostForm.tsx`:
```tsx
'use client';

/* eslint-disable @next/next/no-img-element */
import { useActionState } from 'react';
import { Check, Field, Select } from '@/components/admin/fields';
import { MarkdownEditor } from '@/components/admin/MarkdownEditor';
import { cardCls } from '@/components/admin/styles';
import { FormMessage, LocaleTabs, SubmitButton } from '@/components/admin/ui';
import { savePostAction } from './actions';

export type PostFormModel = {
  id: number;
  coverImage: string | null;
  status: 'draft' | 'published';
  text: { vi: { title: string; excerpt: string; body: string }; en: { title: string; excerpt: string; body: string } };
};

export function PostForm({ post }: { post?: PostFormModel }) {
  const [state, action] = useActionState(savePostAction, undefined);
  return (
    <form action={action} className={`${cardCls} max-w-3xl space-y-5`}>
      {post && <input type="hidden" name="id" value={post.id} />}
      <Select label="Trạng thái" name="status" defaultValue={post?.status ?? 'draft'} options={[{ value: 'draft', label: 'Bản nháp (chưa hiển thị)' }, { value: 'published', label: 'Đã đăng' }]} />
      <div>
        <Field label="Ảnh bìa" name="image" type="file" hint="JPG, PNG, WebP hoặc GIF, tối đa 10 MB." />
        {post?.coverImage && (
          <div className="mt-2 flex items-center gap-3">
            <img src={`/uploads/${post.coverImage}`} alt="" className="h-16 w-24 rounded-lg object-cover" />
            <Check label="Xoá ảnh bìa hiện tại" name="removeImage" />
          </div>
        )}
      </div>
      <LocaleTabs
        vi={
          <>
            <Field label="Tiêu đề" name="title_vi" defaultValue={post?.text.vi.title} />
            <Field label="Tóm tắt" name="excerpt_vi" defaultValue={post?.text.vi.excerpt} textarea rows={3} />
            <MarkdownEditor name="body_vi" label="Nội dung" defaultValue={post?.text.vi.body} />
          </>
        }
        en={
          <>
            <Field label="Tiêu đề (English)" name="title_en" defaultValue={post?.text.en.title} hint="Để trống sẽ dùng tiếng Việt." />
            <Field label="Tóm tắt (English)" name="excerpt_en" defaultValue={post?.text.en.excerpt} textarea rows={3} />
            <MarkdownEditor name="body_en" label="Nội dung (English)" defaultValue={post?.text.en.body} />
          </>
        }
      />
      <FormMessage state={state} />
      <SubmitButton>Lưu</SubmitButton>
    </form>
  );
}
```

`src/app/admin/(panel)/news/new/page.tsx`:
```tsx
import { requireAdmin } from '@/lib/auth/guard';
import { PostForm } from '../PostForm';

export default async function NewPostPage() {
  await requireAdmin();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Viết bài mới</h1>
      <PostForm />
    </div>
  );
}
```

`src/app/admin/(panel)/news/[id]/page.tsx`:
```tsx
import { notFound } from 'next/navigation';
import { ConfirmButton } from '@/components/admin/ui';
import { requireAdmin } from '@/lib/auth/guard';
import { getPostForEdit } from '@/lib/content/posts';
import { PostForm } from '../PostForm';
import { deletePostAction } from '../actions';

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const post = getPostForEdit(Number((await params).id));
  if (!post) notFound();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Sửa bài viết</h1>
      <PostForm post={post} />
      <form action={deletePostAction} className="max-w-3xl">
        <input type="hidden" name="id" value={post.id} />
        <ConfirmButton message="Xoá bài viết này? Hành động không thể hoàn tác.">Xoá bài viết</ConfirmButton>
      </form>
    </div>
  );
}
```

`src/app/admin/(panel)/news/page.tsx`:
```tsx
import Link from 'next/link';
import { btnCls } from '@/components/admin/styles';
import { requireAdmin } from '@/lib/auth/guard';
import { listPosts } from '@/lib/content/posts';
import { formatDate } from '@/lib/site';

export default async function AdminNewsPage() {
  await requireAdmin();
  const posts = listPosts('vi', {});
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Tin tức</h1>
        <Link href="/admin/news/new" className={btnCls}>+ Viết bài</Link>
      </div>
      {posts.length === 0 ? (
        <p>Chưa có bài viết nào.</p>
      ) : (
        <ul className="space-y-2">
          {posts.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-cocoa/10 bg-white p-3">
              <Link href={`/admin/news/${p.id}`} className="font-semibold hover:underline">{p.title}</Link>
              <span className={`rounded-full px-2 py-0.5 text-xs ${p.status === 'published' ? 'bg-green-100 text-green-900' : 'bg-butter'}`}>
                {p.status === 'published' ? 'Đã đăng' : 'Bản nháp'}
              </span>
              {p.publishedAt && <span className="ml-auto text-xs text-cocoa/60">{formatDate(p.publishedAt, 'vi')}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

- [ ] **Step 6: Content pages**

`src/app/admin/(panel)/pages/[key]/actions.ts`:
```ts
'use server';

import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { str, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { isPageKey, savePage } from '@/lib/content/pages';
import { ValidationError } from '@/lib/content/translations';

export async function savePageAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const key = str(fd, 'key');
    if (!isPageKey(key)) throw new ValidationError('Trang không tồn tại.');
    savePage(key, translations(fd, ['title', 'body'] as const));
    revalidateSite();
  });
}
```

`src/app/admin/(panel)/pages/[key]/PageForm.tsx`:
```tsx
'use client';

import { useActionState } from 'react';
import { Field } from '@/components/admin/fields';
import { MarkdownEditor } from '@/components/admin/MarkdownEditor';
import { cardCls } from '@/components/admin/styles';
import { FormMessage, LocaleTabs, SubmitButton } from '@/components/admin/ui';
import { savePageAction } from './actions';

type Text = { vi: { title: string; body: string }; en: { title: string; body: string } };

export function PageForm({ pageKey, text }: { pageKey: string; text: Text }) {
  const [state, action] = useActionState(savePageAction, undefined);
  return (
    <form action={action} className={`${cardCls} max-w-3xl space-y-5`}>
      <input type="hidden" name="key" value={pageKey} />
      <LocaleTabs
        vi={
          <>
            <Field label="Tiêu đề" name="title_vi" defaultValue={text.vi.title} />
            <MarkdownEditor name="body_vi" label="Nội dung" defaultValue={text.vi.body} />
          </>
        }
        en={
          <>
            <Field label="Tiêu đề (English)" name="title_en" defaultValue={text.en.title} hint="Để trống sẽ dùng tiếng Việt." />
            <MarkdownEditor name="body_en" label="Nội dung (English)" defaultValue={text.en.body} />
          </>
        }
      />
      <FormMessage state={state} />
      <SubmitButton>Lưu</SubmitButton>
    </form>
  );
}
```

`src/app/admin/(panel)/pages/[key]/page.tsx`:
```tsx
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth/guard';
import { getPageForEdit, isPageKey } from '@/lib/content/pages';
import { PageForm } from './PageForm';

const TITLES = { teabreak: 'Trang Teabreak', wholesale: 'Trang Bánh bao sỉ', about: 'Trang Giới thiệu' } as const;

export default async function AdminContentPage({ params }: { params: Promise<{ key: string }> }) {
  await requireAdmin();
  const { key } = await params;
  if (!isPageKey(key)) notFound();
  const { text } = getPageForEdit(key);
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">{TITLES[key]}</h1>
      <PageForm key={key} pageKey={key} text={text} />
    </div>
  );
}
```

- [ ] **Step 7: Shop settings**

`src/app/admin/(panel)/settings/actions.ts`:
```ts
'use server';

import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { bool, str, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { PLAIN_KEYS, TEXT_KEYS, saveSettings, type SettingsInput } from '@/lib/content/settings';

export async function saveSettingsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const plain = Object.fromEntries(
      PLAIN_KEYS.map((k) => [k, k === 'seasonalBannerEnabled' ? (bool(fd, k) ? '1' : '') : str(fd, k)]),
    ) as SettingsInput['plain'];
    const byLocale = translations(fd, TEXT_KEYS);
    const text = Object.fromEntries(
      TEXT_KEYS.map((k) => [k, { vi: { value: byLocale.vi[k] }, en: { value: byLocale.en[k] } }]),
    ) as SettingsInput['text'];
    saveSettings({ plain, text });
    revalidateSite();
  });
}
```

`src/app/admin/(panel)/settings/SettingsForm.tsx`:
```tsx
'use client';

import { useActionState } from 'react';
import { Check, Field } from '@/components/admin/fields';
import { cardCls } from '@/components/admin/styles';
import { FormMessage, LocaleTabs, SubmitButton } from '@/components/admin/ui';
import type { SettingsInput } from '@/lib/content/settings';
import { saveSettingsAction } from './actions';

export function SettingsForm({ values }: { values: SettingsInput }) {
  const [state, action] = useActionState(saveSettingsAction, undefined);
  const { plain, text } = values;
  const tf = (locale: 'vi' | 'en') => {
    const suffix = locale === 'en' ? ' (English)' : '';
    const v = (k: keyof SettingsInput['text']) => text[k][locale].value;
    return (
      <>
        <Field label={`Khẩu hiệu${suffix}`} name={`tagline_${locale}`} defaultValue={v('tagline')} />
        <Field label={`Giới thiệu ngắn (trang chủ)${suffix}`} name={`aboutText_${locale}`} defaultValue={v('aboutText')} textarea />
        <Field label={`Giờ mở cửa${suffix}`} name={`openingHours_${locale}`} defaultValue={v('openingHours')} textarea rows={3} hint="Mỗi dòng một khung giờ." />
        <Field label={`Ghi chú giao hàng${suffix}`} name={`deliveryNote_${locale}`} defaultValue={v('deliveryNote')} />
        <Field label={`Chứng nhận${suffix}`} name={`certifications_${locale}`} defaultValue={v('certifications')} textarea rows={3} hint="Mỗi dòng một chứng nhận (hiện ở trang Giới thiệu)." />
        <Field label={`Tiêu đề banner theo mùa${suffix}`} name={`seasonalBannerTitle_${locale}`} defaultValue={v('seasonalBannerTitle')} />
        <Field label={`Nội dung banner theo mùa${suffix}`} name={`seasonalBannerText_${locale}`} defaultValue={v('seasonalBannerText')} textarea rows={3} />
      </>
    );
  };
  return (
    <form action={action} className={`${cardCls} max-w-3xl space-y-5`}>
      <h2 className="text-xl font-bold">Liên hệ</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Điện thoại" name="phone" defaultValue={plain.phone} />
        <Field label="Email" name="email" type="email" defaultValue={plain.email} />
        <Field label="Zalo (đường dẫn)" name="zalo" defaultValue={plain.zalo} hint="Ví dụ https://zalo.me/0344777818" />
        <Field label="Facebook (đường dẫn)" name="facebook" defaultValue={plain.facebook} />
        <Field label="TikTok (đường dẫn)" name="tiktok" defaultValue={plain.tiktok} />
        <Field label="Liên kết bản đồ" name="mapLink" defaultValue={plain.mapLink} hint="Dán liên kết Google Maps." />
      </div>
      <Field label="Địa chỉ" name="address" defaultValue={plain.address} />
      <Check label="Hiện banner theo mùa ở trang chủ" name="seasonalBannerEnabled" defaultChecked={plain.seasonalBannerEnabled === '1'} />
      <h2 className="text-xl font-bold">Nội dung hiển thị</h2>
      <LocaleTabs vi={tf('vi')} en={tf('en')} />
      <FormMessage state={state} />
      <SubmitButton>Lưu</SubmitButton>
    </form>
  );
}
```

`src/app/admin/(panel)/settings/page.tsx`:
```tsx
import { requireAdmin } from '@/lib/auth/guard';
import { getSettingsForEdit } from '@/lib/content/settings';
import { SettingsForm } from './SettingsForm';

export default async function AdminSettingsPage() {
  await requireAdmin();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Thông tin tiệm</h1>
      <SettingsForm values={getSettingsForEdit()} />
    </div>
  );
}
```

- [ ] **Step 8: Run tests and type-check**

Run: `npx vitest run && npx tsc --noEmit`
Expected: all tests pass (guard-coverage now includes every new action and page).

- [ ] **Step 9: Manual check**

`npm run dev`, sign in, then verify: upload 2 gallery photos and see them on `/vi/gallery` (click one: lightbox opens; Esc closes); publish a news post whose body contains `**đậm**` and use **Xem trước** to see the rendered preview; confirm a draft post does not appear on `/vi/news`; edit the Teabreak page's English tab and check `/en/teabreak`; in **Thông tin tiệm** enter `javascript:alert(1)` in Facebook and confirm the red error and that nothing else was saved.

- [ ] **Step 10: Commit**

```bash
git add -- .
git commit -m "feat: add admin gallery, news, content pages and shop settings" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 14: One-off import from the old WordPress site and legacy URL check

**Files:**
- Create: `src/lib/import/wordpress.ts`, `scripts/import-wordpress.ts`, `scripts/check-legacy-urls.ts`
- Modify: `src/lib/redirects.ts`, `tests/redirects.test.ts` (only for URLs the check finds uncovered)
- Test: `tests/import-wordpress.test.ts`

**Interfaces:**
- Consumes: `findCategoryIdBySlug`, `findMenuItemByName`, `saveMenuItem`, `saveImage`, `slugify`/`foldText`, `seedDefaults` (in tests), `legacyRedirect`.
- Produces:
  - `type ImportRecord = {sourceId: number; name: string; description: string; price: number; imageUrl: string | null; isAvailable: boolean; wpCategories: Array<{slug: string; name: string}>; include: boolean}`
  - `stripHtml(html: string): string`, `mapStoreProduct(raw: StoreProduct): ImportRecord`, `pickLocalCategory(wp: Array<{slug: string; name: string}>): string` (returns a local category slug), `importRecords(records: ImportRecord[], deps: {downloadImage: (url: string) => Promise<Uint8Array>}): Promise<{imported: number; skipped: number; imageFailures: number}>`
  - CLI: `npm run import:fetch` (writes `import/wp-products.json`, gitignored) then, after the owner has reviewed/edited it, `npm run import:apply`.

The import is deliberately two-phase: nothing reaches the database until the owner has looked at `import/wp-products.json` and deleted (or set `"include": false` on) products they do not want. Imported items are Vietnamese-only; the owner adds English later in the admin.

- [ ] **Step 1: Write failing tests**

`tests/import-wordpress.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import sharp from 'sharp';
import { resetDbForTests } from '@/db/client';
import { seedDefaults } from '@/lib/seed';
import { listMenuItems } from '@/lib/content/menu';
import { findCategoryIdBySlug } from '@/lib/content/categories';
import { importRecords, mapStoreProduct, pickLocalCategory, stripHtml, type ImportRecord } from '@/lib/import/wordpress';

describe('stripHtml', () => {
  it('removes tags, decodes entities and collapses whitespace', () => {
    expect(stripHtml('<p>Bánh &amp; kem&nbsp;ngon</p><ul><li>a</li></ul>')).toBe('Bánh & kem ngon a');
    expect(stripHtml('<script>alert(1)</script>Xin chào')).toBe('Xin chào');
    expect(stripHtml('Tiramisu &#8211; 6&quot;')).toBe('Tiramisu – 6"');
  });
});

describe('mapStoreProduct', () => {
  it('maps a WooCommerce Store API product', () => {
    const r = mapStoreProduct({
      id: 42,
      name: 'Tiramisu Premium',
      short_description: '<p>Ngon &amp; béo</p>',
      description: '<p>Dài hơn</p>',
      prices: { price: '135000', currency_minor_unit: 0 },
      images: [{ src: 'https://tiembanhkimnhu.com/wp-content/uploads/t.jpg' }],
      categories: [{ slug: 'tiramisu', name: 'Tiramisu' }],
      is_in_stock: true,
    });
    expect(r).toEqual({
      sourceId: 42, name: 'Tiramisu Premium', description: 'Ngon & béo', price: 135000,
      imageUrl: 'https://tiembanhkimnhu.com/wp-content/uploads/t.jpg', isAvailable: true,
      wpCategories: [{ slug: 'tiramisu', name: 'Tiramisu' }], include: true,
    });
  });

  it('handles missing prices, images and out-of-stock', () => {
    const r = mapStoreProduct({ id: 1, name: 'X', is_in_stock: false });
    expect(r).toMatchObject({ price: 0, imageUrl: null, description: '', isAvailable: false, wpCategories: [] });
  });

  it('applies the currency minor unit', () => {
    expect(mapStoreProduct({ id: 1, name: 'X', prices: { price: '12500', currency_minor_unit: 2 } }).price).toBe(125);
  });
});

describe('pickLocalCategory', () => {
  it.each([
    [[{ slug: 'banh-trung-thu', name: 'Bánh Trung Thu' }], 'banh-trung-thu'],
    [[{ slug: 'banh-kem', name: 'Bánh kem' }, { slug: 'tiramisu', name: 'Tiramisu' }], 'tiramisu'],
    [[{ slug: 'bento', name: 'Bánh Bento' }], 'bento'],
    [[{ slug: 'banh-kem-cho-nu', name: 'Bánh kem cho nữ' }], 'banh-kem-cho-nu'],
    [[{ slug: 'banh-kem-cho-nam', name: 'Bánh kem cho nam' }], 'banh-kem-cho-nam'],
    [[{ slug: 'banh-bao', name: 'Bánh bao sỉ' }], 'banh-bao-si'],
    [[{ slug: 'banh-kem', name: 'Bánh kem' }], 'banh-kem'],
    [[{ slug: 'khac', name: 'Khác' }], 'banh-ngot'],
    [[], 'banh-ngot'],
  ])('%j → %s', (wp, expected) => {
    expect(pickLocalCategory(wp)).toBe(expected);
  });
});

describe('importRecords', () => {
  let png: Buffer;
  const record = (over: Partial<ImportRecord> = {}): ImportRecord => ({
    sourceId: 1, name: 'Tiramisu Premium', description: 'Ngon', price: 135000, imageUrl: 'https://x/t.jpg',
    isAvailable: true, wpCategories: [{ slug: 'tiramisu', name: 'Tiramisu' }], include: true, ...over,
  });

  beforeEach(async () => {
    resetDbForTests();
    await seedDefaults();
    png = await sharp({ create: { width: 12, height: 12, channels: 3, background: '#c68b4b' } }).png().toBuffer();
  });

  it('imports included records into the mapped category with a downloaded photo', async () => {
    const res = await importRecords([record()], { downloadImage: async () => png });
    expect(res).toEqual({ imported: 1, skipped: 0, imageFailures: 0 });
    const [item] = listMenuItems('vi');
    expect(item).toMatchObject({ name: 'Tiramisu Premium', price: 135000, categoryId: findCategoryIdBySlug('tiramisu') });
    expect(item.image).toMatch(/\.webp$/);
  });

  it('skips excluded records and is idempotent on re-run', async () => {
    const dl = async () => png;
    expect((await importRecords([record({ include: false })], { downloadImage: dl })).skipped).toBe(1);
    await importRecords([record()], { downloadImage: dl });
    const again = await importRecords([record()], { downloadImage: dl });
    expect(again).toEqual({ imported: 0, skipped: 1, imageFailures: 0 });
    expect(listMenuItems('vi')).toHaveLength(1);
  });

  it('still imports the item when the photo cannot be downloaded or is not an image', async () => {
    const failing = await importRecords([record()], { downloadImage: async () => { throw new Error('404'); } });
    expect(failing).toEqual({ imported: 1, skipped: 0, imageFailures: 1 });
    const html = await importRecords([record({ name: 'B', sourceId: 2 })], { downloadImage: async () => new TextEncoder().encode('<html>') });
    expect(html.imageFailures).toBe(1);
    expect(listMenuItems('vi').every((i) => i.image === null)).toBe(true);
  });

  it('falls back to the pastry category for unknown categories and needs no image when none is given', async () => {
    await importRecords([record({ name: 'Lạ', wpCategories: [{ slug: 'khac', name: 'Khác' }], imageUrl: null })], { downloadImage: async () => png });
    expect(listMenuItems('vi')[0].categoryId).toBe(findCategoryIdBySlug('banh-ngot'));
  });

  it('fails loudly when categories were never seeded', async () => {
    resetDbForTests();
    await expect(importRecords([record()], { downloadImage: async () => png })).rejects.toThrow(/seed/i);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run tests/import-wordpress.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement the import library**

`src/lib/import/wordpress.ts`:
```ts
import sanitizeHtml from 'sanitize-html';
import { findCategoryIdBySlug } from '@/lib/content/categories';
import { findMenuItemByName, saveMenuItem } from '@/lib/content/menu';
import { foldText } from '@/lib/slug';
import { saveImage } from '@/lib/uploads/process';

export type StoreProduct = {
  id: number;
  name: string;
  short_description?: string;
  description?: string;
  prices?: { price?: string; currency_minor_unit?: number };
  images?: Array<{ src?: string }>;
  categories?: Array<{ slug: string; name: string }>;
  is_in_stock?: boolean;
};

export type ImportRecord = {
  sourceId: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  wpCategories: Array<{ slug: string; name: string }>;
  include: boolean;
};

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function stripHtml(html: string): string {
  const spaced = html.replace(/<(br|\/p|\/li|\/div|\/h[1-6])[^>]*>/gi, ' ');
  const text = sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {}, disallowedTagsMode: 'discard' });
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

export function mapStoreProduct(raw: StoreProduct): ImportRecord {
  const minor = raw.prices?.currency_minor_unit ?? 0;
  const price = Math.round(Number(raw.prices?.price ?? '0') / 10 ** minor);
  return {
    sourceId: raw.id,
    name: stripHtml(raw.name),
    description: stripHtml(raw.short_description || raw.description || '').slice(0, 500),
    price: Number.isFinite(price) && price > 0 ? price : 0,
    imageUrl: raw.images?.[0]?.src || null,
    isAvailable: raw.is_in_stock !== false,
    wpCategories: (raw.categories ?? []).map((c) => ({ slug: c.slug, name: stripHtml(c.name) })),
    include: true,
  };
}

// Most specific first. Each pattern is tested against the folded category name and slug.
const CATEGORY_RULES: Array<[RegExp, string]> = [
  [/trung-thu|mooncake/, 'banh-trung-thu'],
  [/tiramisu/, 'tiramisu'],
  [/bento/, 'bento'],
  [/\bmini\b/, 'mini'],
  [/cuoi|wedding/, 'banh-cuoi'],
  [/tre-em|children|\bkids?\b/, 'banh-kem-tre-em'],
  [/cho-nam|nam-gioi|for-him/, 'banh-kem-cho-nam'],
  [/cho-nu|nu-gioi|for-her/, 'banh-kem-cho-nu'],
  [/\bbao\b/, 'banh-bao-si'],
  [/teabreak/, 'teabreak'],
  [/banh-kem|\bcakes?\b/, 'banh-kem'],
];

function fold(v: string): string {
  return foldText(v).replace(/[^a-z0-9]+/g, '-');
}

export function pickLocalCategory(wp: Array<{ slug: string; name: string }>): string {
  const haystacks = wp.map((c) => `${fold(c.name)} ${fold(c.slug)}`);
  for (const [pattern, slug] of CATEGORY_RULES) {
    if (haystacks.some((h) => pattern.test(h))) return slug;
  }
  return 'banh-ngot';
}

export async function importRecords(
  records: ImportRecord[],
  deps: { downloadImage: (url: string) => Promise<Uint8Array> },
): Promise<{ imported: number; skipped: number; imageFailures: number }> {
  const result = { imported: 0, skipped: 0, imageFailures: 0 };
  for (const r of records) {
    if (!r.include) {
      result.skipped++;
      continue;
    }
    const categoryId = findCategoryIdBySlug(pickLocalCategory(r.wpCategories)) ?? findCategoryIdBySlug('banh-ngot');
    if (categoryId === undefined) throw new Error('Categories are missing. Run the seed first (npm run seed).');
    if (findMenuItemByName(categoryId, r.name) !== undefined) {
      result.skipped++;
      continue;
    }
    let image: string | null = null;
    if (r.imageUrl) {
      try {
        image = await saveImage(await deps.downloadImage(r.imageUrl));
      } catch {
        result.imageFailures++;
      }
    }
    saveMenuItem({
      categoryId,
      price: r.price,
      image,
      isAvailable: r.isAvailable,
      isFeatured: false,
      text: { vi: { name: r.name, description: r.description }, en: { name: '', description: '' } },
    });
    result.imported++;
  }
  return result;
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run tests/import-wordpress.test.ts`
Expected: all pass.

- [ ] **Step 5: Implement the CLI**

`scripts/import-wordpress.ts`:
```ts
import fs from 'node:fs';
import path from 'node:path';
import { importRecords, mapStoreProduct, type ImportRecord, type StoreProduct } from '../src/lib/import/wordpress';

const FILE = path.join(process.cwd(), 'import', 'wp-products.json');
const BASE = (process.env.WP_BASE_URL ?? 'https://tiembanhkimnhu.com').replace(/\/$/, '');
const HEADERS = { 'User-Agent': 'kimnhu-site-migration/1.0' };

async function fetchAll(): Promise<void> {
  const records: ImportRecord[] = [];
  for (let page = 1; page < 50; page++) {
    const res = await fetch(`${BASE}/wp-json/wc/store/v1/products?per_page=100&page=${page}`, { headers: HEADERS });
    if (!res.ok) {
      if (page === 1) {
        console.error(`The WooCommerce Store API is not available (HTTP ${res.status}).`);
        console.error('Stop here and ask the owner to export products from WooCommerce (Products → Export) instead.');
        process.exit(2);
      }
      break;
    }
    const batch = (await res.json()) as StoreProduct[];
    if (batch.length === 0) break;
    records.push(...batch.map(mapStoreProduct));
    if (batch.length < 100) break;
  }
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(records, null, 2));
  console.log(`Wrote ${records.length} products to ${FILE}.`);
  console.log('Review it: delete products you do not want (or set "include": false), then run: npm run import:apply');
}

async function apply(): Promise<void> {
  if (!fs.existsSync(FILE)) throw new Error(`${FILE} not found. Run "npm run import:fetch" first.`);
  const records = JSON.parse(fs.readFileSync(FILE, 'utf8')) as ImportRecord[];
  const result = await importRecords(records, {
    downloadImage: async (url) => {
      const res = await fetch(url, { headers: HEADERS });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return new Uint8Array(await res.arrayBuffer());
    },
  });
  console.log('Import complete:', result);
}

const command = process.argv[2];
(command === 'fetch' ? fetchAll() : command === 'apply' ? apply() : Promise.reject(new Error('Usage: import-wordpress.ts fetch|apply'))).catch((err) => {
  console.error(err);
  process.exit(1);
});
```

`scripts/check-legacy-urls.ts` (prints old URLs that no redirect rule covers):
```ts
import fs from 'node:fs';
import { legacyRedirect } from '../src/lib/redirects';

const file = process.argv[2] ?? 'import/legacy-urls.txt';
const paths = fs
  .readFileSync(file, 'utf8')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter(Boolean)
  .map((u) => new URL(u, 'https://tiembanhkimnhu.com').pathname);
const uncovered = [...new Set(paths)].filter((p) => p !== '/' && legacyRedirect(p) === null);
console.log(`${paths.length} URLs, ${uncovered.length} not covered by a redirect rule:`);
for (const p of uncovered) console.log('  ' + p);
```

- [ ] **Step 6: Try the fetch against the live site (read-only)**

Run: `npm run import:fetch`
Expected: `Wrote N products to …/import/wp-products.json`. If it prints "Store API is not available", **stop and report it to the owner**: do not scrape HTML. Open the JSON, confirm names, prices (VND integers) and categories look right, and give the file to the owner for review. Do not run `import:apply` until they confirm which products to keep.

- [ ] **Step 7: Reconcile the redirect rules with the real old URLs**

```bash
mkdir -p import
for s in wp-sitemap.xml sitemap_index.xml; do curl -s "https://tiembanhkimnhu.com/$s" | grep -o '<loc>[^<]*</loc>' | sed 's/<[^>]*>//g'; done > import/sitemaps.txt
cat import/sitemaps.txt
```
Fetch each child sitemap listed (pages, products, product categories, posts) the same way and append all page URLs to `import/legacy-urls.txt`, one per line. Then:

Run: `npx tsx scripts/check-legacy-urls.ts`
For every uncovered path that has a sensible new destination, add a rule to `LEGACY_RULES` in `src/lib/redirects.ts` and a matching `it.each` row in `tests/redirects.test.ts`; product pages should redirect to `/vi/menu`, posts to `/vi/news`. Paths with no equivalent (cart, checkout, my-account, wishlist) redirect to `/vi`. Re-run the check until it reports 0 uncovered.

Run: `npx vitest run tests/redirects.test.ts` → pass.

- [ ] **Step 8: Commit**

```bash
git add -- .
git commit -m "feat: add reviewable WordPress product import and legacy URL check" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 15: Docker, Caddy, backups and deploy guide

**Files:**
- Create: `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `Caddyfile`, `scripts/backup.sh`, `DEPLOY.md`

**Interfaces:**
- Consumes: `next.config.ts` (`output: 'standalone'`), `drizzle/` migrations (applied automatically on first DB use), `scripts/seed.ts`, `.env`.
- Produces: `docker compose up -d` serving the site at `https://$SITE_DOMAIN` (default `tiembanhkimnhu.com`); `docker compose --profile tools run --rm tools <command>` for one-off scripts; `scripts/backup.sh` writing `backups/app-<stamp>.db` and `backups/uploads-<stamp>.tar.gz`.

- [ ] **Step 1: Dockerfile and ignore file**

`Dockerfile`:
```dockerfile
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
ENV DATABASE_PATH=/app/data/app.db UPLOADS_DIR=/app/uploads
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/drizzle ./drizzle
RUN mkdir -p data uploads && chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "server.js"]
```

`.dockerignore`:
```
node_modules
.next
.git
.env
.env.*
!.env.example
data
uploads
uploads-e2e
backups
import
docs
playwright-report
test-results
```

- [ ] **Step 2: Compose file and Caddyfile**

`docker-compose.yml`:
```yaml
services:
  app:
    build:
      context: .
      target: runner
    restart: unless-stopped
    env_file: .env
    environment:
      DATABASE_PATH: /app/data/app.db
      UPLOADS_DIR: /app/uploads
    volumes:
      - ./data:/app/data
      - ./uploads:/app/uploads
    expose:
      - "3000"
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:3000/vi').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 20s

  caddy:
    image: caddy:2
    restart: unless-stopped
    depends_on:
      app:
        condition: service_healthy
    environment:
      SITE_DOMAIN: ${SITE_DOMAIN:-tiembanhkimnhu.com}
    ports:
      - "80:80"
      - "443:443"
      - "443:443/udp"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
      - caddy_config:/config

  # One-off scripts: docker compose --profile tools run --rm tools node_modules/.bin/tsx scripts/seed.ts
  tools:
    build:
      context: .
      target: builder
    profiles: ["tools"]
    user: "1000:1000"
    env_file: .env
    environment:
      DATABASE_PATH: /app/data/app.db
      UPLOADS_DIR: /app/uploads
    volumes:
      - ./data:/app/data
      - ./uploads:/app/uploads
      - ./import:/app/import
    command: ["node_modules/.bin/tsx", "scripts/seed.ts"]

volumes:
  caddy_data:
  caddy_config:
```

`Caddyfile`:
```
{$SITE_DOMAIN} {
	encode zstd gzip
	reverse_proxy app:3000
}

www.{$SITE_DOMAIN} {
	redir https://{$SITE_DOMAIN}{uri} permanent
}
```

- [ ] **Step 3: Backup script**

`scripts/backup.sh`:
```bash
#!/usr/bin/env bash
# Nightly backup of the SQLite database and uploaded photos. Requires the sqlite3 CLI (apt install sqlite3).
set -euo pipefail
cd "$(dirname "$0")/.."
STAMP=$(date +%Y%m%d-%H%M%S)
DEST="${BACKUP_DIR:-./backups}"
mkdir -p "$DEST"
sqlite3 data/app.db ".backup '$DEST/app-$STAMP.db'"
tar -czf "$DEST/uploads-$STAMP.tar.gz" uploads
find "$DEST" -type f -mtime +14 -delete
echo "Backup written to $DEST ($STAMP)"
```
Run `chmod +x scripts/backup.sh` (on Windows use `git update-index --chmod=+x scripts/backup.sh` after `git add`).

- [ ] **Step 4: Deploy guide**

`DEPLOY.md`:
````markdown
# Deploying Tiệm Bánh Kim Như on a VPS

## Prerequisites
- A VPS (Ubuntu 22.04+ recommended) with Docker Engine + the Compose plugin, and `sqlite3` (`sudo apt install sqlite3`).
- DNS `A` records for `tiembanhkimnhu.com` and `www.tiembanhkimnhu.com` pointing to the VPS (do this at cut-over, not before).
- Ports 80 and 443 open.

## First deployment
1. Copy the project to the server (this folder lives inside a larger git repository, so copy it rather than cloning):
   `rsync -av --exclude node_modules --exclude .next --exclude data --exclude uploads --exclude .git ./ user@vps:/opt/kimnhu/`
2. On the server: `cd /opt/kimnhu && cp .env.example .env` and edit `.env`: set `ADMIN_EMAIL`, a long random `ADMIN_PASSWORD` (10+ characters), and `SITE_URL=https://tiembanhkimnhu.com`.
3. `mkdir -p data uploads backups import && sudo chown -R 1000:1000 data uploads import`
4. `docker compose build`
5. Create the schema, default categories/pages/settings and the admin account: `docker compose --profile tools run --rm tools`
6. `docker compose up -d`, then check `docker compose ps` (both services healthy/running) and open the site.
7. Sign in at `/admin` and review every seeded text (sample content), then confirm prices and certification claims with the owner.

## Import products from the old WordPress site
1. `docker compose --profile tools run --rm tools node_modules/.bin/tsx scripts/import-wordpress.ts fetch`
2. Edit `import/wp-products.json` (remove products you do not want).
3. `docker compose --profile tools run --rm tools node_modules/.bin/tsx scripts/import-wordpress.ts apply`
4. Add English names/descriptions and check photos in **Món & thực đơn**.

## Cut-over from WordPress
1. Lower the DNS TTL a day before. Keep the old site running until the new one is verified on the server's IP (`curl -H "Host: tiembanhkimnhu.com" http://<vps-ip>/` or a temporary `SITE_DOMAIN`).
2. Switch the DNS `A` records to the new VPS. Caddy obtains the HTTPS certificate automatically on first request.
3. Test the old URLs redirect (e.g. `/gioi-thieu` → `/vi/about`), then submit `/sitemap.xml` in Google Search Console.

## Backups
Add to the server's crontab (`crontab -e`):
```
15 2 * * * /opt/kimnhu/scripts/backup.sh >> /opt/kimnhu/backups/backup.log 2>&1
```
Copy `backups/` off the server regularly. **Restore:** stop the app (`docker compose stop app`), copy the chosen `app-*.db` to `data/app.db`, extract `uploads-*.tar.gz` in the project folder, `docker compose start app`.

## Updating
```
rsync … (as above)
docker compose build app && docker compose up -d app
```
Database migrations run automatically on start-up.

## Troubleshooting
- **`SQLITE_CANTOPEN` / permission denied:** `sudo chown -R 1000:1000 data uploads`.
- **Login form does nothing / "Invalid Server Actions request":** the proxy must forward the original host; the provided Caddyfile does. Do not put another proxy in front without forwarding `X-Forwarded-Host`.
- **Forgot admin password:** set a new `ADMIN_PASSWORD` in `.env` and re-run step 5 (the account's password is updated).
````

- [ ] **Step 5: Verify the image builds and runs**

If Docker is available on this machine:
```bash
docker compose config -q
docker build --target runner -t kn-app .
mkdir -p data-dock uploads-dock
docker run --rm -d --name kn-app-test -p 3300:3000 -v "$PWD/data-dock:/app/data" -v "$PWD/uploads-dock:/app/uploads" kn-app
sleep 8
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3300/vi
docker rm -f kn-app-test
```
Expected: `docker compose config -q` prints nothing; the curl prints `200` (an empty database is fine: pages render empty states). If the container exits with a `better-sqlite3` or `sharp` "module not found/bindings" error, add `COPY --from=builder /app/node_modules/better-sqlite3 ./node_modules/better-sqlite3` (and `sharp` plus `@img`) to the runner stage and rebuild. If Docker is not installed locally, say so in the hand-off and run these steps on the VPS instead. Remove `data-dock` and `uploads-dock` afterwards (both are outside `.gitignore`; delete them rather than committing).

- [ ] **Step 6: Commit**

```bash
git add -- Dockerfile .dockerignore docker-compose.yml Caddyfile scripts/backup.sh DEPLOY.md
git commit -m "chore: add Docker Compose, Caddy, backup script and deploy guide" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 16: End-to-end smoke test and final verification

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/env.ts`, `tests/e2e/reset.mjs`, `tests/e2e/site.spec.ts`
- Modify: `.gitignore` (already ignores `uploads-e2e`, `playwright-report`, `test-results`)

**Interfaces:**
- Consumes: everything above; `scripts/seed.ts --demo` for data.
- Produces: `npm run e2e` (spins up `next dev` on port 3100 with an isolated `data/e2e.db` and `uploads-e2e/`).

Vitest only picks up `tests/**/*.test.ts`, so the `*.spec.ts` files here never run under `npm test`.

- [ ] **Step 1: Playwright config and reset script**

`tests/e2e/env.ts`:
```ts
export const E2E_PORT = 3100;
export const E2E_ENV = {
  DATABASE_PATH: './data/e2e.db',
  UPLOADS_DIR: './uploads-e2e',
  ADMIN_EMAIL: 'owner@example.com',
  ADMIN_PASSWORD: 'e2e-long-password-1',
  SITE_URL: `http://localhost:${E2E_PORT}`,
};
```

`tests/e2e/reset.mjs`:
```js
import fs from 'node:fs';

for (const f of ['data/e2e.db', 'data/e2e.db-wal', 'data/e2e.db-shm']) fs.rmSync(f, { force: true });
fs.rmSync('uploads-e2e', { recursive: true, force: true });
```

`playwright.config.ts`:
```ts
import { defineConfig } from '@playwright/test';
import { E2E_ENV, E2E_PORT } from './tests/e2e/env';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: { baseURL: `http://localhost:${E2E_PORT}`, locale: 'vi-VN', trace: 'retain-on-failure' },
  webServer: {
    command: `node tests/e2e/reset.mjs && npx tsx scripts/seed.ts --demo && npx next dev -p ${E2E_PORT}`,
    url: `http://localhost:${E2E_PORT}/vi`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: E2E_ENV,
  },
});
```

- [ ] **Step 2: Write the smoke tests**

`tests/e2e/site.spec.ts`:
```ts
import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';
import { E2E_ENV } from './env';

async function login(page: Page) {
  await page.goto('/admin/menu');
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.getByLabel('Email').fill(E2E_ENV.ADMIN_EMAIL);
  await page.getByLabel('Mật khẩu').fill(E2E_ENV.ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(/\/admin\/menu$/);
}

test('visitor lands on Vietnamese, can switch to English and browse the menu', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/vi$/);
  await expect(page.getByRole('link', { name: 'Thực đơn' }).first()).toBeVisible();
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole('link', { name: 'Menu', exact: true }).first()).toBeVisible();

  await page.goto('/vi/menu');
  await expect(page.getByText('Tiramisu Premium')).toBeVisible();
  await expect(page.getByText(/135[.,]000/)).toBeVisible();
});

test('old WordPress URLs redirect permanently', async ({ request }) => {
  const res = await request.get('/gioi-thieu', { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(res.headers()['location']).toContain('/vi/about');
});

test('the admin area is closed to visitors', async ({ page }) => {
  await page.goto('/admin/translations');
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test('an admin edit of the English name appears on the public English menu', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: 'Tiramisu Premium' }).click();
  await page.getByRole('tab', { name: 'English' }).click();
  await page.getByLabel('Tên món (English)', { exact: true }).fill('Premium Tiramisu (e2e)');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/menu$/);

  await page.goto('/en/menu');
  await expect(page.getByText('Premium Tiramisu (e2e)')).toBeVisible();
  await page.goto('/vi/menu');
  await expect(page.getByText('Tiramisu Premium')).toBeVisible();
});

test('an admin edit of a UI string shows on the site and can be reverted', async ({ page }) => {
  await login(page);
  await page.goto('/admin/translations');
  const field = page.getByLabel('nav.gallery tiếng Việt', { exact: true });
  await field.fill('Ảnh của tiệm');
  await page.getByRole('button', { name: 'Lưu bản dịch' }).click();
  await expect(page.getByRole('status')).toContainText('Đã lưu bản dịch.');
  await page.goto('/vi');
  await expect(page.getByRole('link', { name: 'Ảnh của tiệm' }).first()).toBeVisible();

  await page.goto('/admin/translations');
  await page.getByLabel('nav.gallery tiếng Việt', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Lưu bản dịch' }).click();
  await expect(page.getByRole('status')).toContainText('Đã lưu bản dịch.');
  await page.goto('/vi');
  await expect(page.getByRole('link', { name: 'Hình ảnh' }).first()).toBeVisible();
});

test('a gallery upload is processed, served, and traversal is refused', async ({ page }) => {
  await login(page);
  await page.goto('/admin/gallery');
  const buffer = await sharp({ create: { width: 64, height: 48, channels: 3, background: '#c68b4b' } }).png().toBuffer();
  await page.setInputFiles('#files', { name: 'cake.png', mimeType: 'image/png', buffer });
  await page.getByRole('button', { name: 'Tải lên' }).click();
  await expect(page.getByRole('status')).toContainText('Đã thêm 1 ảnh.');

  await page.goto('/vi/gallery');
  const img = page.locator('img[src^="/uploads/"]').first();
  await expect(img).toBeVisible();
  const res = await page.request.get((await img.getAttribute('src'))!);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toBe('image/webp');

  const attack = await page.request.get('/uploads/..%2F..%2Fdata%2Fe2e.db');
  expect(attack.status()).toBe(404);
});

test('a published news post is public and a draft is not', async ({ page }) => {
  await login(page);
  for (const [title, status] of [['Tin thử nghiệm e2e', 'published'], ['Bản nháp e2e', 'draft']] as const) {
    await page.goto('/admin/news/new');
    await page.getByLabel('Tiêu đề', { exact: true }).fill(title);
    await page.getByLabel('Nội dung', { exact: true }).fill('**Xin chào**');
    await page.getByLabel('Trạng thái').selectOption(status);
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/news$/);
  }
  await page.goto('/vi/news');
  await expect(page.getByText('Tin thử nghiệm e2e')).toBeVisible();
  await expect(page.getByText('Bản nháp e2e')).toHaveCount(0);
});

test.describe('phone width', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('home has a collapsed menu and no horizontal scrolling', async ({ page }) => {
    await page.goto('/vi');
    await expect(page.getByLabel('Mở menu')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.goto('/vi/menu');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
```

- [ ] **Step 3: Run the smoke suite**

```bash
npx playwright install chromium
npm run e2e
```
Expected: all tests pass. On failure inspect `test-results/` traces (`npx playwright show-trace <trace.zip>`). Fix the product code or the selector, whichever is wrong, and re-run.

- [ ] **Step 4: Full verification before declaring done**

Run each and read the output:
```bash
npx vitest run
npx tsc --noEmit
npm run lint
npm run build
npm run e2e
```
Expected: every command exits 0. If lint reports issues in generated or scaffold files only, fix or configure them; do not disable rules broadly.

- [ ] **Step 5: Final review against the spec**

Open `docs/superpowers/specs/2026-09-24-tiembanhkimnhu-website-design.md` and tick each section against the running site: public pages (Home, Menu, Gallery, News, Teabreak, Wholesale, About, Contact), bilingual switching with Vietnamese fallback, every admin section, upload limits, login rate limit, Docker files, backup script, redirects. List anything not met before reporting completion.

- [ ] **Step 6: Commit**

```bash
git add -- .
git commit -m "test: add Playwright smoke tests for public site and admin" -m "Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

- [ ] **Step 7: Hand-off notes for the owner**

Report to the owner: (a) the five spec interpretations at the top of this plan; (b) that seeded copy, prices, phone/email, ISO 22000 and VSATTP claims come from a summary of the live site and must be confirmed; (c) that opening hours, Zalo/Facebook/TikTok/map links and logo/photos still need to be entered in the admin; (d) that the old products are imported only after they review `import/wp-products.json`; (e) VPS access details are needed to deploy with `DEPLOY.md`.
