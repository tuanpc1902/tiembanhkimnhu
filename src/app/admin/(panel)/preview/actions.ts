'use server';

import { requireAdmin } from '@/lib/auth/guard';
import { renderMarkdown } from '@/lib/markdown';

export async function previewMarkdownAction(markdown: string): Promise<string> {
  await requireAdmin();
  return renderMarkdown(String(markdown ?? '').slice(0, 100_000));
}
