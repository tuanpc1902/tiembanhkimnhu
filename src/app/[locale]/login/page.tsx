import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth/AuthForm';
import { TextField } from '@/components/auth/TextField';
import { getAdmin } from '@/lib/auth/guard';
import { safeNext } from '@/lib/auth/redirect';
import { getCurrentCustomer } from '@/lib/customer/current';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { firstString } from '@/lib/request-input';
import { localePath } from '@/lib/site';
import { signInAction } from './actions';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string | string[] }> };

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  // Private pages: keep them out of search results.
  return { title: makeT(await resolveLocale(params))('auth.login.title'), robots: { index: false } };
}

export default async function LoginPage({ params, searchParams }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const next = safeNext(firstString((await searchParams).next), '');
  // Already signed in: the admin goes to the admin area, a shopper to where they were going.
  if (await getAdmin()) redirect('/admin');
  if (await getCurrentCustomer()) redirect(next || localePath(locale, '/account'));

  const registerHref = `${localePath(locale, '/register')}${next ? `?next=${encodeURIComponent(next)}` : ''}`;
  return (
    <main className="mx-auto w-full max-w-md px-4 py-12">
      <h1 className="text-3xl font-bold">{t('auth.login.title')}</h1>
      <p className="mt-2 text-sm text-cocoa/75">{t('auth.login.hint')}</p>
      <AuthForm
        action={signInAction}
        submitLabel={t('auth.signIn')}
        pendingLabel={t('auth.signingIn')}
        hidden={{ locale, next }}
        className="mt-6 rounded-2xl border border-cocoa/10 bg-surface p-6 shadow-sm"
      >
        <TextField id="email" label={t('auth.email')} type="email" autoComplete="username" required maxLength={200} />
        <TextField id="password" label={t('auth.password')} type="password" autoComplete="current-password" required />
      </AuthForm>
      <p className="mt-4 text-sm">
        {t('auth.noAccount')}{' '}
        <Link href={registerHref} className="font-semibold text-caramel-dark underline">
          {t('auth.register')}
        </Link>
      </p>
      <p className="mt-2 text-xs text-cocoa/75">{t('auth.forgot')}</p>
    </main>
  );
}
