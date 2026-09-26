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
  const panelPages = Object.entries(pageSources).filter(([file]) => !file.includes('/admin/login/') && !file.includes('/admin/diag/'));
  it('discovers panel pages', () => {
    expect(panelPages.length).toBeGreaterThan(0);
  });
  for (const [file, source] of panelPages) {
    it(`${file.replace('/src/app/admin/', '')} calls requireAdmin()`, () => {
      expect(source).toContain('await requireAdmin()');
    });
  }
});

describe('every admin download route checks the session itself', () => {
  const routeSources = import.meta.glob('/src/app/admin/**/route.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  const routes = Object.entries(routeSources).filter(([file]) => !file.includes('/admin/diag/'));
  it('discovers the backup and the orders CSV routes', () => {
    expect(routes.map(([f]) => f.replace('/src/app/admin/', ''))).toEqual(expect.arrayContaining(['(panel)/backup/route.ts', '(panel)/orders/export/route.ts']));
  });
  for (const [file, source] of routes) {
    it(`${file.replace('/src/app/admin/', '')} calls requireAdmin() before it reads any data`, () => {
      expect(source).toContain('await requireAdmin()');
      expect(source.indexOf('await requireAdmin()')).toBeLessThan(source.search(/\b(listOrders|createDbSnapshot)\(/));
    });
  }
});
