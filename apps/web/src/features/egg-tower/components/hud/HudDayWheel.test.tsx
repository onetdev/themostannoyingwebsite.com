/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { createInitialState, DAWN, DUSK, NOON } from '../../game';
import { getWheelAngleDegrees, HudDayWheel } from './HudDayWheel';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('HudDayWheel', () => {
  it('maps time-of-day to a CSS rotation that puts the current time at the top', () => {
    expect(getWheelAngleDegrees(NOON)).toBe(0);
    expect(getWheelAngleDegrees(DUSK)).toBe(-90);
    expect(getWheelAngleDegrees(0)).toBe(180);
    expect(getWheelAngleDegrees(DAWN)).toBe(90);
  });

  it('renders an SVG dial rotated by the current time', () => {
    const state = createInitialState();
    const { container } = render(<HudDayWheel state={state} />);

    expect(screen.getByTestId('egg-tower-day-wheel')).toBeInTheDocument();
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    // Dawn time -> +90deg rotation.
    const rotated = container.querySelector(
      'g[style*="rotate(90deg)"]',
    ) as HTMLElement | null;
    expect(rotated).not.toBeNull();
  });

  it('keeps the sun and moon glyphs upright via counter-rotation', () => {
    const { container } = render(<HudDayWheel state={createInitialState()} />);
    const groups = container.querySelectorAll('g[transform]');
    const hasCounterRotation = Array.from(groups).some((g) =>
      /rotate\(-90 /.test(g.getAttribute('transform') ?? ''),
    );
    expect(hasCounterRotation).toBe(true);
  });
});
