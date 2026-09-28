import { desc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { customers, orders } from '@/db/schema';
import { hashPassword } from '@/lib/auth/password';
import { ValidationError } from '@/lib/content/translations';
import { foldText } from '@/lib/slug';
import { checkPassword } from './accounts';
import { revokeCustomerSessions } from './session';

export type CustomerRow = { id: number; email: string; name: string; phone: string; address: string; createdAt: number; orderCount: number };

/** Every shopper with their number of orders; never includes the password hash. Newest first. */
function allCustomers(): CustomerRow[] {
  const counts = new Map(
    getDb()
      .select({ customerId: orders.customerId, n: sql<number>`count(*)` })
      .from(orders)
      .groupBy(orders.customerId)
      .all()
      .map((r) => [r.customerId, r.n]),
  );
  return getDb()
    .select({ id: customers.id, email: customers.email, name: customers.name, phone: customers.phone, address: customers.address, createdAt: customers.createdAt })
    .from(customers)
    .orderBy(desc(customers.createdAt), desc(customers.id))
    .all()
    .map((c) => ({ ...c, orderCount: counts.get(c.id) ?? 0 }));
}

// Matches name, e-mail and phone; accents and case do not matter. Done in code rather than SQL LIKE, so "%" and "_" are plain characters.
function matching(q: string | undefined): CustomerRow[] {
  const needle = foldText(q ?? '');
  const digits = (q ?? '').replace(/\D/g, '');
  return allCustomers().filter((c) => !needle || foldText(`${c.name} ${c.email}`).includes(needle) || (digits.length >= 3 && c.phone.replace(/\D/g, '').includes(digits)));
}

export function listCustomersAdmin(opts: { q?: string; limit?: number; offset?: number } = {}): CustomerRow[] {
  const rows = matching(opts.q);
  return opts.limit ? rows.slice(opts.offset ?? 0, (opts.offset ?? 0) + opts.limit) : rows;
}

export const countCustomers = (q?: string): number => matching(q).length;

/**
 * The owner sets a new password for a shopper who forgot theirs (there is no e-mail reset yet) and tells them by phone.
 * The same rules as any password apply, and every device the shopper was signed in on is signed out.
 */
export async function setCustomerPasswordByAdmin(customerId: number, password: string): Promise<void> {
  checkPassword(password);
  if (!getDb().select({ id: customers.id }).from(customers).where(eq(customers.id, customerId)).get()) {
    throw new ValidationError('Tài khoản không tồn tại.', 'missing');
  }
  getDb().update(customers).set({ passwordHash: await hashPassword(password) }).where(eq(customers.id, customerId)).run();
  revokeCustomerSessions(customerId);
}
