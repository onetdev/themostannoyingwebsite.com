import { getShelfScrollState } from './useShelfScroll';

const metrics = (
  overrides: Partial<Parameters<typeof getShelfScrollState>[0]> = {},
) => ({
  scrollWidth: 1000,
  clientWidth: 400,
  scrollLeft: 0,
  ...overrides,
});

describe('getShelfScrollState', () => {
  it('can only move forward at the start', () => {
    expect(getShelfScrollState(metrics({ scrollLeft: 0 }))).toEqual({
      canScrollBack: false,
      canScrollForward: true,
    });
  });

  it('can move both ways in the middle', () => {
    expect(getShelfScrollState(metrics({ scrollLeft: 300 }))).toEqual({
      canScrollBack: true,
      canScrollForward: true,
    });
  });

  it('can only move back at the end', () => {
    expect(getShelfScrollState(metrics({ scrollLeft: 600 }))).toEqual({
      canScrollBack: true,
      canScrollForward: false,
    });
  });

  it('uses the absolute position so RTL shelves behave the same', () => {
    expect(getShelfScrollState(metrics({ scrollLeft: -600 }))).toEqual({
      canScrollBack: true,
      canScrollForward: false,
    });
  });

  it('reports no movement when the shelf does not overflow', () => {
    expect(
      getShelfScrollState({
        scrollWidth: 400,
        clientWidth: 400,
        scrollLeft: 0,
      }),
    ).toEqual({ canScrollBack: false, canScrollForward: false });
  });
});
