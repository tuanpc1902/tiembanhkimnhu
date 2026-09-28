import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { customers } from '@/db/schema';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { createRateLimiter } from '@/lib/auth/rate-limit';
import { findAdminByEmail } from '@/lib/auth/users';
import { ValidationError } from '@/lib/content/translations';
import { revokeCustomerSessions } from './session';

export type RegisterInput = { email: string; name: string; phone: string; password: string };
export type Customer = typeof customers.$inferSelect;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_RE = /^[0-9+().\s-]{6,20}$/;
const PASSWORD_MIN = 8;
const PASSWORD_MAX_BYTES = 72; // bcrypt ignores everything after 72 bytes: refuse rather than silently truncate

let registerLimiter = createRateLimiter({ max: 5, windowMs: 60 * 60 * 1000 });
let passwordLimiter = createRateLimiter({ max: 5, windowMs: 15 * 60 * 1000 });

export function resetCustomerLimiters(): void {
  registerLimiter = createRateLimiter({ max: 5, windowMs: 60 * 60 * 1000 });
  passwordLimiter = createRateLimiter({ max: 5, windowMs: 15 * 60 * 1000 });
}

export function checkPassword(password: string): void {
  if (password.length < PASSWORD_MIN || Buffer.byteLength(password) > PASSWORD_MAX_BYTES) {
    throw new ValidationError(`Mật khẩu cần từ ${PASSWORD_MIN} ký tự (tối đa ${PASSWORD_MAX_BYTES} byte).`, 'password');
  }
}

function checkDetails(name: string, phone: string): { name: string; phone: string } {
  const n = name.trim();
  const p = phone.trim();
  if (!n || n.length > 100) throw new ValidationError('Hãy nhập tên (tối đa 100 ký tự).', 'name');
  if (p && !PHONE_RE.test(p)) throw new ValidationError('Số điện thoại không hợp lệ.', 'phone');
  return { name: n, phone: p };
}

/**
 * Creates a shopper account. Errors carry a `code` (name, email, phone, password, email_taken, limited) so the form can show
 * translated text. A taken address gets the same answer whether it belongs to a shopper or to the admin.
 */
export async function registerCustomer(input: RegisterInput, now = Date.now(), ip = 'unknown'): Promise<number> {
  const email = input.email.trim().toLowerCase();
  const { name, phone } = checkDetails(input.name, input.phone);
  if (email.length > 200 || !EMAIL_RE.test(email)) throw new ValidationError('Email không hợp lệ.', 'email');
  checkPassword(input.password);
  if (!registerLimiter.attempt(ip)) throw new ValidationError('Bạn đã tạo quá nhiều tài khoản. Vui lòng thử lại sau.', 'limited');

  const db = getDb();
  if (db.select({ id: customers.id }).from(customers).where(eq(customers.email, email)).get() || findAdminByEmail(email)) {
    throw new ValidationError('Email này đã được dùng.', 'email_taken');
  }
  const passwordHash = await hashPassword(input.password);
  try {
    return db.insert(customers).values({ email, name, phone, passwordHash, createdAt: now }).returning({ id: customers.id }).get().id;
  } catch {
    throw new ValidationError('Email này đã được dùng.', 'email_taken'); // lost a race with another sign-up
  }
}

export const getCustomer = (id: number): Customer | undefined => getDb().select().from(customers).where(eq(customers.id, id)).get();

export function findCustomerByEmail(email: string): Customer | undefined {
  return getDb().select().from(customers).where(eq(customers.email, email.trim().toLowerCase())).get();
}

export function updateCustomerProfile(id: number, input: { name: string; phone: string; address: string }): void {
  const { name, phone } = checkDetails(input.name, input.phone);
  const address = input.address.trim();
  if (address.length > 300) throw new ValidationError('Địa chỉ tối đa 300 ký tự.', 'address');
  getDb().update(customers).set({ name, phone, address }).where(eq(customers.id, id)).run();
}

/** Changes a shopper's password (current one required, wrong guesses rate-limited) and signs their other devices out. */
export async function changeCustomerPassword(input: { customerId: number; current: string; next: string; keepToken?: string }): Promise<void> {
  checkPassword(input.next);
  if (input.next === input.current) throw new ValidationError('Mật khẩu mới phải khác mật khẩu hiện tại.', 'same_password');
  const key = String(input.customerId);
  if (!passwordLimiter.attempt(key)) throw new ValidationError('Quá nhiều lần thử. Vui lòng thử lại sau 15 phút.', 'limited');
  const customer = getCustomer(input.customerId);
  if (!customer) throw new ValidationError('Tài khoản không tồn tại.', 'missing');
  if (!(await verifyPassword(input.current, customer.passwordHash))) throw new ValidationError('Mật khẩu hiện tại không đúng.', 'wrong_password');
  getDb().update(customers).set({ passwordHash: await hashPassword(input.next) }).where(eq(customers.id, customer.id)).run();
  revokeCustomerSessions(customer.id, input.keepToken);
  passwordLimiter.reset(key);
}

/** Removes the account, its sessions and favourites. Orders already placed stay for the shop's records, without the link. */
export function deleteCustomer(id: number): void {
  getDb().delete(customers).where(eq(customers.id, id)).run();
}
