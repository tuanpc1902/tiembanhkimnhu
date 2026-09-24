import { requireAdmin } from '@/lib/auth/guard';
import { getSettingsForEdit } from '@/lib/content/settings';
import { SettingsForm } from './SettingsForm';

export default async function AdminSettingsPage() {
  await requireAdmin();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">Thông tin tiệm</h1>
      <SettingsForm values={getSettingsForEdit()} />
    </div>
  );
}
