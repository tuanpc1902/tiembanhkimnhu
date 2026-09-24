import { requireAdmin } from '@/lib/auth/guard';
import { listStringRows } from '@/lib/i18n/ui-strings';
import { TranslationsTable } from './TranslationsTable';

export default async function TranslationsPage() {
  await requireAdmin();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Bản dịch giao diện</h1>
      <p className="text-sm text-cocoa/80">
        Chỉnh chữ hiển thị trên website (nút, tiêu đề, nhãn). Để trống ô sẽ dùng nội dung mặc định. Nội dung món, tin tức và trang được sửa ở mục riêng.
      </p>
      <TranslationsTable rows={listStringRows()} />
    </div>
  );
}
