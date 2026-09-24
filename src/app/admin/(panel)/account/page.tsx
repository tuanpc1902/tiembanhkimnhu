import { ConfirmButton } from '@/components/admin/ui';
import { btnGhostCls } from '@/components/admin/styles';
import { cardCls } from '@/components/admin/styles';
import { requireAdmin } from '@/lib/auth/guard';
import { EmailForm } from './EmailForm';
import { PasswordForm } from './PasswordForm';
import { logoutAllAction } from './actions';

export default async function AccountPage() {
  const admin = await requireAdmin();
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Tài khoản</h1>
      <p className="text-sm text-cocoa/70">
        Đang đăng nhập bằng <strong>{admin.email}</strong>.
      </p>
      <EmailForm currentEmail={admin.email} />
      <PasswordForm />
      <section className={`${cardCls} max-w-md space-y-3`}>
        <h2 className="text-xl font-bold">Sao lưu dữ liệu</h2>
        <p className="text-sm text-cocoa/70">
          Tải về một bản sao toàn bộ dữ liệu (thực đơn, tin tức, trang, cài đặt, tin nhắn). Ảnh nằm ở thư mục ảnh của máy chủ nên không có trong tệp này. Hãy cất tệp ở nơi an toàn: trong đó có mã hoá mật khẩu đăng nhập.
        </p>
        {/* A file download, not a page: a client-side <Link> navigation would not save it. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/admin/backup" className={btnGhostCls}>
          Tải bản sao dữ liệu
        </a>
      </section>
      <form action={logoutAllAction} className={`${cardCls} max-w-md space-y-3`}>
        <h2 className="text-xl font-bold">Đăng xuất mọi thiết bị</h2>
        <p className="text-sm text-cocoa/70">Dùng khi bạn nghi ngờ có người khác đang đăng nhập, hoặc quên đăng xuất trên máy lạ.</p>
        <ConfirmButton message="Đăng xuất khỏi tất cả thiết bị, kể cả máy này?">Đăng xuất mọi thiết bị</ConfirmButton>
      </form>
    </div>
  );
}
