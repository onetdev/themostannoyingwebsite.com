import type {
  KitchenState,
  OrderLine,
  ProductId,
  QueueStandState,
} from '#/game/types';

export function getStandProduct(
  stand: QueueStandState,
  product: ProductId,
): number {
  switch (product) {
    case 'rawEgg':
      return stand.raw;
    case 'cookedEgg':
      return stand.cooked;
    case 'bread':
      return stand.bread;
    case 'milk':
      return stand.milk;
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
    case 'bread':
      return stand.breadRotten;
    case 'milk':
      return stand.milkRotten;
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
    case 'bread':
      stand.bread += count;
      break;
    case 'milk':
      stand.milk += count;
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
    case 'bread':
      stand.bread = Math.max(0, stand.bread - count);
      break;
    case 'milk':
      stand.milk = Math.max(0, stand.milk - count);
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
    stand.raw +
    stand.cooked +
    stand.bread +
    stand.milk +
    stand.cheese +
    stand.butter
  );
}

export function getStandRottenTotal(stand: QueueStandState): number {
  return (
    stand.rawRotten +
    stand.cookedRotten +
    stand.breadRotten +
    stand.milkRotten +
    stand.cheeseRotten +
    stand.butterRotten
  );
}

export function getOrderRemaining(order: readonly OrderLine[]): number {
  return order.reduce((total, line) => total + line.remaining, 0);
}

export function createOrderLine(product: ProductId, count: number): OrderLine {
  return { product, count, remaining: count };
}

/** Generic kitchen product stock helpers (flour/milk are ingredients). */
export function getKitchenProduct(
  kitchen: KitchenState,
  product: ProductId,
): number {
  switch (product) {
    case 'rawEgg':
      return kitchen.raw;
    case 'cookedEgg':
      return kitchen.cooked;
    case 'bread':
      return kitchen.bread;
    case 'milk':
      return kitchen.milk;
    case 'cheese':
      return kitchen.cheese;
    case 'butter':
      return kitchen.butter;
    case 'flour':
      return kitchen.flour;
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
    case 'flour':
      return kitchen.flourRotten;
    case 'bread':
      return kitchen.breadRotten;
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
