import { redirect } from 'next/navigation';
import { getAdmin } from '@/lib/auth/guard';
import { LoginForm } from './LoginForm';

export default async function LoginPage() {
  if (await getAdmin()) redirect('/admin');
  return (
    <main className="mx-auto mt-24 w-full max-w-sm rounded-2xl border border-cocoa/10 bg-surface p-8 shadow-sm">
      <h1 className="mb-6 text-2xl font-bold">Đăng nhập quản trị</h1>
      <LoginForm />
    </main>
  );
}
