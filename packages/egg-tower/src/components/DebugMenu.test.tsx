/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { createInitialState } from '#/game';
import { DebugMenu } from './DebugMenu';

jest.mock('use-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('DebugMenu', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('opens with F3 while focus is inside the game and toggles debug modes', () => {
    const onToggleWired = jest.fn();
    const onToggleRedpill = jest.fn();
    const onSetTimeOverride = jest.fn();
    const target = document.createElement('div');
    document.body.append(target);
    render(
      <DebugMenu
        state={createInitialState()}
        targetRef={{ current: target }}
        onToggleWired={onToggleWired}
        onToggleRedpill={onToggleRedpill}
        onSetTimeOverride={onSetTimeOverride}
      />,
    );
    expect(screen.queryByTestId('egg-tower-debug-menu')).toBeNull();

    fireEvent.keyDown(window, { key: 'F3' });
    expect(screen.queryByTestId('egg-tower-debug-menu')).toBeNull();

    fireEvent.keyDown(target, { key: 'F3' });
    expect(screen.getByTestId('egg-tower-debug-menu')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('egg-tower-debug-wired'));
    expect(onToggleWired).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('egg-tower-debug-redpill'));
    expect(onToggleRedpill).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('egg-tower-debug-phase-noon'));
    expect(onSetTimeOverride).toHaveBeenCalledWith('noon');
  });
});
