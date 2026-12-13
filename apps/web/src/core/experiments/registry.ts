import { achievementExperiments } from '@/features/achievements/experiments';
import { contentExperiments } from '@/features/content/experiments';
import { disruptionExperiments } from '@/features/disruptions/experiments';
import { marketingExperiments } from '@/features/marketing/experiments';
import { supportExperiments } from '@/features/support/experiments';
import { userExperiments } from '@/features/user/experiments';
import {
  EXPERIMENT_CATEGORIES,
  type ExperimentCategory,
  type ExperimentDefinition,
  type PublicExperimentDefinition,
} from './facade';

/**
 * Cross-feature composition root. Every fragment here must stay pure data:
 * no store, React, or service imports, so importing the registry never pulls a
 * feature's runtime into another feature's graph.
 */
const contributions = {
  disruptions: disruptionExperiments,
  marketing: marketingExperiments,
  content: contentExperiments,
  support: supportExperiments,
  user: userExperiments,
  achievements: achievementExperiments,
} as const;

type Contributions = typeof contributions;

export type ExperimentKey = {
  [Id in keyof Contributions]: keyof Contributions[Id];
}[keyof Contributions];

export type ExperimentEntry = {
  key: ExperimentKey;
  definition: ExperimentDefinition;
};

export type PublicExperimentEntry = ExperimentEntry & {
  definition: PublicExperimentDefinition;
};

const categoryOrder = new Map<ExperimentCategory, number>(
  EXPERIMENT_CATEGORIES.map((category, index) => [category.id, index] as const),
);

function categoryRank(category: ExperimentCategory): number {
  const rank = categoryOrder.get(category);

  if (rank === undefined) {
    throw new Error(`Unknown experiment category "${category}"`);
  }

  return rank;
}

function compareExperiments(a: ExperimentEntry, b: ExperimentEntry): number {
  const categoryDelta =
    categoryRank(a.definition.category) - categoryRank(b.definition.category);

  if (categoryDelta !== 0) {
    return categoryDelta;
  }

  if (a.definition.order !== b.definition.order) {
    return a.definition.order - b.definition.order;
  }

  return a.key.localeCompare(b.key);
}

function flattenContributions(): ExperimentEntry[] {
  const entries: ExperimentEntry[] = [];

  for (const contribution of Object.values(contributions)) {
    for (const [key, definition] of Object.entries(contribution)) {
      entries.push({
        key: key as ExperimentKey,
        definition: definition as ExperimentDefinition,
      });
    }
  }

  const seen = new Set<string>();

  for (const { key } of entries) {
    if (seen.has(key)) {
      throw new Error(`Duplicate experiment key "${key}"`);
    }
    seen.add(key);
  }

  return entries.sort(compareExperiments);
}

function isPublicExperiment(
  entry: ExperimentEntry,
): entry is PublicExperimentEntry {
  return entry.definition.exposure === 'public';
}

const all = flattenContributions();

const defaults = all.reduce(
  (accumulator, { definition, key }) => {
    accumulator[key] = definition.defaultEnabled;
    return accumulator;
  },
  {} as Record<ExperimentKey, boolean>,
);

/**
 * The single source of truth for experiment keys, defaults and ordering. The
 * store derives its flag list from this and both the home wall and the settings
 * surface render the public slice.
 */
export const EXPERIMENT_REGISTRY = {
  all,
  public: all.filter(isPublicExperiment),
  internal: all.filter((entry) => !isPublicExperiment(entry)),
  defaults,
} as const;
