'use client';

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, type MouseEventHandler, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import type { ActionState } from '@/lib/admin/action-helpers';
import { btnCls, btnDangerCls } from './styles';

const FormCtx = createContext<{ state: ActionState; pending: boolean }>({ state: undefined, pending: false });

/**
 * Submits through onSubmit instead of `<form action>`: React 19 resets uncontrolled fields after every
 * form action, even one that returned a validation error, which would wipe what the admin typed.
 */
export function AdminForm({
  action, className, id, children,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  className?: string;
  id?: string;
  children: ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  const formRef = useRef<HTMLFormElement>(null);

  // Fields are not reset after a save (so a validation error keeps what was typed), but a *successful* save must not
  // leave a chosen file or typed passwords behind: they would be sent again with the next save.
  useEffect(() => {
    if (!state?.ok) return;
    formRef.current?.querySelectorAll<HTMLInputElement>('input[type="file"], input[type="password"]').forEach((el) => {
      el.value = '';
    });
  }, [state]);

  return (
    <form
      ref={formRef}
      id={id}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => dispatch(formData));
      }}
    >
      <FormCtx.Provider value={{ state, pending }}>{children}</FormCtx.Provider>
    </form>
  );
}

export function SubmitButton({
  children = 'Lưu',
  className = '',
  onClick,
}: {
  children?: ReactNode;
  className?: string;
  /** Called before the form submits; calling preventDefault() cancels the submit (e.g. a declined confirmation). */
  onClick?: MouseEventHandler<HTMLButtonElement>;
}) {
  const { pending: formPending } = useFormStatus(); // plain <form action> usages
  const { pending: adminPending } = useContext(FormCtx); // <AdminForm> usages
  const pending = formPending || adminPending;
  return (
    <button type="submit" disabled={pending} onClick={onClick} className={`${btnCls} ${className}`}>
      {pending ? 'Đang lưu…' : children}
    </button>
  );
}

export function FormMessage({ state }: { state?: ActionState }) {
  const ctx = useContext(FormCtx);
  const s = state ?? ctx.state;
  if (!s) return null;
  if (s.error) return <p role="alert" className="rounded-lg bg-berry/10 px-3 py-2 text-sm text-berry">{s.error}</p>;
  if (s.ok && s.message) return <p role="status" className="rounded-lg bg-green-100 px-3 py-2 text-sm text-green-900">{s.message}</p>;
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
