import { revalidatePath } from 'next/cache';
import { ValidationError } from '@/lib/content/translations';
import { UploadError } from '@/lib/uploads/validate';

export type ActionState = { ok?: boolean; error?: string; message?: string } | undefined;

export async function guarded(fn: () => Promise<ActionState | void>): Promise<ActionState> {
  try {
    return (await fn()) ?? { ok: true, message: 'Đã lưu.' };
  } catch (e) {
    if (e instanceof ValidationError || e instanceof UploadError) return { error: e.message };
    throw e; // includes NEXT_REDIRECT
  }
}

export function revalidateSite(): void {
  revalidatePath('/', 'layout');
}
