import Link from 'next/link';
import { AdminMobileNav } from '@/components/admin/AdminMobileNav';
import { ThemeToggle } from '@/components/ThemeToggle';
import { logoutAction } from '../login/actions';
import { requireAdmin } from '@/lib/auth/guard';
import { countUnreadMessages } from '@/lib/content/messages';
import { countNewOrders } from '@/lib/orders';

const NAV = [
  ['/admin', 'Tổng quan'],
  ['/admin/menu', 'Món & thực đơn'],
  ['/admin/categories', 'Danh mục'],
  ['/admin/gallery', 'Thư viện ảnh'],
  ['/admin/news', 'Tin tức'],
  ['/admin/orders', 'Đơn đặt hàng'],
  ['/admin/customers', 'Khách hàng'],
  ['/admin/messages', 'Tin nhắn liên hệ'],
  ['/admin/pages', 'Trang nội dung'],
  ['/admin/settings', 'Thông tin tiệm'],
  ['/admin/translate', 'Dịch món sang tiếng Anh'],
  ['/admin/translations', 'Bản dịch giao diện'],
  ['/admin/account', 'Tài khoản'],
] as const;

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const badge: Record<string, number> = { '/admin/messages': countUnreadMessages(), '/admin/orders': countNewOrders() };
  const links = (
    <>
      {NAV.map(([href, label]) => (
        <Link key={href} href={href} className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-butter">
          {label}
          {(badge[href] ?? 0) > 0 && (
            <span className="ml-2 rounded-full bg-caramel-dark px-2 py-0.5 text-xs font-bold text-white">{badge[href]}</span>
          )}
        </Link>
      ))}
      <Link href="/vi" target="_blank" className="rounded-lg px-3 py-2 text-sm text-caramel-dark underline">
        Xem website ↗
      </Link>
    </>
  );
  return (
    <div className="min-h-screen md:flex">
      <aside className="print:hidden border-b border-cocoa/10 bg-butter/50 p-4 md:w-64 md:shrink-0 md:border-b-0 md:border-r">
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-serif text-lg font-bold">Quản trị</p>
            <p className="truncate text-xs text-cocoa/75">{admin.email}</p>
          </div>
          <ThemeToggle
            labels={{ switchToLight: 'Chuyển sang giao diện sáng', switchToDark: 'Chuyển sang giao diện tối' }}
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-cocoa/20 text-sm hover:bg-butter"
          />
        </div>
        <nav className="hidden flex-col gap-1 md:flex">{links}</nav>
        <AdminMobileNav>{links}</AdminMobileNav>
        <form action={logoutAction} className="mt-4">
          <button className="rounded-lg border border-cocoa/30 px-3 py-2 text-sm hover:bg-butter">Đăng xuất</button>
        </form>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
