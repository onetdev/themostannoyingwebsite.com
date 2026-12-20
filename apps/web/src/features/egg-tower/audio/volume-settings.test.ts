/**
 * @jest-environment jsdom
 */
import {
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_SFX_VOLUME,
  useEggTowerVolumeStore,
  VOLUME_SETTINGS_STORAGE_KEY,
} from './volume-settings';

describe('Egg Tower volume settings', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useEggTowerVolumeStore.setState({
      musicVolume: DEFAULT_MUSIC_VOLUME,
      sfxVolume: DEFAULT_SFX_VOLUME,
    });
  });

  it('defaults to the engine balance of 50% music and 70% SFX', () => {
    expect(DEFAULT_MUSIC_VOLUME).toBe(0.5);
    expect(DEFAULT_SFX_VOLUME).toBe(0.7);
    expect(useEggTowerVolumeStore.getState().musicVolume).toBe(0.5);
    expect(useEggTowerVolumeStore.getState().sfxVolume).toBe(0.7);
  });

  it('clamps volume changes into the 0..1 range', () => {
    const { setMusicVolume, setSfxVolume } = useEggTowerVolumeStore.getState();
    setMusicVolume(1.8);
    setSfxVolume(-0.4);
    expect(useEggTowerVolumeStore.getState().musicVolume).toBe(1);
    expect(useEggTowerVolumeStore.getState().sfxVolume).toBe(0);
  });

  it('persists the levels under a dedicated key separate from the farm save', () => {
    useEggTowerVolumeStore.getState().setMusicVolume(0.25);
    useEggTowerVolumeStore.getState().setSfxVolume(0.9);
    const raw = window.localStorage.getItem(VOLUME_SETTINGS_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw ?? '{}') as {
      state?: { musicVolume?: number; sfxVolume?: number };
    };
    expect(parsed.state?.musicVolume).toBe(0.25);
    expect(parsed.state?.sfxVolume).toBe(0.9);
  });

  it('resets back to the default balance', () => {
    useEggTowerVolumeStore.getState().setMusicVolume(0.1);
    useEggTowerVolumeStore.getState().resetVolumes();
    expect(useEggTowerVolumeStore.getState().musicVolume).toBe(
      DEFAULT_MUSIC_VOLUME,
    );
    expect(useEggTowerVolumeStore.getState().sfxVolume).toBe(
      DEFAULT_SFX_VOLUME,
    );
  });
});
