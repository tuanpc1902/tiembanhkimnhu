'use client';

import { useState } from 'react';

// [utility class, CSS property to read, expected value, minimum viewport width for it to apply]
const PROBES: Array<[string, string, string, number?]> = [
  ['hidden', 'display', 'none'],
  ['flex', 'display', 'flex'],
  ['p-4', 'paddingTop', '16px'],
  ['gap-3', 'columnGap', '12px'],
  ['text-3xl', 'fontSize', '30px'],
  ['rounded-lg', 'borderTopLeftRadius', '8px'],
  ['bg-cocoa', 'backgroundColor', 'rgb(74, 47, 34)'],
  ['max-w-xs', 'maxWidth', '320px'],
  ['md:flex', 'display', 'flex', 768],
  ['md:hidden', 'display', 'none', 768],
];

type Line = { ok: boolean; text: string };

async function sha1(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-1', bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function Diag() {
  const [lines, setLines] = useState<Line[] | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    const out: Line[] = [];
    const add = (ok: boolean, text: string) => out.push({ ok, text });
    const info = (text: string) => out.push({ ok: true, text });

    info(`Trình duyệt: ${navigator.userAgent}`);
    info(`Cửa sổ: ${window.innerWidth}x${window.innerHeight} px, tỉ lệ điểm ảnh ${window.devicePixelRatio}, cỡ chữ gốc ${getComputedStyle(document.documentElement).fontSize}`);
    info(`Địa chỉ đang mở: ${location.origin}`);
    info(`Trang nằm trong khung (iframe): ${window.top !== window ? 'CÓ' : 'không'}`);

    // 1. Where does the page's environment interpose itself? (service workers, caches)
    info('--- Môi trường ---');
    let workers = 0;
    try {
      const regs = (await navigator.serviceWorker?.getRegistrations()) ?? [];
      workers = regs.length;
      info(regs.length === 0 ? 'Service worker: không có' : `Service worker: CÓ ${regs.length} (${regs.map((r) => `${r.scope} -> ${r.active?.scriptURL ?? '?'}`).join('; ')})`);
      if (regs.length > 0) add(false, 'Có service worker đang chen giữa trình duyệt và máy chủ (dùng nút "Dọn sạch" bên dưới)');
    } catch (e) {
      info(`Service worker: không đọc được (${String(e)})`);
    }
    try {
      const names = (await caches?.keys()) ?? [];
      info(names.length === 0 ? 'Cache Storage: trống' : `Cache Storage: ${names.join(', ')}`);
    } catch {
      info('Cache Storage: không đọc được');
    }

    // 2. Stylesheets: are they linked, loaded, and identical to what the server sends?
    info('--- File CSS ---');
    const sheets = Array.from(document.styleSheets);
    if (sheets.length === 0) add(false, 'Không có file CSS nào được tải');
    for (const s of sheets) {
      let rules: number | string = 'không đọc được';
      try {
        rules = s.cssRules.length;
      } catch {
        /* cross-origin */
      }
      if (!s.href) {
        info(`(style nội tuyến): ${rules} rule`);
        continue;
      }
      try {
        const r = await fetch(s.href, { cache: 'no-store' });
        const body = await r.text();
        const hash = await sha1(body);
        info(`${s.href}: ${rules} rule; HTTP ${r.status}, ${r.headers.get('content-type') ?? '?'}, ${body.length} ký tự, sha1 ${hash.slice(0, 10)}`);
        if (!r.ok) add(false, `CSS lỗi tải: HTTP ${r.status}`);
        const headers = ['server', 'via', 'x-powered-by', 'x-cache', 'age', 'content-encoding', 'cache-control', 'etag']
          .map((h) => [h, r.headers.get(h)] as const)
          .filter(([, v]) => v)
          .map(([h, v]) => `${h}=${v}`);
        info(`  header: ${headers.join(' | ') || '(không có)'}`);
        const entry = performance.getEntriesByName(s.href)[0] as PerformanceResourceTiming | undefined;
        if (entry) info(`  lần tải đầu tiên: transfer ${entry.transferSize} B, giải nén ${entry.decodedBodySize} B, giao thức ${entry.nextHopProtocol || '?'}`);

        const srv = (await (await fetch(`/admin/diag/css?path=${encodeURIComponent(new URL(s.href).pathname)}`, { cache: 'no-store' })).json()) as {
          length?: number;
          sha1?: string;
          error?: string;
        };
        if (srv.error || srv.length === undefined || !srv.sha1) {
          info(`  máy chủ: không kiểm tra được (${srv.error ?? 'lỗi'})`);
        } else if (srv.sha1 === hash) {
          info(`  CSS KHỚP với máy chủ (${srv.length} ký tự)`);
        } else {
          add(false, `  CSS LỆCH so với máy chủ: trình duyệt nhận ${body.length} ký tự, máy chủ phát ra ${srv.length} ký tự (bị thay đổi trên đường truyền, hoặc lấy từ cache/tiện ích/proxy)`);
        }
      } catch (e) {
        add(false, `CSS lỗi tải: ${s.href} (${String(e)})`);
      }
    }

    // 3. Tailwind utilities on throw-away probe elements
    info('--- Class Tailwind (OK = có tác dụng) ---');
    const holder = document.createElement('div');
    holder.style.cssText = 'position:absolute;left:-9999px;top:0;width:1200px';
    document.body.appendChild(holder);
    for (const [cls, prop, expected, minWidth] of PROBES) {
      if (minWidth && window.innerWidth < minWidth) {
        info(`SKIP  ${cls} (cần cửa sổ rộng từ ${minWidth}px)`);
        continue;
      }
      const el = document.createElement('div');
      el.className = cls;
      holder.appendChild(el);
      const actual = (getComputedStyle(el) as unknown as Record<string, string>)[prop];
      const ok = actual === expected;
      add(ok, `${ok ? 'OK   ' : 'LỖI '} ${cls}  ->  ${prop}: ${actual} (mong đợi ${expected})`);
    }
    holder.remove();

    // 4. Browser features Tailwind v4 relies on
    info('--- Tính năng trình duyệt ---');
    const supports = (label: string, ok: boolean) => info(`${ok ? 'có   ' : 'KHÔNG'} ${label}`);
    supports('@property (CSS.registerProperty)', typeof CSS !== 'undefined' && 'registerProperty' in CSS);
    supports('color-mix()', CSS.supports('color', 'color-mix(in srgb, red, blue)'));
    supports('lab()', CSS.supports('color', 'lab(50% 0 0)'));
    supports('CSS nesting', CSS.supports('selector(&)'));
    supports(':has()', CSS.supports('selector(:has(a))'));
    const layerProbe = document.createElement('style');
    layerProbe.textContent = '@layer diagprobe { #diag-layer-probe { color: rgb(1, 2, 3); } }';
    document.head.appendChild(layerProbe);
    const probeEl = document.createElement('i');
    probeEl.id = 'diag-layer-probe';
    document.body.appendChild(probeEl);
    supports('@layer (cascade layers)', getComputedStyle(probeEl).color === 'rgb(1, 2, 3)');
    probeEl.remove();
    layerProbe.remove();

    const failed = out.filter((l) => !l.ok).length;
    out.push({ ok: failed === 0, text: failed === 0 ? 'Tổng kết: ĐẠT (mọi kiểm tra đều đúng)' : `Tổng kết: CÓ ${failed} LỖI (xem các dòng LỖI ở trên)` });
    void workers;
    setLines(out);
    setBusy(false);
  }

  async function cleanUp() {
    setBusy(true);
    try {
      const regs = (await navigator.serviceWorker?.getRegistrations()) ?? [];
      await Promise.all(regs.map((r) => r.unregister()));
      const names = (await caches?.keys()) ?? [];
      await Promise.all(names.map((n) => caches.delete(n)));
    } finally {
      location.reload();
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={run} disabled={busy} className="rounded-full bg-cocoa px-5 py-2 text-sm font-semibold text-cream disabled:opacity-60">
          {busy ? 'Đang kiểm tra…' : 'Chạy kiểm tra'}
        </button>
        <button type="button" onClick={cleanUp} disabled={busy} className="rounded-full border border-cocoa/30 px-5 py-2 text-sm font-semibold disabled:opacity-60">
          Dọn sạch service worker và cache rồi tải lại
        </button>
      </div>
      {lines && (
        <pre data-testid="diag-report" className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-cocoa/20 bg-surface p-4 text-xs">
          {lines.map((l) => l.text).join('\n')}
        </pre>
      )}
    </div>
  );
}
