'use client';

import type { ReactNode } from 'react';

/** A submit button that asks "are you sure?" first (for irreversible actions such as deleting an account). */
export function ConfirmSubmit({ message, children, className = '' }: { message: string; children: ReactNode; className?: string }) {
  return (
    <button
      type="submit"
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
      className={`rounded-full border border-berry px-5 py-2 text-sm font-semibold text-berry hover:bg-berry/10 ${className}`}
    >
      {children}
    </button>
  );
}
