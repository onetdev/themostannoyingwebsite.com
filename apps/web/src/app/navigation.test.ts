import {
  flattenNavigationGroup,
  isNavGroup,
  type NavGroup,
  type NavItem,
  PERSONAL_NAVIGATION_LINKS,
  SITE_NAVIGATION_FLAT_LINKS,
  SITE_NAVIGATION_LINKS,
} from './navigation';

const leaf: NavItem = {
  id: 'home',
  labelKey: 'common.navigation.home',
  hrefFor: 'home',
};

describe('navigation', () => {
  it('distinguishes groups from leaf links', () => {
    expect(isNavGroup(leaf)).toBe(false);
    expect(SITE_NAVIGATION_LINKS.some(isNavGroup)).toBe(true);
  });

  it('flattens groups into their child links', () => {
    const ids = SITE_NAVIGATION_FLAT_LINKS.map((item) => item.id);

    expect(ids).toContain('home');
    expect(ids).toContain('articles');
    expect(ids).toContain('shorts');
    expect(ids).toContain('dilf');
    expect(ids).toContain('donate');
    expect(ids).toContain('about');
    // Group containers themselves must not leak in.
    expect(ids).not.toContain('explore');
    expect(ids).not.toContain('project');
  });

  it('orders the article archive between Home and AI plans', () => {
    const ids = SITE_NAVIGATION_LINKS.map((entry) => entry.id);

    expect(ids.indexOf('articles')).toBeGreaterThan(ids.indexOf('home'));
    expect(ids.indexOf('articles')).toBeLessThan(ids.indexOf('plans'));
  });

  it('orders the shorts archive between Articles and AI plans', () => {
    const ids = SITE_NAVIGATION_LINKS.map((entry) => entry.id);

    expect(ids.indexOf('shorts')).toBeGreaterThan(ids.indexOf('articles'));
    expect(ids.indexOf('shorts')).toBeLessThan(ids.indexOf('plans'));
  });

  it('keeps retired pages out of the main navigation', () => {
    const ids = SITE_NAVIGATION_FLAT_LINKS.map((item) => item.id);

    expect(ids).not.toContain('virgin');
  });

  it('keeps experiments in the personal navigation', () => {
    const item = PERSONAL_NAVIGATION_LINKS.find(
      (entry) => entry.id === 'experiments',
    );

    expect(item).toEqual(
      expect.objectContaining({
        hrefFor: 'experiments',
        labelKey: 'common.navigation.experiments',
      }),
    );
  });

  it('orders the personal navigation menu', () => {
    expect(PERSONAL_NAVIGATION_LINKS.map((item) => item.id)).toEqual([
      'user.login',
      'settings',
      'experiments',
      'achievements',
      'global-share',
    ]);
  });

  it('orders the Explore group after AI plans', () => {
    const ids = SITE_NAVIGATION_LINKS.map((entry) => entry.id);

    expect(ids.indexOf('explore')).toBeGreaterThan(ids.indexOf('plans'));
  });
});

describe('flattenNavigationGroup', () => {
  it('expands a group into its child links', () => {
    const group: NavGroup = {
      id: 'group',
      labelKey: 'common.navigation.explore',
      items: [leaf],
    };

    expect(flattenNavigationGroup(group)).toEqual([leaf]);
  });

  it('wraps a plain link in a single-item array', () => {
    expect(flattenNavigationGroup(leaf)).toEqual([leaf]);
  });
});
