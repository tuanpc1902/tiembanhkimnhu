'use server';

import { headers } from 'next/headers';
import type { ActionState } from '@/lib/admin/action-helpers';
import { str } from '@/lib/request-input';
import { contactLimiter } from '@/lib/contact-limiter';
import { saveMessage } from '@/lib/content/messages';
import { ValidationError } from '@/lib/content/translations';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';

const CODES = new Set(['name', 'contact', 'phone', 'email', 'message']);

/** Public contact form. Errors are returned in the visitor's language; no account or login is involved. */
export async function submitContactAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const rawLocale = str(fd, 'locale');
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const t = makeT(locale);

  // Hidden field that only bots fill in: answer as if it worked so they do not retry, and store nothing.
  if (str(fd, 'website') !== '') return { ok: true, message: t('contact.sent') };

  // The rate limit is keyed on the client address, which is only trustworthy behind the shipped Caddy (see DEPLOY.md).
  const h = await headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
  if (!contactLimiter.attempt(ip)) return { error: t('contact.error.limited') };

  try {
    saveMessage({ name: str(fd, 'name'), phone: str(fd, 'phone'), email: str(fd, 'email'), message: str(fd, 'message'), locale });
  } catch (e) {
    if (e instanceof ValidationError && e.code && CODES.has(e.code)) return { error: t(`contact.error.${e.code}`) };
    throw e;
  }
  return { ok: true, message: t('contact.sent') };
}
