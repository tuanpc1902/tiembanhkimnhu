import { toDatetimeLocal } from '@/lib/datetime';
import type { OrderWithItems } from '@/lib/orders';

// Excel and Sheets read a leading "byte-order mark" as "this file is UTF-8", so Vietnamese letters come out right.
const BOM = String.fromCharCode(0xfeff);
const FORMULA_START = /^[=+\-@\t\r]/;

const HEADER = ['Mã đơn', 'Ngày đặt', 'Trạng thái', 'Tên', 'Điện thoại', 'Địa chỉ', 'Cách nhận', 'Cần bánh lúc', 'Món', 'Tạm tính (₫)', 'Có món báo giá', 'Ghi chú của khách', 'Ghi chú của tiệm'];
const STATUS = { new: 'Mới', confirmed: 'Đã xác nhận', done: 'Hoàn tất', cancelled: 'Đã huỷ' } as const;
const FULFILMENT = { pickup: 'Nhận tại tiệm', delivery: 'Giao tận nơi' } as const;

/**
 * One CSV cell. Anything a customer typed could start with =, +, - or @ and be run as a formula when the file is opened in
 * a spreadsheet, so such cells are prefixed with an apostrophe. Cells with commas, quotes or line breaks are quoted.
 */
function cell(value: string | number): string {
  let text = String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) || text !== String(value) ? `"${text.replace(/"/g, '""')}"` : text;
}

const time = (ms: number) => toDatetimeLocal(ms).replace('T', ' ');

/** Orders as a CSV file (Vietnam time, one row per order, items in one cell) for Excel/Google Sheets. */
export function ordersToCsv(orders: OrderWithItems[]): string {
  const rows = orders.map((o) => [
    o.code,
    time(o.createdAt),
    STATUS[o.status],
    o.name,
    o.phone,
    o.address,
    FULFILMENT[o.fulfilment],
    o.neededAt === null ? '' : time(o.neededAt),
    o.items.map((i) => `${i.qty} x ${i.name}`).join('; '),
    o.total,
    o.hasUnpriced ? 'có' : '',
    o.note,
    o.staffNote,
  ]);
  return BOM + [HEADER, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
