import { economyConfig } from '#/config';
import { syncPadLoop } from './pad-sfx';

describe('syncPadLoop', () => {
  it('is none without dwell and dwell while funding', () => {
    expect(syncPadLoop('none', null)).toBe('none');
    expect(syncPadLoop('none', { elapsed: 0 })).toBe('none');
    expect(syncPadLoop('none', { elapsed: 0.1 })).toBe('dwell');
    expect(syncPadLoop('dwell', { elapsed: 0.1 })).toBe('dwell');
  });

  it('switches to the bank loop once the dwell completes', () => {
    expect(
      syncPadLoop('dwell', {
        elapsed: economyConfig.purchaseBank.dwellSeconds + 0.1,
      }),
    ).toBe('bank');
    expect(
      syncPadLoop('bank', {
        elapsed: economyConfig.purchaseBank.dwellSeconds + 0.5,
      }),
    ).toBe('bank');
  });
});
