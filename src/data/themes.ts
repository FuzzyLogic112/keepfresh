export type ThemePresetId =
  | 'apple-frost'
  | 'kyoto-matcha'
  | 'champagne-rose'
  | 'apple-obsidian'
  | 'titanium-amber'
  | 'nordic-aurora';

export type SurfaceFinish = 'ice-mist' | 'ceramic';

export interface ThemePresetMeta {
  id: ThemePresetId;
  name: string;
  subtitle: string;
  mode: 'light' | 'dark';
  defaultAccent: string;
  previewCanvas: string;
  previewSurface: string;
  previewSidebar: string;
  previewInk: string;
  previewAccent: string;
}

export interface ThemePreference {
  preset: ThemePresetId;
  /** Optional user hex override, e.g. '#7C3AED'. Undefined = use preset default. */
  customAccent?: string;
  /** Optical surface material: 'ice-mist' (translucent frosted glass) or 'ceramic' (solid matte). */
  surface?: SurfaceFinish;
}

export const THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: 'apple-frost',
    name: '冰瓷极简',
    subtitle: '冰川雾白与清透系统海蓝',
    mode: 'light',
    defaultAccent: '#0071E3',
    previewCanvas: '#EBF1F8',
    previewSurface: '#FFFFFF',
    previewSidebar: '#E4ECF5',
    previewInk: '#1D1D1F',
    previewAccent: '#0071E3',
  },
  {
    id: 'kyoto-matcha',
    name: '侘寂青瓷',
    subtitle: '日系宣纸暖白与矿物松绿',
    mode: 'light',
    defaultAccent: '#2B6E5C',
    previewCanvas: '#F3F1EA',
    previewSurface: '#FCFBF7',
    previewSidebar: '#EBE7DC',
    previewInk: '#22201B',
    previewAccent: '#2B6E5C',
  },
  {
    id: 'champagne-rose',
    name: '晨雾玫瑰',
    subtitle: '羊绒象牙底与法式玫瑰绯',
    mode: 'light',
    defaultAccent: '#BF3E5B',
    previewCanvas: '#F8F3F2',
    previewSurface: '#FFFFFF',
    previewSidebar: '#F1E9E7',
    previewInk: '#271D20',
    previewAccent: '#BF3E5B',
  },
  {
    id: 'apple-obsidian',
    name: '曜石深空',
    subtitle: '纯正 OLED 曜石黑与深空蓝',
    mode: 'dark',
    defaultAccent: '#0A84FF',
    previewCanvas: '#070709',
    previewSurface: '#18181B',
    previewSidebar: '#121215',
    previewInk: '#F5F5F7',
    previewAccent: '#0A84FF',
  },
  {
    id: 'titanium-amber',
    name: '沙漠钛金',
    subtitle: '暖青铜钛炭与香槟鎏金',
    mode: 'dark',
    defaultAccent: '#D4A155',
    previewCanvas: '#11100D',
    previewSurface: '#1D1A16',
    previewSidebar: '#171511',
    previewInk: '#F5EFE6',
    previewAccent: '#D4A155',
  },
  {
    id: 'nordic-aurora',
    name: '极夜松林',
    subtitle: '北欧深峡湾灰与冰川薄荷',
    mode: 'dark',
    defaultAccent: '#2CC990',
    previewCanvas: '#091114',
    previewSurface: '#121E23',
    previewSidebar: '#0E171B',
    previewInk: '#ECFDF5',
    previewAccent: '#2CC990',
  },
];

export const THEME_PRESET_MAP: Record<ThemePresetId, ThemePresetMeta> = THEME_PRESETS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ThemePresetId, ThemePresetMeta>,
);

export const CUSTOM_ACCENT_SWATCHES: Array<{ name: string; hex: string }> = [
  { name: '海蓝', hex: '#0071E3' },
  { name: '松绿', hex: '#2B6E5C' },
  { name: '玫瑰', hex: '#BF3E5B' },
  { name: '鎏金', hex: '#C68B2C' },
  { name: '鸢尾', hex: '#5E5CE6' },
  { name: '紫晶', hex: '#9333EA' },
  { name: '珊瑚', hex: '#E14D3B' },
  { name: '墨灰', hex: '#3A3A3C' },
];

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

export function isValidHexColor(value: string): boolean {
  return HEX_RE.test(value);
}

/**
 * Determine whether white or dark ink gives better WCAG contrast on a hex background.
 */
export function getReadableOnColor(hex: string): '#FFFFFF' | '#111113' {
  if (!isValidHexColor(hex)) return '#FFFFFF';
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.62 ? '#111113' : '#FFFFFF';
}

export function applyThemeToDocument(pref: ThemePreference): void {
  const root = document.documentElement;
  const meta = THEME_PRESET_MAP[pref.preset] ?? THEME_PRESET_MAP['apple-frost'];

  root.dataset.theme = meta.mode;
  root.dataset.preset = meta.id;
  root.dataset.surface = pref.surface === 'ceramic' ? 'ceramic' : 'ice-mist';

  const accent =
    pref.customAccent && isValidHexColor(pref.customAccent) ? pref.customAccent : null;

  if (accent) {
    root.style.setProperty('--brand', accent);
    root.style.setProperty('--cta-bg', accent);
    root.style.setProperty('--cta-ink', getReadableOnColor(accent));
    root.style.setProperty(
      '--brand-hover',
      meta.mode === 'dark'
        ? `color-mix(in srgb, ${accent} 86%, white)`
        : `color-mix(in srgb, ${accent} 88%, black)`,
    );
    root.style.setProperty(
      '--cta-hover',
      meta.mode === 'dark'
        ? `color-mix(in srgb, ${accent} 88%, white)`
        : `color-mix(in srgb, ${accent} 90%, black)`,
    );
    root.style.setProperty(
      '--brand-soft',
      `color-mix(in srgb, ${accent} ${meta.mode === 'dark' ? '18%' : '11%'}, transparent)`,
    );
    root.style.setProperty(
      '--brand-soft-hover',
      `color-mix(in srgb, ${accent} ${meta.mode === 'dark' ? '26%' : '17%'}, transparent)`,
    );
    root.style.setProperty(
      '--brand-ink',
      meta.mode === 'dark'
        ? `color-mix(in srgb, ${accent} 72%, white)`
        : `color-mix(in srgb, ${accent} 88%, black)`,
    );
  } else {
    for (const prop of [
      '--brand',
      '--brand-hover',
      '--brand-soft',
      '--brand-soft-hover',
      '--brand-ink',
      '--cta-bg',
      '--cta-hover',
      '--cta-ink',
    ]) {
      root.style.removeProperty(prop);
    }
  }

  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', accent ?? meta.defaultAccent);
  }
}
