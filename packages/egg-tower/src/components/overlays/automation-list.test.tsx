/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { createInitialState } from '#/game';
import { AutomationList } from './automation-list';

jest.mock('use-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}));

const HIRED_ROLES = [
  'autoCollector',
  'autoCook',
  'marketRunner',
  'autoTrash',
  'feeder',
  'cat',
  'milkHand',
  'shopkeeper',
] as const;

describe('AutomationList v4', () => {
  it('lists the hires, the cat and the two assists and omits the harvester machine', () => {
    render(<AutomationList state={createInitialState()} />);

    for (const id of HIRED_ROLES) {
      expect(
        screen.getByTestId(`egg-tower-automation-${id}`),
      ).toBeInTheDocument();
    }
    expect(screen.queryByTestId('egg-tower-automation-harvester')).toBeNull();
  });

  it('shows the cat as decorative without a wage', () => {
    render(<AutomationList state={createInitialState()} />);

    expect(
      screen.getByTestId('egg-tower-automation-cat-decorative'),
    ).toHaveTextContent('automation.decorative');
    expect(
      screen.getByTestId('egg-tower-automation-cat'),
    ).not.toHaveTextContent('automation.wage');
  });

  it('gates the Milk Hand on the cattle area and the Shopkeeper on the barn', () => {
    render(<AutomationList state={createInitialState()} />);

    expect(
      screen.getByTestId('egg-tower-automation-milkHand-cattle-lock'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('egg-tower-automation-shopkeeper-barn-lock'),
    ).toBeInTheDocument();
  });
});
