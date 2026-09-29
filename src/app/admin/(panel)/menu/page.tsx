/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { SavedNotice } from '@/components/admin/SavedNotice';
import { SortableList } from '@/components/admin/SortableList';
import { btnCls, btnGhostCls, inputCls } from '@/components/admin/styles';
import { firstString, intParam } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { flattenCategoryTree, listCategoryTree } from '@/lib/content/categories';
import { listMenuItemsAdmin } from '@/lib/content/menu';
import { formatPrice } from '@/lib/site';
import { BULK_FORM_ID, BulkToolbar } from './BulkToolbar';
import { reorderMenuAction } from './actions';

export default async function AdminMenuPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = firstString(sp.q); // query values may be repeated or malformed: never trust their shape
  const categoryId = intParam(sp.category);
  const items = listMenuItemsAdmin({ q, categoryId });
  const categories = flattenCategoryTree(listCategoryTree('vi', { includeInactive: true }));
  const canReorder = !q && categoryId === undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Món & thực đơn</h1>
        <Link href="/admin/menu/new" className={btnCls}>+ Thêm món</Link>
      </div>
      <SavedNotice saved={firstString(sp.saved)} />
      <form className="flex flex-wrap items-end gap-3" method="get">
        <input name="q" defaultValue={q ?? ''} placeholder="Tìm theo tên…" aria-label="Tìm món" className={`${inputCls} max-w-xs`} />
        <select name="category" defaultValue={categoryId === undefined ? '' : String(categoryId)} aria-label="Lọc danh mục" className={`${inputCls} max-w-xs`}>
          <option value="">Tất cả danh mục</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
        <button className={btnGhostCls}>Lọc</button>
      </form>
      {!canReorder && <p className="text-sm text-cocoa/75">Bỏ bộ lọc để kéo thả sắp xếp thứ tự.</p>}
      {/* Always mounted, even with zero items: a bulk delete that empties the filtered list must not unmount the
          very form holding its own "Đã xoá N món." confirmation right as it would show. */}
      <BulkToolbar categories={categories} />
      {items.length === 0 ? (
        <p>Chưa có món nào.</p>
      ) : (
        <SortableList
          key={items.map((i) => i.id).join(',')}
          disabled={!canReorder}
          onReorder={reorderMenuAction}
          items={items.map((i) => ({
            id: i.id,
            content: (
              <div className="flex items-center gap-3">
                <input type="checkbox" name="ids" value={i.id} form={BULK_FORM_ID} aria-label={`Chọn ${i.name}`} className="h-4 w-4 shrink-0" />
                {i.image ? <img src={`/uploads/${i.image}`} alt="" loading="lazy" decoding="async" className="h-12 w-12 rounded-lg object-cover" /> : <div className="h-12 w-12 rounded-lg bg-butter" />}
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/menu/${i.id}`} className="font-semibold hover:underline">{i.name}</Link>
                  <p className="truncate text-xs text-cocoa/75">{i.categoryName} · {formatPrice(i.price, 'vi') ?? 'Liên hệ'}</p>
                </div>
                {!i.isAvailable && <span className="rounded-full bg-cocoa px-2 py-0.5 text-xs text-cream">Tạm hết</span>}
                {i.isFeatured && <span className="rounded-full bg-butter px-2 py-0.5 text-xs">Nổi bật</span>}
              </div>
            ),
          }))}
        />
      )}
    </div>
  );
}
