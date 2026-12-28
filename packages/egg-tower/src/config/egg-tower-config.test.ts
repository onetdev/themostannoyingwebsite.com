import { EGG_TOWER_CONFIG } from '#/config';

describe('EGG_TOWER_CONFIG', () => {
  it('keeps the core clock and economy tunables in one place', () => {
    expect(EGG_TOWER_CONFIG.clock.dayLengthSeconds).toBe(240);
    expect(EGG_TOWER_CONFIG.clock.maxStepSeconds).toBe(0.1);
    expect(EGG_TOWER_CONFIG.economy.starterCash).toBe(50);
    expect(EGG_TOWER_CONFIG.buildings.silo.upgradeCosts).toEqual([27, 65]);
    expect(EGG_TOWER_CONFIG.customers.queue.slots).toBe(7);
    expect(EGG_TOWER_CONFIG.truck.capacity).toBe(40);
    expect(EGG_TOWER_CONFIG.weasels.maxActive).toBe(2);
    expect(EGG_TOWER_CONFIG.render.camera.defaultVisibleCells).toBe(14);
  });

  it('exposes a stable save identity and asset version', () => {
    expect(EGG_TOWER_CONFIG.persistence.saveVersion).toBe(7);
    expect(EGG_TOWER_CONFIG.persistence.saveKey).toBe('egg-tower-save-v7');
    expect(EGG_TOWER_CONFIG.render.glb.basePath).toBe(
      '/assets/egg-tower/models',
    );
  });
});
