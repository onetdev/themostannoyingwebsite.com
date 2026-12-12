/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { EXPERIMENT_CATEGORIES } from '../facade';
import { EXPERIMENT_REGISTRY, type PublicExperimentEntry } from '../registry';
import { ExperimentSettings } from './ExperimentSettings';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

function renderSettings(
  overrides: Partial<ComponentProps<typeof ExperimentSettings>> = {},
) {
  const onToggle = jest.fn();

  render(
    <ExperimentSettings
      flags={EXPERIMENT_REGISTRY.defaults}
      onToggle={onToggle}
      onEnableAll={jest.fn()}
      onDisableAll={jest.fn()}
      {...overrides}
    />,
  );

  return { onToggle };
}

describe('ExperimentSettings', () => {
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

  it('renders one switch per public experiment', () => {
    renderSettings();

    expect(screen.getAllByRole('switch')).toHaveLength(
      EXPERIMENT_REGISTRY.public.length,
    );
  });

  it('renders the category groups from the registry', () => {
    renderSettings();

    for (const category of EXPERIMENT_CATEGORIES) {
      expect(screen.getByText(category.labelKey)).toBeInTheDocument();
    }
  });

  it('calls onToggle with the experiment key', () => {
    const { onToggle } = renderSettings();
    const entry = EXPERIMENT_REGISTRY.public[0];

    fireEvent.click(
      screen.getByRole('switch', { name: entry.definition.labelKey }),
    );

    expect(onToggle).toHaveBeenCalledWith(entry.key, expect.any(Boolean));
  });

  it('renders a feature-owned extra panel', () => {
    renderSettings({
      renderExtra: (entry: PublicExperimentEntry) =>
        entry.key === 'screensaver' ? <span>screensaver-extra</span> : null,
    });

    expect(screen.getByText('screensaver-extra')).toBeInTheDocument();
  });
});
