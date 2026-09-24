export type PostState = 'draft' | 'scheduled' | 'published';

/** Where a post is in its life: a draft, published for a future time (not yet visible), or live. */
export function postState(p: { status: 'draft' | 'published'; publishedAt: number | null }, now = Date.now()): PostState {
  if (p.status !== 'published' || p.publishedAt === null) return 'draft';
  return p.publishedAt > now ? 'scheduled' : 'published';
}
