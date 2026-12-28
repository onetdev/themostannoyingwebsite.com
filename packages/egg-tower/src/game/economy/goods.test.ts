import { createInitialState } from '#/game/sim/create-state';
import type { KitchenState, QueueStandState } from '#/game/types';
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

function emptyKitchen(): KitchenState {
  return {
    ...createInitialState().kitchen,
    raw: 0,
    cooked: 0,
    rawRotten: 0,
    cookedRotten: 0,
    flourRotten: 0,
    flour: 0,
    bread: 0,
    milk: 0,
    milkRotten: 0,
    cheese: 0,
    butter: 0,
    breadRotten: 0,
    cheeseRotten: 0,
    butterRotten: 0,
  };
}

describe('goods stock helpers', () => {
  it('adds and takes every sellable stand product by product id', () => {
    const stand = emptyStand();
    addStandProduct(stand, 'rawEgg', 4);
    addStandProduct(stand, 'cookedEgg', 3);
    addStandProduct(stand, 'bread', 2);
    addStandProduct(stand, 'milk', 1);
    addStandProduct(stand, 'cheese', 5);
    addStandProduct(stand, 'butter', 2);
    expect(getStandProduct(stand, 'rawEgg')).toBe(4);
    expect(getStandProduct(stand, 'cookedEgg')).toBe(3);
    expect(getStandProduct(stand, 'bread')).toBe(2);
    expect(getStandProduct(stand, 'milk')).toBe(1);
    expect(getStandProduct(stand, 'cheese')).toBe(5);
    expect(getStandProduct(stand, 'butter')).toBe(2);
    expect(getStandTotal(stand)).toBe(17);
  });

  it('ignores ingredients that only exist in the kitchen', () => {
    const stand = emptyStand();
    addStandProduct(stand, 'flour', 2);
    addStandProduct(stand, 'wheat', 2);
    expect(getStandProduct(stand, 'flour')).toBe(0);
    expect(getStandProduct(stand, 'wheat')).toBe(0);
    expect(getStandTotal(stand)).toBe(0);
  });

  it('takes stock without going negative and clamps over-takes', () => {
    const stand = emptyStand();
    addStandProduct(stand, 'rawEgg', 3);
    takeStandProduct(stand, 'rawEgg', 2);
    expect(getStandProduct(stand, 'rawEgg')).toBe(1);
    takeStandProduct(stand, 'rawEgg', 99);
    expect(getStandProduct(stand, 'rawEgg')).toBe(0);
    takeStandProduct(stand, 'milk', 5);
    expect(getStandProduct(stand, 'milk')).toBe(0);
    expect(getStandTotal(stand)).toBe(0);
  });

  it('tracks rotten stock separately from fresh stock', () => {
    const stand = emptyStand();
    stand.rawRotten = 2;
    stand.cookedRotten = 1;
    stand.breadRotten = 1;
    stand.milkRotten = 1;
    stand.cheeseRotten = 1;
    stand.butterRotten = 1;
    expect(getStandRotten(stand, 'rawEgg')).toBe(2);
    expect(getStandRotten(stand, 'cookedEgg')).toBe(1);
    expect(getStandRotten(stand, 'bread')).toBe(1);
    expect(getStandRotten(stand, 'milk')).toBe(1);
    expect(getStandRotten(stand, 'cheese')).toBe(1);
    expect(getStandRotten(stand, 'butter')).toBe(1);
    expect(getStandRotten(stand, 'flour')).toBe(0);
    expect(getStandRottenTotal(stand)).toBe(7);
    expect(getStandTotal(stand)).toBe(0);
  });

  it('reads kitchen fresh and rotten stock', () => {
    const kitchen = {
      ...emptyKitchen(),
      raw: 3,
      rawRotten: 1,
      cooked: 4,
      cookedRotten: 2,
      bread: 1,
      breadRotten: 3,
      flour: 5,
      flourRotten: 2,
      milk: 2,
      milkRotten: 4,
      cheese: 6,
      cheeseRotten: 1,
      butter: 7,
      butterRotten: 1,
    };
    expect(getKitchenProduct(kitchen, 'rawEgg')).toBe(3);
    expect(getKitchenProduct(kitchen, 'cookedEgg')).toBe(4);
    expect(getKitchenProduct(kitchen, 'bread')).toBe(1);
    expect(getKitchenProduct(kitchen, 'flour')).toBe(5);
    expect(getKitchenProduct(kitchen, 'milk')).toBe(2);
    expect(getKitchenProduct(kitchen, 'cheese')).toBe(6);
    expect(getKitchenProduct(kitchen, 'butter')).toBe(7);
    expect(getKitchenRotten(kitchen, 'rawEgg')).toBe(1);
    expect(getKitchenRotten(kitchen, 'cookedEgg')).toBe(2);
    expect(getKitchenRotten(kitchen, 'bread')).toBe(3);
    expect(getKitchenRotten(kitchen, 'flour')).toBe(2);
    expect(getKitchenRotten(kitchen, 'milk')).toBe(4);
    expect(getKitchenRotten(kitchen, 'cheese')).toBe(1);
    expect(getKitchenRotten(kitchen, 'butter')).toBe(1);
  });

  it('returns zero for wheat in the kitchen (silo-only stock)', () => {
    const kitchen = emptyKitchen();
    expect(getKitchenProduct(kitchen, 'wheat')).toBe(0);
    expect(getKitchenRotten(kitchen, 'wheat')).toBe(0);
  });

  it('tracks order line remaining counts', () => {
    const lines = [
      { ...createOrderLine('rawEgg', 3), remaining: 1 },
      createOrderLine('cheese', 2),
    ];
    expect(getOrderRemaining(lines)).toBe(3);
    expect(createOrderLine('butter', 4)).toEqual({
      product: 'butter',
      count: 4,
      remaining: 4,
    });
  });
});
