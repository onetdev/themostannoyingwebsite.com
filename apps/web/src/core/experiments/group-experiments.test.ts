import { EXPERIMENT_CATEGORIES } from './facade';
import { groupExperimentsByCategory } from './group-experiments';
import { EXPERIMENT_REGISTRY } from './registry';

describe('groupExperimentsByCategory', () => {
  it('keeps the canonical category order', () => {
    const groups = groupExperimentsByCategory(EXPERIMENT_REGISTRY.public);

    expect(groups.map(({ category }) => category.id)).toEqual(
      EXPERIMENT_CATEGORIES.map((category) => category.id),
    );
  });

  it('preserves registry order inside each category', () => {
    const groups = groupExperimentsByCategory(EXPERIMENT_REGISTRY.public);

    for (const group of groups) {
      const expected = EXPERIMENT_REGISTRY.public
        .filter((entry) => entry.definition.category === group.category.id)
        .map(({ key }) => key);

      expect(group.items.map(({ key }) => key)).toEqual(expected);
    }
  });

  it('drops categories without public experiments', () => {
    const [first] = EXPERIMENT_REGISTRY.public;
    const groups = groupExperimentsByCategory([first]);

    expect(groups).toHaveLength(1);
    expect(groups[0].category.id).toBe(first.definition.category);
  });
});
