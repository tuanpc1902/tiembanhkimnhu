import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth/guard';
import { getPageForEdit, isPageKey } from '@/lib/content/pages';
import { PageForm } from './PageForm';

const TITLES = { teabreak: 'Trang Teabreak', wholesale: 'Trang Bánh bao sỉ', about: 'Trang Giới thiệu' } as const;

export default async function AdminContentPage({ params }: { params: Promise<{ key: string }> }) {
  await requireAdmin();
  const { key } = await params;
  if (!isPageKey(key)) notFound();
  const { text } = getPageForEdit(key);
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">{TITLES[key]}</h1>
      <PageForm key={key} pageKey={key} text={text} />
    </div>
  );
}
