import {
  LAMP_POSTS,
  type UpgradeId,
  upgradeStationId,
} from '#/game/progression';

export const MARKETING_STATION_ID = 'marketing';
export const LAMP_STATION_IDS = LAMP_POSTS.map(
  (_post, index) => `lamp-${index}`,
);
export const COW_STATION_ID = 'cow';
export const CATTLE_AREA_STATION_ID = 'cattle-area';
export const WELL_STATION_ID = 'well-irrigation';
export const DOG_HOUSE_STATION_ID = 'dog-house';
export const PIER_STATION_ID = 'pier';
export const DUCK_STATION_ID = 'duck';
export const FISH_STATION_ID = 'fish';
export const COLD_CELLAR_STATION_ID = 'cold-cellar';
export const BARN_STATION_ID = 'barn-plot';
export const CHICKEN_AREA_STATION_ID = 'chicken-area';
export const BAKERY_STATION_ID = 'bakery';
export const SCYTHE_STATION_ID = 'scythe';
export const DATA_CENTER_STATION_ID = 'data-center';
export const ADD_HEN_STATION_ID = 'add-hen';
export const EGG_STORAGE_STATION_ID = 'egg-storage';
export const BREAD_STORAGE_STATION_ID = 'bread-storage';
export const MILK_STORAGE_STATION_ID = 'milk-storage';
export const AUTOMATION_STATION_ID = 'automation';
export const REQUEST_TRUCK_STATION_ID = 'request-truck';
export const upgradeStation = upgradeStationId;
export type { UpgradeId };
