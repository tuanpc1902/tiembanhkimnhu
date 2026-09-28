import fs from 'node:fs';
import path from 'node:path';
import { importRecords, mapStoreProduct, type ImportRecord, type StoreProduct } from '../src/lib/import/wordpress';
import { importPages, mapWpPage, type PageImportRecord, type WpPage } from '../src/lib/import/wp-pages';
import { importPosts, mapWpPost, type PostImportRecord, type WpPost } from '../src/lib/import/wp-posts';

const FILE = path.join(process.cwd(), 'import', 'wp-products.json');
const PAGES_FILE = path.join(process.cwd(), 'import', 'wp-pages.json');
const POSTS_FILE = path.join(process.cwd(), 'import', 'wp-posts.json');
const BASE = (process.env.WP_BASE_URL ?? 'https://tiembanhkimnhu.com').replace(/\/$/, '');
const HEADERS = { 'User-Agent': 'kimnhu-site-migration/1.0' };

async function downloadImage(url: string): Promise<Uint8Array> {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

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
  const result = await importRecords(records, { downloadImage });
  console.log('Import complete:', result);
}

async function fetchPages(): Promise<void> {
  const res = await fetch(`${BASE}/wp-json/wp/v2/pages?per_page=100&_fields=slug,title,content`, { headers: HEADERS });
  if (!res.ok) throw new Error(`The WordPress REST API is not available (HTTP ${res.status}).`);
  const records = ((await res.json()) as WpPage[]).map(mapWpPage).filter((r): r is PageImportRecord => r !== null);
  fs.mkdirSync(path.dirname(PAGES_FILE), { recursive: true });
  fs.writeFileSync(PAGES_FILE, JSON.stringify(records, null, 2));
  console.log(`Wrote ${records.length} pages to ${PAGES_FILE}.`);
  for (const r of records) if (r.warning) console.log(`  ! ${r.sourceSlug}: ${r.warning}`);
  console.log('Read the Markdown in it (fix or set "include": false), then run: npm run import:pages:apply');
}

async function applyPages(): Promise<void> {
  if (!fs.existsSync(PAGES_FILE)) throw new Error(`${PAGES_FILE} not found. Run "npm run import:pages:fetch" first.`);
  const records = JSON.parse(fs.readFileSync(PAGES_FILE, 'utf8')) as PageImportRecord[];
  const result = await importPages(records, { downloadImage, overwrite: process.argv.includes('--overwrite') });
  console.log('Pages imported:', result, '(pages that already had content are kept unless --overwrite is given)');
}

async function fetchPosts(): Promise<void> {
  const fields = 'slug,date_gmt,title,excerpt,content,_links,_embedded';
  const records: PostImportRecord[] = [];
  for (let page = 1; page < 100; page++) {
    const res = await fetch(`${BASE}/wp-json/wp/v2/posts?per_page=50&page=${page}&_embed=wp:featuredmedia&_fields=${fields}`, { headers: HEADERS });
    if (res.status === 400) break; // past the last page
    if (!res.ok) throw new Error(`The WordPress REST API is not available (HTTP ${res.status}).`);
    const batch = (await res.json()) as WpPost[];
    if (batch.length === 0) break;
    records.push(...batch.map(mapWpPost));
    if (batch.length < 50) break;
  }
  fs.mkdirSync(path.dirname(POSTS_FILE), { recursive: true });
  fs.writeFileSync(POSTS_FILE, JSON.stringify(records, null, 2));
  console.log(`Wrote ${records.length} posts to ${POSTS_FILE}.`);
  for (const r of records) if (r.warning) console.log(`  ! ${r.slug}: ${r.warning}`);
  console.log('Skim it (set "include": false on posts you do not want), then run: npm run import:posts:apply');
}

async function applyPosts(): Promise<void> {
  if (!fs.existsSync(POSTS_FILE)) throw new Error(`${POSTS_FILE} not found. Run "npm run import:posts:fetch" first.`);
  const records = JSON.parse(fs.readFileSync(POSTS_FILE, 'utf8')) as PostImportRecord[];
  console.log('Posts imported:', await importPosts(records, { downloadImage, concurrency: 6 }), '(slugs that already exist are skipped)');
}

const commands: Record<string, () => Promise<void>> = { fetch: fetchAll, apply, 'pages:fetch': fetchPages, 'pages:apply': applyPages, 'posts:fetch': fetchPosts, 'posts:apply': applyPosts };
const run = commands[process.argv[2] ?? ''];
(run ? run() : Promise.reject(new Error(`Usage: import-wordpress.ts ${Object.keys(commands).join('|')}`))).catch((err) => {
  console.error(err);
  process.exit(1);
});
