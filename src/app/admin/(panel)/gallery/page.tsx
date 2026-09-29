/* eslint-disable @next/next/no-img-element */
import { SortableList } from '@/components/admin/SortableList';
import { ConfirmButton } from '@/components/admin/ui';
import { requireAdmin } from '@/lib/auth/guard';
import { listGalleryAdmin } from '@/lib/content/gallery';
import { CaptionForm } from './CaptionForm';
import { GalleryUploader } from './GalleryUploader';
import { deleteGalleryImageAction, reorderGalleryAction } from './actions';

export default async function AdminGalleryPage() {
  await requireAdmin();
  const images = listGalleryAdmin();
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold">Thư viện ảnh</h1>
      <GalleryUploader />
      {images.length === 0 ? (
        <p>Chưa có ảnh nào.</p>
      ) : (
        <SortableList
          key={images.map((i) => i.id).join(',')}
          onReorder={reorderGalleryAction}
          items={images.map((g) => ({
            id: g.id,
            content: (
              <div className="flex flex-wrap items-start gap-4">
                <img src={`/uploads/${g.image}`} alt="" loading="lazy" decoding="async" className="h-24 w-24 rounded-lg object-cover" />
                <div className="min-w-56 flex-1">
                  <CaptionForm id={g.id} vi={g.caption.vi.caption} en={g.caption.en.caption} />
                </div>
                <form action={deleteGalleryImageAction}>
                  <input type="hidden" name="id" value={g.id} />
                  <ConfirmButton message="Xoá ảnh này?">Xoá</ConfirmButton>
                </form>
              </div>
            ),
          }))}
        />
      )}
    </div>
  );
}
