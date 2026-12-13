import { defineExperiments } from '@/platform/experiments/facade';

/**
 * Marketing experiments: promotional chrome and interruption funnels owned by
 * this feature.
 */
export const marketingExperiments = defineExperiments({
  'promotions.flaps': {
    category: 'visualChaos',
    exposure: 'public',
    defaultEnabled: false,
    order: 50,
    labelKey: 'marketing.experiments.promotionsFlaps.label',
    hintKey: 'marketing.experiments.promotionsFlaps.hint',
    shortCode: 'FLAP',
  },
  'promotions.oneByOne': {
    category: 'popupsAndOverlays',
    exposure: 'public',
    defaultEnabled: true,
    order: 30,
    labelKey: 'marketing.experiments.promotionsOneByOne.label',
    hintKey: 'marketing.experiments.promotionsOneByOne.hint',
    shortCode: 'FLAM',
  },
  newsletterModal: {
    category: 'popupsAndOverlays',
    exposure: 'public',
    defaultEnabled: false,
    order: 10,
    labelKey: 'marketing.experiments.newsletterModal.label',
    hintKey: 'marketing.experiments.newsletterModal.hint',
    shortCode: 'NEWS',
  },
  wheelOfFortune: {
    category: 'popupsAndOverlays',
    exposure: 'public',
    defaultEnabled: true,
    order: 20,
    labelKey: 'marketing.experiments.wheelOfFortune.label',
    hintKey: 'marketing.experiments.wheelOfFortune.hint',
    shortCode: 'WHEL',
  },
  'promotions.detectAdblocker': {
    category: 'popupsAndOverlays',
    exposure: 'public',
    defaultEnabled: false,
    order: 50,
    labelKey: 'marketing.experiments.promotionsDetectAdblocker.label',
    hintKey: 'marketing.experiments.promotionsDetectAdblocker.hint',
    shortCode: 'ADBL',
  },
});
