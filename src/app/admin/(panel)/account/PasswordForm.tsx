'use client';

import { Field } from '@/components/admin/fields';
import { cardCls } from '@/components/admin/styles';
import { AdminForm, FormMessage, SubmitButton } from '@/components/admin/ui';
import { changePasswordAction } from './actions';

export function PasswordForm() {
  return (
    <AdminForm action={changePasswordAction} className={`${cardCls} max-w-md space-y-4`}>
      <h2 className="text-xl font-bold">Đổi mật khẩu</h2>
      <Field label="Mật khẩu hiện tại" name="current" type="password" autoComplete="current-password" />
      <Field label="Mật khẩu mới" name="next" type="password" hint="Ít nhất 10 ký tự." autoComplete="new-password" />
      <Field label="Nhập lại mật khẩu mới" name="confirm" type="password" autoComplete="new-password" />
      <FormMessage />
      <SubmitButton>Đổi mật khẩu</SubmitButton>
    </AdminForm>
  );
}
