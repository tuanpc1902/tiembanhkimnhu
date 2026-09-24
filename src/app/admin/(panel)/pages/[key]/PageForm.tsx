'use client';

import { Field } from '@/components/admin/fields';
import { MarkdownEditor } from '@/components/admin/MarkdownEditor';
import { cardCls } from '@/components/admin/styles';
import { AdminForm, FormMessage, LocaleTabs, SubmitButton } from '@/components/admin/ui';
import { savePageAction } from './actions';

type Text = { vi: { title: string; body: string }; en: { title: string; body: string } };

export function PageForm({ pageKey, text }: { pageKey: string; text: Text }) {
  return (
    <AdminForm action={savePageAction} className={`${cardCls} max-w-3xl space-y-5`}>
      <input type="hidden" name="key" value={pageKey} />
      <LocaleTabs
        vi={
          <>
            <Field label="Tiêu đề" name="title_vi" defaultValue={text.vi.title} />
            <MarkdownEditor name="body_vi" label="Nội dung" defaultValue={text.vi.body} />
          </>
        }
        en={
          <>
            <Field label="Tiêu đề (English)" name="title_en" defaultValue={text.en.title} hint="Để trống sẽ dùng tiếng Việt." />
            <MarkdownEditor name="body_en" label="Nội dung (English)" defaultValue={text.en.body} />
          </>
        }
      />
      <FormMessage />
      <SubmitButton>Lưu</SubmitButton>
    </AdminForm>
  );
}
