import Link from 'next/link';
import { Pagination } from '@/components/Pagination';
import { requireAdmin } from '@/lib/auth/guard';
import { ORDER_STATUSES, type OrderStatus } from '@/db/schema';
import { countOrders, countUpcomingOrders, listOrders } from '@/lib/orders';
import { telHref } from '@/lib/content/settings';
import { pageCount, pageParam } from '@/lib/pagination';
import { firstString } from '@/lib/request-input';
import { formatDateTime, formatPrice } from '@/lib/site';
import { StatusForm } from './StatusForm';

const PER_PAGE = 20;
const LABEL: Record<OrderStatus, string> = { new: 'Mới', confirmed: 'Đã xác nhận', done: 'Hoàn tất', cancelled: 'Đã huỷ' };
const STYLE: Record<OrderStatus, string> = { new: 'bg-caramel-dark text-white', confirmed: 'bg-blue-100 text-blue-900', done: 'bg-green-100 text-green-900', cancelled: 'bg-cocoa/10 text-cocoa/75' };

const FULFILMENT = { pickup: 'Nhận tại tiệm', delivery: 'Giao tận nơi' } as const;

type Props = { searchParams: Promise<{ status?: string | string[]; view?: string | string[]; customer?: string | string[]; page?: string | string[] }> };

export default async function AdminOrdersPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const raw = firstString(sp.status);
  const upcoming = firstString(sp.view) === 'baking'; // the baking list: open orders, soonest first
  const status = upcoming ? undefined : ORDER_STATUSES.find((s) => s === raw);
  const customerRaw = firstString(sp.customer) ?? '';
  const customerId = /^\d{1,9}$/.test(customerRaw) ? Number(customerRaw) : undefined; // orders of one shopper, from the customers page
  const total = upcoming ? countUpcomingOrders() : countOrders(status, customerId);
  const pages = pageCount(total, PER_PAGE);
  const current = pageParam(sp.page, pages);
  const orders = listOrders({ status, upcoming, customerId, limit: PER_PAGE, offset: (current - 1) * PER_PAGE });
  const href = (n: number) => `/admin/orders?${new URLSearchParams({ ...(status ? { status } : {}), ...(upcoming ? { view: 'baking' } : {}), ...(customerId !== undefined ? { customer: String(customerId) } : {}), ...(n > 1 ? { page: String(n) } : {}) }).toString()}`.replace(/\?$/, '');

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-3xl font-bold">
        Đơn đặt hàng <span className="text-base font-normal text-cocoa/75">({total})</span>
      </h1>
      <p className="text-sm text-cocoa/75">Đơn khách gửi từ giỏ đặt hàng (có hoặc không đăng nhập). Hãy gọi khách theo số điện thoại để xác nhận giá và lịch nhận, rồi đổi trạng thái.</p>
      <nav aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
        {[undefined, ...ORDER_STATUSES].map((s) => (
          <Link
            key={s ?? 'all'}
            href={s ? `/admin/orders?status=${s}` : '/admin/orders'}
            aria-current={s === status ? 'page' : undefined}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium ${s === status ? 'border-cocoa bg-cocoa text-cream' : 'border-cocoa/20 hover:bg-butter'}`}
          >
            {s ? LABEL[s] : 'Tất cả'}
          </Link>
        ))}
        <Link
          href="/admin/orders?view=baking"
          aria-current={upcoming ? 'page' : undefined}
          className={`rounded-full border px-4 py-1.5 text-sm font-medium ${upcoming ? 'border-cocoa bg-cocoa text-cream' : 'border-caramel-dark/50 text-caramel-dark hover:bg-butter'}`}
        >
          Lịch làm bánh
        </Link>
        <a
          href={`/admin/orders/export?${new URLSearchParams({ ...(status ? { status } : {}), ...(upcoming ? { view: 'baking' } : {}) }).toString()}`}
          className="ml-auto rounded-full border border-cocoa/20 px-4 py-1.5 text-sm font-medium hover:bg-butter"
        >
          Tải CSV
        </a>
      </nav>

      {orders.length === 0 ? (
        <p>Chưa có đơn nào.</p>
      ) : (
        <ul className="space-y-4">
          {orders.map((o) => (
            <li key={o.id} className={`rounded-2xl border p-5 ${o.status === 'new' ? 'border-caramel-dark/50 bg-butter/40' : 'border-cocoa/10 bg-surface'}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="font-semibold">{o.code}</p>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLE[o.status]}`}>{LABEL[o.status]}</span>
                {o.customerId !== null && <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs text-green-900">Có tài khoản</span>}
                <span className="ml-auto text-xs text-cocoa/75">{formatDateTime(o.createdAt, 'vi')}</span>
              </div>
              <p className="mt-2 text-sm">
                <span className="font-semibold">{FULFILMENT[o.fulfilment]}</span>
                {' · '}
                {o.neededAt === null ? <span className="text-cocoa/75">chưa có ngày cần bánh</span> : <strong>Cần bánh lúc {formatDateTime(o.neededAt, 'vi')}</strong>}
              </p>
              <p className="mt-2 text-sm">
                <strong>{o.name}</strong> ·{' '}
                <a href={telHref(o.phone)} className="text-caramel-dark underline">
                  {o.phone}
                </a>
                {o.address && <span> · {o.address}</span>}
              </p>
              {o.note && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-cocoa/75">Ghi chú: {o.note}</p>}
              <ul className="mt-3 space-y-1 text-sm">
                {o.items.map((i) => (
                  <li key={i.id} className="flex justify-between gap-3">
                    <span className="min-w-0">
                      {i.qty} × {i.name}
                    </span>
                    <span className="shrink-0">{i.price > 0 ? formatPrice(i.price * i.qty, 'vi') : 'Liên hệ'}</span>
                  </li>
                ))}
              </ul>
              {o.total > 0 && (
                <p className="mt-2 font-semibold">
                  Tạm tính: {formatPrice(o.total, 'vi')}
                  {o.hasUnpriced && <span className="text-sm font-normal text-cocoa/75"> + món liên hệ báo giá</span>}
                </p>
              )}
              {o.staffNote && <p className="mt-2 whitespace-pre-wrap break-words text-sm"><span className="font-semibold">Ghi chú của tiệm:</span> {o.staffNote}</p>}
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <StatusForm id={o.id} status={o.status} />
                <Link href={`/admin/orders/${o.id}`} className="text-sm text-caramel-dark underline">
                  Chi tiết, ghi chú, in
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination current={current} pages={pages} hrefFor={href} labels={{ prev: '← Trước', next: 'Sau →', page: 'Phân trang' }} />
    </div>
  );
}
