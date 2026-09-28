import type { Metadata } from 'next';
import { ContentPage } from '@/components/ContentPage';
import { getPage } from '@/lib/content/pages';
import { getSettings } from '@/lib/content/settings';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { metaDescription } from '@/lib/content/plain-text';
import { withAlternates } from '@/lib/seo-meta';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const page = getPage(locale, 'about');
  return withAlternates(locale, '/about', { title: page?.title, description: metaDescription(page?.body ?? '') });
}

export default async function AboutPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const certs = getSettings(locale)
    .certifications.split('\n')
    .map((c) => c.trim())
    .filter(Boolean);
  return (
    <ContentPage
      locale={locale}
      pageKey="about"
      extra={
        certs.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-3 text-2xl font-bold">{t('about.certifications')}</h2>
            <ul className="flex flex-wrap gap-2">
              {certs.map((c) => (
                <li key={c} className="rounded-full border border-caramel-dark px-4 py-1.5 text-sm font-semibold text-caramel-dark">
                  {c}
                </li>
              ))}
            </ul>
          </section>
        )
      }
    />
  );
}
