import type { Settings } from '@/lib/content/settings';

type Network = 'facebook' | 'zalo' | 'tiktok';

/** Round brand badges drawn as inline SVG (no external images, crisp at any size). Decorative: the link carries the name. */
function Badge({ network }: { network: Network }) {
  const common = { 'aria-hidden': true, focusable: false, viewBox: '0 0 32 32', width: 28, height: 28, className: 'block' } as const;
  if (network === 'facebook') {
    return (
      <svg {...common}>
        <circle cx="16" cy="16" r="16" fill="#1877f2" />
        {/* the "f" of the Facebook logo, scaled into the badge */}
        <path
          transform="translate(8.2 6.6) scale(0.68)"
          fill="#fff"
          d="M14 25v-9h3.6l.6-4H14V9.6C14 8.4 14.5 7.6 16.2 7.6H18.4V4.1C18 4 16.8 3.9 15.5 3.9 12.6 3.9 10.5 5.7 10.5 9.1V12H7v4h3.5v9H14Z"
        />
      </svg>
    );
  }
  if (network === 'zalo') {
    return (
      <svg {...common}>
        <circle cx="16" cy="16" r="16" fill="#0068ff" />
        {/* speech bubble with a bold Z */}
        <path d="M9 10.5A2.5 2.5 0 0 1 11.5 8h9a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 20.5 19H15l-4 3.6V19h-.5A1.5 1.5 0 0 1 9 17.5v-7Z" fill="#fff" />
        <path d="M12.2 11.4h7.2l-7 5.2h7.2" fill="none" stroke="#0068ff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="16" cy="16" r="16" fill="#fff" />
      {/* TikTok note: black body with the cyan/red offset shadows of the logo */}
      <g transform="translate(8.4 7.4) scale(0.66)" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.2">
        <path d="M14 3v12.4a4.4 4.4 0 1 1-4.4-4.4" stroke="#25f4ee" transform="translate(-1.1 -0.9)" />
        <path d="M14 3v12.4a4.4 4.4 0 1 1-4.4-4.4" stroke="#fe2c55" transform="translate(1.1 0.9)" />
        <path d="M14 3v12.4a4.4 4.4 0 1 1-4.4-4.4" stroke="#000" />
        <path d="M14 3c.4 3 2.4 5.2 5.6 5.5" stroke="#000" />
      </g>
    </svg>
  );
}

/** Facebook, Zalo and TikTok as logo links (only the ones the owner has filled in). */
export function SocialLinks({ settings, labels }: { settings: Pick<Settings, Network>; labels: Record<Network, string> }) {
  const items = (['facebook', 'zalo', 'tiktok'] as const).filter((n) => settings[n]);
  if (items.length === 0) return null;
  return (
    <ul className="flex items-center gap-2">
      {items.map((n) => (
        <li key={n}>
          <a
            href={settings[n]}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={labels[n]}
            title={labels[n]}
            className="block rounded-full ring-1 ring-white/25 transition hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
          >
            <Badge network={n} />
          </a>
        </li>
      ))}
    </ul>
  );
}
