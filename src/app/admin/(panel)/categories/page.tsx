import Link from 'next/link';
import { SavedNotice } from '@/components/admin/SavedNotice';
import { SortableList } from '@/components/admin/SortableList';
import { ConfirmButton } from '@/components/admin/ui';
import { firstString, intParam } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { getCategoryForEdit, listCategoryTree, type LocalizedCategory } from '@/lib/content/categories';
import { CategoryForm } from './CategoryForm';
import { deleteCategoryAction, reorderCategoriesAction } from './actions';

const ERRORS: Record<string, string> = {
  'category-has-items': 'Danh mục đang có món. Hãy chuyển hoặc xoá các món trước.',
  'category-has-children': 'Danh mục đang có danh mục con.',
  invalid: 'Không thể thực hiện thao tác này.',
};

function Row({ c }: { c: LocalizedCategory }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-semibold">{c.name}</span>
      {c.isSeasonal && <span className="rounded-full bg-berry px-2 py-0.5 text-xs text-white">Theo mùa</span>}
      {!c.isActive && <span className="rounded-full bg-cocoa px-2 py-0.5 text-xs text-cream">Đang ẩn</span>}
      <span className="ml-auto flex items-center gap-2">
        <Link href={`/admin/categories?edit=${c.id}`} className="text-sm text-caramel-dark underline">Sửa</Link>
        <form action={deleteCategoryAction}>
          <input type="hidden" name="id" value={c.id} />
          <ConfirmButton message={`Xoá danh mục "${c.name}"?`}>Xoá</ConfirmButton>
        </form>
      </span>
    </div>
  );
}

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const errorCode = firstString(sp.error);
  // codes only, looked up in our own table: never echo text taken from the URL
  const errorText = errorCode && Object.hasOwn(ERRORS, errorCode) ? ERRORS[errorCode] : null;
  const tree = listCategoryTree('vi', { includeInactive: true });
  const editId = intParam(sp.edit);
  const editing = editId === undefined ? undefined : getCategoryForEdit(editId);
  const parents = tree.filter((c) => c.id !== editing?.id).map((c) => ({ id: c.id, label: c.name }));

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Danh mục</h1>
      <SavedNotice saved={firstString(sp.saved)} />
      {errorText && <p role="alert" className="rounded-lg bg-berry/10 px-3 py-2 text-sm text-berry">{errorText}</p>}
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <SortableList
          key={tree.map((c) => c.id).join(',')}
          onReorder={reorderCategoriesAction}
          alignHandle="top" // parent rows are tall (they contain their children): keep the handle next to the title
          items={tree.map((c) => ({
            id: c.id,
            content: (
              <div className="space-y-2">
                <Row c={c} />
                {c.children.length > 0 && (
                  <div className="ml-4">
                    <SortableList
                      key={c.children.map((x) => x.id).join(',')}
                      onReorder={reorderCategoriesAction}
                      items={c.children.map((x) => ({ id: x.id, content: <Row c={x} /> }))}
                    />
                  </div>
                )}
              </div>
            ),
          }))}
        />
        <div>
          <CategoryForm category={editing} parents={parents} />
          {editing && <Link href="/admin/categories" className="mt-3 inline-block text-sm underline">Huỷ, thêm danh mục mới</Link>}
        </div>
      </div>
    </div>
  );
}
