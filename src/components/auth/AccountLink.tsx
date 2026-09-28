import Link from 'next/link';
import { getAdmin } from '@/lib/auth/guard';
import { getCurrentCustomer } from '@/lib/customer/current';
import type { Locale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { localePath } from '@/lib/site';

/**
 * Header entry for the visitor's identity: "Sign in" for guests, "My account" for a signed-in shopper, "Admin" for
 * the owner (who is taken to the admin area). Shows an icon; the name is the accessible label.
 */
export async function AccountLink({ locale }: { locale: Locale }) {
  const t = makeT(locale);
  const admin = await getAdmin();
  const customer = admin ? null : await getCurrentCustomer();
  const [href, label] = admin ? ['/admin', t('nav.admin')] : customer ? [localePath(locale, '/account'), `${t('nav.account')} (${customer.name})`] : [localePath(locale, '/login'), t('nav.login')];
  const signedIn = Boolean(admin || customer);
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-sm font-medium hover:bg-butter sm:px-2.5 ${signedIn ? 'text-caramel-dark' : ''}`}
    >
      <svg aria-hidden focusable={false} viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="4" fill={signedIn ? 'currentColor' : 'none'} />
        <path d="M4 20c0-4 3.6-6 8-6s8 2 8 6" />
      </svg>
      <span className="hidden min-[1600px]:inline">{admin ? t('nav.admin') : customer ? t('nav.account') : t('nav.login')}</span>
    </Link>
  );
}
