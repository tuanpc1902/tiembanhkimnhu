import { test, expect, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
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

async function publishPost(page: Page, title: string) {
  await page.goto('/admin/news/new');
  await page.getByLabel('Tiêu đề', { exact: true }).fill(title);
  await page.getByLabel('Nội dung', { exact: true }).fill('Nội dung');
  await page.getByLabel('Trạng thái').selectOption('published');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/news\?saved=1$/);
}

test('visitor lands on Vietnamese, can switch to English and browse the menu', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); // the inline navigation bar only shows from 1440px; below that it is in the ☰ menu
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
  await page.setViewportSize({ width: 1440, height: 900 }); // inline navigation bar (see the first test)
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

test('bulk delete removes only the chosen items, and only after a confirmation', async ({ page }) => {
  await login(page);
  for (const name of ['Xoá thử A e2e', 'Xoá thử B e2e', 'Giữ lại e2e']) {
    await page.goto('/admin/menu/new');
    await page.locator('#categoryId').selectOption({ index: 1 });
    await page.getByLabel('Giá (VND)').fill('1000');
    await page.getByLabel('Tên món', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/menu\?saved=1$/);
  }
  const row = (name: string) => page.locator('li', { hasText: name });
  await row('Xoá thử A e2e').locator('input[name="ids"]').check();
  await row('Xoá thử B e2e').locator('input[name="ids"]').check();
  await page.getByLabel('Thao tác hàng loạt').selectOption('delete');

  page.once('dialog', (d) => d.dismiss()); // declined: nothing happens
  await page.getByRole('button', { name: 'Áp dụng cho món đã chọn' }).click();
  await expect(page.getByText('Xoá thử A e2e')).toBeVisible();

  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Áp dụng cho món đã chọn' }).click();
  await expect(page.getByText('Đã xoá 2 món.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Xoá thử A e2e')).toHaveCount(0);
  await expect(page.getByText('Xoá thử B e2e')).toHaveCount(0);
  await expect(page.getByText('Giữ lại e2e')).toBeVisible();
});

test('the menu page reveals items a page at a time instead of all at once', async ({ page }) => {
  test.setTimeout(180_000);
  await login(page);
  // 21 items is one more than a page (20): enough to force a "load more" button regardless of what other
  // tests have already added to the demo menu.
  for (let i = 0; i < 21; i++) {
    await page.goto('/admin/menu/new');
    await page.locator('#categoryId').selectOption({ index: 1 });
    await page.getByLabel('Giá (VND)').fill('1000');
    await page.getByLabel('Tên món', { exact: true }).fill(`Món phân trang e2e ${String(i).padStart(2, '0')}`);
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/menu\?saved=1$/);
  }

  // sorting by name puts every item (every category) in one flat, predictable list: exactly the LazyMenuGrid path
  // the unfiltered "browse by category" view also uses, without depending on which category ended up biggest.
  await page.goto('/vi/menu?sort=name');
  const cards = page.locator('main article');
  await expect(cards).toHaveCount(20);
  const more = page.getByRole('button', { name: /Xem thêm/ });
  await expect(more).toBeVisible();
  await expect(more).toContainText(/\(\d+ món\)/);

  // click "load more" until every item is shown, then check the specific ones we care about landed
  while (await more.isVisible()) await more.click();
  await expect(cards.filter({ hasText: 'Món phân trang e2e 00' })).toBeVisible();
  await expect(cards.filter({ hasText: 'Món phân trang e2e 20' })).toBeVisible();

  // clean up: 21 extra items in one category would push later tests' items past the first page too. The search
  // box isolates exactly these 21 (nothing else is named this way), so "select all" only catches them.
  await page.goto('/admin/menu?q=' + encodeURIComponent('Món phân trang e2e'));
  await expect(page.locator('input[name="ids"]')).toHaveCount(21);
  await page.getByRole('button', { name: 'Chọn / bỏ chọn tất cả' }).click();
  await page.getByLabel('Thao tác hàng loạt').selectOption('delete');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Áp dụng cho món đã chọn' }).click();
  await expect(page.getByText('Đã xoá 21 món.')).toBeVisible({ timeout: 15_000 }); // 21 items is more to release/delete than the small bulk-delete test above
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
  await login(page);
  await publishPost(page, 'Bài chia sẻ e2e');
  await page.goto('/vi/news?page=abc');
  await page.getByRole('link', { name: /Bài chia sẻ e2e/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Bài chia sẻ e2e', level: 1 })).toBeVisible();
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

test('menu search, category filter and sorting narrow the menu', async ({ page }) => {
  await page.goto('/vi/menu?q=tiramisu');
  await expect(page.getByText('Tiramisu Premium')).toBeVisible();
  await expect(page.getByText('Brownie Cheese')).toHaveCount(0);
  await expect(page.getByText('1 món phù hợp')).toBeVisible();

  await page.goto('/vi/menu?q=khong-co-mon-nay');
  await expect(page.getByText('Không có món nào phù hợp.')).toBeVisible();

  await page.goto('/vi/menu?sort=price-desc');
  const firstName = await page.locator('article h3').first().innerText();
  expect(firstName).toBe('Tiramisu Premium'); // the most expensive demo item

  await page.goto('/vi/menu?cat=abc&sort=hack&q=' + 'x'.repeat(500)); // malformed parameters are ignored, not fatal
  await expect(page.getByRole('heading', { name: 'Thực đơn', level: 1 })).toBeVisible();
});

test('the site search finds menu items and news posts', async ({ page }) => {
  await page.goto('/vi');
  await page.getByRole('link', { name: 'Tìm kiếm', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Tìm kiếm' }).fill('tiramisu');
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await expect(page).toHaveURL(/\/vi\/search\?q=tiramisu/);
  await expect(page.getByRole('heading', { name: 'Món bánh' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Tiramisu Premium' }).first()).toBeVisible();

  await login(page);
  await publishPost(page, 'Bài tìm kiếm e2e');
  await page.goto('/vi/search?q=' + encodeURIComponent('TÌM kiếm e2e'));
  await expect(page.getByRole('heading', { name: 'Tin tức' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Bài tìm kiếm e2e/ })).toBeVisible();
  await page.goto('/vi/search?q=zzzz-khong-co');
  await expect(page.getByText('Không tìm thấy kết quả phù hợp.')).toBeVisible();
});

test('an item page shows extra photos, structured data and adds to the order basket', async ({ page }) => {
  await login(page);
  await page.goto('/admin/menu/new');
  const png = (color: string) => sharp({ create: { width: 90, height: 60, channels: 3, background: color } }).png().toBuffer();
  await page.locator('#categoryId').selectOption({ index: 1 });
  await page.getByLabel('Giá (VND)').fill('99.000');
  await page.getByLabel('Tên món', { exact: true }).fill('Bánh có nhiều ảnh e2e');
  await page.setInputFiles('#image', { name: 'main.png', mimeType: 'image/png', buffer: await png('#aa5533') });
  await page.setInputFiles('#extraFiles', [
    { name: 'a.png', mimeType: 'image/png', buffer: await png('#33aa55') },
    { name: 'b.png', mimeType: 'image/png', buffer: await png('#3355aa') },
  ]);
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/menu\?saved=1$/);

  await page.goto('/vi/menu?q=nhieu+anh');
  await page.getByRole('link', { name: 'Bánh có nhiều ảnh e2e' }).first().click();
  await expect(page).toHaveURL(/\/vi\/menu\/\d+$/);
  await expect(page.getByRole('heading', { name: 'Bánh có nhiều ảnh e2e', level: 1 })).toBeVisible();
  await expect(page.getByText(/99[.,]000/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Ảnh \d/ })).toHaveCount(3);
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').innerText()) || '{}');
  expect(ld).toMatchObject({ '@type': 'Product', name: 'Bánh có nhiều ảnh e2e', offers: { priceCurrency: 'VND', price: 99000 } });

  // the item's own button comes first on the page (related items below have their own); its label flips to "added" briefly
  const add = page.locator('main').getByRole('button').filter({ hasText: /Thêm vào giỏ đặt|Đã thêm/ }).first();
  await add.click();
  await expect(add).toHaveText('Đã thêm ✓');
  await expect(add).toHaveText('Thêm vào giỏ đặt');
  await add.click();
  await expect(page.getByRole('link', { name: /Giỏ đặt hàng \(2\)/ })).toBeVisible();

  await page.reload(); // the basket survives a reload
  await expect(page.getByRole('link', { name: /Giỏ đặt hàng \(2\)/ })).toBeVisible();
  await page.getByRole('link', { name: /Giỏ đặt hàng/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Giỏ đặt hàng', level: 1 })).toBeVisible();
  await expect(page.getByText(/Tạm tính: 198[.,]000/)).toBeVisible();
  await page.getByLabel('SL').fill('3');
  await expect(page.getByText(/Tạm tính: 297[.,]000/)).toBeVisible();
  const mail = await page.getByRole('link', { name: 'Gửi qua email' }).getAttribute('href');
  expect(decodeURIComponent(mail ?? '')).toContain('- 3 x Bánh có nhiều ảnh e2e');
  await page.getByRole('button', { name: 'Xoá', exact: true }).click();
  await expect(page.getByText('Giỏ đặt hàng đang trống.')).toBeVisible();
});

test('a corrupted basket in localStorage is ignored instead of breaking the page', async ({ page }) => {
  await page.goto('/vi');
  await page.evaluate(() => localStorage.setItem('kn-basket', '{"oops":['));
  await page.goto('/vi/basket');
  await expect(page.getByText('Giỏ đặt hàng đang trống.')).toBeVisible();
  await page.evaluate(() => localStorage.setItem('kn-basket', JSON.stringify([{ id: 'x', name: 1 }, { id: 5, name: '<img src=x onerror=alert(1)>', price: 5, qty: 2 }])));
  await page.reload();
  await expect(page.getByText('<img src=x onerror=alert(1)>')).toBeVisible(); // shown as text, never as markup
  await page.evaluate(() => localStorage.clear());
});

test('a visitor can message the shop and the admin reads and clears it in the inbox', async ({ page }) => {
  await page.goto('/vi/contact');
  await page.getByLabel('Tên của bạn').fill('Chị Lan e2e');
  await page.getByLabel('Nội dung').fill('Mình muốn đặt bánh kem cho bé.');
  await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();
  await expect(page.locator('form p[role="alert"]')).toContainText('số điện thoại hoặc email'); // neither given yet
  await page.getByLabel('Số điện thoại').fill('0912 345 678');
  await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();
  await expect(page.locator('form p[role="status"]')).toContainText('Cảm ơn bạn!');
  await expect(page.getByLabel('Tên của bạn')).toHaveValue(''); // form cleared after sending

  await login(page);
  await page.goto('/admin/messages');
  await expect(page.getByText('Chị Lan e2e')).toBeVisible();
  await expect(page.getByText('Mới', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: '0912 345 678' })).toHaveAttribute('href', 'tel:0912345678');
  await page.getByRole('button', { name: 'Đánh dấu đã đọc' }).click();
  await expect(page.getByRole('button', { name: 'Đánh dấu chưa đọc' })).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Xoá', exact: true }).click();
  await expect(page.getByText('Chưa có tin nhắn nào.')).toBeVisible();
});

test('the contact form answers in English and drops honeypot submissions silently', async ({ page }) => {
  await page.goto('/en/contact');
  await page.getByLabel('Your name').fill('Ann');
  await page.getByLabel('Message').fill('Hi, do you deliver to Trang Bang?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.locator('form p[role="alert"]')).toContainText('phone number or an email');
  // A bot fills the hidden field: it is told "thank you" but nothing is stored.
  await page.locator('input[name="website"]').evaluate((el) => ((el as HTMLInputElement).value = 'http://spam.example'));
  await page.getByLabel('Email').fill('ann@example.com');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.locator('form p[role="status"]')).toContainText('Thank you');
  await login(page);
  await page.goto('/admin/messages');
  await expect(page.getByText('Ann', { exact: true })).toHaveCount(0);
});

test('public pages declare canonical and language alternates, and the home page describes the shop for search engines', async ({ page, request }) => {
  await page.goto('/en/menu');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en\/menu$/);
  await expect(page.locator('link[rel="alternate"][hreflang="vi"]')).toHaveAttribute('href', /\/vi\/menu$/);
  await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute('href', /\/vi\/menu$/);
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', 'Tiệm Bánh Kim Như');

  await page.goto('/vi');
  const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').first().innerText());
  expect(ld).toMatchObject({ '@type': 'Bakery', name: 'Tiệm Bánh Kim Như', telephone: '0344777818' });

  const xml = await (await request.get('/sitemap.xml')).text();
  expect(xml).toMatch(/<loc>[^<]*\/vi\/menu\/\d+<\/loc>/);
  expect(xml).toContain('hreflang="en"');
  expect(xml).not.toContain('/basket');
});

test('a post can be scheduled, previewed while hidden, and appears once its time has come', async ({ page }) => {
  await login(page);
  await page.goto('/admin/news/new');
  await page.getByLabel('Tiêu đề', { exact: true }).fill('Bài hẹn giờ e2e');
  await page.getByLabel('Nội dung', { exact: true }).fill('Nội dung **bí mật** đến giờ mới hiện.');
  await page.getByLabel('Trạng thái').selectOption('published');
  await page.getByLabel(/Ngày giờ đăng/).fill('2099-01-02T09:00');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/news\?saved=1$/);
  await expect(page.getByText('Hẹn giờ', { exact: true })).toBeVisible();

  await page.goto('/vi/news');
  await expect(page.getByText('Bài hẹn giờ e2e')).toHaveCount(0); // hidden from visitors

  await page.goto('/admin/news');
  await page.getByRole('link', { name: 'Bài hẹn giờ e2e' }).click();
  const [preview] = await Promise.all([page.context().waitForEvent('page'), page.getByRole('link', { name: /Xem trước/ }).click()]);
  await expect(preview.getByText('Đã hẹn giờ')).toBeVisible();
  await expect(preview.getByRole('heading', { name: 'Bài hẹn giờ e2e', level: 1 })).toBeVisible();
  await expect(preview.locator('strong', { hasText: 'bí mật' })).toBeVisible();
  await preview.close();

  await page.getByLabel(/Ngày giờ đăng/).fill('2020-01-02T09:00'); // now in the past: live
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/news\?saved=1$/);
  await page.goto('/vi/news');
  await expect(page.getByText('Bài hẹn giờ e2e')).toBeVisible();
});

test('the preview of a post is closed to visitors', async ({ request }) => {
  const res = await request.get('/admin/news/1/preview', { maxRedirects: 0 });
  expect([301, 302, 303, 307, 308]).toContain(res.status());
  expect(res.headers()['location']).toContain('/admin/login');
});

test('the admin can change the sign-in email and download a backup; visitors cannot', async ({ page, request, browser }) => {
  expect((await request.get('/admin/backup', { maxRedirects: 0 })).status()).toBeGreaterThanOrEqual(300);

  await login(page);
  const backup = await page.request.get('/admin/backup');
  expect(backup.status()).toBe(200);
  expect(backup.headers()['content-disposition']).toContain('attachment');
  expect((await backup.body()).subarray(0, 15).toString()).toBe('SQLite format 3');

  await page.goto('/admin/account');
  await page.getByLabel('Email mới').fill('chu-tiem-moi@example.com');
  await page.getByLabel('Mật khẩu hiện tại').first().fill('sai-mat-khau');
  await page.getByRole('button', { name: 'Đổi email' }).click();
  await expect(page.getByText('Mật khẩu hiện tại không đúng.')).toBeVisible();

  await page.getByLabel('Mật khẩu hiện tại').first().fill(E2E_ENV.ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Đổi email' }).click();
  await expect(page.getByText('Đã đổi email đăng nhập thành chu-tiem-moi@example.com.')).toBeVisible();

  // the new address signs in; then restore the original so other tests can still log in
  const fresh = await (await browser.newContext()).newPage();
  await fresh.goto('/admin/login');
  await fresh.getByLabel('Email').fill('Chu-Tiem-Moi@Example.com');
  await fresh.getByLabel('Mật khẩu').fill(E2E_ENV.ADMIN_PASSWORD);
  await fresh.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(fresh).toHaveURL(/\/admin$/);
  await fresh.goto('/admin/account');
  await fresh.getByLabel('Email mới').fill(E2E_ENV.ADMIN_EMAIL);
  await fresh.getByLabel('Mật khẩu hiện tại').first().fill(E2E_ENV.ADMIN_PASSWORD);
  await fresh.getByRole('button', { name: 'Đổi email' }).click();
  await expect(fresh.getByText(`Đã đổi email đăng nhập thành ${E2E_ENV.ADMIN_EMAIL.toLowerCase()}.`)).toBeVisible();
  await fresh.context().close();
});

test('no public or admin page is wider than the screen at phone, tablet and laptop widths', async ({ page }) => {
  test.setTimeout(300_000); // about 120 page loads in dev mode
  await login(page);
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  const paths = [
    '/vi', '/en', '/vi/menu', '/vi/menu?q=b', '/vi/news', '/vi/gallery', '/vi/about', '/vi/contact', '/vi/search?q=b', '/vi/basket', '/vi/track', '/vi/login', '/vi/register',
    '/admin', '/admin/orders', '/admin/orders?view=baking', '/admin/customers', '/admin/menu', '/admin/menu/new', '/admin/categories', '/admin/gallery', '/admin/news', '/admin/news/new', '/admin/messages',
    '/admin/pages', '/admin/pages/returns', '/admin/settings', '/admin/translate', '/admin/translations', '/admin/account',
  ];
  for (const width of [320, 390, 820, 1024, 1280, 1439, 1440, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of paths) {
      await page.goto(path);
      expect(await fits(), `${path} at ${width}px`).toBe(true);
      if (!path.startsWith('/admin')) {
        // header pieces side by side, never on top of each other
        const overlaps = await page.evaluate(() => {
          const parts = [...document.querySelectorAll('header > div > *')].map((c) => c.getBoundingClientRect()).filter((r) => r.width > 0);
          return parts.some((a, i) => parts.slice(i + 1).some((b) => a.right > b.left + 1 && b.right > a.left + 1));
        });
        expect(overlaps, `header overlaps at ${path} ${width}px`).toBe(false);
      }
    }
  }
});

test('key public and admin pages have no WCAG 2.2 AA violations (axe)', async ({ page }) => {
  test.setTimeout(240_000);
  const audit = async (path: string) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(
      violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`),
      path,
    ).toEqual([]);
  };
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/vi', '/en', '/vi/menu', '/vi/contact', '/vi/basket', '/vi/track', '/vi/login', '/vi/register', '/vi/search?q=tiramisu', '/vi/news']) await audit(path);
  }
  await login(page);
  for (const path of ['/admin', '/admin/menu', '/admin/menu/new', '/admin/news/new', '/admin/settings', '/admin/messages', '/admin/orders', '/admin/customers', '/admin/pages', '/admin/account']) await audit(path);
});

test('uploaded photos are offered in several sizes and the small copy is really smaller', async ({ page }) => {
  await login(page);
  await page.goto('/admin/gallery');
  const buffer = await sharp({ create: { width: 1500, height: 1000, channels: 3, background: '#c68b4b' } })
    .composite([{ input: randomBytes(1500 * 1000 * 3), raw: { width: 1500, height: 1000, channels: 3 } }])
    .png()
    .toBuffer();
  await page.setInputFiles('#files', { name: 'big.png', mimeType: 'image/png', buffer });
  await page.getByRole('button', { name: 'Tải lên' }).click();
  await expect(page.getByText('Đã thêm 1 ảnh.')).toBeVisible();

  await page.goto('/vi/gallery');
  await expect(page.locator('img[srcset*="?w=320"]').first()).toBeVisible();
  // Other tests may have left tiny photos in the gallery: look for the big one uploaded here.
  const originals = await page.locator('img[srcset*="?w=320"]').evaluateAll((els) => els.map((e) => (e.getAttribute('srcset') ?? '').split(',')[0].trim().split('?')[0]));
  let checked = false;
  for (const original of originals) {
    const full = await page.request.get(original);
    if ((await full.body()).length < 100_000) continue;
    const small = await page.request.get(original + '?w=320');
    expect(small.status()).toBe(200);
    expect((await small.body()).length).toBeLessThan((await full.body()).length / 2);
    expect((await page.request.get(original + '?w=321')).status()).toBe(200); // an unlisted width falls back to the original
    checked = true;
    break;
  }
  expect(checked, 'a large uploaded photo was found and compared').toBe(true);
});

test('public pages send a Content-Security-Policy and permissions policy, and the contact map is not blocked by it', async ({ page, request }) => {
  const res = await request.get('/vi');
  expect(res.headers()['content-security-policy']).toContain("object-src 'none'");
  expect(res.headers()['content-security-policy']).toContain("frame-ancestors 'self'");
  expect(res.headers()['permissions-policy']).toContain('camera=()');
  const violations: string[] = [];
  page.on('console', (m) => m.type() === 'error' && /content security policy/i.test(m.text()) && violations.push(m.text().slice(0, 160)));
  await page.goto('/vi/contact');
  await expect(page.locator('iframe[title="Vị trí trên bản đồ"]')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(violations).toEqual([]);
});

test('the language toggle shows each country flag, marks the current language and keeps the search when switching', async ({ page }) => {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/vi/search?q=tiramisu');
    const group = page.getByRole('group', { name: 'Ngôn ngữ' });
    await expect(group.locator('svg')).toHaveCount(2); // one flag per language, drawn as SVG (emoji flags do not render on Windows)
    await expect(group.getByRole('link', { name: 'Tiếng Việt' })).toHaveAttribute('aria-current', 'true');
    await expect(group.getByRole('link', { name: 'English' })).not.toHaveAttribute('aria-current', 'true');
    await group.getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL(/\/en\/search\?q=tiramisu$/);
    await expect(page.getByRole('group', { name: 'Language' }).getByRole('link', { name: 'English' })).toHaveAttribute('aria-current', 'true');
  }
  // keyboard: the toggle is reachable and operable
  await page.goto('/en/menu');
  await page.getByRole('group', { name: 'Language' }).getByRole('link', { name: 'Tiếng Việt' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/vi\/menu$/);
});

test('Facebook, Zalo and TikTok are logo links in the top bar, not text buttons in the page', async ({ page }) => {
  await login(page);
  await page.goto('/admin/settings');
  await page.getByLabel('Zalo (đường dẫn)').fill('https://zalo.me/0344777818');
  await page.getByLabel('Facebook (đường dẫn)', { exact: true }).fill('https://facebook.com/tiembanhkimnhu');
  await page.getByLabel('TikTok (đường dẫn)').fill('https://www.tiktok.com/@tiembanhkimnhu');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByText('Đã lưu.')).toBeVisible();

  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/vi');
    const bar = page.getByTestId('top-bar');
    for (const [name, href] of [['Facebook', 'https://facebook.com/tiembanhkimnhu'], ['Zalo', 'https://zalo.me/0344777818'], ['TikTok', 'https://www.tiktok.com/@tiembanhkimnhu']] as const) {
      const link = bar.getByRole('link', { name, exact: true });
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /noopener/);
      await expect(link.locator('svg')).toHaveCount(1);
    }
    await expect(bar.getByRole('group', { name: 'Ngôn ngữ' })).toBeVisible(); // the language toggle shares the strip
    // the old text buttons in the hero are gone; calling stays
    await expect(page.locator('main').getByRole('link', { name: 'Nhắn Zalo' })).toHaveCount(0);
    await expect(page.locator('main').getByRole('link', { name: /Gọi ngay/ }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
  // leave the shop settings as they were for the other tests
  await page.goto('/admin/settings');
  for (const label of ['Zalo (đường dẫn)', 'TikTok (đường dẫn)']) await page.getByLabel(label).fill('');
  await page.getByLabel('Facebook (đường dẫn)', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByText('Đã lưu.')).toBeVisible();
});

/** Adds the first demo item to the basket from its page and opens the basket. */
async function addFirstItemAndOpenBasket(page: Page) {
  await page.goto('/vi/menu?q=tiramisu');
  await page.locator('article a').first().click();
  await page.locator('main').getByRole('button', { name: 'Thêm vào giỏ đặt' }).first().click();
  // the confirmation label only shows for 1.5s (AddToBasketButton); a generous timeout here is about giving a slow
  // machine time to process the click and re-render at all, not about the label's own on-screen duration.
  await expect(page.locator('main').getByRole('button', { name: /Đã thêm/ }).first()).toBeVisible({ timeout: 10_000 });
  await page.goto('/vi/basket');
}

test('a guest can send an order without an account; the shop sees it in the admin', async ({ page, browser }) => {
  test.setTimeout(120_000);
  await addFirstItemAndOpenBasket(page);
  await expect(page.getByText('Bạn có thể đặt mà không cần đăng nhập')).toBeVisible();
  await page.getByLabel('Tên người nhận').fill('Khách vãng lai e2e');
  await page.getByLabel('Số điện thoại', { exact: true }).fill('0912 345 678');
  await page.getByLabel(/Ghi chú/).fill('Ghi chữ Chúc mừng sinh nhật');

  // a missing phone number is explained and the typed text stays
  await page.getByLabel('Số điện thoại', { exact: true }).fill('');
  await page.evaluate(() => (document.getElementById('co-phone') as HTMLInputElement).removeAttribute('required'));
  await page.getByRole('button', { name: 'Gửi đơn đặt hàng' }).click();
  await expect(page.locator('form [role="alert"]')).toContainText('số điện thoại hợp lệ');
  await expect(page.getByLabel('Tên người nhận')).toHaveValue('Khách vãng lai e2e');

  await page.getByLabel('Số điện thoại', { exact: true }).fill('0912 345 678');
  await page.getByRole('button', { name: 'Gửi đơn đặt hàng' }).click();
  await expect(page.getByRole('heading', { name: 'Tiệm đã nhận đơn của bạn' })).toBeVisible();
  const code = (await page.getByTestId('order-code').innerText()).trim();
  expect(code).toMatch(/^KN-\d{6}$/);
  await expect(page.getByRole('link', { name: /Giỏ đặt hàng/ }).first()).not.toContainText('1'); // the basket was emptied

  const owner = await (await browser.newContext()).newPage();
  await owner.goto('/admin/login');
  await owner.getByLabel('Email').fill(E2E_ENV.ADMIN_EMAIL);
  await owner.getByLabel('Mật khẩu').fill(E2E_ENV.ADMIN_PASSWORD);
  await owner.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(owner).toHaveURL(/\/admin$/);
  await owner.goto('/admin/orders');
  const card = owner.locator('li', { hasText: code });
  await expect(card).toContainText('Khách vãng lai e2e', { timeout: 30_000 }); // the first visit compiles the page in dev mode
  await expect(card).toContainText('Ghi chữ Chúc mừng sinh nhật');
  await expect(card.locator('span', { hasText: /^Mới$/ }).first()).toBeVisible(); // the badge (the same word is also an option in the status list)
  await card.getByLabel('Trạng thái đơn').selectOption('confirmed');
  await card.getByRole('button', { name: 'Cập nhật' }).click();
  await expect(card.getByText('Đã cập nhật.')).toBeVisible();
  await owner.reload();
  await expect(owner.locator('li', { hasText: code }).getByText('Đã xác nhận', { exact: true }).first()).toBeVisible();
  await owner.context().close();
});

test('an order says pickup or delivery and when it is needed; the shop plans from it; the guest can look it up and cancel', async ({ page, browser }) => {
  test.setTimeout(180_000);
  await addFirstItemAndOpenBasket(page);
  await page.getByLabel('Tên người nhận').fill('Khách giao bánh e2e');
  await page.getByLabel('Số điện thoại', { exact: true }).fill('0987 654 321');

  // delivery needs an address; pickup does not
  const address = page.getByLabel('Địa chỉ giao bánh');
  await expect(address).not.toHaveAttribute('required', '');
  await page.getByLabel('Giao tận nơi').check();
  await expect(address).toHaveAttribute('required', '');
  await address.fill('12 Đường Trần Hưng Đạo, Tây Ninh');
  const needed = new Date(Date.now() + 2 * 24 * 3600 * 1000 + 7 * 3600 * 1000).toISOString().slice(0, 10) + 'T15:30';
  await page.getByLabel(/Ngày giờ cần bánh/).fill(needed);
  await page.getByRole('button', { name: 'Gửi đơn đặt hàng' }).click();
  await expect(page.getByRole('heading', { name: 'Tiệm đã nhận đơn của bạn' })).toBeVisible();
  const code = (await page.getByTestId('order-code').innerText()).trim();

  // the shop sees how and when, on the baking list, in a printable page, and in the CSV
  const owner = await (await browser.newContext()).newPage();
  await owner.goto('/admin/login');
  await owner.getByLabel('Email').fill(E2E_ENV.ADMIN_EMAIL);
  await owner.getByLabel('Mật khẩu').fill(E2E_ENV.ADMIN_PASSWORD);
  await owner.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(owner).toHaveURL(/\/admin$/);
  await owner.goto('/admin/orders?view=baking');
  const card = owner.locator('li', { hasText: code });
  await expect(card).toContainText('Giao tận nơi', { timeout: 30_000 });
  await expect(card).toContainText('Cần bánh lúc');
  await card.getByRole('link', { name: /Chi tiết/ }).click();
  await expect(owner.getByRole('heading', { name: `Đơn ${code}` })).toBeVisible();
  await expect(owner.getByText('12 Đường Trần Hưng Đạo, Tây Ninh')).toBeVisible();
  await owner.getByLabel(/Ghi chú nội bộ/).fill('Đã gọi xác nhận, cọc 200k');
  await owner.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(owner.getByText('Đã lưu ghi chú.')).toBeVisible();
  const csv = await owner.request.get('/admin/orders/export?view=baking');
  expect(csv.headers()['content-type']).toContain('text/csv');
  const csvText = await csv.text();
  expect(csvText).toContain(code);
  expect(csvText).toContain('Đã gọi xác nhận, cọc 200k');

  // the guest looks the order up by code + phone (a wrong phone finds nothing), then cancels it
  await page.getByRole('link', { name: 'Tra cứu đơn đã đặt' }).first().click();
  await expect(page).toHaveURL(/\/vi\/track$/);
  await page.getByLabel(/Mã đơn/).fill(code);
  await page.getByLabel(/Số điện thoại/).fill('0999 999 999');
  await page.getByRole('button', { name: 'Tra cứu' }).click();
  await expect(page.locator('form [role="alert"]')).toContainText('Không tìm thấy đơn');
  await page.getByLabel(/Số điện thoại/).fill('+84 987 654 321');
  await page.getByRole('button', { name: 'Tra cứu' }).click();
  const tracked = page.getByTestId('tracked-order');
  await expect(tracked).toContainText(code);
  await expect(tracked).toContainText('Giao tận nơi');
  await expect(tracked).not.toContainText('Trần Hưng Đạo'); // the look-up never shows the address
  await expect(tracked).not.toContainText('cọc 200k'); // nor the shop's private note
  page.once('dialog', (d) => d.accept());
  await tracked.getByRole('button', { name: 'Huỷ đơn' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Đơn đã được huỷ' })).toBeVisible();
  await expect(tracked.getByRole('button', { name: 'Huỷ đơn' })).toHaveCount(0);

  await owner.goto('/admin/orders');
  await expect(owner.locator('li', { hasText: code }).getByText('Đã huỷ', { exact: true }).first()).toBeVisible();
  await owner.goto('/admin/orders?view=baking');
  await expect(owner.locator('li', { hasText: code })).toHaveCount(0); // a cancelled order leaves the baking list
  await owner.context().close();
});

test('a date in the past is refused at checkout and the typed details stay', async ({ page }) => {
  test.setTimeout(120_000);
  await addFirstItemAndOpenBasket(page);
  await page.getByLabel('Tên người nhận').fill('Khách e2e');
  await page.getByLabel('Số điện thoại', { exact: true }).fill('0912345678');
  await page.evaluate(() => document.getElementById('co-needed')?.removeAttribute('min')); // the picker itself would already grey out the past
  await page.getByLabel(/Ngày giờ cần bánh/).fill('2020-01-01T10:00');
  await page.getByRole('button', { name: 'Gửi đơn đặt hàng' }).click();
  await expect(page.locator('form [role="alert"]')).toContainText('Ngày giờ cần bánh');
  await expect(page.getByLabel('Tên người nhận')).toHaveValue('Khách e2e');
});

test('the owner can reset a shopper password and the shopper signs in with it', async ({ page, browser }) => {
  test.setTimeout(180_000);
  const email = `khach-${randomBytes(4).toString('hex')}@example.com`;
  await page.goto('/vi/register');
  await page.getByLabel('Họ và tên').fill('Khách quên mật khẩu');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill('mat-khau-cu-e2e-1');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(page).toHaveURL(/\/vi\/account$/);

  const owner = await (await browser.newContext()).newPage();
  await owner.goto('/admin/login');
  await owner.getByLabel('Email').fill(E2E_ENV.ADMIN_EMAIL);
  await owner.getByLabel('Mật khẩu').fill(E2E_ENV.ADMIN_PASSWORD);
  await owner.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(owner).toHaveURL(/\/admin$/);
  await owner.goto(`/admin/customers?q=${encodeURIComponent(email)}`);
  const row = owner.locator('li', { hasText: email });
  await expect(row).toContainText('Khách quên mật khẩu', { timeout: 30_000 });
  await row.getByLabel(/Đặt mật khẩu mới cho/).fill('short');
  await owner.evaluate(() => document.querySelector('input[name="password"]')?.removeAttribute('minlength'));
  await row.getByRole('button', { name: 'Đặt mật khẩu' }).click();
  await expect(row.getByRole('alert')).toContainText('8 ký tự');
  await row.getByLabel(/Đặt mật khẩu mới cho/).fill('mat-khau-moi-e2e-2');
  await row.getByRole('button', { name: 'Đặt mật khẩu' }).click();
  await expect(row.getByRole('status')).toContainText('Đã đặt mật khẩu mới');

  // the shopper was signed out everywhere, the old password no longer works, the new one does
  await page.goto('/vi/account');
  await expect(page).toHaveURL(/\/vi\/login/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill('mat-khau-cu-e2e-1');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.locator('form [role="alert"]')).toContainText('Email hoặc mật khẩu không đúng');
  await page.getByLabel('Mật khẩu').fill('mat-khau-moi-e2e-2');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(/\/vi\/account$/);

  // signed-in shopper: an order can be cancelled from the history while new, and ordered again
  await addFirstItemAndOpenBasket(page);
  await expect(page.getByLabel('Tên người nhận')).toHaveValue('Khách quên mật khẩu'); // filled in from the account
  await page.getByLabel('Số điện thoại', { exact: true }).fill('0912345678'); // this shopper saved no phone number
  await page.getByRole('button', { name: 'Gửi đơn đặt hàng' }).click();
  const code = (await page.getByTestId('order-code').innerText()).trim();
  await page.goto('/vi/account/orders');
  const mine = page.locator('li', { hasText: code });
  await mine.getByRole('button', { name: 'Đặt lại' }).click();
  await expect(page).toHaveURL(/\/vi\/basket$/);
  await expect(page.locator('main ul li').first()).toContainText('Tiramisu');
  await page.goto('/vi/account/orders');
  page.once('dialog', (d) => d.accept());
  await page.locator('li', { hasText: code }).getByRole('button', { name: 'Huỷ đơn' }).click();
  await expect(page.locator('li', { hasText: code }).getByText('Đã huỷ', { exact: true })).toBeVisible();

  // delete the account from the admin side; the shopper cannot sign in any more
  await owner.goto(`/admin/customers?q=${encodeURIComponent(email)}`);
  owner.once('dialog', (d) => d.accept());
  await owner.locator('li', { hasText: email }).getByRole('button', { name: 'Xoá tài khoản' }).click();
  await expect(owner.getByText('Đã xoá.')).toBeVisible();
  await owner.context().close();
});

test('a shopper can register, save favourites, order with details filled in and see the history', async ({ page }) => {
  test.setTimeout(180_000);
  const email = `khach-${randomBytes(4).toString('hex')}@example.com`;
  await page.goto('/vi/account');
  await expect(page).toHaveURL(/\/vi\/login\?next=%2Fvi%2Faccount$/); // closed to guests

  await page.getByRole('link', { name: 'Tạo tài khoản' }).click();
  await page.getByLabel('Họ và tên').fill('Chị Lan e2e');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/Số điện thoại/).fill('0344777818');
  await page.getByLabel('Mật khẩu').fill('short');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(page.locator('form [role="alert"]')).toContainText('8 ký tự');
  await expect(page.getByLabel('Họ và tên')).toHaveValue('Chị Lan e2e'); // typed text kept
  await page.getByLabel('Mật khẩu').fill('mat-khau-dai-e2e-1');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(page).toHaveURL(/\/vi\/account$/);
  await expect(page.getByRole('heading', { name: /Xin chào, Chị Lan e2e/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Tài khoản \(Chị Lan e2e\)/ })).toBeVisible(); // header shows who is signed in

  // profile: saved details are used to fill the order form
  await page.getByLabel('Địa chỉ nhận bánh').fill('30A Nguyễn Thái Học, Tây Ninh');
  await page.getByRole('button', { name: 'Lưu thông tin' }).click();
  await expect(page.getByText('Đã lưu.')).toBeVisible();

  // favourites: needs an account
  await page.goto('/vi/menu?q=tiramisu');
  await page.locator('article a').first().click();
  const heart = page.getByRole('button', { name: 'Thêm vào yêu thích' });
  await heart.click();
  await expect(page.getByRole('button', { name: 'Bỏ khỏi yêu thích' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/vi/account/favourites');
  await expect(page.locator('article h3').first()).toContainText(/Tiramisu/);

  // order: details come from the profile, and the order lands in the history
  await addFirstItemAndOpenBasket(page);
  await expect(page.getByLabel('Tên người nhận')).toHaveValue('Chị Lan e2e');
  await expect(page.getByLabel('Số điện thoại', { exact: true })).toHaveValue('0344777818');
  await expect(page.getByLabel('Địa chỉ giao bánh')).toHaveValue('30A Nguyễn Thái Học, Tây Ninh');
  await page.getByRole('button', { name: 'Gửi đơn đặt hàng' }).click();
  const code = (await page.getByTestId('order-code').innerText()).trim();
  await page.getByRole('link', { name: 'Xem đơn đã đặt' }).click();
  await expect(page).toHaveURL(/\/vi\/account\/orders$/);
  await expect(page.getByText(`Mã đơn ${code}`)).toBeVisible();
  await expect(page.getByText('Mới gửi')).toBeVisible();

  // sign out and back in; the wrong password is refused with one generic message
  await page.goto('/vi/account');
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/\/vi$/);
  await page.goto('/vi/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill('sai-mat-khau-roi');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.locator('form [role="alert"]')).toContainText('Email hoặc mật khẩu không đúng');
  await page.getByLabel('Mật khẩu').fill('mat-khau-dai-e2e-1');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(/\/vi\/account$/);

  // delete the account: signed out, and the same address can register again
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Xoá tài khoản' }).click();
  await expect(page).toHaveURL(/\/vi$/);
  await page.goto('/vi/account');
  await expect(page).toHaveURL(/\/vi\/login/);
});

test('the one sign-in form sends the admin to /admin and never follows a link to another site', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/vi/login?next=https%3A%2F%2Fevil.example');
  await page.getByLabel('Email').fill(E2E_ENV.ADMIN_EMAIL);
  await page.getByLabel('Mật khẩu').fill(E2E_ENV.ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto('/vi');
  await expect(page.getByRole('link', { name: 'Quản trị' })).toHaveAttribute('href', '/admin'); // the header shows the admin, not "sign in"
  await page.goto('/vi/login');
  await expect(page).toHaveURL(/\/admin$/); // already signed in as admin: straight to the admin area

  // a shopper's "next" is honoured only for paths on this site
  const email = `khach-${randomBytes(4).toString('hex')}@example.com`;
  const shopper = await page.context().browser()!.newContext();
  const p2 = await shopper.newPage();
  await p2.goto('/vi/register?next=https%3A%2F%2Fevil.example');
  await p2.getByLabel('Họ và tên').fill('Khách e2e');
  await p2.getByLabel('Email').fill(email);
  await p2.getByLabel('Mật khẩu').fill('mat-khau-dai-e2e-2');
  await p2.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(p2).toHaveURL(/\/vi\/account$/);
  await p2.goto('/admin'); // a shopper is not an admin
  await expect(p2).toHaveURL(/\/admin\/login$/);
  await shopper.close();
});

test.describe('phone width (layout)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('home has a collapsed menu and no horizontal scrolling', async ({ page }) => {
    await page.goto('/vi');
    await expect(page.getByLabel('Mở menu')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.goto('/vi/menu');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    for (const path of ['/vi/search?q=tiramisu', '/vi/basket', '/vi/contact', '/vi/news']) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
    }
  });
});
