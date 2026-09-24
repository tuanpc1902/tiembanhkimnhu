import type { Locale } from '@/lib/i18n/locales';
import { telHref, type Settings } from '@/lib/content/settings';
import { makeT } from '@/lib/i18n/ui-strings';
import { SHOP_NAME } from '@/lib/site';

const SOCIAL = [
  ['zalo', 'common.zalo'],
  ['facebook', 'common.facebook'],
  ['tiktok', 'common.tiktok'],
] as const;

export function SiteFooter({ locale, settings }: { locale: Locale; settings: Settings }) {
  const t = makeT(locale);
  return (
    <footer className="mt-16 border-t border-cocoa/10 bg-butter/50">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 md:grid-cols-3">
        <div>
          <p className="font-serif text-xl font-bold">{SHOP_NAME}</p>
          {settings.tagline && <p className="mt-2 text-sm">{settings.tagline}</p>}
        </div>
        <div className="space-y-1 text-sm">
          {settings.address && <p>{settings.address}</p>}
          {settings.phone && (
            <p>
              <a className="underline" href={telHref(settings.phone)}>
                {settings.phone}
              </a>
            </p>
          )}
          {settings.email && (
            <p>
              <a className="underline" href={`mailto:${settings.email}`}>
                {settings.email}
              </a>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          {SOCIAL.map(([key, label]) =>
            settings[key] ? (
              <a key={key} className="underline" href={settings[key]} target="_blank" rel="noopener noreferrer">
                {t(label)}
              </a>
            ) : null,
          )}
        </div>
      </div>
      <p className="border-t border-cocoa/10 py-4 text-center text-xs">
        © {new Date().getFullYear()} {SHOP_NAME}. {t('footer.rights')}
      </p>
    </footer>
  );
}
