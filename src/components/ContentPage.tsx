import { notFound } from 'next/navigation';
import { getPage, type PageKey } from '@/lib/content/pages';
import { getSettings } from '@/lib/content/settings';
import type { Locale } from '@/lib/i18n/locales';
import { renderMarkdown } from '@/lib/markdown';
import { ContactButtons } from './ContactButtons';

export function ContentPage({ locale, pageKey, extra }: { locale: Locale; pageKey: PageKey; extra?: React.ReactNode }) {
  const page = getPage(locale, pageKey);
  if (!page) notFound();
  const settings = getSettings(locale);
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="mb-6 text-4xl font-bold">{page.title}</h1>
      <div className="prose-content" dangerouslySetInnerHTML={{ __html: renderMarkdown(page.body) }} />
      {extra}
      <div className="mt-8">
        <ContactButtons locale={locale} settings={settings} />
      </div>
    </main>
  );
}
