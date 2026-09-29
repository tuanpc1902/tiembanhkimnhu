import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth/guard';
import { postState } from '@/lib/content/post-state';
import { getPostForEdit } from '@/lib/content/posts';
import { firstString } from '@/lib/admin/form';
import { renderMarkdown } from '@/lib/markdown';
import { formatDate } from '@/lib/site';

const STATE_TEXT = {
  draft: 'Bản nháp: khách chưa nhìn thấy bài này.',
  scheduled: 'Đã hẹn giờ: bài sẽ hiện với khách khi đến thời điểm đăng.',
  published: 'Bài đã đăng: khách đang nhìn thấy bài này.',
} as const;

/** What the post will look like to visitors, for any status. Only the admin can open it. */
export default async function PostPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const post = /^\d{1,9}$/.test(id) ? getPostForEdit(Number(id)) : undefined;
  if (!post) notFound();
  const lang = firstString((await searchParams).lang) === 'en' ? 'en' : 'vi';
  // Same rule as the public site: an empty English field falls back to Vietnamese.
  const pick = (f: 'title' | 'body') => post.text[lang][f].trim() || post.text.vi[f];
  const state = postState(post);
  return (
    <div className="max-w-3xl space-y-4">
      <div className="rounded-xl border border-caramel-dark/40 bg-butter/60 px-4 py-3 text-sm">
        <p className="font-semibold">Xem trước · {STATE_TEXT[state]}</p>
        <p className="mt-1 space-x-3">
          <Link href={`/admin/news/${post.id}`} className="text-caramel-dark underline">
            ← Quay lại chỉnh sửa
          </Link>
          <Link href={`/admin/news/${post.id}/preview?lang=vi`} className={lang === 'vi' ? 'font-bold' : 'underline'}>
            Tiếng Việt
          </Link>
          <Link href={`/admin/news/${post.id}/preview?lang=en`} className={lang === 'en' ? 'font-bold' : 'underline'}>
            English
          </Link>
        </p>
      </div>
      <article className="rounded-2xl bg-cream p-6 md:p-10">
        <h1 className="text-4xl font-bold">{pick('title')}</h1>
        {post.publishedAt && <p className="mt-2 text-sm text-cocoa/75">{formatDate(post.publishedAt, lang)}</p>}
        {post.coverImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/uploads/${post.coverImage}`} alt="" loading="lazy" decoding="async" className="mt-6 aspect-[16/9] w-full rounded-2xl object-cover" />
        )}
        <div className="prose-content mt-8" dangerouslySetInnerHTML={{ __html: renderMarkdown(pick('body')) }} />
      </article>
    </div>
  );
}
