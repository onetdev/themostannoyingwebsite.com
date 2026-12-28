'use client';

import { Button, Icon, Slider } from '@maw/ui-lib';
import { useTranslations } from '../../i18n/use-translations';
import type { SoundPanelProps } from './shared';

export function VolumeSlider({
  label,
  value,
  onChange,
  testId,
}: {
  label: string;
  value: number;
  onChange?: (volume: number) => void;
  testId: string;
}) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="flex flex-col gap-1.5" data-testid={testId}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground tabular-nums">{percent}%</span>
      </div>
      <Slider
        min={0}
        max={100}
        value={[percent]}
        onValueChange={(next) => {
          const raw = Array.isArray(next) ? next[0] : next;
          if (typeof raw === 'number') {
            onChange?.(raw / 100);
          }
        }}
        aria-label={label}
        data-testid={`${testId}-slider`}
      />
    </div>
  );
}

export function SoundPanel({
  musicVolume,
  sfxVolume,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onResetVolumes,
  soundEnabled = true,
  onToggleSound,
}: SoundPanelProps) {
  const t = useTranslations();
  return (
    <div
      className="flex flex-col gap-4 text-xs"
      data-testid="egg-tower-sound-panel"
    >
      <p className="text-muted-foreground">{t('game.soundHelp')}</p>
      {onToggleSound ? (
        <Button
          type="button"
          variant={soundEnabled ? 'outline' : 'default'}
          size="sm"
          className="w-fit"
          aria-pressed={!soundEnabled}
          onClick={onToggleSound}
          data-testid="egg-tower-sound-toggle"
        >
          <Icon
            icon={soundEnabled ? 'volumeHigh' : 'volumeMute'}
            aria-hidden
            className="size-3.5"
          />
          {soundEnabled ? t('game.muteSound') : t('game.unmuteSound')}
        </Button>
      ) : null}
      <VolumeSlider
        label={t('game.musicVolume')}
        value={musicVolume}
        onChange={onMusicVolumeChange}
        testId="egg-tower-music-volume"
      />
      <VolumeSlider
        label={t('game.sfxVolume')}
        value={sfxVolume}
        onChange={onSfxVolumeChange}
        testId="egg-tower-sfx-volume"
      />
      {onResetVolumes ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={onResetVolumes}
          data-testid="egg-tower-reset-volumes"
        >
          {t('game.resetSound')}
        </Button>
      ) : null}
    </div>
  );
}
