import { inputCls, labelCls } from './styles';

export function Field({
  label, name, defaultValue = '', type = 'text', hint, textarea = false, rows = 4, placeholder, autoComplete,
}: {
  label: string; name: string; defaultValue?: string | number; type?: string; hint?: string; textarea?: boolean; rows?: number; placeholder?: string; autoComplete?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className={labelCls}>{label}</label>
      {textarea ? (
        <textarea id={name} name={name} defaultValue={defaultValue} rows={rows} placeholder={placeholder} className={inputCls} />
      ) : (
        <input id={name} name={name} type={type} defaultValue={defaultValue} placeholder={placeholder} autoComplete={autoComplete} className={inputCls} />
      )}
      {hint && <p className="mt-1 text-xs text-cocoa/60">{hint}</p>}
    </div>
  );
}

export function Check({ label, name, defaultChecked = false, value }: { label: string; name: string; defaultChecked?: boolean; value?: string }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} className="h-4 w-4" /> {label}
    </label>
  );
}

export function Select({
  label, name, defaultValue = '', options,
}: {
  label: string; name: string; defaultValue?: string | number; options: Array<{ value: string | number; label: string }>;
}) {
  return (
    <div>
      <label htmlFor={name} className={labelCls}>{label}</label>
      <select id={name} name={name} defaultValue={String(defaultValue)} className={inputCls}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}
