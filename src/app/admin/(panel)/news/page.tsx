import Link from 'next/link';
import { Pagination } from '@/components/Pagination';
import { SavedNotice } from '@/components/admin/SavedNotice';
import { btnCls } from '@/components/admin/styles';
import { requireAdmin } from '@/lib/auth/guard';
import { countPosts, listPosts } from '@/lib/content/posts';
import { postState } from '@/lib/content/post-state';
import { pageCount, pageParam } from '@/lib/pagination';
import { formatDate } from '@/lib/site';

const PER_PAGE = 30;
const STATE_LABEL = { draft: 'Bản nháp', scheduled: 'Hẹn giờ', published: 'Đã đăng' } as const;
const STATE_STYLE = { draft: 'bg-butter', scheduled: 'bg-blue-100 text-blue-900', published: 'bg-green-100 text-green-900' } as const;
const dateTime = (ms: number) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(ms);

type Props = { searchParams: Promise<{ saved?: string; page?: string | string[] }> };

export default async function AdminNewsPage({ searchParams }: Props) {
  await requireAdmin();
  const { saved, page } = await searchParams;
  const total = countPosts();
  const pages = pageCount(total, PER_PAGE);
  const current = pageParam(page, pages);
  const posts = listPosts('vi', { limit: PER_PAGE, offset: (current - 1) * PER_PAGE });
  const labels = { prev: '← Trước', next: 'Sau →', page: 'Phân trang' };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Tin tức <span className="text-base font-normal text-cocoa/60">({total} bài)</span></h1>
        <Link href="/admin/news/new" className={btnCls}>+ Viết bài</Link>
      </div>
      <SavedNotice saved={saved} />
      {posts.length === 0 ? (
        <p>Chưa có bài viết nào.</p>
      ) : (
        <ul className="space-y-2">
          {posts.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-cocoa/10 bg-white p-3">
              <Link href={`/admin/news/${p.id}`} className="font-semibold hover:underline">{p.title}</Link>
              <span className={`rounded-full px-2 py-0.5 text-xs ${STATE_STYLE[postState(p)]}`}>{STATE_LABEL[postState(p)]}</span>
              {p.publishedAt && (
                <span className="ml-auto text-xs text-cocoa/60">
                  {postState(p) === 'scheduled' ? `Hiện lúc ${dateTime(p.publishedAt)}` : formatDate(p.publishedAt, 'vi')}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pagination current={current} pages={pages} hrefFor={(n) => (n === 1 ? '/admin/news' : `/admin/news?page=${n}`)} labels={labels} />
    </div>
  );
}
