import { describe, it, expect } from 'vitest';
import { MAX_LINE_QTY, addLine, basketCount, mergeLines, basketTotal, orderMessage, parseBasket, removeLine, setQty, type BasketLine } from '@/lib/basket';

const tiramisu: Omit<BasketLine, 'qty'> = { id: 1, name: 'Tiramisu Premium', price: 135000 };
const bento: Omit<BasketLine, 'qty'> = { id: 2, name: 'Bento Mèo', price: 0 };

describe('basket lines', () => {
  it('adds a new line, then increments an existing one', () => {
    let b = addLine([], tiramisu);
    b = addLine(b, tiramisu);
    b = addLine(b, bento);
    expect(b).toEqual([{ ...tiramisu, qty: 2 }, { ...bento, qty: 1 }]);
  });

  it('caps the quantity of a line', () => {
    let b = setQty([], 1, 5); // unknown id: nothing to set
    expect(b).toEqual([]);
    b = setQty(addLine([], tiramisu), 1, 9999);
    expect(b[0].qty).toBe(MAX_LINE_QTY);
  });

  it('setting a quantity below one removes the line', () => {
    const b = addLine(addLine([], tiramisu), bento);
    expect(setQty(b, 1, 0).map((l) => l.id)).toEqual([2]);
    expect(removeLine(b, 2).map((l) => l.id)).toEqual([1]);
  });

  it('counts pieces and totals only priced lines', () => {
    const b = setQty(addLine(addLine([], tiramisu), bento), 1, 3);
    expect(basketCount(b)).toBe(4);
    expect(basketTotal(b)).toEqual({ amount: 405000, hasUnpriced: true });
    expect(basketTotal([])).toEqual({ amount: 0, hasUnpriced: false });
  });
});

describe('mergeLines (order again)', () => {
  it('adds the quantities of an earlier order to what is already in the basket', () => {
    const current: BasketLine[] = [{ ...tiramisu, qty: 2 }];
    const merged = mergeLines(current, [{ ...tiramisu, qty: 3 }, { ...bento, qty: 1 }]);
    expect(merged).toEqual([{ ...tiramisu, qty: 5 }, { ...bento, qty: 1 }]);
    expect(current[0].qty).toBe(2); // the input is not changed
  });

  it('keeps quantities and the number of lines within the limits', () => {
    expect(mergeLines([{ ...tiramisu, qty: 90 }], [{ ...tiramisu, qty: 50 }])[0].qty).toBe(MAX_LINE_QTY);
    const many = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, name: `Món ${i}`, price: 1000, qty: 1 }));
    expect(mergeLines([], many)).toHaveLength(50);
  });
});

describe('parseBasket', () => {
  it('reads a saved basket', () => {
    expect(parseBasket(JSON.stringify([{ id: 1, name: 'A', price: 5, qty: 2 }]))).toEqual([{ id: 1, name: 'A', price: 5, qty: 2 }]);
  });

  it('survives anything else in storage', () => {
    for (const bad of [null, '', 'not json', '{}', '"x"', '[1,2]', '[{"id":"x"}]', '[{"id":1,"name":"A","price":-5,"qty":1}]', '[{"id":1,"name":"A","price":5,"qty":0}]']) {
      expect(parseBasket(bad)).toEqual([]);
    }
  });

  it('drops invalid lines but keeps valid ones, clamps quantity and truncates long names', () => {
    const raw = JSON.stringify([
      { id: 1, name: 'A', price: 5, qty: 99999 },
      { id: 2, name: 'x'.repeat(500), price: 1, qty: 1 },
      { id: 1.5, name: 'B', price: 1, qty: 1 },
      { id: 3, name: 'A', price: 5, qty: 1 },
      { id: 1, name: 'dup', price: 5, qty: 1 },
    ]);
    const b = parseBasket(raw);
    expect(b.map((l) => l.id)).toEqual([1, 2, 3]);
    expect(b[0].qty).toBe(MAX_LINE_QTY);
    expect(b[1].name.length).toBeLessThanOrEqual(120);
  });
});

describe('orderMessage', () => {
  const labels = { intro: 'Chào Kim Như, mình muốn đặt:', total: 'Tạm tính', contactPrice: 'liên hệ', outro: 'Nhờ tiệm báo giá và lịch nhận bánh giúp mình.' };
  const fmt = (n: number) => `${n.toLocaleString('en-US')}đ`;

  it('lists every line with quantity and price, then the estimate', () => {
    const msg = orderMessage(setQty(addLine(addLine([], tiramisu), bento), 1, 2), labels, fmt);
    expect(msg).toBe(
      ['Chào Kim Như, mình muốn đặt:', '- 2 x Tiramisu Premium (135,000đ)', '- 1 x Bento Mèo (liên hệ)', 'Tạm tính: 270,000đ + liên hệ', '', 'Nhờ tiệm báo giá và lịch nhận bánh giúp mình.'].join('\n'),
    );
  });

  it('omits the estimate when nothing has a price', () => {
    expect(orderMessage(addLine([], bento), labels, fmt)).not.toContain('Tạm tính');
  });
});
