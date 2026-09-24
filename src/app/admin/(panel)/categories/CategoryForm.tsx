'use client';

import { useActionState } from 'react';
import { Check, Field, Select } from '@/components/admin/fields';
import { cardCls } from '@/components/admin/styles';
import { FormMessage, LocaleTabs, SubmitButton } from '@/components/admin/ui';
import { saveCategoryAction } from './actions';

export type CategoryFormModel = {
  id: number;
  parentId: number | null;
  isSeasonal: boolean;
  isActive: boolean;
  name: { vi: { name: string }; en: { name: string } };
};

export function CategoryForm({ category, parents }: { category?: CategoryFormModel; parents: Array<{ id: number; label: string }> }) {
  const [state, action] = useActionState(saveCategoryAction, undefined);
  return (
    <form action={action} key={category?.id ?? 'new'} className={`${cardCls} space-y-4`}>
      <h2 className="text-xl font-bold">{category ? 'Sửa danh mục' : 'Thêm danh mục'}</h2>
      {category && <input type="hidden" name="id" value={category.id} />}
      <LocaleTabs
        vi={<Field label="Tên danh mục" name="name_vi" defaultValue={category?.name.vi.name} />}
        en={<Field label="Tên danh mục (English)" name="name_en" defaultValue={category?.name.en.name} hint="Để trống sẽ dùng tiếng Việt." />}
      />
      <Select label="Danh mục cha" name="parentId" defaultValue={category?.parentId ?? ''} options={[{ value: '', label: '— Không có (cấp cao nhất) —' }, ...parents.map((p) => ({ value: p.id, label: p.label }))]} />
      <Check label="Danh mục theo mùa (ví dụ Trung Thu)" name="isSeasonal" defaultChecked={category?.isSeasonal ?? false} />
      <Check label="Đang hiển thị" name="isActive" defaultChecked={category?.isActive ?? true} />
      <FormMessage state={state} />
      <SubmitButton>Lưu</SubmitButton>
    </form>
  );
}
