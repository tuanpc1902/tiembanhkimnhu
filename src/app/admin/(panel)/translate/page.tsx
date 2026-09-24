import { requireAdmin } from '@/lib/auth/guard';
import { listMenuNeedingEnglish } from '@/lib/content/menu';
import { EnglishRow } from './EnglishRow';

const PAGE_SIZE = 25;

export default async function TranslatePage() {
  await requireAdmin();
  const all = listMenuNeedingEnglish();
  const shown = all.slice(0, PAGE_SIZE);
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Dịch món sang tiếng Anh</h1>
      <p className="text-sm text-cocoa/80">
        Những món chưa có tên tiếng Anh. Điền tên (và mô tả nếu muốn) rồi bấm Lưu; món sẽ biến khỏi danh sách này. Để trống thì trang tiếng Anh vẫn hiện bản
        tiếng Việt.
      </p>
      {all.length === 0 ? (
        <p className="rounded-lg bg-green-100 px-3 py-2 text-sm text-green-900">✓ Món nào cũng đã có tên tiếng Anh.</p>
      ) : (
        <>
          <p className="text-sm font-semibold">Còn {all.length} món cần dịch.</p>
          <div className="space-y-3">
            {shown.map((item) => (
              <EnglishRow key={item.id} item={item} />
            ))}
          </div>
          {all.length > shown.length && (
            <p className="text-sm text-cocoa/60">Đang hiện {shown.length} món đầu tiên. Dịch xong sẽ hiện tiếp các món còn lại.</p>
          )}
        </>
      )}
    </div>
  );
}
