import { requireAdmin } from '@/lib/auth/guard';
import { PostForm } from '../PostForm';

export default async function NewPostPage() {
  await requireAdmin();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Viết bài mới</h1>
      <PostForm />
    </div>
  );
}
