import { compile } from 'path-to-regexp';
import type { RouteAlias } from '@/schemas';

const routeAliasToPathMap: Record<RouteAlias, string> = {
  'article.single': '/articles/:slug',
  articles: '/articles',
  'author.single': '/authors/:slug',
  debug: '/debug',
  'flaim-a-phone': '/flaim-a-phone',
  'games.egg-tower': '/games/egg-tower',
  'hot-things': '/hot-things',
  'only-spams': '/only-spams',
  'plans.cancellation': '/plans/cancellation',
  'plans.special-deal': '/plans/special-deal',
  'privacy-policy': '/privacy-policy',
  'short.single': '/shorts/:slug',
  shorts: '/shorts',
  'terms-of-use': '/terms-of-use',
  'user.login': '/user/login',
  'user.password-reminder': '/user/password-reminder',
  'user.profile': '/user/profile',
  'user.signup': '/user/signup',
  about: '/about',
  achievements: '/achievements',
  admin: '/admin',
  contact: '/contact',
  dilf: '/dilf',
  donate: '/donate',
  experiments: '/experiments',
  home: '/',
  plans: '/plans',
  search: '/search',
  settings: '/settings',
  virgin: '/virgin',
};

export const resolvePathForRouteAlias = (param: RouteAliasParams) => {
  if (typeof param === 'string') {
    return routeAliasToPathMap[param];
  }

  if (typeof param === 'object' && 'raw' in param) {
    return param.raw;
  }

  const routeTemplate = routeAliasToPathMap[param.alias];
  return compile(routeTemplate)(param.params);
};
