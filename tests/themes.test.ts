import { afterEach, describe, expect, it } from 'vitest';
import {
  CUSTOM_ACCENT_SWATCHES,
  THEME_PRESETS,
  getReadableOnColor,
  isValidHexColor,
} from '../src/data/themes';
import { loadThemePreference, saveThemePreference } from '../src/utils/storage';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

describe('curated aesthetic themes and accent contrast', () => {
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

  afterEach(() => {
    if (originalLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', originalLocalStorage);
    } else {
      delete (globalThis as Record<string, unknown>).localStorage;
    }
  });

  it('ships 6 physical-material presets (3 light, 3 dark) with valid hex accents', () => {
    expect(THEME_PRESETS).toHaveLength(6);
    expect(THEME_PRESETS.filter((p) => p.mode === 'light')).toHaveLength(3);
    expect(THEME_PRESETS.filter((p) => p.mode === 'dark')).toHaveLength(3);
    for (const preset of THEME_PRESETS) {
      expect(isValidHexColor(preset.defaultAccent)).toBe(true);
      expect(isValidHexColor(preset.previewCanvas)).toBe(true);
      expect(isValidHexColor(preset.previewSurface)).toBe(true);
    }
    expect(CUSTOM_ACCENT_SWATCHES.length).toBeGreaterThanOrEqual(8);
  });

  it('validates hex colors and computes readable contrasting foreground ink', () => {
    expect(isValidHexColor('#0071E3')).toBe(true);
    expect(isValidHexColor('#2b6e5c')).toBe(true);
    expect(isValidHexColor('#FFF')).toBe(false);
    expect(isValidHexColor('not-a-color')).toBe(false);

    expect(getReadableOnColor('#0071E3')).toBe('#FFFFFF');
    expect(getReadableOnColor('#2B6E5C')).toBe('#FFFFFF');
    expect(getReadableOnColor('#D4A155')).toBe('#111113');
    expect(getReadableOnColor('#FDE047')).toBe('#111113');
  });

  it('persists theme preset + custom accent and migrates legacy dark mode cleanly', () => {
    const mem = createMemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: mem,
    });

    // Fresh state defaults to apple-frost + ice-mist frosted glass
    expect(loadThemePreference()).toEqual({ preset: 'apple-frost', surface: 'ice-mist' });

    // Legacy v1 dark setting migrates to apple-obsidian + ice-mist
    mem.setItem('keepfresh:theme:v1', 'dark');
    expect(loadThemePreference()).toEqual({ preset: 'apple-obsidian', surface: 'ice-mist' });

    // Saving v2 preference with custom accent + ceramic surface round-trips cleanly
    saveThemePreference({ preset: 'kyoto-matcha', customAccent: '#BF3E5B', surface: 'ceramic' });
    expect(loadThemePreference()).toEqual({
      preset: 'kyoto-matcha',
      customAccent: '#BF3E5B',
      surface: 'ceramic',
    });

    // Invalid preset or invalid hex falls back safely to default ice-mist
    mem.setItem(
      'keepfresh:theme-pref:v2',
      JSON.stringify({ preset: 'unknown-style', customAccent: 'red', surface: 'broken' }),
    );
    expect(loadThemePreference()).toEqual({
      preset: 'apple-frost',
      customAccent: undefined,
      surface: 'ice-mist',
    });
  });

  it('falls back safely when localStorage throws SecurityError', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError: blocked');
      },
    });
    expect(loadThemePreference()).toEqual({ preset: 'apple-frost', surface: 'ice-mist' });
    expect(() => saveThemePreference({ preset: 'titanium-amber' })).not.toThrow();
  });
});
