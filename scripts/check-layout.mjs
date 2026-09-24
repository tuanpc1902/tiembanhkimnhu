// Layout audit: opens pages at several widths and reports horizontal overflow and elements sticking out of the viewport.
// Usage: node scripts/check-layout.mjs [baseUrl]            (public pages)
//        ADMIN_EMAIL=… ADMIN_PASSWORD=… node scripts/check-layout.mjs http://localhost:3457   (also admin pages)
import { chromium } from '@playwright/test';

const base = (process.argv[2] ?? 'http://localhost:3457').replace(/\/$/, '');
const WIDTHS = [320, 360, 390, 768, 1024, 1280, 1366, 1439, 1440, 1536, 1920];

async function discover(page) {
  // Real content: a few item and post addresses taken from the site's own listings.
  const first = async (path, re, n) => {
    await page.goto(base + path, { waitUntil: 'domcontentloaded' });
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')));
    return [...new Set(hrefs.filter((h) => re.test(h)))].slice(0, n);
  };
  const items = await first('/vi/menu', /^\/vi\/menu\/\d+$/, 2);
  const posts = await first('/vi/news', /^\/vi\/news\/[^/?]+$/, 3);
  return [
    '/vi', '/en', '/vi/menu', '/vi/menu?q=banh&sort=price-asc', '/vi/news', '/vi/news?page=2', '/vi/gallery', '/vi/about',
    '/vi/contact', '/vi/search?q=banh', '/vi/basket', '/vi/p/returns', '/vi/p/announcements', '/vi/p/careers', '/en/menu',
    ...items, ...posts,
  ];
}

const ADMIN_PATHS = [
  '/admin', '/admin/menu', '/admin/menu/new', '/admin/categories', '/admin/gallery', '/admin/news', '/admin/news/new', '/admin/messages',
  '/admin/pages', '/admin/pages/returns', '/admin/settings', '/admin/translate', '/admin/translations', '/admin/account',
];

/** Runs in the page: what is wider than the window? */
function audit() {
  const vw = document.documentElement.clientWidth;
  const doc = document.documentElement.scrollWidth;
  const offenders = [];
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (getComputedStyle(el).position === 'fixed') continue;
    if (r.right > vw + 1 || r.left < -1) {
      // ignore anything inside a scroll container that is itself within the window
      let p = el.parentElement, clipped = false;
      while (p && p !== document.body) {
        const s = getComputedStyle(p);
        if (/(auto|scroll|hidden|clip)/.test(s.overflowX) && p.getBoundingClientRect().right <= vw + 1) { clipped = true; break; }
        p = p.parentElement;
      }
      if (!clipped) offenders.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(/\s+/).slice(0, 3).join('.') : ''} right=${Math.round(r.right)}`);
    }
  }
  // Header pieces (logo, nav, controls) must not sit on top of each other, and nav links must stay inside the nav.
  const bar = document.querySelector("header > div");
  if (bar) {
    const parts = [...bar.children].map((c) => ({ c, r: c.getBoundingClientRect() })).filter(({ r }) => r.width > 0);
    for (let i = 0; i < parts.length; i++) {
      for (let j = i + 1; j < parts.length; j++) {
        const a = parts[i].r, b = parts[j].r;
        if (a.right > b.left + 1 && b.right > a.left + 1) offenders.push("header: " + parts[i].c.tagName.toLowerCase() + " overlaps " + parts[j].c.tagName.toLowerCase());
      }
    }
    for (const nav of bar.querySelectorAll("nav")) {
      const n = nav.getBoundingClientRect();
      for (const a of nav.querySelectorAll("a")) {
        const r = a.getBoundingClientRect();
        if (n.width > 0 && (r.right > n.right + 1 || r.left < n.left - 1)) offenders.push("header: nav link sticks out of its nav");
      }
    }
  }
  return { vw, doc, offenders: offenders.slice(0, 4) };
}

const browser = await chromium.launch();
const ctx = await browser.newContext();
const page = await ctx.newPage();
let paths = await discover(page);

if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  await page.goto(base + '/admin/login');
  await page.getByLabel('Email').fill(process.env.ADMIN_EMAIL);
  await page.getByLabel('Mật khẩu').fill(process.env.ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.waitForURL(/\/admin$/);
  paths = [...paths, ...ADMIN_PATHS];
}

let problems = 0;
for (const w of WIDTHS) {
  await page.setViewportSize({ width: w, height: 900 });
  for (const p of paths) {
    await page.goto(base + p, { waitUntil: 'load' });
    await page.waitForTimeout(150);
    const r = await page.evaluate(audit);
    if (r.doc > r.vw || r.offenders.length) {
      problems++;
      console.log(`✗ ${w}px ${p}: page ${r.doc}px > window ${r.vw}px; ${r.offenders.join(' | ')}`);
    }
  }
}
await browser.close();
console.log(problems === 0 ? `✓ ${paths.length} pages × ${WIDTHS.length} widths: nothing overflows` : `${problems} problem(s)`);
process.exit(problems === 0 ? 0 : 1);
