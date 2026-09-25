'use client';

import { AdminForm, FormMessage, SubmitButton } from '@/components/admin/ui';
import { inputCls } from '@/components/admin/styles';
import { setOrderStatusAction } from './actions';

const LABELS = { new: 'Mới', confirmed: 'Đã xác nhận', done: 'Hoàn tất', cancelled: 'Đã huỷ' } as const;

/** Changes one order's status. */
export function StatusForm({ id, status }: { id: number; status: keyof typeof LABELS }) {
  return (
    <AdminForm action={setOrderStatusAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <select name="status" defaultValue={status} aria-label="Trạng thái đơn" className={`${inputCls} !mt-0 w-auto`}>
        {Object.entries(LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <SubmitButton>Cập nhật</SubmitButton>
      <FormMessage />
    </AdminForm>
  );
}
