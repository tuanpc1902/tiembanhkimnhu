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
import { registerAction } from './actions';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string | string[] }> };

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  return { title: makeT(await resolveLocale(params))('auth.register.title'), robots: { index: false } };
}

export default async function RegisterPage({ params, searchParams }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const next = safeNext(firstString((await searchParams).next), '');
  if (await getAdmin()) redirect('/admin');
  if (await getCurrentCustomer()) redirect(next || localePath(locale, '/account'));

  const loginHref = `${localePath(locale, '/login')}${next ? `?next=${encodeURIComponent(next)}` : ''}`;
  return (
    <main className="mx-auto w-full max-w-md px-4 py-12">
      <h1 className="text-3xl font-bold">{t('auth.register.title')}</h1>
      <p className="mt-2 text-sm text-cocoa/75">{t('auth.login.hint')}</p>
      <AuthForm
        action={registerAction}
        submitLabel={t('auth.register')}
        pendingLabel={t('auth.registering')}
        hidden={{ locale, next }}
        className="mt-6 rounded-2xl border border-cocoa/10 bg-surface p-6 shadow-sm"
      >
        <TextField id="name" label={t('auth.name')} autoComplete="name" required maxLength={100} />
        <TextField id="email" label={t('auth.email')} type="email" autoComplete="email" required maxLength={200} />
        <TextField id="phone" label={t('auth.phone')} type="tel" autoComplete="tel" maxLength={20} />
        <TextField id="password" label={t('auth.password')} type="password" autoComplete="new-password" required hint={t('auth.passwordHint')} />
      </AuthForm>
      <p className="mt-4 text-sm">
        {t('auth.haveAccount')}{' '}
        <Link href={loginHref} className="font-semibold text-caramel-dark underline">
          {t('auth.signIn')}
        </Link>
      </p>
    </main>
  );
}
