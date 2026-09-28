'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { guarded, type ActionState } from '@/lib/admin/action-helpers';
import { requireAdmin } from '@/lib/auth/guard';
import { changeEmail, changePassword } from '@/lib/auth/account';
import { SESSION_COOKIE, revokeSessions } from '@/lib/auth/session';
import { ValidationError } from '@/lib/content/translations';

export async function changePasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  return guarded(async () => {
    const current = String(fd.get('current') ?? '');
    const next = String(fd.get('next') ?? '');
    const confirm = String(fd.get('confirm') ?? '');
    if (next !== confirm) throw new ValidationError('Mật khẩu nhập lại không khớp.');
    const keepToken = (await cookies()).get(SESSION_COOKIE)?.value;
    await changePassword({ userId: admin.userId, current, next, keepToken });
    return { ok: true, message: 'Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.' };
  });
}

export async function changeEmailAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  return guarded(async () => {
    const email = String(fd.get('email') ?? '').trim().toLowerCase();
    await changeEmail({ userId: admin.userId, current: String(fd.get('current') ?? ''), email });
    revalidatePath('/admin', 'layout'); // the sidebar shows the address
    return { ok: true, message: `Đã đổi email đăng nhập thành ${email}.` };
  });
}

export async function logoutAllAction(): Promise<void> {
  const admin = await requireAdmin();
  revokeSessions(admin.userId);
  (await cookies()).delete(SESSION_COOKIE);
  redirect('/admin/login');
}
