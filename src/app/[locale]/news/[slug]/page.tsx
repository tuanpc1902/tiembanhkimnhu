import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SmartImage } from '@/components/SmartImage';
import { getPostBySlug } from '@/lib/content/posts';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { renderMarkdown } from '@/lib/markdown';
import { formatDate, localePath } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = await resolveLocale(Promise.resolve({ locale: raw }));
  const post = getPostBySlug(locale, slug);
  return post ? { title: post.title, description: post.excerpt || undefined } : {};
}

export default async function PostPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const locale = await resolveLocale(Promise.resolve({ locale: raw }));
  const post = getPostBySlug(locale, slug);
  if (!post) notFound();
  const t = makeT(locale);
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Link href={localePath(locale, '/news')} className="text-sm text-caramel-dark underline">
        {t('news.back')}
      </Link>
      <h1 className="mt-4 text-4xl font-bold">{post.title}</h1>
      <p className="mt-2 text-sm text-cocoa/60">{post.publishedAt ? formatDate(post.publishedAt, locale) : ''}</p>
      {post.coverImage && <SmartImage src={imageUrl(post.coverImage)} alt={post.title} className="mt-6 aspect-[16/9] w-full rounded-2xl" />}
      <div className="prose-content mt-8" dangerouslySetInnerHTML={{ __html: renderMarkdown(post.body) }} />
    </main>
  );
}
