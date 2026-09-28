import Link from 'next/link';
import { cardCls } from '@/components/admin/styles';
import { requireAdmin } from '@/lib/auth/guard';
import { getDashboard } from '@/lib/content/dashboard';

function Stat({ label, value, href, warn = false }: { label: string; value: number; href?: string; warn?: boolean }) {
  const body = (
    <div className={`${cardCls} h-full ${warn && value > 0 ? 'border-berry/40 bg-berry/5' : ''}`}>
      <p className="text-3xl font-bold">{value}</p>
      <p className="mt-1 text-sm text-cocoa/75">{label}</p>
    </div>
  );
  return href ? (
    <Link href={href} className="block hover:opacity-90">
      {body}
    </Link>
  ) : (
    body
  );
}

function TodoList({ title, items, emptyText, more }: { title: string; items: Array<{ id: number; name: string }>; emptyText: string; more: number }) {
  return (
    <section className={cardCls}>
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-green-800">✓ {emptyText}</p>
      ) : (
        <>
          <ul className="space-y-1 text-sm">
            {items.map((i) => (
              <li key={i.id}>
                <Link href={`/admin/menu/${i.id}`} className="text-caramel-dark underline">
                  {i.name}
                </Link>
              </li>
            ))}
          </ul>
          {more > 0 && <p className="mt-2 text-xs text-cocoa/75">… và {more} món khác</p>}
        </>
      )}
    </section>
  );
}

export default async function AdminHome() {
  await requireAdmin();
  const d = getDashboard();
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Tổng quan</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Món trong thực đơn" value={d.menu.total} href="/admin/menu" />
        <Stat label="Món đang tạm hết" value={d.menu.unavailable} href="/admin/menu" />
        <Stat label="Món nổi bật (hiện ở trang chủ)" value={d.menu.featured} href="/admin/menu" />
        <Stat label="Danh mục" value={d.categories} href="/admin/categories" />
        <Stat label="Món chưa có ảnh" value={d.menu.withoutPhoto} warn />
        <Stat label="Món chưa có tên tiếng Anh" value={d.menu.withoutEnglish} href="/admin/translate" warn />
        <Stat label="Đơn đặt hàng mới" value={d.newOrders} href="/admin/orders" warn />
        <Stat label="Tin nhắn liên hệ chưa đọc" value={d.unreadMessages} href="/admin/messages" warn />
        <Stat label="Bài đã đăng" value={d.posts.published} href="/admin/news" />
        <Stat label="Bài nháp" value={d.posts.drafts} href="/admin/news" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <TodoList
          title="Cần thêm tên tiếng Anh"
          items={d.itemsWithoutEnglish}
          emptyText="Món nào cũng đã có tên tiếng Anh."
          more={d.menu.withoutEnglish - d.itemsWithoutEnglish.length}
        />
        <TodoList
          title="Cần thêm ảnh"
          items={d.itemsWithoutPhoto}
          emptyText="Món nào cũng đã có ảnh."
          more={d.menu.withoutPhoto - d.itemsWithoutPhoto.length}
        />
      </div>

      <p className="text-sm text-cocoa/75">
        Ảnh trong thư viện: {d.galleryImages}.{' '}
        <Link href="/admin/gallery" className="text-caramel-dark underline">
          Quản lý thư viện ảnh
        </Link>
      </p>
    </div>
  );
}
