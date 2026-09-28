'use client';

import { btnCls } from '@/components/admin/styles';

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={`${btnCls} print:hidden`}>
      {label}
    </button>
  );
}
