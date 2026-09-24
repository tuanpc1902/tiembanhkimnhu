'use client';

import { useActionState, useState } from 'react';
import { FormMessage, SubmitButton } from '@/components/admin/ui';
import { inputCls } from '@/components/admin/styles';
import { foldText } from '@/lib/slug';
import type { StringRow } from '@/lib/i18n/ui-strings';
import { saveTranslationsAction } from './actions';

export function TranslationsTable({ rows }: { rows: StringRow[] }) {
  const [state, action] = useActionState(saveTranslationsAction, undefined);
  const [q, setQ] = useState('');
  const [missingOnly, setMissingOnly] = useState(false);
  const needle = foldText(q);
  const missingCount = rows.filter((r) => r.enMissing).length;

  return (
    <form action={action} className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm khoá hoặc nội dung…" aria-label="Tìm bản dịch" className={`${inputCls} max-w-xs`} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={missingOnly} onChange={(e) => setMissingOnly(e.target.checked)} className="h-4 w-4" />
          Chỉ hiện khoá thiếu tiếng Anh ({missingCount})
        </label>
      </div>
      <FormMessage state={state} />
      <div className="overflow-x-auto rounded-xl border border-cocoa/10 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-butter/60 text-left">
            <tr>
              <th className="p-3">Khoá</th>
              <th className="p-3">Tiếng Việt</th>
              <th className="p-3">English</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const hidden = (missingOnly && !r.enMissing) || (needle !== '' && !foldText(`${r.key} ${r.vi} ${r.en}`).includes(needle));
              return (
                <tr key={r.key} hidden={hidden} className="border-t border-cocoa/10 align-top">
                  <td className="p-3 font-mono text-xs">{r.key}</td>
                  <td className="p-3"><input name={`vi:${r.key}`} defaultValue={r.vi} aria-label={`${r.key} tiếng Việt`} className={inputCls} /></td>
                  <td className="p-3">
                    <input
                      name={`en:${r.key}`}
                      defaultValue={r.en}
                      aria-label={`${r.key} English`}
                      className={`${inputCls} ${r.enMissing ? 'border-berry bg-berry/5' : ''}`}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <fieldset className="rounded-xl border border-cocoa/10 bg-white p-4">
        <legend className="px-2 text-sm font-semibold">Thêm khoá mới</legend>
        <div className="grid gap-3 md:grid-cols-3">
          <input name="newKey" placeholder="vd: promo.title" aria-label="Khoá mới" className={inputCls} />
          <input name="newVi" placeholder="Tiếng Việt" aria-label="Khoá mới tiếng Việt" className={inputCls} />
          <input name="newEn" placeholder="English" aria-label="Khoá mới English" className={inputCls} />
        </div>
      </fieldset>
      <SubmitButton>Lưu bản dịch</SubmitButton>
    </form>
  );
}
