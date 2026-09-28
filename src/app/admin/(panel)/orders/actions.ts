'use server';

import { revalidatePath } from 'next/cache';
import { guarded, type ActionState } from '@/lib/admin/action-helpers';
import { optionalInt, str } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { ORDER_STATUSES, type OrderStatus } from '@/db/schema';
import { ValidationError } from '@/lib/content/translations';
import { setOrderStatus, setStaffNote } from '@/lib/orders';

export async function setOrderStatusAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const id = optionalInt(fd, 'id');
    const status = str(fd, 'status');
    if (id === null || !(ORDER_STATUSES as readonly string[]).includes(status)) throw new ValidationError('Trạng thái không hợp lệ.');
    setOrderStatus(id, status as OrderStatus);
    revalidatePath('/admin', 'layout');
    return { ok: true, message: 'Đã cập nhật.' };
  });
}

export async function saveStaffNoteAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const id = optionalInt(fd, 'id');
    if (id === null) throw new ValidationError('Không tìm thấy đơn.');
    setStaffNote(id, str(fd, 'staffNote'));
    revalidatePath('/admin/orders');
    return { ok: true, message: 'Đã lưu ghi chú.' };
  });
}
