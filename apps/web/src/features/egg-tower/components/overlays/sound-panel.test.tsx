/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { SoundPanel } from './sound-panel';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('SoundPanel', () => {
  it('shows a mute toggle inside the audio drawer and calls onToggleSound', () => {
    const onToggleSound = jest.fn();
    render(
      <SoundPanel
        musicVolume={0.5}
        sfxVolume={0.7}
        soundEnabled
        onToggleSound={onToggleSound}
      />,
    );
    const toggle = screen.getByTestId('egg-tower-sound-toggle');
    expect(toggle).toHaveTextContent('game.muteSound');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggle);
    expect(onToggleSound).toHaveBeenCalledTimes(1);
  });
});
