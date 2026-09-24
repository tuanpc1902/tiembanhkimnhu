'use client';

import { useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import type { ActionState } from '@/lib/admin/action-helpers';
import { btnCls, btnDangerCls } from './styles';

export function SubmitButton({ children = 'Lưu', className = '' }: { children?: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${btnCls} ${className}`}>
      {pending ? 'Đang lưu…' : children}
    </button>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (!state) return null;
  if (state.error) return <p role="alert" className="rounded-lg bg-berry/10 px-3 py-2 text-sm text-berry">{state.error}</p>;
  if (state.ok && state.message) return <p role="status" className="rounded-lg bg-green-100 px-3 py-2 text-sm text-green-900">{state.message}</p>;
  return null;
}

export function ConfirmButton({ message, children }: { message: string; children: ReactNode }) {
  return (
    <button
      type="submit"
      className={btnDangerCls}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

export function LocaleTabs({ vi, en }: { vi: ReactNode; en: ReactNode }) {
  const [tab, setTab] = useState<'vi' | 'en'>('vi');
  return (
    <div>
      <div role="tablist" className="mb-3 flex gap-2">
        {(['vi', 'en'] as const).map((l) => (
          <button
            key={l}
            type="button"
            role="tab"
            aria-selected={tab === l}
            onClick={() => setTab(l)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === l ? 'bg-cocoa text-cream' : 'border border-cocoa/30 hover:bg-butter'}`}
          >
            {l === 'vi' ? 'Tiếng Việt' : 'English'}
          </button>
        ))}
      </div>
      {/* Both panels stay mounted so every field is submitted; do not add HTML `required` (hidden fields cannot be focused). */}
      <div hidden={tab !== 'vi'} className="space-y-4">{vi}</div>
      <div hidden={tab !== 'en'} className="space-y-4">{en}</div>
    </div>
  );
}
