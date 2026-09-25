import crypto from 'node:crypto';
import { and, eq, ne } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { customerSessions, customers } from '@/db/schema';
import { getConfig } from '@/lib/config';

/** Shoppers and the admin have separate cookies and separate session tables: one can never be mistaken for the other. */
export const CUSTOMER_COOKIE = 'kn_customer';

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export function createCustomerSession(customerId: number, now = Date.now()): { token: string; expiresAt: number } {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = now + getConfig().sessionDays * 24 * 60 * 60 * 1000;
  getDb().insert(customerSessions).values({ id: hashToken(token), customerId, expiresAt }).run();
  return { token, expiresAt };
}

export type CustomerSession = { customerId: number; email: string; name: string };

export function validateCustomerSession(token: string | undefined, now = Date.now()): CustomerSession | null {
  if (!token) return null;
  const db = getDb();
  const id = hashToken(token);
  const row = db
    .select({ customerId: customerSessions.customerId, email: customers.email, name: customers.name, expiresAt: customerSessions.expiresAt })
    .from(customerSessions)
    .innerJoin(customers, eq(customers.id, customerSessions.customerId))
    .where(eq(customerSessions.id, id))
    .get();
  if (!row) return null;
  if (row.expiresAt <= now) {
    db.delete(customerSessions).where(eq(customerSessions.id, id)).run();
    return null;
  }
  return { customerId: row.customerId, email: row.email, name: row.name };
}

export function deleteCustomerSession(token: string): void {
  getDb().delete(customerSessions).where(eq(customerSessions.id, hashToken(token))).run();
}

/** Signs a customer out everywhere, optionally keeping the session identified by exceptToken. */
export function revokeCustomerSessions(customerId: number, exceptToken?: string): void {
  const db = getDb();
  if (exceptToken) {
    db.delete(customerSessions).where(and(eq(customerSessions.customerId, customerId), ne(customerSessions.id, hashToken(exceptToken)))).run();
  } else {
    db.delete(customerSessions).where(eq(customerSessions.customerId, customerId)).run();
  }
}
