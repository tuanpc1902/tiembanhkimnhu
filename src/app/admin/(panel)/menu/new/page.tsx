import { requireAdmin } from '@/lib/auth/guard';
import { flattenCategoryTree, listCategoryTree } from '@/lib/content/categories';
import { MenuForm } from '../MenuForm';

export default async function NewMenuItemPage() {
  await requireAdmin();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Thêm món</h1>
      <MenuForm categories={flattenCategoryTree(listCategoryTree('vi', { includeInactive: true }))} />
    </div>
  );
}
