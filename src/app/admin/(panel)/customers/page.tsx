import Link from 'next/link';
import { Pagination } from '@/components/Pagination';
import { SavedNotice } from '@/components/admin/SavedNotice';
import { ConfirmButton } from '@/components/admin/ui';
import { inputCls } from '@/components/admin/styles';
import { requireAdmin } from '@/lib/auth/guard';
import { telHref } from '@/lib/content/settings';
import { countCustomers, listCustomersAdmin } from '@/lib/customer/admin';
import { pageCount, pageParam } from '@/lib/pagination';
import { firstString } from '@/lib/request-input';
import { formatDate } from '@/lib/site';
import { CustomerPasswordForm } from './PasswordForm';
import { deleteCustomerAction } from './actions';

const PER_PAGE = 20;

type Props = { searchParams: Promise<{ q?: string | string[]; saved?: string; page?: string | string[] }> };

export default async function AdminCustomersPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const q = (firstString(sp.q) ?? '').trim().slice(0, 100);
  const total = countCustomers(q);
  const pages = pageCount(total, PER_PAGE);
  const current = pageParam(sp.page, pages);
  const rows = listCustomersAdmin({ q, limit: PER_PAGE, offset: (current - 1) * PER_PAGE });
  const href = (n: number) => `/admin/customers?${new URLSearchParams({ ...(q ? { q } : {}), ...(n > 1 ? { page: String(n) } : {}) }).toString()}`.replace(/\?$/, '');

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-3xl font-bold">
        Khách hàng <span className="text-base font-normal text-cocoa/75">({total})</span>
      </h1>
      <p className="text-sm text-cocoa/75">
        Những người đã tạo tài khoản trên website. Khách quên mật khẩu thì bạn đặt mật khẩu mới ở đây rồi báo cho họ qua điện thoại. Khách đặt bánh không cần tài khoản sẽ không có trong danh sách này, hãy xem ở mục Đơn đặt hàng.
      </p>
      <SavedNotice saved={sp.saved} />
      <form role="search" className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 basis-56 text-sm font-semibold">
          Tìm theo tên, email hoặc số điện thoại
          <input name="q" defaultValue={q} maxLength={100} className={inputCls} />
        </label>
        <button className="rounded-full bg-cocoa px-5 py-2 text-sm font-semibold text-cream hover:bg-caramel-dark">Tìm</button>
        {q && (
          <Link href="/admin/customers" className="px-3 py-2 text-sm underline">
            Xoá bộ lọc
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <p>{q ? 'Không có khách nào khớp.' : 'Chưa có khách nào đăng ký.'}</p>
      ) : (
        <ul className="space-y-4">
          {rows.map((c) => (
            <li key={c.id} className="rounded-2xl border border-cocoa/10 bg-surface p-5">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="font-semibold">{c.name}</p>
                <span className="text-sm text-cocoa/75">Tham gia {formatDate(c.createdAt, 'vi')}</span>
                <Link href={`/admin/orders?customer=${c.id}`} className="ml-auto text-sm text-caramel-dark underline">
                  {c.orderCount} đơn
                </Link>
              </div>
              <p className="mt-1 flex flex-wrap gap-x-4 text-sm">
                <a className="break-all text-caramel-dark underline" href={`mailto:${c.email}`}>
                  {c.email}
                </a>
                {c.phone && (
                  <a className="text-caramel-dark underline" href={telHref(c.phone)}>
                    {c.phone}
                  </a>
                )}
              </p>
              {c.address && <p className="mt-1 break-words text-sm text-cocoa/75">{c.address}</p>}
              <div className="mt-4 flex flex-wrap items-start gap-4">
                <div className="min-w-0 flex-1 basis-80">
                  <CustomerPasswordForm id={c.id} label={c.name} />
                </div>
                <form action={deleteCustomerAction} className="pt-5">
                  <input type="hidden" name="id" value={c.id} />
                  <ConfirmButton message={`Xoá tài khoản của ${c.name}? Các đơn đã đặt vẫn được giữ lại, không còn gắn với tài khoản.`}>Xoá tài khoản</ConfirmButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination current={current} pages={pages} hrefFor={href} labels={{ prev: '← Trước', next: 'Sau →', page: 'Phân trang' }} />
    </div>
  );
}
