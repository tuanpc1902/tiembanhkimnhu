import type { Metadata } from 'next';
import { Be_Vietnam_Pro, Playfair_Display } from 'next/font/google';
import { getSettings } from '@/lib/content/settings';
import { getConfig } from '@/lib/config';
import { resolveLocale } from '@/lib/i18n/route';
import { SHOP_NAME } from '@/lib/site';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import '../globals.css';

export const dynamic = 'force-dynamic';

const serif = Playfair_Display({ subsets: ['latin', 'vietnamese'], variable: '--font-serif-loaded' });
const sans = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600', '700'], variable: '--font-sans-loaded' });

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  return {
    metadataBase: new URL(getConfig().siteUrl),
    title: { default: SHOP_NAME, template: `%s · ${SHOP_NAME}` },
    description: getSettings(locale).tagline || SHOP_NAME,
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const locale = await resolveLocale(params);
  const settings = getSettings(locale);
  return (
    <html lang={locale} className={`${serif.variable} ${sans.variable}`}>
      <body className="min-h-screen antialiased">
        <SiteHeader locale={locale} />
        {children}
        <SiteFooter locale={locale} settings={settings} />
      </body>
    </html>
  );
}
