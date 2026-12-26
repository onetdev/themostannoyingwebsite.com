/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { createInitialState } from '../game';
import { DebugMenu } from './DebugMenu';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('DebugMenu', () => {
  it('opens with F3 and toggles WIRED/REDPILL and time overrides', () => {
    const onToggleWired = jest.fn();
    const onToggleRedpill = jest.fn();
    const onSetTimeOverride = jest.fn();
    render(
      <DebugMenu
        state={createInitialState()}
        onToggleWired={onToggleWired}
        onToggleRedpill={onToggleRedpill}
        onSetTimeOverride={onSetTimeOverride}
      />,
    );
    expect(screen.queryByTestId('egg-tower-debug-menu')).toBeNull();

    fireEvent.keyDown(window, { key: 'F3' });
    expect(screen.getByTestId('egg-tower-debug-menu')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('egg-tower-debug-wired'));
    expect(onToggleWired).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('egg-tower-debug-redpill'));
    expect(onToggleRedpill).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('egg-tower-debug-phase-noon'));
    expect(onSetTimeOverride).toHaveBeenCalledWith('noon');
  });
});
