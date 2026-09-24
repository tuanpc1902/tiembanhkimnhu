import { Pagination } from '@/components/Pagination';
import { SavedNotice } from '@/components/admin/SavedNotice';
import { btnGhostCls } from '@/components/admin/styles';
import { ConfirmButton } from '@/components/admin/ui';
import { requireAdmin } from '@/lib/auth/guard';
import { countMessages, countUnreadMessages, listMessages } from '@/lib/content/messages';
import { telHref } from '@/lib/content/settings';
import { pageCount, pageParam } from '@/lib/pagination';
import { deleteMessageAction, toggleMessageReadAction } from './actions';

const PER_PAGE = 20;

type Props = { searchParams: Promise<{ saved?: string; page?: string | string[] }> };

const dateTime = (ms: number) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(ms);

export default async function AdminMessagesPage({ searchParams }: Props) {
  await requireAdmin();
  const { saved, page } = await searchParams;
  const total = countMessages();
  const pages = pageCount(total, PER_PAGE);
  const current = pageParam(page, pages);
  const messages = listMessages({ limit: PER_PAGE, offset: (current - 1) * PER_PAGE });
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold">
        Tin nhắn liên hệ <span className="text-base font-normal text-cocoa/60">({countUnreadMessages()} chưa đọc / {total})</span>
      </h1>
      <p className="text-sm text-cocoa/70">Tin nhắn khách gửi từ mục Liên hệ trên website. Hãy gọi hoặc trả lời khách bằng thông tin họ để lại.</p>
      <SavedNotice saved={saved} />
      {messages.length === 0 ? (
        <p>Chưa có tin nhắn nào.</p>
      ) : (
        <ul className="space-y-3">
          {messages.map((m) => (
            <li key={m.id} className={`rounded-2xl border p-4 ${m.isRead ? 'border-cocoa/10 bg-white' : 'border-caramel-dark/40 bg-butter/40'}`}>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <p className="font-semibold">{m.name}</p>
                {!m.isRead && <span className="rounded-full bg-caramel-dark px-2 py-0.5 text-xs font-semibold text-white">Mới</span>}
                <span className="ml-auto text-xs text-cocoa/60">
                  {dateTime(m.createdAt)} · {m.locale.toUpperCase()}
                </span>
              </div>
              <p className="mt-1 flex flex-wrap gap-x-4 text-sm">
                {m.phone && (
                  <a className="text-caramel-dark underline" href={telHref(m.phone)}>
                    {m.phone}
                  </a>
                )}
                {m.email && (
                  <a className="text-caramel-dark underline" href={`mailto:${m.email}`}>
                    {m.email}
                  </a>
                )}
              </p>
              <p className="mt-3 whitespace-pre-wrap break-words">{m.message}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <form action={toggleMessageReadAction}>
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="read" value={m.isRead ? '0' : '1'} />
                  <button className={btnGhostCls}>{m.isRead ? 'Đánh dấu chưa đọc' : 'Đánh dấu đã đọc'}</button>
                </form>
                <form action={deleteMessageAction}>
                  <input type="hidden" name="id" value={m.id} />
                  <ConfirmButton message="Xoá tin nhắn này? Hành động không thể hoàn tác.">Xoá</ConfirmButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination
        current={current}
        pages={pages}
        hrefFor={(n) => (n === 1 ? '/admin/messages' : `/admin/messages?page=${n}`)}
        labels={{ prev: '← Trước', next: 'Sau →', page: 'Phân trang' }}
      />
    </div>
  );
}
