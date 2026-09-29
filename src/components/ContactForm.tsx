'use client';

import { startTransition, useActionState, useEffect, useRef } from 'react';
import { submitContactAction } from '@/app/[locale]/contact/actions';

type Props = {
  locale: string;
  labels: { title: string; name: string; phone: string; email: string; reach: string; message: string; send: string; sending: string };
};

const input = 'mt-1 w-full rounded-xl border border-cocoa/30 bg-surface px-4 py-2.5';

export function ContactForm({ locale, labels }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, dispatch, pending] = useActionState(submitContactAction, undefined);

  // Submitted through onSubmit, not <form action>: React 19 would reset the fields even after a validation error
  // and the visitor would lose what they typed. Only a successful send clears the form.
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => dispatch(data));
      }}
      className="space-y-4 rounded-2xl border border-cocoa/10 bg-surface p-6 shadow-sm">
      <h2 className="text-2xl font-bold">{labels.title}</h2>
      <input type="hidden" name="locale" value={locale} />
      {/* Honeypot: invisible to people and assistive tech, tempting to bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div>
        <label htmlFor="cf-name" className="text-sm font-semibold">
          {labels.name}
        </label>
        <input id="cf-name" name="name" required maxLength={100} autoComplete="name" className={input} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="cf-phone" className="text-sm font-semibold">
            {labels.phone}
          </label>
          <input id="cf-phone" name="phone" type="tel" maxLength={20} autoComplete="tel" className={input} />
        </div>
        <div>
          <label htmlFor="cf-email" className="text-sm font-semibold">
            {labels.email}
          </label>
          <input id="cf-email" name="email" type="email" maxLength={200} autoComplete="email" className={input} />
        </div>
      </div>
      <p className="-mt-2 text-xs text-cocoa/75">{labels.reach}</p>
      <div>
        <label htmlFor="cf-message" className="text-sm font-semibold">
          {labels.message}
        </label>
        <textarea id="cf-message" name="message" required rows={5} maxLength={2000} className={input} />
      </div>
      <div aria-live="polite">
        {state?.error && <p role="alert" className="rounded-lg bg-berry/10 px-4 py-2 text-sm text-berry">{state.error}</p>}
        {state?.ok && state.message && <p role="status" className="rounded-lg bg-green-100 px-4 py-2 text-sm text-green-900">{state.message}</p>}
      </div>
      <button type="submit" disabled={pending} className="rounded-full bg-cocoa px-6 py-2.5 text-sm font-semibold text-cream hover:bg-caramel-dark disabled:opacity-60">
        {pending ? labels.sending : labels.send}
      </button>
    </form>
  );
}
