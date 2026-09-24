'use client';

import { btnCls } from '@/components/admin/styles';

export default function PanelError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Đã có lỗi xảy ra</h1>
      <p>
        Thao tác chưa được lưu. Hãy thử lại. Nếu lỗi lặp lại khi tải ảnh, hãy kiểm tra dung lượng: mỗi ảnh tối đa 10 MB và mỗi lần tải lên tối đa 40 MB
        tổng cộng.
      </p>
      <button type="button" onClick={reset} className={btnCls}>
        Thử lại
      </button>
    </div>
  );
}
