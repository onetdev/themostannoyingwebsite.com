import type { ExperimentCategory } from '@/platform/experiments';

/**
 * Category colour edges. These use the existing semantic status tokens so the
 * wall follows the active theme without adding new palette variables.
 */
export const EXPERIMENT_CATEGORY_CLASSES: Record<ExperimentCategory, string> = {
  visualChaos: 'bg-tertiary',
  interactionSabotage: 'bg-primary-alt',
  popupsAndOverlays: 'bg-warning',
  browserHijacking: 'bg-error',
};

/**
 * Full-cell treatment used while an experiment is active. The fill is painted
 * by the cell's `::before` layer (inset by the border width) so the translucent
 * border composites over the neutral card surface instead of the category
 * colour. Keeping the foreground token paired with each background keeps
 * labels readable.
 */
export const EXPERIMENT_ACTIVE_CLASSES: Record<ExperimentCategory, string> = {
  visualChaos: 'text-tertiary-foreground before:bg-tertiary',
  interactionSabotage: 'text-primary-foreground before:bg-primary-alt',
  popupsAndOverlays: 'text-warning-foreground before:bg-warning',
  browserHijacking: 'text-error-foreground before:bg-error',
};
