'use server';

import { redirect } from 'next/navigation';
import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { bool, optionalInt, parseIds, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { deleteCategory, reorderCategories, saveCategory } from '@/lib/content/categories';
import { ValidationError } from '@/lib/content/translations';

export async function saveCategoryAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    saveCategory({
      id: optionalInt(fd, 'id') ?? undefined,
      parentId: optionalInt(fd, 'parentId'),
      isSeasonal: bool(fd, 'isSeasonal'),
      isActive: bool(fd, 'isActive'),
      name: translations(fd, ['name'] as const),
    });
    revalidateSite();
    redirect('/admin/categories?saved=1');
  });
}

export async function deleteCategoryAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = optionalInt(fd, 'id');
  if (id !== null) {
    try {
      deleteCategory(id);
    } catch (e) {
      if (e instanceof ValidationError) redirect(`/admin/categories?error=${e.code ?? 'invalid'}`);
      throw e;
    }
  }
  revalidateSite();
  redirect('/admin/categories?saved=deleted');
}

export async function reorderCategoriesAction(ids: number[]): Promise<void> {
  await requireAdmin();
  reorderCategories(parseIds(ids));
  revalidateSite();
}
