import sanitizeHtml from 'sanitize-html';
import TurndownService from 'turndown';
import type { PageKey } from '@/lib/content/page-keys';
import { getPage, getPageForEdit, savePage } from '@/lib/content/pages';
import { saveImage } from '@/lib/uploads/process';
import { stripHtml } from './wordpress';

/** Old WordPress page slug → the page it becomes here. Shop, cart, account and landing pages are not imported. */
export const WP_PAGE_KEYS: Record<string, PageKey> = {
  'cung-cap-banh-cho-quan-ca-phe-nha-hang': 'cafesupply',
  'day-nghe-lam-banh': 'classes',
  'tuyen-dung-viec-lam': 'careers',
  'ho-so-cong-bo': 'announcements',
  'chinh-sach': 'returns',
  'chinh-sach-bao-mat': 'privacy',
  'chinh-sach-kiem-hang': 'inspection',
  'dieu-khoan-va-dich-vu': 'terms',
  'phuong-thuc-van-chuyen': 'shipping',
  'phuong-thuc-thanh-toan': 'payment',
  'chinh-sach-bao-mat-thanh-toan': 'paymentsecurity',
};

export type WpPage = { slug: string; title: { rendered: string }; content: { rendered: string } };

export type PageImportRecord = {
  key: PageKey;
  sourceSlug: string;
  title: string;
  body: string;
  include: boolean;
  warning?: string;
};

/** Below this many characters the conversion is assumed to have lost the page. */
const MIN_BODY = 20;

// Widgets that only make sense inside WooCommerce / the old theme (payment method list, product sliders).
const NOISE_CLASS = /(?:^|\s)(?:ez-toc-container|wc_payment_methods|flickity|slider|row-slider|product-small|woocommerce-notices-wrapper)(?:\s|$)/;

const IMAGE_FILE_RE = /\.(?:jpe?g|png|gif|webp)(?:[?#].*)?$/i;

function makeTurndown(): TurndownService {
  const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced', emDelimiter: '*' });
  td.remove(['style', 'script', 'noscript', 'form', 'iframe', 'button', 'input', 'select', 'textarea']);
  // The site renders the page title itself, so an h1 in the body would be a second h1: demote it.
  td.addRule('h1', { filter: 'h1', replacement: (content) => `\n\n## ${content.trim()}\n\n` });
  td.addRule('image', {
    filter: 'img',
    replacement: (_content, node) => {
      const el = node as HTMLElement;
      const src = el.getAttribute('src') ?? '';
      if (!/^(https?:)?\/\//i.test(src) && !src.startsWith('/')) return '';
      return `![${(el.getAttribute('alt') ?? '').replace(/[\[\]]/g, '')}](${src})`;
    },
  });
  td.addRule('safe-link', {
    filter: (node) => node.nodeName === 'A',
    replacement: (content, node) => {
      const href = ((node as HTMLElement).getAttribute('href') ?? '').trim();
      if (!/^(https?:|mailto:|tel:|\/|#)/i.test(href)) return content;
      // WordPress galleries wrap each photo in a link to the full-size file; that file is not kept, so show the photo alone.
      if (IMAGE_FILE_RE.test(href)) return content;
      return content.trim() ? `[${content.trim()}](${href})` : '';
    },
  });
  return td;
}

/** Drops widgets by class before conversion: turndown's built-in list/div rules would win over its own remove filters. */
function stripNoise(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2', 'span', 'div', 'section']),
    allowedAttributes: { '*': ['class'], a: ['href', 'class'], img: ['src', 'alt', 'class'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    exclusiveFilter: (frame) => NOISE_CLASS.test(frame.attribs.class ?? ''),
  });
}

export function htmlToMarkdown(html: string): string {
  return makeTurndown()
    .turndown(stripNoise(html))
    .replace(/ /g, ' ')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Documents in the old WordPress uploads: uploads here are images only, so these links break once the domain moves. */
const OLD_SITE_DOCUMENT_RE = /https?:\/\/[^\s)"]+\/wp-content\/uploads\/[^\s)"]+\.(?:pdf|docx?|xlsx?)/gi;

const IMAGE_RE = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

/** Remote (http/https) image URLs referenced by the Markdown, once each, in order of appearance. */
export function extractImageUrls(markdown: string): string[] {
  const urls = new Set<string>();
  for (const m of markdown.matchAll(IMAGE_RE)) if (/^https?:\/\//i.test(m[1])) urls.add(m[1]);
  return [...urls];
}

/** Replaces image URLs found in the map (remote URL → local URL); other images are left untouched. */
export function rewriteImageUrls(markdown: string, map: Map<string, string>): string {
  return markdown.replace(IMAGE_RE, (whole, url: string) => (map.has(url) ? whole.replace(url, map.get(url)!) : whole));
}

export function mapWpPage(page: WpPage): PageImportRecord | null {
  const key = WP_PAGE_KEYS[page.slug];
  if (!key) return null;
  const body = htmlToMarkdown(page.content.rendered);
  const record: PageImportRecord = { key, sourceSlug: page.slug, title: stripHtml(page.title.rendered), body, include: true };
  if (body.length < MIN_BODY) {
    record.include = false;
    record.warning = 'Nội dung trống sau khi chuyển đổi (empty after conversion): nhập tay trong admin.';
  }
  const files = new Set(body.match(OLD_SITE_DOCUMENT_RE) ?? []);
  if (files.size > 0 && !record.warning) {
    record.warning = `${files.size} liên kết tài liệu (PDF/Word/Excel) trỏ về website cũ và sẽ hỏng sau khi chuyển tên miền: cần tải lên chỗ khác (${files.size} PDF/doc links).`;
  }
  return record;
}

export type PageImportResult = { imported: number; skipped: number; imageFailures: number };

/**
 * Saves the included records as the Vietnamese version of their page, downloading embedded images into uploads.
 * A page that already has content is skipped unless `overwrite` is set; overwriting keeps its English text.
 */
export async function importPages(
  records: PageImportRecord[],
  deps: { downloadImage: (url: string) => Promise<Uint8Array>; overwrite?: boolean },
): Promise<PageImportResult> {
  const result: PageImportResult = { imported: 0, skipped: 0, imageFailures: 0 };
  for (const r of records) {
    if (!r.include || (getPage('vi', r.key) && !deps.overwrite)) {
      result.skipped++;
      continue;
    }
    const map = new Map<string, string>();
    for (const url of extractImageUrls(r.body)) {
      try {
        map.set(url, `/uploads/${await saveImage(await deps.downloadImage(url))}`);
      } catch {
        result.imageFailures++;
      }
    }
    const existing = getPageForEdit(r.key).text;
    savePage(r.key, { vi: { title: r.title, body: rewriteImageUrls(r.body, map) }, en: existing.en });
    result.imported++;
  }
  return result;
}
