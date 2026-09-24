import Link from 'next/link';
import { t } from '@/lib/i18n/ui-strings';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-24 text-center">
      <h1 className="text-3xl font-bold">
        {t('vi', 'notfound.title')} / {t('en', 'notfound.title')}
      </h1>
      <p className="mt-6 flex justify-center gap-4">
        <Link className="underline" href="/vi">{t('vi', 'notfound.back')}</Link>
        <Link className="underline" href="/en">{t('en', 'notfound.back')}</Link>
      </p>
    </main>
  );
}
