'use client';

/* eslint-disable @next/next/no-img-element */
import { inputCls } from '@/components/admin/styles';
import { AdminForm, FormMessage, SubmitButton } from '@/components/admin/ui';
import type { NeedsEnglish } from '@/lib/content/menu';
import { saveMenuEnglishAction } from './actions';

export function EnglishRow({ item }: { item: NeedsEnglish }) {
  return (
    <AdminForm action={saveMenuEnglishAction} className="grid gap-3 rounded-xl border border-cocoa/10 bg-surface p-4 md:grid-cols-[1fr_1.4fr_auto] md:items-start">
      <input type="hidden" name="id" value={item.id} />
      <div className="flex gap-3">
        {item.image ? <img src={`/uploads/${item.image}`} alt="" loading="lazy" decoding="async" className="h-14 w-14 shrink-0 rounded-lg object-cover" /> : <div className="h-14 w-14 shrink-0 rounded-lg bg-butter" />}
        <div className="min-w-0">
          <p className="font-semibold">{item.name}</p>
          {item.description && <p className="line-clamp-2 text-xs text-cocoa/75">{item.description}</p>}
        </div>
      </div>
      <div className="space-y-2">
        <input name="name_en" placeholder="English name" aria-label={`Tên tiếng Anh: ${item.name}`} className={inputCls} />
        <textarea name="description_en" defaultValue={item.enDescription} rows={2} placeholder="English description (optional)" aria-label={`Mô tả tiếng Anh: ${item.name}`} className={inputCls} />
      </div>
      <div className="space-y-2">
        <SubmitButton>Lưu</SubmitButton>
        <FormMessage />
      </div>
    </AdminForm>
  );
}
