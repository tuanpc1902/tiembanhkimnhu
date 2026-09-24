import { desc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { contactMessages } from '@/db/schema';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/locales';
import { ValidationError } from './translations';

export type MessageInput = { name: string; phone: string; email: string; message: string; locale: string };
export type ContactMessage = typeof contactMessages.$inferSelect;

const PHONE_RE = /^[0-9+().\s-]{6,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MESSAGE_MIN = 5;
export const MESSAGE_MAX = 2000;

/** Error `code`s (name, contact, phone, email, message) let the public form show its own translated text. */
export function saveMessage(input: MessageInput, now = Date.now()): number {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const email = input.email.trim();
  const message = input.message.trim();
  if (!name || name.length > 100) throw new ValidationError('Hãy nhập tên (tối đa 100 ký tự).', 'name');
  if (!phone && !email) throw new ValidationError('Hãy nhập số điện thoại hoặc email để tiệm liên hệ lại.', 'contact');
  if (phone && !PHONE_RE.test(phone)) throw new ValidationError('Số điện thoại không hợp lệ.', 'phone');
  if (email && (email.length > 200 || !EMAIL_RE.test(email))) throw new ValidationError('Email không hợp lệ.', 'email');
  if (message.length < MESSAGE_MIN || message.length > MESSAGE_MAX) {
    throw new ValidationError(`Nội dung cần từ ${MESSAGE_MIN} đến ${MESSAGE_MAX} ký tự.`, 'message');
  }
  return getDb()
    .insert(contactMessages)
    .values({ name, phone, email, message, locale: isLocale(input.locale) ? input.locale : DEFAULT_LOCALE, createdAt: now })
    .returning({ id: contactMessages.id })
    .get().id;
}

/** Unread first, then newest first. */
export function listMessages(opts: { limit?: number; offset?: number } = {}): ContactMessage[] {
  const q = getDb().select().from(contactMessages).orderBy(contactMessages.isRead, desc(contactMessages.createdAt), desc(contactMessages.id));
  return opts.limit ? q.limit(opts.limit).offset(opts.offset ?? 0).all() : q.all();
}

export function countMessages(): number {
  return getDb().select({ n: sql<number>`count(*)` }).from(contactMessages).get()?.n ?? 0;
}

export function countUnreadMessages(): number {
  return getDb().select({ n: sql<number>`count(*)` }).from(contactMessages).where(eq(contactMessages.isRead, false)).get()?.n ?? 0;
}

export function markMessageRead(id: number, isRead: boolean): void {
  getDb().update(contactMessages).set({ isRead }).where(eq(contactMessages.id, id)).run();
}

export function deleteMessage(id: number): void {
  getDb().delete(contactMessages).where(eq(contactMessages.id, id)).run();
}
