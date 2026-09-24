import { ConfirmButton } from '@/components/admin/ui';
import { cardCls } from '@/components/admin/styles';
import { requireAdmin } from '@/lib/auth/guard';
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
      <PasswordForm />
      <form action={logoutAllAction} className={`${cardCls} max-w-md space-y-3`}>
        <h2 className="text-xl font-bold">Đăng xuất mọi thiết bị</h2>
        <p className="text-sm text-cocoa/70">Dùng khi bạn nghi ngờ có người khác đang đăng nhập, hoặc quên đăng xuất trên máy lạ.</p>
        <ConfirmButton message="Đăng xuất khỏi tất cả thiết bị, kể cả máy này?">Đăng xuất mọi thiết bị</ConfirmButton>
      </form>
    </div>
  );
}
