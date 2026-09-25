'use client';

import { useActionState } from 'react';
import { cardCls, inputCls, labelCls } from '@/components/admin/styles';
import { FormMessage, SubmitButton } from '@/components/admin/ui';
import { uploadGalleryAction } from './actions';

export function GalleryUploader() {
  const [state, action] = useActionState(uploadGalleryAction, undefined);
  return (
    <form action={action} className={`${cardCls} space-y-3`}>
      <label htmlFor="files" className={labelCls}>Thêm ảnh</label>
      <input id="files" name="files" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" className={inputCls} />
      <p className="text-xs text-cocoa/75">Có thể chọn nhiều ảnh. Mỗi ảnh tối đa 10 MB và mỗi lần tải lên tối đa 40 MB tổng cộng; nếu có một tệp không hợp lệ hoặc bị hỏng thì không ảnh nào được thêm.</p>
      <FormMessage state={state} />
      <SubmitButton>Tải lên</SubmitButton>
    </form>
  );
}
