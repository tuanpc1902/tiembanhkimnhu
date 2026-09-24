import Link from 'next/link';
import { cardCls } from '@/components/admin/styles';
import { requireAdmin } from '@/lib/auth/guard';
import { getPage, PAGE_GROUP, PAGE_KEYS, PAGE_LABEL_VI, type PageGroup } from '@/lib/content/pages';

const GROUPS: Array<[PageGroup, string, string]> = [
  ['main', 'Trang chính', 'Có mục riêng trên thanh menu.'],
  ['info', 'Trang dịch vụ', 'Hiện ở chân trang, mục Dịch vụ.'],
  ['policy', 'Trang chính sách', 'Hiện ở chân trang, mục Chính sách.'],
];

export default async function AdminPagesIndex() {
  await requireAdmin();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Trang nội dung</h1>
        <p className="mt-1 text-sm text-cocoa/70">Trang chưa có nội dung sẽ không hiện ở chân trang.</p>
      </div>
      {GROUPS.map(([group, title, hint]) => (
        <section key={group} className={cardCls}>
          <h2 className="text-xl font-bold">{title}</h2>
          <p className="mb-3 text-sm text-cocoa/70">{hint}</p>
          <ul className="divide-y divide-cocoa/10">
            {PAGE_KEYS.filter((k) => PAGE_GROUP[k] === group).map((k) => {
              const filled = Boolean(getPage('vi', k)?.title);
              return (
                <li key={k} className="flex items-center justify-between gap-3 py-2.5">
                  <Link href={`/admin/pages/${k}`} className="font-medium underline-offset-2 hover:underline">
                    {PAGE_LABEL_VI[k]}
                  </Link>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${filled ? 'bg-green-100 text-green-800' : 'bg-cocoa/10 text-cocoa/70'}`}>
                    {filled ? 'Đã có nội dung' : 'Chưa có nội dung'}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
