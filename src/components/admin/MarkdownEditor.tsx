'use client';

import { useRef, useState, useTransition } from 'react';
import { previewMarkdownAction } from '@/app/admin/(panel)/preview/actions';
import { btnGhostCls, inputCls, labelCls } from './styles';

type Tool =
  | { text: string; title: string; kind: 'wrap'; before: string; after: string; placeholder: string }
  | { text: string; title: string; kind: 'prefix'; prefix: string };

const TOOLS: Tool[] = [
  { text: 'B', title: 'In đậm', kind: 'wrap', before: '**', after: '**', placeholder: 'chữ đậm' },
  { text: 'I', title: 'In nghiêng', kind: 'wrap', before: '*', after: '*', placeholder: 'chữ nghiêng' },
  { text: 'H2', title: 'Tiêu đề', kind: 'prefix', prefix: '## ' },
  { text: '• Danh sách', title: 'Danh sách', kind: 'prefix', prefix: '- ' },
  { text: 'Liên kết', title: 'Chèn liên kết', kind: 'wrap', before: '[', after: '](https://)', placeholder: 'văn bản' },
];

export function MarkdownEditor({ name, label, defaultValue = '' }: { name: string; label: string; defaultValue?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Only called from click handlers, so the textarea ref is never read during render.
  function runTool(tool: Tool) {
    const el = ref.current;
    if (!el) return;
    if (tool.kind === 'wrap') {
      const selected = el.value.slice(el.selectionStart, el.selectionEnd) || tool.placeholder;
      el.setRangeText(tool.before + selected + tool.after, el.selectionStart, el.selectionEnd, 'select');
    } else {
      const start = el.value.lastIndexOf('\n', el.selectionStart - 1) + 1;
      const end = el.selectionEnd;
      const block = el.value.slice(start, end);
      el.setRangeText(block.split('\n').map((l) => tool.prefix + l).join('\n'), start, end, 'select');
    }
    el.focus();
  }

  function togglePreview() {
    if (html !== null) {
      setHtml(null);
      return;
    }
    const source = ref.current?.value ?? '';
    startTransition(async () => setHtml(await previewMarkdownAction(source)));
  }

  return (
    <div>
      <label htmlFor={name} className={labelCls}>{label}</label>
      <div className="mt-1 flex flex-wrap gap-1">
        {TOOLS.map((t) => (
          <button key={t.text} type="button" title={t.title} onClick={() => runTool(t)} className={`${btnGhostCls} !px-3 !py-1`}>
            {t.text}
          </button>
        ))}
      </div>
      <textarea id={name} ref={ref} name={name} defaultValue={defaultValue} rows={10} className={inputCls} />
      <div className="mt-2 flex items-center gap-3">
        <button type="button" disabled={pending} className={btnGhostCls} onClick={togglePreview}>
          {html === null ? (pending ? 'Đang tạo…' : 'Xem trước') : 'Ẩn xem trước'}
        </button>
        <span className="text-xs text-cocoa/75">Hỗ trợ Markdown: **đậm**, *nghiêng*, ## tiêu đề, - danh sách.</span>
      </div>
      {html !== null && <div className="prose-content mt-3 rounded-lg border border-cocoa/10 bg-surface p-4" dangerouslySetInnerHTML={{ __html: html }} />}
    </div>
  );
}
