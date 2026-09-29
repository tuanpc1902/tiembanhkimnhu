type Props = {
  id: string;
  label: string;
  name?: string;
  type?: 'text' | 'email' | 'password' | 'tel';
  autoComplete?: string;
  hint?: string;
  required?: boolean;
  maxLength?: number;
  defaultValue?: string;
  textarea?: boolean;
  rows?: number;
};

const control = 'mt-1 w-full rounded-xl border border-cocoa/30 bg-surface px-4 py-2.5';

/** Label + input (or textarea) + optional hint, wired together for screen readers. */
export function TextField({ id, label, name = id, type = 'text', autoComplete, hint, required, maxLength, defaultValue, textarea = false, rows = 3 }: Props) {
  const describedBy = hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {textarea ? (
        <textarea id={id} name={name} rows={rows} required={required} maxLength={maxLength} defaultValue={defaultValue} aria-describedby={describedBy} className={control} />
      ) : (
        <input
          id={id}
          name={name}
          type={type}
          required={required}
          maxLength={maxLength}
          defaultValue={defaultValue}
          autoComplete={autoComplete}
          aria-describedby={describedBy}
          className={control}
        />
      )}
      {hint && (
        <p id={describedBy} className="mt-1 text-xs text-cocoa/75">
          {hint}
        </p>
      )}
    </div>
  );
}
