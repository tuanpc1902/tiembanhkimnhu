import type { Metadata } from 'next';
import { AccountNav } from '@/components/auth/AccountNav';
import { AuthForm } from '@/components/auth/AuthForm';
import { ConfirmSubmit } from '@/components/auth/ConfirmSubmit';
import { TextField } from '@/components/auth/TextField';
import { getCustomer } from '@/lib/customer/accounts';
import { requireCustomer } from '@/lib/customer/current';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { localePath } from '@/lib/site';
import { changePasswordAction, deleteAccountAction, saveProfileAction, signOutAction } from './actions';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: makeT(await resolveLocale(params))('account.title'), robots: { index: false } };
}

const card = 'rounded-2xl border border-cocoa/10 bg-surface p-6 shadow-sm';

export default async function AccountPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const session = await requireCustomer(locale, localePath(locale, '/account'));
  const customer = getCustomer(session.customerId)!;
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-3xl font-bold">
          {t('account.hello')}, {customer.name}
        </h1>
        <form action={signOutAction}>
          <input type="hidden" name="locale" value={locale} />
          <button className="rounded-full border border-cocoa/30 px-4 py-1.5 text-sm font-semibold hover:bg-butter">{t('auth.signOut')}</button>
        </form>
      </div>
      <p className="mb-6 text-sm text-cocoa/75">{customer.email}</p>
      <AccountNav locale={locale} current="profile" />

      <section className={card} aria-labelledby="profile-title">
        <h2 id="profile-title" className="text-xl font-bold">
          {t('account.profile')}
        </h2>
        <p className="mb-4 text-sm text-cocoa/75">{t('account.profileHint')}</p>
        <AuthForm action={saveProfileAction} submitLabel={t('account.save')} pendingLabel={t('account.saving')} hidden={{ locale }}>
          <TextField id="name" label={t('auth.name')} autoComplete="name" required maxLength={100} defaultValue={customer.name} />
          <TextField id="phone" label={t('auth.phone')} type="tel" autoComplete="tel" maxLength={20} defaultValue={customer.phone} />
          <TextField id="address" label={t('account.address')} textarea maxLength={300} autoComplete="street-address" defaultValue={customer.address} />
        </AuthForm>
      </section>

      <section className={`${card} mt-6`} aria-labelledby="password-title">
        <h2 id="password-title" className="mb-4 text-xl font-bold">
          {t('account.passwordSection')}
        </h2>
        <AuthForm action={changePasswordAction} submitLabel={t('account.changePassword')} pendingLabel={t('account.saving')} hidden={{ locale }} resetOnSuccess>
          <TextField id="current" label={t('account.currentPassword')} type="password" autoComplete="current-password" required />
          <TextField id="next" label={t('account.newPassword')} type="password" autoComplete="new-password" required hint={t('auth.passwordHint')} />
        </AuthForm>
      </section>

      <section className={`${card} mt-6`} aria-labelledby="delete-title">
        <h2 id="delete-title" className="text-xl font-bold">
          {t('account.deleteTitle')}
        </h2>
        <p className="mb-4 mt-1 text-sm text-cocoa/75">{t('account.deleteHint')}</p>
        <form action={deleteAccountAction}>
          <input type="hidden" name="locale" value={locale} />
          <ConfirmSubmit message={t('account.deleteConfirm')}>{t('account.deleteTitle')}</ConfirmSubmit>
        </form>
      </section>
    </main>
  );
}
