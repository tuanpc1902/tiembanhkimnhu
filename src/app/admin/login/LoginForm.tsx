'use client';

import { Field } from '@/components/admin/fields';
import { AdminForm, FormMessage, SubmitButton } from '@/components/admin/ui';
import { loginAction } from './actions';

export function LoginForm() {
  return (
    <AdminForm action={loginAction} className="space-y-4">
      <Field label="Email" name="email" type="email" />
      <Field label="Mật khẩu" name="password" type="password" />
      <FormMessage />
      <SubmitButton className="w-full">Đăng nhập</SubmitButton>
    </AdminForm>
  );
}
