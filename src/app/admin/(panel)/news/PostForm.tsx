'use client';

/* eslint-disable @next/next/no-img-element */
import { Check, Field, Select } from '@/components/admin/fields';
import { MarkdownEditor } from '@/components/admin/MarkdownEditor';
import { cardCls } from '@/components/admin/styles';
import { AdminForm, FormMessage, LocaleTabs, SubmitButton } from '@/components/admin/ui';
import { savePostAction } from './actions';

export type PostFormModel = {
  id: number;
  coverImage: string | null;
  status: 'draft' | 'published';
  /** Value for the datetime-local field (Vietnam time), empty when the post has no date yet. */
  publishedAt?: string;
  text: { vi: { title: string; excerpt: string; body: string }; en: { title: string; excerpt: string; body: string } };
};

export function PostForm({ post }: { post?: PostFormModel }) {
  return (
    <AdminForm action={savePostAction} className={`${cardCls} max-w-3xl space-y-5`}>
      {post && <input type="hidden" name="id" value={post.id} />}
      <Select label="Trạng thái" name="status" defaultValue={post?.status ?? 'draft'} options={[{ value: 'draft', label: 'Bản nháp (chưa hiển thị)' }, { value: 'published', label: 'Đã đăng' }]} />
      <Field
        label="Ngày giờ đăng (giờ Việt Nam)"
        name="publishedAt"
        type="datetime-local"
        defaultValue={post?.publishedAt ?? ''}
        hint="Chỉ áp dụng khi chọn Đã đăng. Để trống: đăng ngay khi lưu. Chọn thời điểm trong tương lai để hẹn giờ; bài sẽ tự hiện đúng lúc đó."
      />
      <div>
        <Field label="Ảnh bìa" name="image" type="file" hint="JPG, PNG, WebP hoặc GIF, tối đa 10 MB." />
        {post?.coverImage && (
          <div className="mt-2 flex items-center gap-3">
            <img src={`/uploads/${post.coverImage}`} alt="" loading="lazy" decoding="async" className="h-16 w-24 rounded-lg object-cover" />
            <Check label="Xoá ảnh bìa hiện tại" name="removeImage" />
          </div>
        )}
      </div>
      <LocaleTabs
        vi={
          <>
            <Field label="Tiêu đề" name="title_vi" defaultValue={post?.text.vi.title} />
            <Field label="Tóm tắt" name="excerpt_vi" defaultValue={post?.text.vi.excerpt} textarea rows={3} />
            <MarkdownEditor name="body_vi" label="Nội dung" defaultValue={post?.text.vi.body} />
          </>
        }
        en={
          <>
            <Field label="Tiêu đề (English)" name="title_en" defaultValue={post?.text.en.title} hint="Để trống sẽ dùng tiếng Việt." />
            <Field label="Tóm tắt (English)" name="excerpt_en" defaultValue={post?.text.en.excerpt} textarea rows={3} />
            <MarkdownEditor name="body_en" label="Nội dung (English)" defaultValue={post?.text.en.body} />
          </>
        }
      />
      <FormMessage />
      <SubmitButton>Lưu</SubmitButton>
    </AdminForm>
  );
}
