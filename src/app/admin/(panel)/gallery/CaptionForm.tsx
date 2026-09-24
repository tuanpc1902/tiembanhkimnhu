'use client';

import { useActionState } from 'react';
import { btnGhostCls, inputCls } from '@/components/admin/styles';
import { FormMessage } from '@/components/admin/ui';
import { saveCaptionAction } from './actions';

export function CaptionForm({ id, vi, en }: { id: number; vi: string; en: string }) {
  const [state, action] = useActionState(saveCaptionAction, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <input name="caption_vi" defaultValue={vi} placeholder="Chú thích (tiếng Việt)" aria-label="Chú thích tiếng Việt" className={inputCls} />
      <input name="caption_en" defaultValue={en} placeholder="Caption (English)" aria-label="Caption English" className={inputCls} />
      <div className="flex items-center gap-3">
        <button className={btnGhostCls}>Lưu chú thích</button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
