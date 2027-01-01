import {
  faBasketShopping,
  faBottleDroplet,
  faBreadSlice,
  faBridgeWater,
  faBroom,
  faBullhorn,
  faCat,
  faCow,
  faCrow,
  faDog,
  faDove,
  faDroplet,
  faEgg,
  faFish,
  faHouseChimney,
  faKitchenSet,
  faLayerGroup,
  faLightbulb,
  faMoon,
  faScissors,
  faServer,
  faSnowflake,
  faStore,
  faTractor,
  faTrashCan,
  faTruckFast,
  faWarehouse,
  faWheatAwn,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import type { PurchaseStation, PurchaseStationKind } from '#/game';
import {
  type AUTOMATION_ORDER,
  automationIdForStationId,
} from '#/game/progression';
import type { PurchaseId } from '#/game/purchases';

export type PadTone = 'upgrade' | 'build' | 'storage' | 'crew' | 'action';

export interface PadPalette {
  border: string;
  fill: string;
}

export const PAD_TONE_PALETTES: Record<PadTone, PadPalette> = {
  upgrade: { border: '#1c486e', fill: 'rgba(33, 95, 148, 0.95)' },
  build: { border: '#7a3a18', fill: 'rgba(158, 79, 37, 0.95)' },
  storage: { border: '#135b57', fill: 'rgba(24, 115, 110, 0.95)' },
  crew: { border: '#4f317f', fill: 'rgba(93, 62, 150, 0.95)' },
  action: { border: '#7c2a3f', fill: 'rgba(156, 57, 83, 0.95)' },
};

export const LOCKED_PAD_PALETTE: PadPalette = {
  border: '#3f4a5a',
  fill: 'rgba(71, 85, 105, 0.94)',
};

export const BANKING_PAD_PALETTE: PadPalette = {
  border: '#e6a326',
  fill: 'rgba(186, 128, 16, 0.95)',
};

export const PAD_ICONS = {
  kitchen: faKitchenSet,
  snowflake: faSnowflake,
  dove: faDove,
  wheat: faWheatAwn,
  tractor: faTractor,
  trash: faTrashCan,
  layers: faLayerGroup,
  warehouse: faWarehouse,
  coop: faHouseChimney,
  cow: faCow,
  bread: faBreadSlice,
  droplet: faDroplet,
  dog: faDog,
  bridge: faBridgeWater,
  server: faServer,
  scissors: faScissors,
  lamp: faLightbulb,
  duck: faCrow,
  fish: faFish,
  egg: faEgg,
  milk: faBottleDroplet,
  basket: faBasketShopping,
  store: faStore,
  broom: faBroom,
  cat: faCat,
  bullhorn: faBullhorn,
  truck: faTruckFast,
  moon: faMoon,
} as const satisfies Record<string, IconDefinition>;

export type PadIconKey = keyof typeof PAD_ICONS;

export interface PadStyle {
  tone: PadTone;
  icon: PadIconKey;
}

const UPGRADE_PAD_ICONS: Record<PurchaseId, PadIconKey> = {
  kitchen: 'kitchen',
  'cold-cellar': 'snowflake',
  'chicken-area': 'dove',
  silo: 'wheat',
  harvester: 'tractor',
  trash: 'trash',
  barn: 'warehouse',
  scythe: 'scissors',
  'egg-storage': 'egg',
  bakery: 'bread',
  'bread-storage': 'bread',
  'cattle-area': 'cow',
  'milk-storage': 'milk',
  well: 'droplet',
  'dog-house': 'dog',
  dog: 'dog',
  pier: 'bridge',
  duck: 'duck',
  fish: 'fish',
  'data-center': 'server',
};

const HIRE_PAD_ICONS: Record<(typeof AUTOMATION_ORDER)[number], PadIconKey> = {
  autoCollector: 'basket',
  autoCook: 'kitchen',
  marketRunner: 'store',
  autoTrash: 'broom',
  feeder: 'wheat',
  cat: 'cat',
  milkHand: 'milk',
  shopkeeper: 'store',
};

const PAD_KIND_STYLES: Record<PurchaseStationKind, PadStyle> = {
  upgrade: { tone: 'upgrade', icon: 'kitchen' },
  'coop-hen': { tone: 'build', icon: 'dove' },
  'egg-storage': { tone: 'storage', icon: 'egg' },
  'bread-storage': { tone: 'storage', icon: 'bread' },
  'milk-storage': { tone: 'storage', icon: 'milk' },
  automation: { tone: 'crew', icon: 'basket' },
  'data-center': { tone: 'build', icon: 'server' },
  'data-center-block': { tone: 'upgrade', icon: 'layers' },
  'barn-plot': { tone: 'build', icon: 'warehouse' },
  'chicken-area': { tone: 'build', icon: 'coop' },
  silo: { tone: 'build', icon: 'wheat' },
  scythe: { tone: 'build', icon: 'scissors' },
  bakery: { tone: 'build', icon: 'bread' },
  'cold-cellar': { tone: 'build', icon: 'snowflake' },
  'cattle-area': { tone: 'build', icon: 'cow' },
  marketing: { tone: 'action', icon: 'bullhorn' },
  lamp: { tone: 'build', icon: 'lamp' },
  cow: { tone: 'build', icon: 'cow' },
  well: { tone: 'build', icon: 'droplet' },
  'dog-house': { tone: 'build', icon: 'dog' },
  dog: { tone: 'build', icon: 'dog' },
  pier: { tone: 'build', icon: 'bridge' },
  duck: { tone: 'build', icon: 'duck' },
  fish: { tone: 'build', icon: 'fish' },
  'request-truck': { tone: 'action', icon: 'truck' },
};

export function resolvePadStyle(
  station: Pick<PurchaseStation, 'id' | 'kind' | 'purchaseId'>,
): PadStyle {
  if (station.purchaseId) {
    const nextLevel = station.kind === 'upgrade';
    const base = PAD_KIND_STYLES[station.kind];
    return {
      tone: nextLevel ? 'upgrade' : base.tone,
      icon: UPGRADE_PAD_ICONS[station.purchaseId] ?? base.icon,
    };
  }
  if (station.kind === 'automation') {
    const automationId = automationIdForStationId(station.id);
    if (automationId) {
      return { tone: 'crew', icon: HIRE_PAD_ICONS[automationId] };
    }
  }
  return PAD_KIND_STYLES[station.kind];
}

export interface PadSurfaceState {
  locked: boolean;
  banking: boolean;
}

export function resolvePadPalette(
  tone: PadTone,
  state: PadSurfaceState,
): PadPalette {
  if (state.locked) {
    return LOCKED_PAD_PALETTE;
  }
  if (state.banking) {
    return BANKING_PAD_PALETTE;
  }
  return PAD_TONE_PALETTES[tone];
}
