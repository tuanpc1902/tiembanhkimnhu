'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { optionalInt } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { deleteMessage, markMessageRead } from '@/lib/content/messages';

export async function toggleMessageReadAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = optionalInt(fd, 'id');
  if (id !== null) markMessageRead(id, fd.get('read') === '1');
  revalidatePath('/admin', 'layout');
}

export async function deleteMessageAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = optionalInt(fd, 'id');
  if (id !== null) deleteMessage(id);
  revalidatePath('/admin', 'layout');
  redirect('/admin/messages?saved=deleted');
}
