import { describe, it, expect } from 'vitest';

const accountPages = import.meta.glob('/src/app/[[]locale]/account/**/page.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const accountActions = import.meta.glob('/src/app/[[]locale]/account/actions.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('the account area is closed to anyone who is not a signed-in shopper', () => {
  it('finds the account pages', () => {
    expect(Object.keys(accountPages).length).toBeGreaterThanOrEqual(3);
  });

  for (const [file, source] of Object.entries(accountPages)) {
    it(`${file.replace('/src/app/', '')} checks the session itself`, () => {
      expect(source).toContain('await requireCustomer(');
    });
  }

  it('every account action that changes data checks the session (the sign-out and favourite toggles handle it themselves)', () => {
    const source = Object.values(accountActions).join('\n');
    for (const name of ['saveProfileAction', 'changePasswordAction', 'deleteAccountAction', 'cancelOrderAction']) {
      const body = source.slice(source.indexOf(`export async function ${name}`));
      expect(body.slice(0, body.indexOf('\n}\n')), name).toContain('requireCustomer(');
    }
    const toggle = source.slice(source.indexOf('export async function toggleFavouriteAction'));
    expect(toggle.slice(0, 400)).toContain('getCurrentCustomer()');
  });
});
