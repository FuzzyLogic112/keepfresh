import { Check, Layers, Palette, RotateCcw, Sparkles } from 'lucide-react';
import {
  CUSTOM_ACCENT_SWATCHES,
  THEME_PRESETS,
  THEME_PRESET_MAP,
  getReadableOnColor,
  type SurfaceFinish,
  type ThemePreference,
  type ThemePresetId,
} from '../data/themes';
import { Dialog, DialogSheet } from './ui/dialog';

interface AppearanceModalProps {
  open: boolean;
  preference: ThemePreference;
  onChange: (next: ThemePreference) => void;
  onClose: () => void;
}

export function AppearanceModal({
  open,
  preference,
  onChange,
  onClose,
}: AppearanceModalProps) {
  const activeMeta = THEME_PRESET_MAP[preference.preset] ?? THEME_PRESET_MAP['apple-frost'];
  const effectiveAccent = preference.customAccent ?? activeMeta.defaultAccent;
  const activeSurface: SurfaceFinish = preference.surface === 'ceramic' ? 'ceramic' : 'ice-mist';

  const selectPreset = (preset: ThemePresetId) => {
    onChange({ ...preference, preset, customAccent: undefined });
  };

  const selectAccent = (hex?: string) => {
    onChange({ ...preference, customAccent: hex });
  };

  const selectSurface = (surface: SurfaceFinish) => {
    onChange({ ...preference, surface });
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogSheet
        title="画风与冰雾质感"
        description="6 套精选浅色 / 深色材质画风 · 支持冰雾磨砂玻璃与自定义强调色"
        icon={<Palette className="w-5 h-5" strokeWidth={1.75} />}
        className="sm:max-w-[608px]"
      >
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto safe-bottom">
          {/* Optical Surface Finish Switcher */}
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                {
                  id: 'ice-mist',
                  title: '冰雾磨砂',
                  desc: '多层冷暖雾光 · 通透毛玻璃与高光棱边',
                  icon: Sparkles,
                },
                {
                  id: 'ceramic',
                  title: '纯净瓷面',
                  desc: '经典 Apple 实底哑光 · 极致纯粹干净',
                  icon: Layers,
                },
              ] as const
            ).map((opt) => {
              const selected = activeSurface === opt.id;
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => selectSurface(opt.id)}
                  className="text-left rounded-[16px] px-3.5 py-2.5 flex items-center gap-3 cursor-pointer transition-[transform,box-shadow,background-color] duration-150 active:scale-[0.97]"
                  style={{
                    backgroundColor: selected ? 'var(--brand-soft)' : 'var(--bg-tint)',
                    boxShadow: selected
                      ? `0 0 0 1.5px ${effectiveAccent}, var(--inset-highlight)`
                      : 'inset 0 1px 0 rgba(255,255,255,0.12)',
                  }}
                >
                  <span
                    className="w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: selected ? effectiveAccent : 'var(--glass-pill)',
                      color: selected ? getReadableOnColor(effectiveAccent) : 'var(--ink-2)',
                    }}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0">
                    <div
                      className="text-xs font-semibold tracking-[-0.01em]"
                      style={{ color: 'var(--ink-1)' }}
                    >
                      {opt.title}
                    </div>
                    <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--ink-3)' }}>
                      {opt.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Curated 6 Aesthetic Worlds */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold" style={{ color: 'var(--ink-2)' }}>
                精选画风（浅色 3 套 · 深色 3 套）
              </span>
              <span className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
                当前：{activeMeta.name}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {THEME_PRESETS.map((preset) => {
                const selected = preference.preset === preset.id;
                const displayAccent = selected ? effectiveAccent : preset.previewAccent;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => selectPreset(preset.id)}
                    className="group text-left rounded-[18px] p-2.5 cursor-pointer transition-[transform,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96]"
                    style={{
                      backgroundColor: 'var(--bg-tint)',
                      boxShadow: selected
                        ? `0 0 0 2px ${displayAccent}, var(--shadow-card)`
                        : 'inset 0 1px 0 rgba(255,255,255,0.22), 0 0 0 0.5px var(--border-subtle)',
                    }}
                  >
                    {/* Live Mini-App Preview Swatch */}
                    <div
                      className="relative h-[86px] rounded-[12px] overflow-hidden border flex"
                      style={{
                        backgroundColor: preset.previewCanvas,
                        backgroundImage:
                          activeSurface === 'ice-mist'
                            ? `radial-gradient(90px 56px at 85% 5%, color-mix(in srgb, ${displayAccent} 24%, transparent), transparent 70%)`
                            : undefined,
                        borderColor:
                          preset.mode === 'dark'
                            ? 'rgba(255,255,255,0.12)'
                            : 'rgba(15,35,65,0.08)',
                      }}
                    >
                      {activeSurface === 'ice-mist' && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 z-10"
                          style={{
                            backgroundImage:
                              preset.mode === 'dark'
                                ? 'linear-gradient(140deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0) 48%)'
                                : 'linear-gradient(140deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0) 52%)',
                          }}
                        />
                      )}
                      {/* Mini sidebar */}
                      <div
                        className="w-[30%] h-full p-2 flex flex-col gap-1.5 border-r"
                        style={{
                          backgroundColor: preset.previewSidebar,
                          borderColor:
                            preset.mode === 'dark'
                              ? 'rgba(255,255,255,0.07)'
                              : 'rgba(0,0,0,0.05)',
                        }}
                      >
                        <span
                          className="h-2.5 w-full rounded-full"
                          style={{ backgroundColor: displayAccent }}
                        />
                        <span
                          className="h-1.5 w-4/5 rounded-full opacity-25"
                          style={{ backgroundColor: preset.previewInk }}
                        />
                        <span
                          className="h-1.5 w-3/5 rounded-full opacity-18"
                          style={{ backgroundColor: preset.previewInk }}
                        />
                      </div>

                      {/* Mini workspace cards */}
                      <div className="flex-1 p-2 flex flex-col gap-1.5 justify-between">
                        <div className="grid grid-cols-2 gap-1.5">
                          <div
                            className="h-6 rounded-md p-1 flex items-center justify-between"
                            style={{ backgroundColor: preset.previewSurface }}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: '#FF3B30' }}
                            />
                            <span
                              className="w-3 h-1.5 rounded-full opacity-40"
                              style={{ backgroundColor: preset.previewInk }}
                            />
                          </div>
                          <div
                            className="h-6 rounded-md p-1 flex items-center justify-between"
                            style={{ backgroundColor: preset.previewSurface }}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: displayAccent }}
                            />
                            <span
                              className="w-3 h-1.5 rounded-full opacity-40"
                              style={{ backgroundColor: preset.previewInk }}
                            />
                          </div>
                        </div>

                        <div
                          className="flex-1 rounded-lg p-1.5 flex items-center justify-between"
                          style={{ backgroundColor: preset.previewSurface }}
                        >
                          <div className="space-y-1 flex-1 pr-2">
                            <span
                              className="block h-1.5 w-3/4 rounded-full opacity-65"
                              style={{ backgroundColor: preset.previewInk }}
                            />
                            <span
                              className="block h-1.5 w-1/2 rounded-full opacity-25"
                              style={{ backgroundColor: preset.previewInk }}
                            />
                          </div>
                          <span
                            className="w-5 h-5 rounded-full border-2 shrink-0"
                            style={{ borderColor: displayAccent }}
                          />
                        </div>
                      </div>

                      {selected && (
                        <span
                          className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center shadow-sm"
                          style={{
                            backgroundColor: displayAccent,
                            color: getReadableOnColor(displayAccent),
                          }}
                        >
                          <Check className="w-3 h-3" strokeWidth={2.6} />
                        </span>
                      )}
                    </div>

                    <div className="mt-2 px-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="text-xs font-semibold tracking-[-0.01em]"
                          style={{ color: 'var(--ink-1)' }}
                        >
                          {preset.name}
                        </span>
                        <span
                          className="text-[10px] px-1.5 py-0.5 rounded-full"
                          style={{
                            backgroundColor: 'var(--bg-tint)',
                            color: 'var(--ink-3)',
                          }}
                        >
                          {preset.mode === 'dark' ? '深色' : '浅色'}
                        </span>
                      </div>
                      <p
                        className="mt-0.5 text-[11px] leading-snug truncate"
                        style={{ color: 'var(--ink-3)' }}
                      >
                        {preset.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Accent Color Studio */}
          <div
            className="rounded-[18px] p-4 space-y-3 border"
            style={{
              backgroundColor: 'var(--bg-tint)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold" style={{ color: 'var(--ink-1)' }}>
                  自定义强调色（混搭任意画风底色）
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--ink-3)' }}>
                  点选矿物色标或右侧调色盘，实时生效并自动保持文字高对比度
                </div>
              </div>
              {preference.customAccent && (
                <button
                  type="button"
                  onClick={() => selectAccent(undefined)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-tint)', color: 'var(--ink-2)' }}
                >
                  <RotateCcw className="w-3 h-3" />
                  恢复画风默认
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {CUSTOM_ACCENT_SWATCHES.map((swatch) => {
                const isSelected =
                  effectiveAccent.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    title={swatch.name}
                    aria-label={`强调色 ${swatch.name}`}
                    onClick={() => selectAccent(swatch.hex)}
                    className="w-7 h-7 rounded-full cursor-pointer transition-transform duration-150 active:scale-[0.9] flex items-center justify-center"
                    style={{
                      backgroundColor: swatch.hex,
                      boxShadow: isSelected
                        ? `0 0 0 2px var(--bg-canvas), 0 0 0 4px ${swatch.hex}`
                        : 'inset 0 1px 0 rgba(255,255,255,0.28)',
                    }}
                  >
                    {isSelected && (
                      <Check
                        className="w-3.5 h-3.5"
                        style={{ color: getReadableOnColor(swatch.hex) }}
                        strokeWidth={2.5}
                      />
                    )}
                  </button>
                );
              })}

              {/* Native full-spectrum color picker */}
              <label
                className="inline-flex items-center gap-1.5 pl-2 pr-3 h-7 rounded-full text-xs font-medium cursor-pointer border"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-2)',
                }}
              >
                <input
                  type="color"
                  aria-label="自定义任意强调色"
                  value={effectiveAccent}
                  onChange={(e) => selectAccent(e.target.value)}
                  className="w-4 h-4 rounded-full border-0 p-0 bg-transparent cursor-pointer"
                />
                <span className="tabular-nums text-[11px] font-mono uppercase">
                  {effectiveAccent}
                </span>
              </label>
            </div>
          </div>
        </div>
      </DialogSheet>
    </Dialog>
  );
}
