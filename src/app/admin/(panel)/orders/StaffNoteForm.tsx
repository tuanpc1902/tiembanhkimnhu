'use client';

import { AdminForm, FormMessage, SubmitButton } from '@/components/admin/ui';
import { inputCls } from '@/components/admin/styles';
import { saveStaffNoteAction } from './actions';

/** The shop's private note on an order. Customers never see it. */
export function StaffNoteForm({ id, note }: { id: number; note: string }) {
  return (
    <AdminForm action={saveStaffNoteAction} className="flex flex-wrap items-start gap-2 print:hidden">
      <input type="hidden" name="id" value={id} />
      <label className="min-w-0 flex-1 basis-64 text-xs font-semibold text-cocoa/75">
        Ghi chú nội bộ (khách không thấy)
        <input name="staffNote" defaultValue={note} maxLength={1000} className={inputCls} />
      </label>
      <div className="flex items-center gap-2 pt-5">
        <SubmitButton>Lưu ghi chú</SubmitButton>
        <FormMessage />
      </div>
    </AdminForm>
  );
}
