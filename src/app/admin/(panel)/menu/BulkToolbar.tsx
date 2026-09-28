'use client';

import { useState } from 'react';
import { btnGhostCls, inputCls } from '@/components/admin/styles';
import { AdminForm, FormMessage, SubmitButton } from '@/components/admin/ui';
import { bulkMenuAction } from './actions';

export const BULK_FORM_ID = 'bulk-form';

/** Checkboxes in the list are linked to this form through their `form` attribute. */
export function BulkToolbar({ categories }: { categories: Array<{ id: number; label: string }> }) {
  const [op, setOp] = useState('move');
  function toggleAll() {
    const boxes = Array.from(document.querySelectorAll<HTMLInputElement>(`input[name="ids"][form="${BULK_FORM_ID}"]`));
    const allChecked = boxes.every((b) => b.checked);
    boxes.forEach((b) => (b.checked = !allChecked));
  }

  return (
    <AdminForm id={BULK_FORM_ID} action={bulkMenuAction} className="flex flex-wrap items-center gap-3 rounded-xl border border-cocoa/10 bg-butter/40 p-3">
      <button type="button" className={btnGhostCls} onClick={toggleAll}>
        Chọn / bỏ chọn tất cả
      </button>
      <select name="op" aria-label="Thao tác hàng loạt" value={op} onChange={(e) => setOp(e.target.value)} className={`${inputCls} !mt-0 max-w-64`}>
        <option value="move">Chuyển sang danh mục…</option>
        <option value="available">Đánh dấu đang bán</option>
        <option value="unavailable">Đánh dấu tạm hết</option>
        <option value="featured">Đặt là món nổi bật</option>
        <option value="unfeatured">Bỏ món nổi bật</option>
        <option value="delete">Xoá các món đã chọn</option>
      </select>
      <select name="categoryId" aria-label="Danh mục đích" defaultValue="" className={`${inputCls} !mt-0 max-w-64`}>
        <option value="">— Danh mục đích (khi chuyển danh mục) —</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </select>
      <SubmitButton
        onClick={(e) => {
          if (op !== 'delete') return;
          const n = document.querySelectorAll(`input[name="ids"][form="${BULK_FORM_ID}"]:checked`).length;
          if (n > 0 && !window.confirm(`Xoá ${n} món đã chọn? Hành động không thể hoàn tác.`)) e.preventDefault();
        }}
      >
        Áp dụng cho món đã chọn
      </SubmitButton>
      <FormMessage />
    </AdminForm>
  );
}
