import { requireAdmin } from '@/lib/auth/guard';
import { ORDER_STATUSES } from '@/db/schema';
import { listOrders } from '@/lib/orders';
import { ordersToCsv } from '@/lib/orders-csv';

export const dynamic = 'force-dynamic';

/** Downloads orders as a CSV for Excel/Sheets: all of them, one status (`?status=`), or the baking list (`?view=baking`). */
export async function GET(request: Request): Promise<Response> {
  await requireAdmin();
  const url = new URL(request.url);
  const status = ORDER_STATUSES.find((s) => s === url.searchParams.get('status'));
  const upcoming = url.searchParams.get('view') === 'baking';
  const stamp = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  return new Response(ordersToCsv(listOrders({ status, upcoming })), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="don-hang-${stamp}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
