'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { guarded, type ActionState } from '@/lib/admin/action-helpers';
import { optionalInt, str } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { deleteCustomer } from '@/lib/customer/accounts';
import { setCustomerPasswordByAdmin } from '@/lib/customer/admin';
import { ValidationError } from '@/lib/content/translations';

/** The owner sets a new password for a shopper who forgot theirs, then tells them by phone. */
export async function setCustomerPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const id = optionalInt(fd, 'id');
    if (id === null) throw new ValidationError('Không tìm thấy tài khoản.');
    try {
      await setCustomerPasswordByAdmin(id, str(fd, 'password'));
    } catch (e) {
      // the shared rule speaks to shoppers (code "password"); the owner needs the plain reason
      if (e instanceof ValidationError && e.code === 'password') throw new ValidationError('Mật khẩu mới cần từ 8 ký tự (tối đa 72 byte).');
      throw e;
    }
    return { ok: true, message: 'Đã đặt mật khẩu mới. Hãy báo cho khách qua điện thoại; các thiết bị của khách đã bị đăng xuất.' };
  });
}

export async function deleteCustomerAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = optionalInt(fd, 'id');
  if (id !== null) deleteCustomer(id);
  revalidatePath('/admin/customers');
  redirect('/admin/customers?saved=deleted');
}
