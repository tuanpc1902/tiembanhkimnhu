import Link from 'next/link';
import type { Locale } from '@/lib/i18n/locales';
import { listPages } from '@/lib/content/pages';
import { splitLines } from '@/lib/content/text-lines';
import { telHref, type Settings } from '@/lib/content/settings';
import { makeT } from '@/lib/i18n/ui-strings';
import { localePath, pageHref, SHOP_NAME } from '@/lib/site';

const linkCls = 'underline-offset-2 hover:underline';

export function SiteFooter({ locale, settings }: { locale: Locale; settings: Settings }) {
  const t = makeT(locale);
  const pages = listPages(locale);
  // The three main pages are already in the header; the footer lists the rest.
  const info = pages.filter((p) => p.group === 'info');
  const policy = pages.filter((p) => p.group === 'policy');
  const company = splitLines(settings.companyInfo);
  const social: Array<[string, string]> = [
    [settings.facebook, t('footer.fanpageShop')],
    [settings.facebookBao, t('footer.fanpageBao')],
    [settings.zalo, t('common.zalo')],
    [settings.tiktok, t('common.tiktok')],
  ];
  const external = (href: string, label: string) => (
    <a key={label} className={linkCls} href={href} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
  const pageList = (items: typeof pages) => (
    <ul className="space-y-1.5">
      {items.map((p) => (
        <li key={p.key}>
          <Link className={linkCls} href={pageHref(locale, p.key)}>
            {p.title}
          </Link>
        </li>
      ))}
    </ul>
  );
  const heading = 'mb-3 font-serif text-base font-bold';

  return (
    <footer className="mt-16 border-t border-cocoa/10 bg-butter/50">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2">
          <p className="font-serif text-xl font-bold">{SHOP_NAME}</p>
          {settings.tagline && <p>{settings.tagline}</p>}
          {company.length > 0 && (
            <div className="space-y-1 pt-2 text-xs text-cocoa/80" aria-label={t('footer.company')}>
              {company.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          )}
        </div>
        <div className="space-y-1.5">
          <p className={heading}>{t('footer.contact')}</p>
          {settings.address && <p>{settings.address}</p>}
          {settings.phone && (
            <p>
              <a className={linkCls} href={telHref(settings.phone)}>
                {settings.phone}
              </a>
            </p>
          )}
          {settings.email && (
            <p>
              <a className={linkCls} href={`mailto:${settings.email}`}>
                {settings.email}
              </a>
            </p>
          )}
          {settings.mapLink && (
            <p>
              <a className={`${linkCls} font-semibold text-caramel-dark`} href={settings.mapLink} target="_blank" rel="noopener noreferrer">
                {t('footer.directions')}
              </a>
            </p>
          )}
          <p className="pt-2">
            <Link className={`${linkCls} font-semibold`} href={localePath(locale, '/track')}>
              {t('checkout.track')}
            </Link>
          </p>
          <div className="flex flex-col gap-1.5 pt-2">{social.filter(([href]) => href).map(([href, label]) => external(href, label))}</div>
        </div>
        {info.length > 0 && (
          <div>
            <p className={heading}>{t('footer.services')}</p>
            {pageList(info)}
          </div>
        )}
        {policy.length > 0 && (
          <div>
            <p className={heading}>{t('footer.policies')}</p>
            {pageList(policy)}
          </div>
        )}
      </div>
      <p className="border-t border-cocoa/10 py-4 text-center text-xs">
        © {new Date().getFullYear()} {SHOP_NAME}. {t('footer.rights')}
      </p>
    </footer>
  );
}
