import * as z from 'zod';

const RouteAliasList = [
  'about',
  'achievements',
  'admin',
  'article.single',
  'articles',
  'author.single',
  'contact',
  'debug',
  'dilf',
  'donate',
  'experiments',
  'flaim-a-phone',
  'games.egg-tower',
  'home',
  'hot-things',
  'only-spams',
  'plans.cancellation',
  'plans.special-deal',
  'plans',
  'privacy-policy',
  'search',
  'settings',
  'short.single',
  'shorts',
  'terms-of-use',
  'user.login',
  'user.password-reminder',
  'user.profile',
  'user.signup',
  'virgin',
] as const;

export const RouteAliasSchema = z.enum(RouteAliasList);

export type RouteAlias = (typeof RouteAliasList)[number];
