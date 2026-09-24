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
