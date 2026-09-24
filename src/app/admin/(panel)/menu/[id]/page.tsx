import { notFound } from 'next/navigation';
import { ConfirmButton } from '@/components/admin/ui';
import { requireAdmin } from '@/lib/auth/guard';
import { flattenCategoryTree, listCategoryTree } from '@/lib/content/categories';
import { getMenuItemForEdit } from '@/lib/content/menu';
import { MenuForm } from '../MenuForm';
import { deleteMenuItemAction } from '../actions';

export default async function EditMenuItemPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const item = getMenuItemForEdit(Number(id));
  if (!item) notFound();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Sửa món</h1>
      <MenuForm categories={flattenCategoryTree(listCategoryTree('vi', { includeInactive: true }))} item={item} />
      <form action={deleteMenuItemAction} className="max-w-2xl">
        <input type="hidden" name="id" value={item.id} />
        <ConfirmButton message="Xoá món này? Hành động không thể hoàn tác.">Xoá món</ConfirmButton>
      </form>
    </div>
  );
}
