import { achievementExperiments } from '@/features/achievements/experiments';
import { disruptionExperiments } from '@/features/disruptions/experiments';
import { editorialExperiments } from '@/features/editorial/experiments';
import { marketingExperiments } from '@/features/marketing/experiments';
import { searchExperiments } from '@/features/search/experiments';
import { supportExperiments } from '@/features/support/experiments';
import { userExperiments } from '@/features/user/experiments';
import {
  EXPERIMENT_CATEGORIES,
  type ExperimentCategory,
  type ExperimentDefinition,
  type PublicExperimentDefinition,
} from './facade';
import { assertValidShortCodes } from './validate-short-codes';

/**
 * Cross-feature composition root. Every fragment here must stay pure data:
 * no store, React, or service imports, so importing the registry never pulls a
 * feature's runtime into another feature's graph.
 */
const contributions = {
  disruptions: disruptionExperiments,
  marketing: marketingExperiments,
  editorial: editorialExperiments,
  search: searchExperiments,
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
} & ExperimentDefinition;

export type PublicExperimentEntry = ExperimentEntry &
  PublicExperimentDefinition;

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
  const categoryDelta = categoryRank(a.category) - categoryRank(b.category);

  if (categoryDelta !== 0) {
    return categoryDelta;
  }

  if (a.order !== b.order) {
    return a.order - b.order;
  }

  return a.key.localeCompare(b.key);
}

function flattenContributions(): ExperimentEntry[] {
  const entries: ExperimentEntry[] = [];

  for (const contribution of Object.values(contributions)) {
    for (const [key, definition] of Object.entries(contribution)) {
      entries.push({
        key: key as ExperimentKey,
        ...(definition as ExperimentDefinition),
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
  return entry.exposure === 'public';
}

const all = flattenContributions();

assertValidShortCodes(all.filter(isPublicExperiment));

const defaults = all.reduce(
  (accumulator, { defaultEnabled, key }) => {
    accumulator[key] = defaultEnabled;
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
