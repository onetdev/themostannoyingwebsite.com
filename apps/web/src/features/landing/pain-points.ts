import type { PUBLIC_PAIN_POINT_LIST } from '@/stores';

type PublicPainPoint = (typeof PUBLIC_PAIN_POINT_LIST)[number];

/**
 * Categories match the groups used by the Settings page. Keeping the catalog
 * aligned with that surface means the home experiment wall and the settings
 * toggles describe the same experiments with the same copy.
 */
export const PAIN_POINT_CATEGORIES = [
  'visualChaos',
  'uiSabotage',
  'interruptions',
  'browserHijacking',
] as const;

export type PainPointCategory = (typeof PAIN_POINT_CATEGORIES)[number];

export type PainPointCatalogItem = {
  /** Flag key in the pain preferences store. */
  key: PublicPainPoint;
  category: PainPointCategory;
  /** Existing copy from the Settings page. */
  labelKey: AppTranslationKey;
  hintKey: AppTranslationKey;
  /** Short mono code rendered inside the experiment cell. */
  shortKey: AppTranslationKey;
};

/**
 * Ordered by category so the wall reads as four colour-coded families. The
 * order inside each family follows the Settings page.
 */
export const PAIN_POINT_CATALOG = [
  {
    key: 'screensaver',
    category: 'visualChaos',
    labelKey: 'user.optionalPainPoints.screensaver.label',
    hintKey: 'user.optionalPainPoints.screensaver.hint',
    shortKey: 'landing.experiments.items.screensaver.short',
  },
  {
    key: 'deadPixel',
    category: 'visualChaos',
    labelKey: 'user.optionalPainPoints.deadPixel.label',
    hintKey: 'user.optionalPainPoints.deadPixel.hint',
    shortKey: 'landing.experiments.items.deadPixel.short',
  },
  {
    key: 'possessedCursor',
    category: 'visualChaos',
    labelKey: 'user.optionalPainPoints.possessedCursor.label',
    hintKey: 'user.optionalPainPoints.possessedCursor.hint',
    shortKey: 'landing.experiments.items.possessedCursor.short',
  },
  {
    key: 'stickyVideo',
    category: 'visualChaos',
    labelKey: 'user.optionalPainPoints.stickyVideoPlayer.label',
    hintKey: 'user.optionalPainPoints.stickyVideoPlayer.hint',
    shortKey: 'landing.experiments.items.stickyVideo.short',
  },
  {
    key: 'promotions.flaps',
    category: 'visualChaos',
    labelKey: 'user.optionalPainPoints.backgroundAdflaps.label',
    hintKey: 'user.optionalPainPoints.backgroundAdflaps.hint',
    shortKey: 'landing.experiments.items.promotionsFlaps.short',
  },
  {
    key: 'promotions.oneByOne',
    category: 'visualChaos',
    labelKey: 'user.optionalPainPoints.flaimAPHoneAd.label',
    hintKey: 'user.optionalPainPoints.flaimAPHoneAd.hint',
    shortKey: 'landing.experiments.items.promotionsOneByOne.short',
  },
  {
    key: 'disableContextMenu',
    category: 'uiSabotage',
    labelKey: 'user.optionalPainPoints.disableContextMenu.label',
    hintKey: 'user.optionalPainPoints.disableContextMenu.hint',
    shortKey: 'landing.experiments.items.disableContextMenu.short',
  },
  {
    key: 'clipboardMarker',
    category: 'uiSabotage',
    labelKey: 'user.optionalPainPoints.clipboardBrandingMark.label',
    hintKey: 'user.optionalPainPoints.clipboardBrandingMark.hint',
    shortKey: 'landing.experiments.items.clipboardMarker.short',
  },
  {
    key: 'searchDelay',
    category: 'uiSabotage',
    labelKey: 'user.optionalPainPoints.searchDelay.label',
    hintKey: 'user.optionalPainPoints.searchDelay.hint',
    shortKey: 'landing.experiments.items.searchDelay.short',
  },
  {
    key: 'historySpam',
    category: 'uiSabotage',
    labelKey: 'user.optionalPainPoints.historySpam.label',
    hintKey: 'user.optionalPainPoints.historySpam.hint',
    shortKey: 'landing.experiments.items.historySpam.short',
  },
  {
    key: 'newsletterModal',
    category: 'interruptions',
    labelKey: 'user.optionalPainPoints.newsletterModal.label',
    hintKey: 'user.optionalPainPoints.newsletterModal.hint',
    shortKey: 'landing.experiments.items.newsletterModal.short',
  },
  {
    key: 'wheelOfFortune',
    category: 'interruptions',
    labelKey: 'user.optionalPainPoints.wheelOfFortune.label',
    hintKey: 'user.optionalPainPoints.wheelOfFortune.hint',
    shortKey: 'landing.experiments.items.wheelOfFortune.short',
  },
  {
    key: 'exitPrompt',
    category: 'interruptions',
    labelKey: 'user.optionalPainPoints.exitPrompt.label',
    hintKey: 'user.optionalPainPoints.exitPrompt.hint',
    shortKey: 'landing.experiments.items.exitPrompt.short',
  },
  {
    key: 'contentPaywall',
    category: 'interruptions',
    labelKey: 'user.optionalPainPoints.contentPaywall.label',
    hintKey: 'user.optionalPainPoints.contentPaywall.hint',
    shortKey: 'landing.experiments.items.contentPaywall.short',
  },
  {
    key: 'promotions.detectAdblocker',
    category: 'interruptions',
    labelKey: 'user.optionalPainPoints.detectAdblocker.label',
    hintKey: 'user.optionalPainPoints.detectAdblocker.hint',
    shortKey: 'landing.experiments.items.promotionsDetectAdblocker.short',
  },
  {
    key: 'mockChat',
    category: 'interruptions',
    labelKey: 'user.optionalPainPoints.mockSupportChat.label',
    hintKey: 'user.optionalPainPoints.mockSupportChat.hint',
    shortKey: 'landing.experiments.items.mockChat.short',
  },
  {
    key: 'ratingDialog',
    category: 'interruptions',
    labelKey: 'user.optionalPainPoints.ratingDialog.label',
    hintKey: 'user.optionalPainPoints.ratingDialog.hint',
    shortKey: 'landing.experiments.items.ratingDialog.short',
  },
  {
    key: 'pageTitle.inactiveArrayPaged',
    category: 'browserHijacking',
    labelKey: 'user.optionalPainPoints.pageTitleInactiveArrayPaged.label',
    hintKey: 'user.optionalPainPoints.pageTitleInactiveArrayPaged.hint',
    shortKey: 'landing.experiments.items.pageTitleInactiveArrayPaged.short',
  },
  {
    key: 'notifications',
    category: 'browserHijacking',
    labelKey: 'user.optionalPainPoints.notifications.label',
    hintKey: 'user.optionalPainPoints.notifications.hint',
    shortKey: 'landing.experiments.items.notifications.short',
  },
  {
    key: 'achievementNotifications',
    category: 'browserHijacking',
    labelKey: 'user.optionalPainPoints.achievementNotifications.label',
    hintKey: 'user.optionalPainPoints.achievementNotifications.hint',
    shortKey: 'landing.experiments.items.achievementNotifications.short',
  },
] as const satisfies readonly PainPointCatalogItem[];

/**
 * Category colour edges. These use the existing semantic status tokens so the
 * wall follows the active theme without adding new palette variables.
 */
export const PAIN_POINT_CATEGORY_CLASSES: Record<PainPointCategory, string> = {
  visualChaos: 'bg-tertiary',
  uiSabotage: 'bg-primary-alt',
  interruptions: 'bg-warning',
  browserHijacking: 'bg-error',
};

/**
 * Full-cell treatment used while an experiment is active. The fill is painted
 * by the cell's `::before` layer (inset by the border width) so the translucent
 * border composites over the neutral card surface instead of the category
 * colour. Keeping the foreground token paired with each background keeps
 * labels readable.
 */
export const PAIN_POINT_ACTIVE_CLASSES: Record<PainPointCategory, string> = {
  visualChaos: 'text-tertiary-foreground before:bg-tertiary',
  uiSabotage: 'text-primary-foreground before:bg-primary-alt',
  interruptions: 'text-warning-foreground before:bg-warning',
  browserHijacking: 'text-error-foreground before:bg-error',
};
