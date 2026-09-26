'use client';

import { AdminForm, FormMessage, SubmitButton } from '@/components/admin/ui';
import { inputCls } from '@/components/admin/styles';
import { setCustomerPasswordAction } from './actions';

/** Sets a new password for one shopper (the owner tells them by phone). */
export function CustomerPasswordForm({ id, label }: { id: number; label: string }) {
  return (
    <AdminForm action={setCustomerPasswordAction} className="flex flex-wrap items-start gap-2">
      <input type="hidden" name="id" value={id} />
      <label className="min-w-0 flex-1 basis-56 text-xs font-semibold text-cocoa/75">
        Đặt mật khẩu mới cho {label}
        <input name="password" type="text" autoComplete="off" minLength={8} maxLength={72} required placeholder="Ít nhất 8 ký tự" className={inputCls} />
      </label>
      <div className="flex flex-wrap items-center gap-2 pt-5">
        <SubmitButton>Đặt mật khẩu</SubmitButton>
        <FormMessage />
      </div>
    </AdminForm>
  );
}
