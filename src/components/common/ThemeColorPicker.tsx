import React from 'react';
import { Check, Palette } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { APP_THEMES } from '../../utils/themes';

interface ThemeColorPickerProps {
  variant?: 'topbar' | 'card';
}

export const ThemeColorPicker: React.FC<ThemeColorPickerProps> = ({ variant = 'topbar' }) => {
  const { appTheme, setAppTheme } = useStore();
  const activeTheme = APP_THEMES.find((t) => t.id === appTheme) || APP_THEMES[0];

  if (variant === 'topbar') {
    return (
      <div className="flex items-center gap-2 shrink-0">
        <span className="hidden xl:inline-flex items-center gap-1 text-[11px] text-stone-300 whitespace-nowrap">
          <Palette className="w-3 h-3 text-[var(--sc-accent-light)]" />
          <span>{activeTheme.name}</span>
        </span>
        <div className="flex items-center gap-1.5" role="radiogroup" aria-label="App Theme Color">
          {APP_THEMES.map((theme) => {
            const selected = appTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`Theme: ${theme.name}`}
                title={theme.name}
                onClick={() => setAppTheme(theme.id)}
                className={`w-4 h-4 rounded-full flex items-center justify-center transition-transform ${
                  selected
                    ? 'scale-110 ring-2 ring-white ring-offset-1 ring-offset-[#141413]'
                    : 'opacity-80 hover:opacity-100 hover:scale-105'
                }`}
                style={{
                  background: `linear-gradient(135deg, ${theme.swatchColor} 50%, ${theme.accentColor} 50%)`,
                }}
              >
                {selected && <Check className="w-2.5 h-2.5 text-white drop-shadow" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-2.5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-[var(--sc-ink)] flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
          <span>App Theme Color</span>
        </p>
        <span className="text-[11px] font-medium text-[var(--sc-accent)]">{activeTheme.name}</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {APP_THEMES.map((theme) => {
          const selected = appTheme === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => setAppTheme(theme.id)}
              className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-left flex items-center gap-2 transition-colors ${
                selected
                  ? 'border-[var(--sc-accent)] bg-[var(--sc-accent-soft)] text-[var(--sc-ink)] font-semibold'
                  : 'border-[var(--sc-border)] text-[var(--sc-ink-muted)] hover:text-[var(--sc-ink)]'
              }`}
            >
              <span
                className="w-4 h-4 rounded-full shrink-0 border border-black/15"
                style={{
                  background: `linear-gradient(135deg, ${theme.swatchColor} 50%, ${theme.accentColor} 50%)`,
                }}
              />
              <span className="text-[11px] truncate">{theme.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
