'use client';

import { useState } from 'react';

type Props = { url: string; facebookHref: string; labels: { share: string; facebook: string; copy: string; copied: string } };

const btn = 'rounded-full border border-cocoa/30 px-4 py-1.5 text-sm font-medium hover:bg-butter';

/** Facebook share link plus copy-link. The copy button only appears once the page is interactive. */
export function ShareButtons({ url, facebookHref, labels }: Props) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(labels.copy, url);
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">{labels.share}</span>
      <a href={facebookHref} target="_blank" rel="noopener noreferrer" className={btn}>
        {labels.facebook}
      </a>
      <button type="button" onClick={copy} className={btn}>
        {copied ? labels.copied : labels.copy}
      </button>
    </div>
  );
}
