import type {
  KitchenState,
  OrderLine,
  ProductId,
  QueueStandState,
} from './types';

export const PRODUCT_IDS: readonly ProductId[] = [
  'rawEgg',
  'cookedEgg',
  'corn',
  'cornmeal',
  'cornbread',
  'milk',
  'cheese',
  'butter',
];

/** Perishable goods that spoil and can rot in stock. */
export const ROTTABLE_PRODUCTS: readonly ProductId[] = [
  'rawEgg',
  'cookedEgg',
  'cornmeal',
  'cornbread',
  'milk',
  'cheese',
  'butter',
];

export const PRODUCT_LABELS: Record<ProductId, string> = {
  rawEgg: 'Raw egg',
  cookedEgg: 'Cooked egg',
  corn: 'Corn',
  cornmeal: 'Cornmeal',
  cornbread: 'Cornbread',
  milk: 'Milk',
  cheese: 'Cheese',
  butter: 'Butter',
};

export const SELLABLE_PRODUCTS: readonly ProductId[] = [
  'rawEgg',
  'cookedEgg',
  'cornbread',
  'cheese',
  'butter',
];

export interface StandStock {
  raw: number;
  cooked: number;
  rawRotten: number;
  cookedRotten: number;
  rawRotTimer: number;
  cookedRotTimer: number;
  cornbread: number;
  cheese: number;
  butter: number;
  cornbreadRotten: number;
  cheeseRotten: number;
  butterRotten: number;
  cornbreadRotTimer: number;
  cheeseRotTimer: number;
  butterRotTimer: number;
}

export function getStandProduct(
  stand: QueueStandState,
  product: ProductId,
): number {
  switch (product) {
    case 'rawEgg':
      return stand.raw;
    case 'cookedEgg':
      return stand.cooked;
    case 'cornbread':
      return stand.cornbread;
    case 'cheese':
      return stand.cheese;
    case 'butter':
      return stand.butter;
    default:
      return 0;
  }
}

export function getStandRotten(
  stand: QueueStandState,
  product: ProductId,
): number {
  switch (product) {
    case 'rawEgg':
      return stand.rawRotten;
    case 'cookedEgg':
      return stand.cookedRotten;
    case 'cornbread':
      return stand.cornbreadRotten;
    case 'cheese':
      return stand.cheeseRotten;
    case 'butter':
      return stand.butterRotten;
    default:
      return 0;
  }
}

export function addStandProduct(
  stand: QueueStandState,
  product: ProductId,
  count: number,
): void {
  switch (product) {
    case 'rawEgg':
      stand.raw += count;
      break;
    case 'cookedEgg':
      stand.cooked += count;
      break;
    case 'cornbread':
      stand.cornbread += count;
      break;
    case 'cheese':
      stand.cheese += count;
      break;
    case 'butter':
      stand.butter += count;
      break;
    default:
      break;
  }
}

export function takeStandProduct(
  stand: QueueStandState,
  product: ProductId,
  count: number,
): void {
  switch (product) {
    case 'rawEgg':
      stand.raw = Math.max(0, stand.raw - count);
      break;
    case 'cookedEgg':
      stand.cooked = Math.max(0, stand.cooked - count);
      break;
    case 'cornbread':
      stand.cornbread = Math.max(0, stand.cornbread - count);
      break;
    case 'cheese':
      stand.cheese = Math.max(0, stand.cheese - count);
      break;
    case 'butter':
      stand.butter = Math.max(0, stand.butter - count);
      break;
    default:
      break;
  }
}

export function getStandTotal(stand: QueueStandState): number {
  return (
    stand.raw + stand.cooked + stand.cornbread + stand.cheese + stand.butter
  );
}

export function getStandRottenTotal(stand: QueueStandState): number {
  return (
    stand.rawRotten +
    stand.cookedRotten +
    stand.cornbreadRotten +
    stand.cheeseRotten +
    stand.butterRotten
  );
}

export function hasStandProduct(
  stand: QueueStandState,
  product: ProductId,
): boolean {
  return getStandProduct(stand, product) > 0;
}

/** True when the customer still has any unfulfilled order line. */
export function hasPendingOrder(customer: {
  order: readonly OrderLine[];
  remaining: number;
}): boolean {
  return (
    customer.remaining > 0 && customer.order.some((line) => line.remaining > 0)
  );
}

export function getOrderTotal(order: readonly OrderLine[]): number {
  return order.reduce((total, line) => total + line.count, 0);
}

export function getOrderRemaining(order: readonly OrderLine[]): number {
  return order.reduce((total, line) => total + line.remaining, 0);
}

export function createOrderLine(product: ProductId, count: number): OrderLine {
  return { product, count, remaining: count };
}

/** Builds the shop/kitchen helper: product availability for orders. */
export function isSellableProduct(product: ProductId): boolean {
  return SELLABLE_PRODUCTS.includes(product);
}

/** Generic kitchen product stock helpers (cornmeal/milk are ingredients). */
export function getKitchenProduct(
  kitchen: KitchenState,
  product: ProductId,
): number {
  switch (product) {
    case 'rawEgg':
      return kitchen.raw;
    case 'cookedEgg':
      return kitchen.cooked;
    case 'cornbread':
      return kitchen.cornbread;
    case 'milk':
      return kitchen.milk;
    case 'cheese':
      return kitchen.cheese;
    case 'butter':
      return kitchen.butter;
    case 'cornmeal':
      return kitchen.cornmeal;
    default:
      return 0;
  }
}

export function getKitchenRotten(
  kitchen: KitchenState,
  product: ProductId,
): number {
  switch (product) {
    case 'rawEgg':
      return kitchen.rawRotten;
    case 'cookedEgg':
      return kitchen.cookedRotten;
    case 'cornbread':
      return kitchen.cornbreadRotten;
    case 'milk':
      return kitchen.milkRotten;
    case 'cheese':
      return kitchen.cheeseRotten;
    case 'butter':
      return kitchen.butterRotten;
    default:
      return 0;
  }
}
