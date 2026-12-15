import { AppThemeId } from '../types/granite';

export interface AppThemeOption {
  id: AppThemeId;
  name: string;
  swatchColor: string;
  accentColor: string;
  isDark: boolean;
}

export const APP_THEMES: AppThemeOption[] = [
  {
    id: 'bronze',
    name: 'Travertine Bronze',
    swatchColor: '#161615',
    accentColor: '#8C6239',
    isDark: false,
  },
  {
    id: 'emerald',
    name: 'Emerald Quarry',
    swatchColor: '#12382B',
    accentColor: '#1B7356',
    isDark: false,
  },
  {
    id: 'sapphire',
    name: 'Sapphire Basalt',
    swatchColor: '#152542',
    accentColor: '#2558A8',
    isDark: false,
  },
  {
    id: 'terracotta',
    name: 'Imperial Sienna',
    swatchColor: '#3B1E18',
    accentColor: '#B4482B',
    isDark: false,
  },
  {
    id: 'amethyst',
    name: 'Amethyst Quartz',
    swatchColor: '#2B1B3B',
    accentColor: '#6D3EA3',
    isDark: false,
  },
  {
    id: 'ocean',
    name: 'Aegean Teal',
    swatchColor: '#103036',
    accentColor: '#0F767E',
    isDark: false,
  },
  {
    id: 'noir',
    name: 'Obsidian Gold',
    swatchColor: '#0E0F12',
    accentColor: '#D4A76A',
    isDark: true,
  },
];
