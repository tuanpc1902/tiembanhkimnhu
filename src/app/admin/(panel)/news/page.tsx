import Link from 'next/link';
import { SavedNotice } from '@/components/admin/SavedNotice';
import { btnCls } from '@/components/admin/styles';
import { requireAdmin } from '@/lib/auth/guard';
import { listPosts } from '@/lib/content/posts';
import { formatDate } from '@/lib/site';

export default async function AdminNewsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const { saved } = await searchParams;
  const posts = listPosts('vi', {});
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Tin tức</h1>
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
              <span className={`rounded-full px-2 py-0.5 text-xs ${p.status === 'published' ? 'bg-green-100 text-green-900' : 'bg-butter'}`}>
                {p.status === 'published' ? 'Đã đăng' : 'Bản nháp'}
              </span>
              {p.publishedAt && <span className="ml-auto text-xs text-cocoa/60">{formatDate(p.publishedAt, 'vi')}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
