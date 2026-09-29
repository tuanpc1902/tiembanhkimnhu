import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth/guard';
import { telHref } from '@/lib/content/settings';
import { getOrderWithItems } from '@/lib/orders';
import { formatDateTime, formatPrice } from '@/lib/site';
import { PrintButton } from '../PrintButton';
import { StaffNoteForm } from '../StaffNoteForm';
import { StatusForm } from '../StatusForm';

const LABEL = { new: 'Mới', confirmed: 'Đã xác nhận', done: 'Hoàn tất', cancelled: 'Đã huỷ' } as const;
const FULFILMENT = { pickup: 'Nhận tại tiệm', delivery: 'Giao tận nơi' } as const;

type Props = { params: Promise<{ id: string }> };

/** One order in full, laid out to be printed and handed to whoever bakes or delivers it. */
export default async function AdminOrderPage({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const order = /^\d+$/.test(id) ? getOrderWithItems(Number(id)) : undefined;
  if (!order) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Link href="/admin/orders" className="text-sm text-caramel-dark underline">
          ← Tất cả đơn
        </Link>
        <span className="ml-auto" />
        <PrintButton label="In đơn" />
      </div>

      <article className="space-y-4 rounded-2xl border border-cocoa/10 bg-surface p-6 print:border-0 print:p-0">
        <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="text-3xl font-bold">Đơn {order.code}</h1>
          <span className="rounded-full bg-butter px-3 py-0.5 text-sm font-semibold">{LABEL[order.status]}</span>
          <span className="ml-auto text-sm text-cocoa/75">Đặt lúc {formatDateTime(order.createdAt, 'vi')}</span>
        </header>

        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="font-semibold">Khách</dt>
          <dd>{order.name}</dd>
          <dt className="font-semibold">Điện thoại</dt>
          <dd>
            <a href={telHref(order.phone)} className="text-caramel-dark underline print:no-underline">
              {order.phone}
            </a>
          </dd>
          <dt className="font-semibold">Cách nhận</dt>
          <dd>{FULFILMENT[order.fulfilment]}</dd>
          {order.address && (
            <>
              <dt className="font-semibold">Địa chỉ</dt>
              <dd className="break-words">{order.address}</dd>
            </>
          )}
          <dt className="font-semibold">Cần bánh lúc</dt>
          <dd className="text-base font-bold">{order.neededAt === null ? 'Khách chưa nói' : formatDateTime(order.neededAt, 'vi')}</dd>
          {order.note && (
            <>
              <dt className="font-semibold">Ghi chú của khách</dt>
              <dd className="whitespace-pre-wrap break-words">{order.note}</dd>
            </>
          )}
          {order.staffNote && (
            <>
              <dt className="font-semibold">Ghi chú của tiệm</dt>
              <dd className="whitespace-pre-wrap break-words">{order.staffNote}</dd>
            </>
          )}
        </dl>

        <table className="w-full text-sm">
          <caption className="sr-only">Các món trong đơn</caption>
          <thead>
            <tr className="border-b border-cocoa/20 text-left">
              <th scope="col" className="py-2 pr-3">Món</th>
              <th scope="col" className="w-16 py-2 text-right">SL</th>
              <th scope="col" className="w-32 py-2 text-right">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((i) => (
              <tr key={i.id} className="border-b border-cocoa/10">
                <td className="py-2 pr-3 break-words">{i.name}</td>
                <td className="py-2 text-right">{i.qty}</td>
                <td className="py-2 text-right">{i.price > 0 ? formatPrice(i.price * i.qty, 'vi') : 'Liên hệ'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {order.total > 0 && (
          <p className="text-right text-lg font-bold">
            Tạm tính: {formatPrice(order.total, 'vi')}
            {order.hasUnpriced && <span className="text-sm font-normal"> + món liên hệ báo giá</span>}
          </p>
        )}
      </article>

      <div className="space-y-4 print:hidden">
        <StatusForm id={order.id} status={order.status} />
        <StaffNoteForm id={order.id} note={order.staffNote} />
      </div>
    </div>
  );
}
