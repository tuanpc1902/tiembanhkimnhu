import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { SmartImage } from '@/components/SmartImage';
import { ShareButtons } from '@/components/ShareButtons';
import { getConfig } from '@/lib/config';
import { getPostBySlug, listPosts } from '@/lib/content/posts';
import { LEGACY_POST_SLUGS } from '@/lib/legacy-urls';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { renderMarkdown } from '@/lib/markdown';
import { withAlternates } from '@/lib/seo-meta';
import { absoluteUrl, facebookShareUrl } from '@/lib/share';
import { formatDate, localePath } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = await resolveLocale(Promise.resolve({ locale: raw }));
  const post = getPostBySlug(locale, slug);
  if (!post) return {};
  const image = post.coverImage ? imageUrl(post.coverImage) : null;
  return withAlternates(locale, '/news/' + slug, {
    title: post.title,
    description: post.excerpt || undefined,
    openGraph: { type: 'article', title: post.title, description: post.excerpt || undefined, images: image ? [image] : undefined },
  });
}

export default async function PostPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const locale = await resolveLocale(Promise.resolve({ locale: raw }));
  const post = getPostBySlug(locale, slug);
  if (!post) {
    // An old blog address whose post was not imported still lands on the news list instead of a 404.
    if (LEGACY_POST_SLUGS.has(slug)) redirect(localePath(locale, '/news'));
    notFound();
  }
  const t = makeT(locale);
  const url = absoluteUrl(getConfig().siteUrl, localePath(locale, '/news/' + post.slug));
  const related = listPosts(locale, { publishedOnly: true, limit: 4 }).filter((r) => r.id !== post.id).slice(0, 3);
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Link href={localePath(locale, '/news')} className="text-sm text-caramel-dark underline">
        {t('news.back')}
      </Link>
      <h1 className="mt-4 text-4xl font-bold">{post.title}</h1>
      <p className="mt-2 text-sm text-cocoa/75">{post.publishedAt ? formatDate(post.publishedAt, locale) : ''}</p>
      {post.coverImage && <SmartImage src={imageUrl(post.coverImage)} alt={post.title} sizes="cover" priority className="mt-6 aspect-[16/9] w-full rounded-2xl" />}
      <div className="prose-content mt-8" dangerouslySetInnerHTML={{ __html: renderMarkdown(post.body) }} />
      <div className="mt-10 border-t border-cocoa/10 pt-6">
        <ShareButtons
          url={url}
          facebookHref={facebookShareUrl(url)}
          labels={{ share: t('share.label'), facebook: t('share.facebook'), copy: t('share.copy'), copied: t('share.copied') }}
        />
      </div>
      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-bold">{t('news.related')}</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {related.map((r) => (
              <Link key={r.id} href={localePath(locale, '/news/' + r.slug)} className="overflow-hidden rounded-2xl border border-cocoa/10 bg-surface shadow-sm">
                <SmartImage src={imageUrl(r.coverImage)} alt={r.title} sizes="post" className="aspect-[16/9] w-full" />
                <p className="p-3 font-serif text-base font-semibold">{r.title}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
