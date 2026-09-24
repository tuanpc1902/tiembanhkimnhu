'use client';

/* eslint-disable @next/next/no-img-element */
import { useActionState } from 'react';
import { Check, Field, Select } from '@/components/admin/fields';
import { cardCls } from '@/components/admin/styles';
import { FormMessage, LocaleTabs, SubmitButton } from '@/components/admin/ui';
import { saveMenuItemAction } from './actions';

export type MenuFormItem = {
  id: number;
  categoryId: number;
  price: number;
  image: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  text: { vi: { name: string; description: string }; en: { name: string; description: string } };
};

export function MenuForm({ categories, item }: { categories: Array<{ id: number; label: string }>; item?: MenuFormItem }) {
  const [state, action] = useActionState(saveMenuItemAction, undefined);
  return (
    <form action={action} className={`${cardCls} max-w-2xl space-y-5`}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <Select label="Danh mục" name="categoryId" defaultValue={item?.categoryId ?? ''} options={[{ value: '', label: '— Chọn danh mục —' }, ...categories.map((c) => ({ value: c.id, label: c.label }))]} />
      <Field label="Giá (VND)" name="price" defaultValue={item?.price ?? ''} hint='Nhập 0 để hiển thị "Liên hệ" thay cho giá.' />
      <div>
        <Field label="Ảnh" name="image" type="file" hint="JPG, PNG, WebP hoặc GIF, tối đa 10 MB." />
        {item?.image && (
          <div className="mt-2 flex items-center gap-3">
            <img src={`/uploads/${item.image}`} alt="" className="h-16 w-16 rounded-lg object-cover" />
            <Check label="Xoá ảnh hiện tại" name="removeImage" />
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-6">
        <Check label="Đang bán" name="isAvailable" defaultChecked={item?.isAvailable ?? true} />
        <Check label="Món nổi bật (hiện ở trang chủ)" name="isFeatured" defaultChecked={item?.isFeatured ?? false} />
      </div>
      <LocaleTabs
        vi={
          <>
            <Field label="Tên món" name="name_vi" defaultValue={item?.text.vi.name} />
            <Field label="Mô tả" name="description_vi" defaultValue={item?.text.vi.description} textarea />
          </>
        }
        en={
          <>
            <Field label="Tên món (English)" name="name_en" defaultValue={item?.text.en.name} hint="Để trống sẽ dùng tiếng Việt." />
            <Field label="Mô tả (English)" name="description_en" defaultValue={item?.text.en.description} textarea />
          </>
        }
      />
      <FormMessage state={state} />
      <SubmitButton>Lưu</SubmitButton>
    </form>
  );
}
