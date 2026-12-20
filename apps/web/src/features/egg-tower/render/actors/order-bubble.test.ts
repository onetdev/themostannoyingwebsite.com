import type { OrderLine } from '../../game';
import {
  getOrderBubbleItems,
  getOrderBubbleKey,
  getOrderIconKind,
  ORDER_BUBBLE_HEIGHT,
  ORDER_BUBBLE_PIXEL_SCALE,
  ORDER_BUBBLE_WIDTH,
} from './order-bubble';

function line(
  product: OrderLine['product'],
  count: number,
  remaining = count,
): OrderLine {
  return { product, count, remaining };
}

describe('egg tower order bubble', () => {
  it('maps orderable products to dedicated icons and falls back to an egg', () => {
    expect(getOrderIconKind('rawEgg')).toBe('rawEgg');
    expect(getOrderIconKind('cookedEgg')).toBe('cookedEgg');
    expect(getOrderIconKind('cornbread')).toBe('cornbread');
    expect(getOrderIconKind('cheese')).toBe('cheese');
    expect(getOrderIconKind('butter')).toBe('butter');
    expect(getOrderIconKind('cornmeal')).toBe('rawEgg');
  });

  it('keeps only pending order lines with their counts', () => {
    const items = getOrderBubbleItems([
      line('cookedEgg', 3, 2),
      line('cheese', 1, 1),
      line('butter', 1, 0),
    ]);
    expect(items).toEqual([
      { product: 'cookedEgg', remaining: 2, icon: 'cookedEgg' },
      { product: 'cheese', remaining: 1, icon: 'cheese' },
    ]);
  });

  it('changes the cache key only when pending icons or counts change', () => {
    const first = getOrderBubbleItems([line('cookedEgg', 2, 2)]);
    const same = getOrderBubbleItems([line('cookedEgg', 2, 2)]);
    const changed = getOrderBubbleItems([
      line('cookedEgg', 2, 1),
      line('cornbread', 1, 1),
    ]);
    expect(getOrderBubbleKey(first)).toBe(getOrderBubbleKey(same));
    expect(getOrderBubbleKey(first)).not.toBe(getOrderBubbleKey(changed));
    expect(getOrderBubbleKey(changed)).toBe('cookedEgg:1|cornbread:1');
  });

  it('keeps the sprite aspect and world size compact enough for a queue', () => {
    expect(ORDER_BUBBLE_WIDTH / ORDER_BUBBLE_HEIGHT).toBeCloseTo(512 / 96);
    expect(ORDER_BUBBLE_WIDTH * ORDER_BUBBLE_PIXEL_SCALE).toBeLessThan(2.5);
    expect(ORDER_BUBBLE_HEIGHT * ORDER_BUBBLE_PIXEL_SCALE).toBeLessThan(0.5);
  });
});
