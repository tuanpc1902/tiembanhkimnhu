import { test, expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { E2E_ENV } from './env';

async function login(page: Page) {
  await page.goto('/admin/menu');
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.getByLabel('Email').fill(E2E_ENV.ADMIN_EMAIL);
  await page.getByLabel('Mật khẩu').fill(E2E_ENV.ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(/\/admin$/); // lands on the overview
  await page.goto('/admin/menu');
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

test('the admin area cannot be framed by other sites', async ({ request }) => {
  const res = await request.get('/admin/login');
  expect(res.headers()['x-frame-options']).toBe('DENY');
  expect(res.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(res.headers()['x-content-type-options']).toBe('nosniff');
  // Cache-Control is not asserted here: `next dev` overrides it; the configured value is covered by next-config.test.ts.
});

test('the dev server serves its CSS to previews opened through a tunnel, but not to arbitrary origins', async ({ request }) => {
  const html = await (await request.get('/admin/login')).text();
  const css = /href="([^"]+\.css)"/.exec(html)?.[1];
  expect(css, 'the page links a stylesheet').toBeTruthy();
  const asFrom = (origin: string) => request.get(css!, { headers: { Origin: origin, 'Sec-Fetch-Site': 'cross-site', Referer: `${origin}/admin` } });
  expect((await asFrom('https://abc-3000.euw.devtunnels.ms')).status()).toBe(200);
  expect((await asFrom('https://random.example.dev')).status()).toBe(403);
});

test('the CSS diagnostics page checks every key utility and passes in a modern browser', async ({ page }) => {
  await page.goto('/admin/diag');
  await page.getByRole('button', { name: 'Chạy kiểm tra' }).click();
  const report = page.getByTestId('diag-report');
  await expect(report).toContainText('Tổng kết: ĐẠT');
  for (const cls of ['hidden', 'flex', 'p-4', 'gap-3', 'text-3xl', 'rounded-lg', 'bg-cocoa', 'max-w-xs', 'md:flex', 'md:hidden']) {
    await expect(report).toContainText(`OK    ${cls}`);
  }
  await expect(report).not.toContainText('LỖI');
  // where the stylesheet came from: identical to what the server sends, and no service worker in between
  await expect(report).toContainText('KHỚP với máy chủ');
  await expect(report).toContainText('Service worker: không có');
  await expect(report).toContainText('Trang nằm trong khung (iframe): không');
});

test('the diagnostics page tells when the stylesheet differs from what the server sends', async ({ page }) => {
  // Simulate a proxy / service worker / extension that serves a cut-down stylesheet for the same URL.
  await page.route('**/_next/static/**/*.css', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).slice(0, 4000) });
  });
  await page.goto('/admin/diag');
  await page.getByRole('button', { name: 'Chạy kiểm tra' }).click();
  await expect(page.getByTestId('diag-report')).toContainText('LỆCH so với máy chủ');
});

test('admin pages use a real sans-serif font stack, not the browser fallback', async ({ page }) => {
  await page.goto('/admin/login');
  const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(font).toContain('system-ui');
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
  await expect(page).toHaveURL(/\/admin\/menu\?saved=1$/);
  await expect(page.getByText('Đã lưu thay đổi.')).toBeVisible();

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
  await expect(page.getByText('Đã thêm 1 ảnh.')).toBeVisible(); // not role=status: dnd-kit adds its own live region

  await page.goto('/vi/gallery');
  const img = page.locator('img[src^="/uploads/"]').first();
  await expect(img).toBeVisible();
  const res = await page.request.get((await img.getAttribute('src'))!);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toBe('image/webp');

  const attack = await page.request.get('/uploads/..%2F..%2Fdata%2Fe2e.db');
  expect(attack.status()).toBeGreaterThanOrEqual(400);
  expect(attack.status()).toBeLessThan(500);
});

test('a published news post is public and a draft is not', async ({ page }) => {
  await login(page);
  for (const [title, status] of [['Tin thử nghiệm e2e', 'published'], ['Bản nháp e2e', 'draft']] as const) {
    await page.goto('/admin/news/new');
    await page.getByLabel('Tiêu đề', { exact: true }).fill(title);
    await page.getByLabel('Nội dung', { exact: true }).fill('**Xin chào**');
    await page.getByLabel('Trạng thái').selectOption(status);
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/news\?saved=1$/);
  }
  await page.goto('/vi/news');
  await expect(page.getByText('Tin thử nghiệm e2e')).toBeVisible();
  await expect(page.getByText('Bản nháp e2e')).toHaveCount(0);
});

test('the overview shows counts and to-do lists', async ({ page }) => {
  await login(page);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
  await expect(page.getByText('Món trong thực đơn')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cần thêm ảnh' })).toBeVisible();
});

test('bulk actions change several menu items at once', async ({ page }) => {
  await login(page);
  const boxes = page.locator('input[name="ids"]');
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await page.getByLabel('Thao tác hàng loạt').selectOption('unavailable');
  await page.getByRole('button', { name: 'Áp dụng cho món đã chọn' }).click();
  await expect(page.getByText('Đã cập nhật 2 món.')).toBeVisible();
  await expect(page.getByText('Tạm hết', { exact: true })).toHaveCount(2);

  // put them back so later tests see the original data
  await page.getByRole('button', { name: 'Chọn / bỏ chọn tất cả' }).click();
  await page.getByLabel('Thao tác hàng loạt').selectOption('available');
  await page.getByRole('button', { name: 'Áp dụng cho món đã chọn' }).click();
  await expect(page.getByText('Tạm hết', { exact: true })).toHaveCount(0);
});

test('a new item can be translated from the quick-translate screen', async ({ page }) => {
  await login(page);
  await page.goto('/admin/menu/new');
  await page.getByLabel('Danh mục', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Giá (VND)').fill('12000');
  await page.getByLabel('Tên món', { exact: true }).fill('Món chưa dịch e2e');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/menu\?saved=1$/);

  await page.goto('/admin/translate');
  const english = page.getByLabel('Tên tiếng Anh: Món chưa dịch e2e', { exact: true });
  await english.fill('Untranslated dish e2e');
  await page.locator('form', { has: english }).getByRole('button', { name: 'Lưu' }).click();
  await expect(english).toHaveCount(0); // the row disappears once translated

  await page.goto('/en/menu');
  await expect(page.getByText('Untranslated dish e2e')).toBeVisible();
});

test('a hero photo can be uploaded for the home page and removed again', async ({ page }) => {
  await login(page);
  await page.goto('/admin/settings');
  const buffer = await sharp({ create: { width: 160, height: 120, channels: 3, background: '#8a5522' } }).png().toBuffer();
  await page.setInputFiles('#heroFile', { name: 'hero.png', mimeType: 'image/png', buffer });
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByText('Đã lưu.')).toBeVisible();

  await page.goto('/vi');
  await expect(page.locator('main section').first().locator('img[src^="/uploads/"]')).toBeVisible();

  await page.goto('/admin/settings');
  await page.getByLabel('Xoá ảnh hiện tại').check();
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByText('Đã lưu.')).toBeVisible();
  await page.goto('/vi');
  await expect(page.locator('main section').first().locator('img[src^="/uploads/"]')).toHaveCount(0);
});

test('the account page offers password change and sign-out everywhere', async ({ page }) => {
  await login(page);
  await page.goto('/admin/account');
  await expect(page.getByRole('heading', { name: 'Tài khoản' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Đổi mật khẩu' })).toBeVisible();
  await page.getByLabel('Mật khẩu hiện tại').fill('sai-mat-khau');
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill('mat-khau-moi-12345');
  await page.getByLabel('Nhập lại mật khẩu mới').fill('mat-khau-moi-12345');
  await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(page.getByText('Mật khẩu hiện tại không đúng.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Đăng xuất mọi thiết bị' })).toBeVisible();
});

test('a validation error keeps everything the admin typed', async ({ page }) => {
  await login(page);
  await page.goto('/admin/news/new');
  await page.getByLabel('Nội dung', { exact: true }).fill('Đoạn văn dài mà tôi không muốn mất');
  await page.getByLabel('Tóm tắt', { exact: true }).fill('Tóm tắt của tôi');
  // Vietnamese title deliberately left empty
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByText('vui lòng nhập')).toBeVisible(); // not role=alert: Next's route announcer shares it
  await expect(page.getByLabel('Nội dung', { exact: true })).toHaveValue('Đoạn văn dài mà tôi không muốn mất');
  await expect(page.getByLabel('Tóm tắt', { exact: true })).toHaveValue('Tóm tắt của tôi');
});

test('admin pages with drag-and-drop lists load without console errors (no hydration mismatch)', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 160));
  });
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  await login(page);
  for (const p of ['/admin/menu', '/admin/categories', '/admin/gallery']) {
    await page.goto(p);
    await page.waitForTimeout(600);
  }
  expect(errors).toEqual([]);
});

test('several large photos (over 10 MB in one request) upload to the gallery', async ({ page }) => {
  await login(page);
  await page.goto('/admin/gallery');
  // Incompressible noise: ~4.3 MB per PNG, so each file is under the 10 MB limit but the request is ~13 MB.
  const files = await Promise.all(
    [1, 2, 3].map(async (n) => ({
      name: `big${n}.png`,
      mimeType: 'image/png',
      buffer: await sharp(randomBytes(1200 * 1200 * 3), { raw: { width: 1200, height: 1200, channels: 3 } }).png({ compressionLevel: 0 }).toBuffer(),
    })),
  );
  expect(files.every((f) => f.buffer.length < 10 * 1024 * 1024)).toBe(true);
  expect(files.reduce((n, f) => n + f.buffer.length, 0)).toBeGreaterThan(10 * 1024 * 1024);
  await page.setInputFiles('#files', files);
  await page.getByRole('button', { name: 'Tải lên' }).click();
  await expect(page.getByText('Đã thêm 3 ảnh.')).toBeVisible({ timeout: 30_000 });
});

test('removing the hero photo works right after uploading one, without leaving the page', async ({ page }) => {
  await login(page);
  await page.goto('/admin/settings');
  const buffer = await sharp({ create: { width: 160, height: 120, channels: 3, background: '#4a2f22' } }).png().toBuffer();
  await page.setInputFiles('#heroFile', { name: 'hero.png', mimeType: 'image/png', buffer });
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByLabel('Xoá ảnh hiện tại')).toBeVisible(); // appears once the photo is saved

  await page.getByLabel('Xoá ảnh hiện tại').check();
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByLabel('Xoá ảnh hiện tại')).toHaveCount(0); // gone: the photo really was removed

  await page.goto('/vi');
  await expect(page.locator('main section').first().locator('img[src^="/uploads/"]')).toHaveCount(0);
});

test('the category form is empty again after adding a category', async ({ page }) => {
  await login(page);
  await page.goto('/admin/categories');
  const name = page.getByLabel('Tên danh mục', { exact: true });
  await name.fill('Danh mục e2e');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/categories\?saved=1$/);
  await expect(name).toHaveValue('');
});

test('odd query strings do not crash the admin list pages', async ({ page }) => {
  await login(page);
  for (const url of ['/admin/menu?q=a&q=b', '/admin/menu?category=abc', '/admin/categories?edit=abc']) {
    const res = await page.goto(url);
    expect(res?.status(), url).toBe(200);
  }
});

test.describe('phone width (admin)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the admin navigation collapses into one menu that closes after choosing a page', async ({ page }) => {
    await login(page);
    await page.goto('/admin');
    const toggle = page.getByText('Menu quản trị');
    await expect(toggle).toBeVisible();
    await expect(page.getByRole('link', { name: 'Danh mục', exact: true })).toBeHidden();
    await toggle.click();
    await page.getByRole('link', { name: 'Danh mục', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/categories$/);
    await expect(page.locator('details[open]')).toHaveCount(0);
  });
});

test.describe('phone width', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the mobile menu closes after choosing a link', async ({ page }) => {
    await page.goto('/vi');
    await page.getByLabel('Mở menu').click();
    await expect(page.locator('details[open]')).toHaveCount(1);
    await page.locator('details nav').getByRole('link', { name: 'Thực đơn' }).click();
    await expect(page).toHaveURL(/\/vi\/menu$/);
    await expect(page.locator('details[open]')).toHaveCount(0);
  });
});

test('the home page shows the announcement bar, category tiles, highlights, delivery info and floating contact buttons', async ({ page }) => {
  await page.goto('/vi');
  await expect(page.getByText('Giao hàng tận nơi · Hotline').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Danh mục bánh' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Vì sao chọn Kim Như' })).toBeVisible();
  await expect(page.getByText('Công suất lớn')).toBeVisible();
  await expect(page.getByText('Đối tác giao hàng trong tỉnh')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Gọi điện' })).toHaveAttribute('href', /^tel:/);
});

test('the footer shows company info and the contact page embeds a map', async ({ page }) => {
  await page.goto('/vi/contact');
  await expect(page.getByText('Mã số thuế: 3901332246')).toBeVisible();
  await expect(page.locator('iframe[title="Vị trí trên bản đồ"]')).toHaveAttribute('src', /google\.com\/maps\?q=.*output=embed/);
});

test('a policy page written in the admin appears at /p/<key>, in the footer, and old policy URLs reach it', async ({ page, request }) => {
  await login(page);
  await page.goto('/admin/pages');
  await expect(page.getByText('Chưa có nội dung').first()).toBeVisible();
  await page.goto('/admin/pages/returns');
  await page.getByLabel('Tiêu đề', { exact: true }).fill('Chính sách đổi trả e2e');
  await page.getByLabel('Nội dung', { exact: true }).fill('Đổi trả trong **24 giờ**.');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByText('Đã lưu').first()).toBeVisible();

  await page.goto('/vi/p/returns');
  await expect(page.getByRole('heading', { name: 'Chính sách đổi trả e2e', level: 1 })).toBeVisible();
  await expect(page.locator('footer').getByRole('link', { name: 'Chính sách đổi trả e2e' })).toHaveAttribute('href', '/vi/p/returns');

  const old = await request.get('/chinh-sach', { maxRedirects: 0 });
  expect(old.status()).toBe(301);
  expect(old.headers()['location']).toContain('/vi/p/returns');

  expect((await request.get('/vi/p/not-a-page')).status()).toBe(404);
  expect((await request.get('/vi/p/privacy')).status()).toBe(404); // no content yet
});

test('a post can be shared, and old blog addresses keep working', async ({ page, request }) => {
  await page.goto('/vi/news?page=abc');
  await page.getByRole('link', { name: /Tin thử nghiệm e2e/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Tin thử nghiệm e2e', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Facebook', exact: true }).last()).toHaveAttribute('href', /facebook\.com\/sharer\/sharer\.php\?u=/);
  await expect(page.getByRole('button', { name: 'Sao chép liên kết' })).toBeVisible();

  expect((await request.get('/vi/news?page=99')).status()).toBe(200); // past the end shows the last page, not an error

  const old = await request.get('/a-simple-blog-post', { maxRedirects: 0 });
  expect(old.status()).toBe(301);
  expect(old.headers()['location']).toContain('/vi/news/a-simple-blog-post');
  const notImported = await request.get('/vi/news/a-simple-blog-post', { maxRedirects: 0 });
  expect(notImported.status()).toBe(307);
  expect(notImported.headers()['location']).toContain('/vi/news');
});

test.describe('phone width (layout)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('home has a collapsed menu and no horizontal scrolling', async ({ page }) => {
    await page.goto('/vi');
    await expect(page.getByLabel('Mở menu')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.goto('/vi/menu');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
