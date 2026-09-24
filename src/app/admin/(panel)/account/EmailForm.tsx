'use client';

import { Field } from '@/components/admin/fields';
import { cardCls } from '@/components/admin/styles';
import { AdminForm, FormMessage, SubmitButton } from '@/components/admin/ui';
import { changeEmailAction } from './actions';

export function EmailForm({ currentEmail }: { currentEmail: string }) {
  return (
    <AdminForm action={changeEmailAction} className={`${cardCls} max-w-md space-y-4`}>
      <h2 className="text-xl font-bold">Đổi email đăng nhập</h2>
      <Field label="Email mới" name="email" type="email" defaultValue={currentEmail} autoComplete="email" />
      <Field label="Mật khẩu hiện tại" name="current" type="password" hint="Cần nhập để xác nhận đổi email." autoComplete="current-password" />
      <FormMessage />
      <SubmitButton>Đổi email</SubmitButton>
    </AdminForm>
  );
}
