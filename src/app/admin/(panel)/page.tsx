import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth/guard';

export default async function AdminHome() {
  await requireAdmin();
  redirect('/admin/menu');
}
