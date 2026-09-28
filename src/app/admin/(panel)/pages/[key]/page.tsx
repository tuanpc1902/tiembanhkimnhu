import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth/guard';
import { getPageForEdit, isPageKey, PAGE_LABEL_VI } from '@/lib/content/pages';
import { PageForm } from './PageForm';

export default async function AdminContentPage({ params }: { params: Promise<{ key: string }> }) {
  await requireAdmin();
  const { key } = await params;
  if (!isPageKey(key)) notFound();
  const { text } = getPageForEdit(key);
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">{PAGE_LABEL_VI[key]}</h1>
      <PageForm key={key} pageKey={key} text={text} />
    </div>
  );
}
