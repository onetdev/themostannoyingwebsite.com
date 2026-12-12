import { defineExperiments } from '@/core/experiments/facade';

/**
 * Marketing experiments: promotional chrome and interruption funnels owned by
 * this feature.
 */
export const marketingExperiments = defineExperiments('marketing', {
  'promotions.flaps': {
    category: 'visualChaos',
    exposure: 'public',
    defaultEnabled: false,
    order: 50,
    labelKey: 'marketing.experiments.items.promotionsFlaps.label',
    hintKey: 'marketing.experiments.items.promotionsFlaps.hint',
    shortKey: 'marketing.experiments.items.promotionsFlaps.short',
  },
  'promotions.oneByOne': {
    category: 'interruptions',
    exposure: 'public',
    defaultEnabled: true,
    order: 30,
    labelKey: 'marketing.experiments.items.promotionsOneByOne.label',
    hintKey: 'marketing.experiments.items.promotionsOneByOne.hint',
    shortKey: 'marketing.experiments.items.promotionsOneByOne.short',
  },
  newsletterModal: {
    category: 'interruptions',
    exposure: 'public',
    defaultEnabled: false,
    order: 10,
    labelKey: 'marketing.experiments.items.newsletterModal.label',
    hintKey: 'marketing.experiments.items.newsletterModal.hint',
    shortKey: 'marketing.experiments.items.newsletterModal.short',
  },
  wheelOfFortune: {
    category: 'interruptions',
    exposure: 'public',
    defaultEnabled: true,
    order: 20,
    labelKey: 'marketing.experiments.items.wheelOfFortune.label',
    hintKey: 'marketing.experiments.items.wheelOfFortune.hint',
    shortKey: 'marketing.experiments.items.wheelOfFortune.short',
  },
  'promotions.detectAdblocker': {
    category: 'interruptions',
    exposure: 'public',
    defaultEnabled: false,
    order: 50,
    labelKey: 'marketing.experiments.items.promotionsDetectAdblocker.label',
    hintKey: 'marketing.experiments.items.promotionsDetectAdblocker.hint',
    shortKey: 'marketing.experiments.items.promotionsDetectAdblocker.short',
  },
});
