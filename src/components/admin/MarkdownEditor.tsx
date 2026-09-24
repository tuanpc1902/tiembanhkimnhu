'use client';

import { useRef, useState, useTransition } from 'react';
import { previewMarkdownAction } from '@/app/admin/(panel)/preview/actions';
import { btnGhostCls, inputCls, labelCls } from './styles';

export function MarkdownEditor({ name, label, defaultValue = '' }: { name: string; label: string; defaultValue?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function wrap(before: string, after: string, placeholder: string) {
    const el = ref.current;
    if (!el) return;
    const selected = el.value.slice(el.selectionStart, el.selectionEnd) || placeholder;
    el.setRangeText(before + selected + after, el.selectionStart, el.selectionEnd, 'select');
    el.focus();
  }

  function prefixLines(prefix: string) {
    const el = ref.current;
    if (!el) return;
    const start = el.value.lastIndexOf('\n', el.selectionStart - 1) + 1;
    const end = el.selectionEnd;
    const block = el.value.slice(start, end);
    el.setRangeText(block.split('\n').map((l) => prefix + l).join('\n'), start, end, 'select');
    el.focus();
  }

  const tools: Array<{ text: string; title: string; run: () => void }> = [
    { text: 'B', title: 'In đậm', run: () => wrap('**', '**', 'chữ đậm') },
    { text: 'I', title: 'In nghiêng', run: () => wrap('*', '*', 'chữ nghiêng') },
    { text: 'H2', title: 'Tiêu đề', run: () => prefixLines('## ') },
    { text: '• Danh sách', title: 'Danh sách', run: () => prefixLines('- ') },
    { text: 'Liên kết', title: 'Chèn liên kết', run: () => wrap('[', '](https://)', 'văn bản') },
  ];

  return (
    <div>
      <label htmlFor={name} className={labelCls}>{label}</label>
      <div className="mt-1 flex flex-wrap gap-1">
        {tools.map((t) => (
          <button key={t.text} type="button" title={t.title} onClick={t.run} className={`${btnGhostCls} !px-3 !py-1`}>
            {t.text}
          </button>
        ))}
      </div>
      <textarea id={name} ref={ref} name={name} defaultValue={defaultValue} rows={10} className={inputCls} />
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          disabled={pending}
          className={btnGhostCls}
          onClick={() => (html === null ? startTransition(async () => setHtml(await previewMarkdownAction(ref.current?.value ?? ''))) : setHtml(null))}
        >
          {html === null ? (pending ? 'Đang tạo…' : 'Xem trước') : 'Ẩn xem trước'}
        </button>
        <span className="text-xs text-cocoa/60">Hỗ trợ Markdown: **đậm**, *nghiêng*, ## tiêu đề, - danh sách.</span>
      </div>
      {html !== null && <div className="prose-content mt-3 rounded-lg border border-cocoa/10 bg-white p-4" dangerouslySetInnerHTML={{ __html: html }} />}
    </div>
  );
}
