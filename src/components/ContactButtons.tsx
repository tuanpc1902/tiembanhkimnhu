import { telHref, type Settings } from '@/lib/content/settings';
import type { Locale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';

export function ContactButtons({ locale, settings }: { locale: Locale; settings: Settings }) {
  const t = makeT(locale);
  const items: Array<{ href: string; label: string; primary?: boolean }> = [];
  if (settings.phone) items.push({ href: telHref(settings.phone), label: `${t('common.callNow')} ${settings.phone}`, primary: true });
  if (settings.zalo) items.push({ href: settings.zalo, label: t('common.zalo') });
  if (settings.facebook) items.push({ href: settings.facebook, label: t('common.facebook') });
  if (settings.tiktok) items.push({ href: settings.tiktok, label: t('common.tiktok') });
  if (settings.email) items.push({ href: `mailto:${settings.email}`, label: t('common.email') });
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-3">
      {items.map((i) => (
        <a
          key={i.label}
          href={i.href}
          {...(i.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          className={`rounded-full px-5 py-2.5 text-sm font-semibold ${i.primary ? 'bg-caramel-dark text-white hover:bg-cocoa' : 'border border-cocoa/30 hover:bg-butter'}`}
        >
          {i.label}
        </a>
      ))}
    </div>
  );
}
