'use client';

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from 'react';
import type { ActionState } from '@/lib/admin/action-helpers';

type Props = {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  submitLabel: string;
  pendingLabel: string;
  /** Extra hidden inputs (locale, next). */
  hidden?: Record<string, string>;
  /** Clear the fields after a successful save (profile forms keep them, password forms clear them). */
  resetOnSuccess?: boolean;
  className?: string;
  children: ReactNode;
};

/**
 * A public form that submits through onSubmit rather than `<form action>`: React 19 resets the fields after every form
 * action, which would wipe what the visitor typed when the server answers with a validation error.
 */
export function AuthForm({ action, submitLabel, pendingLabel, hidden = {}, resetOnSuccess = false, className = '', children }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, dispatch, pending] = useActionState(action, undefined);

  useEffect(() => {
    if (resetOnSuccess && state?.ok) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => dispatch(data));
      }}
      className={`space-y-4 ${className}`}
    >
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      <div aria-live="polite">
        {state?.error && (
          <p role="alert" className="rounded-lg bg-berry/10 px-4 py-2 text-sm text-berry">
            {state.error}
          </p>
        )}
        {state?.ok && state.message && (
          <p role="status" className="rounded-lg bg-green-100 px-4 py-2 text-sm text-green-900">
            {state.message}
          </p>
        )}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-cocoa px-6 py-2.5 text-sm font-semibold text-cream hover:bg-caramel-dark disabled:opacity-60"
      >
        {pending ? pendingLabel : submitLabel}
      </button>
    </form>
  );
}
