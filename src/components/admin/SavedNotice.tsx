/** Shown after a save/delete redirect (`?saved=1` / `?saved=deleted`); any other value renders nothing. */
export function SavedNotice({ saved }: { saved?: string }) {
  const text = saved === 'deleted' ? 'Đã xoá.' : saved === '1' ? 'Đã lưu thay đổi.' : null;
  if (!text) return null;
  return (
    <p role="status" className="rounded-lg bg-green-100 px-3 py-2 text-sm text-green-900">
      {text}
    </p>
  );
}
