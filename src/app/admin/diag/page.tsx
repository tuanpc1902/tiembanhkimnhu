import { notFound } from 'next/navigation';
import { Diag } from './Diag';

// Development aid: checks in the visitor's own browser whether the stylesheet loaded and each Tailwind utility took effect.
// Public (no data, no session) but only exists outside production.
export default function DiagPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6">
      <h1 className="text-2xl font-bold">Kiểm tra hiển thị (CSS)</h1>
      <p className="text-sm">
        Bấm nút bên dưới rồi gửi lại toàn bộ khung kết quả (chụp màn hình hoặc sao chép chữ). Trang này chạy ngay trong trình duyệt của bạn.
      </p>
      <Diag />
    </main>
  );
}
