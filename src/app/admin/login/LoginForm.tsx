'use client';

import { useActionState } from 'react';
import { Field } from '@/components/admin/fields';
import { FormMessage, SubmitButton } from '@/components/admin/ui';
import { loginAction } from './actions';

export function LoginForm() {
  const [state, action] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="Email" name="email" type="email" />
      <Field label="Mật khẩu" name="password" type="password" />
      <FormMessage state={state} />
      <SubmitButton className="w-full">Đăng nhập</SubmitButton>
    </form>
  );
}
