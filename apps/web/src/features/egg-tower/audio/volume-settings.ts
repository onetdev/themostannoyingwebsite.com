import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Audio balance defaults matching the existing engine master gains. */
export const DEFAULT_MUSIC_VOLUME = 0.5;
export const DEFAULT_SFX_VOLUME = 0.7;
export const VOLUME_SETTINGS_STORAGE_KEY = 'egg-tower-volume-settings-v1';

export interface VolumeSettingsState {
  musicVolume: number;
  sfxVolume: number;
  setMusicVolume: (volume: number) => void;
  setSfxVolume: (volume: number) => void;
  resetVolumes: () => void;
}

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(1, Math.max(0, value));
}

/**
 * Persisted Music/SFX level settings for Egg Tower. Stored under their own
 * key so resetting the farm does not clear the player's audio preferences.
 */
export const useEggTowerVolumeStore = create<VolumeSettingsState>()(
  persist(
    (set) => ({
      musicVolume: DEFAULT_MUSIC_VOLUME,
      sfxVolume: DEFAULT_SFX_VOLUME,
      setMusicVolume: (volume) =>
        set({ musicVolume: clampVolume(volume, DEFAULT_MUSIC_VOLUME) }),
      setSfxVolume: (volume) =>
        set({ sfxVolume: clampVolume(volume, DEFAULT_SFX_VOLUME) }),
      resetVolumes: () =>
        set({
          musicVolume: DEFAULT_MUSIC_VOLUME,
          sfxVolume: DEFAULT_SFX_VOLUME,
        }),
    }),
    {
      name: VOLUME_SETTINGS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        musicVolume: state.musicVolume,
        sfxVolume: state.sfxVolume,
      }),
      merge: (persisted, current) => {
        const raw = (persisted ?? {}) as Partial<{
          musicVolume: unknown;
          sfxVolume: unknown;
        }>;
        return {
          ...current,
          musicVolume: clampVolume(raw.musicVolume, DEFAULT_MUSIC_VOLUME),
          sfxVolume: clampVolume(raw.sfxVolume, DEFAULT_SFX_VOLUME),
        };
      },
    },
  ),
);
