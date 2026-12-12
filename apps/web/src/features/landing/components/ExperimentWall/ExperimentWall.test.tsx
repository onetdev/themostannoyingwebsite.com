/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';
import { usePainPreferencesStore } from '@/stores';
import { ExperimentWall } from './ExperimentWall';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

jest.mock('motion/react', () => {
  type MotionDivProps = ComponentProps<'div'> & {
    initial?: unknown;
    animate?: unknown;
    exit?: unknown;
    transition?: unknown;
  };

  const MotionDiv = ({
    initial,
    animate,
    exit,
    transition,
    ...props
  }: MotionDivProps) => {
    void initial;
    void animate;
    void exit;
    void transition;

    return <div {...props} />;
  };

  return {
    AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
    motion: { div: MotionDiv },
    useReducedMotion: () => false,
  };
});

const getCell = (key: string) =>
  document.querySelector<HTMLButtonElement>(`[data-pain-point="${key}"]`);

describe('ExperimentWall', () => {
  beforeEach(() => {
    usePainPreferencesStore.getState().allDisable();
  });

  it('renders one cell for every public experiment', () => {
    render(<ExperimentWall />);

    expect(screen.getAllByTestId('experiment-cell')).toHaveLength(20);
  });

  it('toggles the underlying pain-point flag when a cell is clicked', () => {
    render(<ExperimentWall />);

    const cell = getCell('clipboardMarker');

    expect(cell).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(cell as HTMLButtonElement);

    expect(cell).toHaveAttribute('aria-pressed', 'true');
    expect(usePainPreferencesStore.getState().flags.clipboardMarker).toBe(true);
  });

  it('shows the full label and hint in the inspector on hover', () => {
    render(<ExperimentWall />);

    fireEvent.mouseEnter(getCell('clipboardMarker') as HTMLButtonElement);

    const inspector = screen.getByTestId('experiment-inspector');

    expect(inspector).toHaveTextContent(
      'user.optionalPainPoints.clipboardBrandingMark.label',
    );
    expect(inspector).toHaveTextContent(
      'user.optionalPainPoints.clipboardBrandingMark.hint',
    );
  });

  it('turns every experiment off and on from the header actions', () => {
    render(<ExperimentWall />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'landing.experiments.actions.disableAll',
      }),
    );
    expect(
      screen
        .getAllByTestId('experiment-cell')
        .every((cell) => cell.getAttribute('aria-pressed') === 'false'),
    ).toBe(true);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'landing.experiments.actions.enableAll',
      }),
    );
    expect(
      screen
        .getAllByTestId('experiment-cell')
        .every((cell) => cell.getAttribute('aria-pressed') === 'true'),
    ).toBe(true);
  });
});
