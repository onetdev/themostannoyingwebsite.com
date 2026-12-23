/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { createInitialState } from '../../game';
import { AutomationList } from './automation-list';

jest.mock('next-intl', () => ({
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
] as const;

describe('AutomationList v4', () => {
  it('lists the five hires plus the decorative cat and omits the harvester machine', () => {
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

  it('locks barn-gated hires until the barn is built', () => {
    render(<AutomationList state={createInitialState()} />);

    expect(
      screen.getByTestId('egg-tower-automation-autoCollector-barn-lock'),
    ).toHaveTextContent('automation.requiresBarn');
    expect(
      screen.getByTestId('egg-tower-automation-autoCook-barn-lock'),
    ).toHaveTextContent('automation.requiresBarn');
    expect(
      screen.queryByTestId('egg-tower-automation-feeder-barn-lock'),
    ).toBeNull();
  });

  it('shows refund buttons for banked automation pads when wired', () => {
    const base = createInitialState();
    const state = {
      ...base,
      purchaseBanks: { 'automation-feeder': 15 },
    };
    const onRefundPad = jest.fn();
    render(<AutomationList state={state} onRefundPad={onRefundPad} />);

    const refund = screen.getByTestId('egg-tower-refund-automation-feeder');
    fireEvent.click(refund);
    expect(onRefundPad).toHaveBeenCalledWith('automation-feeder');
  });
});
