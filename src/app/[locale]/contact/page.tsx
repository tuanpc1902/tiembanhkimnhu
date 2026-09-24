import type { Metadata } from 'next';
import { ContactButtons } from '@/components/ContactButtons';
import { ContactForm } from '@/components/ContactForm';
import { MapEmbed } from '@/components/MapEmbed';
import { getSettings } from '@/lib/content/settings';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { withAlternates } from '@/lib/seo-meta';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await resolveLocale(params);
  return withAlternates(locale, '/contact', { title: makeT(locale)('contact.title') });
}

export default async function ContactPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const s = getSettings(locale);
  const rows: Array<[string, string]> = [
    [t('contact.address'), s.address],
    [t('contact.phone'), s.phone],
    [t('contact.email'), s.email],
    [t('contact.hours'), s.openingHours],
    [t('contact.delivery'), s.deliveryNote],
  ];
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="mb-8 text-4xl font-bold">{t('contact.title')}</h1>
      <dl className="space-y-5">
        {rows
          .filter(([, v]) => v)
          .map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm font-semibold uppercase tracking-wide text-caramel-dark">{label}</dt>
              <dd className="mt-1 whitespace-pre-line">{value}</dd>
            </div>
          ))}
      </dl>
      {s.mapLink && (
        <p className="mt-6">
          <a href={s.mapLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-caramel-dark underline">
            {t('contact.map')}
          </a>
        </p>
      )}
      <div className="mt-8">
        <MapEmbed address={s.address} title={t('contact.mapTitle')} />
      </div>
      <div className="mt-10">
        <ContactForm
          locale={locale}
          labels={{
            title: t('contact.form.title'),
            name: t('contact.form.name'),
            phone: t('contact.form.phone'),
            email: t('contact.form.email'),
            reach: t('contact.form.reach'),
            message: t('contact.form.message'),
            send: t('contact.form.send'),
            sending: t('contact.form.sending'),
          }}
        />
      </div>
      <div className="mt-8">
        <ContactButtons locale={locale} settings={s} />
      </div>
    </main>
  );
}
