/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { EXPERIMENT_REGISTRY } from '@/platform/experiments';
import { useExperimentPreferencesStore } from '@/stores';
import { ExperimentsPage } from './ExperimentsPage';
import styles from './ExperimentsPage.module.css';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const getCards = () => screen.getAllByTestId('experiment-card');

const getCard = (key: string) =>
  getCards().find((card) => card.getAttribute('data-pain-point') === key);

describe('ExperimentsPage', () => {
  beforeAll(() => {
    // jsdom ships without `PointerEvent`, which Base UI's Switch uses when
    // dispatching its click with modifiers.
    if (typeof globalThis.PointerEvent === 'undefined') {
      class PointerEventPolyfill extends MouseEvent {
        pointerType: string;

        constructor(type: string, init: PointerEventInit = {}) {
          super(type, init);
          this.pointerType = init.pointerType ?? 'mouse';
        }
      }

      Object.defineProperty(globalThis, 'PointerEvent', {
        configurable: true,
        writable: true,
        value: PointerEventPolyfill,
      });
    }
  });

  beforeEach(() => {
    useExperimentPreferencesStore.getState().allDisable();
  });

  it('renders one card and toggle for every public experiment', () => {
    render(<ExperimentsPage />);

    expect(getCards()).toHaveLength(EXPERIMENT_REGISTRY.public.length);
    expect(screen.getAllByRole('switch')).toHaveLength(
      EXPERIMENT_REGISTRY.public.length,
    );
    expect(screen.getByTestId('experiments-grid')).toHaveClass(
      styles.gridGuides,
    );
    expect(screen.getByRole('list')).toHaveClass(styles.horizontalGuides);
  });

  it('renders offset category glow sweeps on every card', () => {
    render(<ExperimentsPage />);

    const delays = screen.getAllByTestId('experiment-glow').map((glow) => {
      const sweep = glow.firstElementChild as HTMLElement;
      return sweep.style.animationDelay;
    });

    expect(delays).toHaveLength(EXPERIMENT_REGISTRY.public.length);
    expect(new Set(delays).size).toBe(EXPERIMENT_REGISTRY.public.length);

    const glowColors = screen
      .getAllByTestId('experiment-glow')
      .map((glow) => glow.style.getPropertyValue('--glow-color'));
    expect(new Set(glowColors).size).toBe(4);
    expect(glowColors.every(Boolean)).toBe(true);
  });

  it('toggles an experiment through its explicit switch', () => {
    render(<ExperimentsPage />);

    const card = getCard('deadPixel');
    expect(card).toHaveAttribute('data-active', 'false');

    fireEvent.click(screen.getByTestId('experiment-toggle-deadPixel'));

    expect(card).toHaveAttribute('data-active', 'true');
    expect(useExperimentPreferencesStore.getState().flags.deadPixel).toBe(true);
  });

  it('filters cards by category and restores all cards', () => {
    render(<ExperimentsPage />);

    fireEvent.click(screen.getByTestId('experiment-filter-browserHijacking'));

    const browserHijacking = EXPERIMENT_REGISTRY.public.filter(
      (item) => item.category === 'browserHijacking',
    );
    expect(getCards()).toHaveLength(browserHijacking.length);
    for (const item of browserHijacking) {
      expect(getCard(item.key)).toBeDefined();
    }

    fireEvent.click(screen.getByTestId('experiment-filter-all'));

    expect(getCards()).toHaveLength(EXPERIMENT_REGISTRY.public.length);
  });

  it('renders a feature-owned extra regardless of experiment state', () => {
    render(
      <ExperimentsPage
        extras={{ screensaver: <span>screensaver-extra</span> }}
      />,
    );

    expect(screen.getByText('screensaver-extra')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('experiment-toggle-screensaver'));

    expect(screen.getByText('screensaver-extra')).toBeInTheDocument();
  });

  it('enables and disables every public experiment from the toolbar', () => {
    render(<ExperimentsPage />);

    fireEvent.click(
      screen.getByRole('button', { name: 'common.action.enableAll' }),
    );
    expect(
      getCards().every((card) => card.getAttribute('data-active') === 'true'),
    ).toBe(true);

    fireEvent.click(
      screen.getByRole('button', { name: 'common.action.disableAll' }),
    );
    expect(
      getCards().every((card) => card.getAttribute('data-active') === 'false'),
    ).toBe(true);
  });
});
