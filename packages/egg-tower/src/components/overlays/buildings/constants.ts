import { LAMP_POSTS } from '#/game/progression';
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
