import {
  AUTOMATION_ORDER,
  automationStationId,
  type PurchaseStationKind,
  UPGRADE_ORDER,
  upgradeStationId,
} from '../../game';
import {
  BANKING_PAD_PALETTE,
  LOCKED_PAD_PALETTE,
  PAD_ICONS,
  PAD_TONE_PALETTES,
  type PadTone,
  resolvePadPalette,
  resolvePadStyle,
} from './pad-style';

const EXPECTED_KIND_TONES: Record<PurchaseStationKind, PadTone> = {
  upgrade: 'upgrade',
  'coop-hen': 'build',
  'egg-storage': 'storage',
  'bread-storage': 'storage',
  'milk-storage': 'storage',
  automation: 'crew',
  'data-center': 'build',
  'data-center-block': 'upgrade',
  'barn-plot': 'build',
  'chicken-area': 'build',
  silo: 'build',
  scythe: 'build',
  bakery: 'build',
  'cold-cellar': 'build',
  'cattle-area': 'build',
  marketing: 'action',
  lamp: 'build',
  cow: 'build',
  well: 'build',
  'dog-house': 'build',
  pier: 'build',
  duck: 'build',
  fish: 'build',
  'request-truck': 'action',
};

function stationForKind(kind: PurchaseStationKind) {
  if (kind === 'upgrade') {
    return { id: upgradeStationId('kitchen'), kind };
  }
  if (kind === 'automation') {
    return { id: automationStationId('cat'), kind };
  }
  return { id: kind, kind };
}

describe('pad style', () => {
  it('maps every station kind to its family tone', () => {
    for (const [kind, tone] of Object.entries(EXPECTED_KIND_TONES)) {
      const style = resolvePadStyle(
        stationForKind(kind as PurchaseStationKind),
      );
      expect(style.tone).toBe(tone);
    }
  });

  it('uses a distinct icon for each upgrade track', () => {
    const icons = UPGRADE_ORDER.map(
      (id) =>
        resolvePadStyle({ id: upgradeStationId(id), kind: 'upgrade' }).icon,
    );
    expect(new Set(icons).size).toBe(UPGRADE_ORDER.length);
    expect(
      resolvePadStyle({ id: 'datacenter-block', kind: 'data-center-block' }),
    ).toEqual({ tone: 'upgrade', icon: 'layers' });
  });

  it('uses a distinct icon for each automation hire', () => {
    const icons = AUTOMATION_ORDER.map(
      (id) =>
        resolvePadStyle({ id: automationStationId(id), kind: 'automation' })
          .icon,
    );
    expect(new Set(icons).size).toBe(AUTOMATION_ORDER.length);
    for (const style of icons) {
      expect(style).toBeDefined();
    }
  });

  it('keeps locked and banking state precedence over family tones', () => {
    const tones = Object.keys(PAD_TONE_PALETTES) as PadTone[];
    for (const tone of tones) {
      expect(resolvePadPalette(tone, { locked: false, banking: false })).toBe(
        PAD_TONE_PALETTES[tone],
      );
      expect(resolvePadPalette(tone, { locked: false, banking: true })).toBe(
        BANKING_PAD_PALETTE,
      );
      expect(resolvePadPalette(tone, { locked: true, banking: false })).toBe(
        LOCKED_PAD_PALETTE,
      );
      expect(resolvePadPalette(tone, { locked: true, banking: true })).toBe(
        LOCKED_PAD_PALETTE,
      );
    }
  });

  it('registers renderable glyph path data for every icon', () => {
    for (const [key, icon] of Object.entries(PAD_ICONS)) {
      const pathData = icon.icon[4];
      expect({ key, hasPath: pathData.length > 0 }).toEqual({
        key,
        hasPath: true,
      });
      expect(icon.icon[0]).toBeGreaterThan(0);
      expect(icon.icon[1]).toBeGreaterThan(0);
    }
  });
});
