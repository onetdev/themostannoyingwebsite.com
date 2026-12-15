import type { ExperimentCategory } from '@/platform/experiments';

/**
 * Category colour accents owned by the standalone experiments page. The page
 * keeps its own card presentation so preview animations can be added here
 * without coupling to the home experiment wall.
 */
export const EXPERIMENT_CARD_ACCENT_CLASSES: Record<
  ExperimentCategory,
  string
> = {
  visualChaos: 'bg-tertiary',
  interactionSabotage: 'bg-primary-alt',
  popupsAndOverlays: 'bg-warning',
  browserHijacking: 'bg-error',
};

export const EXPERIMENT_CARD_GLOW_COLORS: Record<ExperimentCategory, string> = {
  visualChaos: 'var(--tertiary)',
  interactionSabotage: 'var(--primary-alt)',
  popupsAndOverlays: 'var(--warning)',
  browserHijacking: 'var(--error)',
};
