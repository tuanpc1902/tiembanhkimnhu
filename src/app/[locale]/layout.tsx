import type { Metadata } from 'next';
import { Be_Vietnam_Pro, Playfair_Display } from 'next/font/google';
import { getSettings } from '@/lib/content/settings';
import { getConfig } from '@/lib/config';
import { resolveLocale } from '@/lib/i18n/route';
import { SHOP_NAME } from '@/lib/site';
import { FloatingContact } from '@/components/FloatingContact';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { SiteFooter } from '@/components/SiteFooter';
import { SocialLinks } from '@/components/SocialLinks';
import { SiteHeader } from '@/components/SiteHeader';
import { TopBar } from '@/components/TopBar';
import { telHref } from '@/lib/content/settings';
import { makeT } from '@/lib/i18n/ui-strings';
import '../globals.css';

export const dynamic = 'force-dynamic';

const serif = Playfair_Display({ subsets: ['latin', 'vietnamese'], variable: '--font-serif-loaded' });
const sans = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600', '700'], variable: '--font-sans-loaded' });

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const settings = getSettings(locale);
  // Tagline plus the delivery note: a one-line tagline alone is too short to be a useful search snippet.
  const description = [settings.tagline, settings.deliveryNote].filter(Boolean).join('. ') || SHOP_NAME;
  return {
    metadataBase: new URL(getConfig().siteUrl),
    // The owner's own tab icon; without one the default favicon.ico applies.
    ...(settings.favicon ? { icons: { icon: [{ url: `/uploads/${settings.favicon}?w=320`, type: 'image/webp', sizes: 'any' }] } } : {}),
    title: { default: SHOP_NAME, template: `%s · ${SHOP_NAME}` },
    description,
    openGraph: {
      type: 'website',
      siteName: SHOP_NAME,
      locale: locale === 'vi' ? 'vi_VN' : 'en_US',
      title: SHOP_NAME,
      description,
      images: settings.heroImage ? [`/uploads/${settings.heroImage}`] : undefined,
    },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const locale = await resolveLocale(params);
  const settings = getSettings(locale);
  const t = makeT(locale);
  return (
    <html lang={locale} className={`${serif.variable} ${sans.variable}`}>
      <body className="min-h-screen antialiased">
        <TopBar
          text={settings.topBar}
          start={
            <SocialLinks
              settings={settings}
              labels={{ facebook: t('footer.fanpageShop'), facebookBao: t('footer.fanpageBao'), zalo: t('common.zalo'), tiktok: t('common.tiktok') }}
            />
          }
          end={<LanguageSwitcher locale={locale} label={t('lang.label')} />}
        />
        <SiteHeader locale={locale} />
        {children}
        <SiteFooter locale={locale} settings={settings} />
        <FloatingContact
          phoneHref={settings.phone ? telHref(settings.phone) : null}
          zalo={settings.zalo}
          facebook={settings.facebook}
          labels={{ call: t('float.call'), zalo: t('float.zalo'), facebook: t('float.facebook'), top: t('float.top') }}
        />
      </body>
    </html>
  );
}
