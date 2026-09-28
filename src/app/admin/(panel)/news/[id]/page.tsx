import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ConfirmButton } from '@/components/admin/ui';
import { requireAdmin } from '@/lib/auth/guard';
import { getPostForEdit } from '@/lib/content/posts';
import { toDatetimeLocal } from '@/lib/datetime';
import { PostForm } from '../PostForm';
import { deletePostAction } from '../actions';

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const post = getPostForEdit(Number((await params).id));
  if (!post) notFound();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-3xl font-bold">Sửa bài viết</h1>
        <Link href={`/admin/news/${post.id}/preview`} target="_blank" className="text-sm text-caramel-dark underline">
          Xem trước ↗
        </Link>
      </div>
      <PostForm post={{ ...post, publishedAt: post.publishedAt ? toDatetimeLocal(post.publishedAt) : '' }} />
      <form action={deletePostAction} className="max-w-3xl">
        <input type="hidden" name="id" value={post.id} />
        <ConfirmButton message="Xoá bài viết này? Hành động không thể hoàn tác.">Xoá bài viết</ConfirmButton>
      </form>
    </div>
  );
}
