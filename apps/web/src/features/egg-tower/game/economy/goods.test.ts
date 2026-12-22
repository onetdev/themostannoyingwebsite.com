import { createInitialState } from '../sim/create-state';
import type { QueueStandState } from '../types';
import {
  addStandProduct,
  createOrderLine,
  getKitchenProduct,
  getKitchenRotten,
  getOrderRemaining,
  getStandProduct,
  getStandRotten,
  getStandRottenTotal,
  getStandTotal,
  takeStandProduct,
} from './goods';

function emptyStand(): QueueStandState {
  const { stand } = createInitialState().market;
  return {
    ...stand,
    raw: 0,
    cooked: 0,
    rawRotten: 0,
    cookedRotten: 0,
    bread: 0,
    milk: 0,
    cheese: 0,
    butter: 0,
    breadRotten: 0,
    milkRotten: 0,
    cheeseRotten: 0,
    butterRotten: 0,
  };
}

describe('goods stock helpers', () => {
  it('adds and takes fresh stand products per product id', () => {
    const stand = emptyStand();
    addStandProduct(stand, 'rawEgg', 4);
    addStandProduct(stand, 'bread', 2);
    addStandProduct(stand, 'milk', 3);
    expect(getStandProduct(stand, 'rawEgg')).toBe(4);
    expect(getStandProduct(stand, 'bread')).toBe(2);
    expect(getStandProduct(stand, 'milk')).toBe(3);
    // Ingredients are kitchen-only and stay absent from the stand.
    addStandProduct(stand, 'flour', 2);
    addStandProduct(stand, 'wheat', 2);
    expect(getStandProduct(stand, 'flour')).toBe(0);
    expect(getStandProduct(stand, 'wheat')).toBe(0);
    expect(getStandTotal(stand)).toBe(9);
    takeStandProduct(stand, 'rawEgg', 3);
    expect(getStandProduct(stand, 'rawEgg')).toBe(1);
    takeStandProduct(stand, 'rawEgg', 99);
    expect(getStandProduct(stand, 'rawEgg')).toBe(0);
    takeStandProduct(stand, 'milk', 1);
    expect(getStandProduct(stand, 'milk')).toBe(2);
  });

  it('tracks rotten stock separately', () => {
    const stand = emptyStand();
    stand.rawRotten = 2;
    stand.milkRotten = 1;
    stand.cheeseRotten = 1;
    expect(getStandRotten(stand, 'rawEgg')).toBe(2);
    expect(getStandRotten(stand, 'milk')).toBe(1);
    expect(getStandRotten(stand, 'cheese')).toBe(1);
    expect(getStandRotten(stand, 'flour')).toBe(0);
    expect(getStandRottenTotal(stand)).toBe(4);
    expect(getStandTotal(stand)).toBe(0);
  });

  it('reads kitchen fresh and rotten stock', () => {
    const initial = createInitialState();
    const kitchen = {
      ...initial.kitchen,
      raw: 3,
      rawRotten: 1,
      flour: 5,
      flourRotten: 2,
      milk: 2,
      milkRotten: 4,
    };
    expect(getKitchenProduct(kitchen, 'rawEgg')).toBe(3);
    expect(getKitchenProduct(kitchen, 'flour')).toBe(5);
    expect(getKitchenProduct(kitchen, 'milk')).toBe(2);
    expect(getKitchenRotten(kitchen, 'rawEgg')).toBe(1);
    expect(getKitchenRotten(kitchen, 'flour')).toBe(2);
    expect(getKitchenRotten(kitchen, 'milk')).toBe(4);
  });

  it('tracks order line remaining counts', () => {
    const lines = [
      { ...createOrderLine('rawEgg', 3), remaining: 1 },
      createOrderLine('cheese', 2),
    ];
    expect(getOrderRemaining(lines)).toBe(3);
  });
});
