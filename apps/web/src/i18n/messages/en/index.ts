import achievements from '@/features/achievements/i18n/en';
import auth from '@/features/auth/i18n/en';
import humanVerification from '@/features/captcha/i18n/en';
import comments from '@/features/comments/i18n/en';
import debug from '@/features/debug/i18n/en';
import disruptions from '@/features/disruptions/i18n/en';
import donation from '@/features/donation/i18n/en';
import editorial from '@/features/editorial/i18n/en';
import experimentsPage from '@/features/experiments/i18n/en';
import hotkeys from '@/features/hotkeys/i18n/en';
import landing from '@/features/landing/i18n/en';
import marketing from '@/features/marketing/i18n/en';
import search from '@/features/search/i18n/en';
import settings from '@/features/settings/i18n/en';
import shorts from '@/features/shorts/i18n/en';
import subscription from '@/features/subscription/i18n/en';
import support from '@/features/support/i18n/en';
// Relative on purpose: the Content API translation sync bundles this entry
// with esbuild and only knows the `@` alias, so a workspace specifier would
// fail there until its extractor adds an `@maw/egg-tower/i18n` alias.
import eggTower from '../../../../../../packages/egg-tower/src/i18n/en';
import common from './common';
import experiments from './experiments';
import metadata from './metadata';

export default {
  achievements,
  auth,
  comments,
  disruptions,
  editorial,
  eggTower,
  donation,
  hotkeys,
  humanVerification,
  landing,
  marketing,
  debug,
  search,
  shorts,
  subscription,
  support,
  settings,
  common,
  experiments,
  experimentsPage,
  metadata,
};
