import { LAMP_POSTS } from '#/game/progression';

export const LAMP_STATION_IDS = LAMP_POSTS.map(
  (_post, index) => `lamp-${index}`,
);
