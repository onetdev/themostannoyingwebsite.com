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

describe('AutomationList v4', () => {
  it('lists five hires and omits the removed farmhand', () => {
    render(<AutomationList state={createInitialState()} />);

    for (const id of [
      'autoCollector',
      'autoCook',
      'marketRunner',
      'autoTrash',
      'harvester',
    ]) {
      expect(
        screen.getByTestId(`egg-tower-automation-${id}`),
      ).toBeInTheDocument();
    }
    expect(screen.queryByTestId('egg-tower-automation-farmhand')).toBeNull();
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
      screen.queryByTestId('egg-tower-automation-harvester-barn-lock'),
    ).toBeNull();
  });

  it('shows refund buttons for banked automation pads when wired', () => {
    const base = createInitialState();
    const state = {
      ...base,
      purchaseBanks: { 'automation-harvester': 15 },
    };
    const onRefundPad = jest.fn();
    render(<AutomationList state={state} onRefundPad={onRefundPad} />);

    const refund = screen.getByTestId('egg-tower-refund-automation-harvester');
    fireEvent.click(refund);
    expect(onRefundPad).toHaveBeenCalledWith('automation-harvester');
  });
});
