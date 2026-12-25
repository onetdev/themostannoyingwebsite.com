/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { createInitialState } from '../../game';
import { HudDayWheel } from './HudDayWheel';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('HudDayWheel', () => {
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
