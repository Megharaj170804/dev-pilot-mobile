export type ThemeMode = 'dark' | 'light';

export interface ThemePalette {
  mode: ThemeMode;
  bg: string;
  bgElevated: string;
  surface: string;
  surface2: string;
  surface3: string;
  panel: string;
  panel2: string;
  panel3: string;
  border: string;
  borderStrong: string;
  borderSubtle: string;
  text: string;
  text2: string;
  textMuted: string;
  textSubtle: string;
  primary: string;
  primaryDark: string;
  primaryInk: string;
  primaryMuted: string;
  teal: string;
  success: string;
  successSurface: string;
  warning: string;
  warningSurface: string;
  danger: string;
  dangerSurface: string;
  epic: string;
  epicSoft: string;
  feature: string;
  featureSoft: string;
  task: string;
  taskSoft: string;
  bug: string;
  bugSoft: string;
}

export const GTA_COLORS = {
  asphalt: '#0b0a0f',
  slate: '#14121d',
  pink: '#ff2e93',
  orange: '#ff7b29',
  gold: '#f5c542',
  cyan: '#00e5ff',
  green: '#4ade80',
  red: '#e11d48',
} as const;

export const DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  bg: GTA_COLORS.asphalt,
  bgElevated: '#0d0b14',
  surface: GTA_COLORS.slate,
  surface2: '#1b1726',
  surface3: '#262035',
  panel: GTA_COLORS.slate,
  panel2: '#1b1726',
  panel3: '#262035',
  border: 'rgba(255, 255, 255, 0.15)',
  borderStrong: 'rgba(245, 197, 66, 0.55)',
  borderSubtle: 'rgba(255, 255, 255, 0.09)',
  text: '#FFFFFF',
  text2: 'rgba(255, 255, 255, 0.88)',
  textMuted: 'rgba(255, 255, 255, 0.74)',
  textSubtle: 'rgba(255, 255, 255, 0.54)',
  primary: GTA_COLORS.pink,
  primaryDark: GTA_COLORS.orange,
  primaryInk: GTA_COLORS.gold,
  primaryMuted: 'rgba(255, 46, 147, 0.16)',
  teal: GTA_COLORS.cyan,
  success: GTA_COLORS.green,
  successSurface: 'rgba(74, 222, 128, 0.14)',
  warning: GTA_COLORS.gold,
  warningSurface: 'rgba(245, 197, 66, 0.16)',
  danger: GTA_COLORS.red,
  dangerSurface: 'rgba(225, 29, 72, 0.18)',
  epic: GTA_COLORS.pink,
  epicSoft: 'rgba(255, 46, 147, 0.16)',
  feature: GTA_COLORS.cyan,
  featureSoft: 'rgba(0, 229, 255, 0.14)',
  task: GTA_COLORS.green,
  taskSoft: 'rgba(74, 222, 128, 0.14)',
  bug: GTA_COLORS.red,
  bugSoft: 'rgba(225, 29, 72, 0.18)',
};

export const LIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  bg: '#fdf1f6',
  bgElevated: '#fff9fb',
  surface: '#fffafc',
  surface2: '#fceaf1',
  surface3: '#f6d5e3',
  panel: '#fffafc',
  panel2: '#fceaf1',
  panel3: '#f6d5e3',
  border: 'rgba(11, 10, 15, 0.28)',
  borderStrong: '#000000',
  borderSubtle: 'rgba(11, 10, 15, 0.14)',
  text: GTA_COLORS.asphalt,
  text2: '#241f31',
  textMuted: '#4b405f',
  textSubtle: '#66587e',
  primary: GTA_COLORS.pink,
  primaryDark: GTA_COLORS.orange,
  primaryInk: '#b80c63',
  primaryMuted: 'rgba(255, 46, 147, 0.14)',
  teal: '#007799',
  success: '#15803d',
  successSurface: 'rgba(74, 222, 128, 0.22)',
  warning: '#a16207',
  warningSurface: 'rgba(245, 197, 66, 0.28)',
  danger: '#be123c',
  dangerSurface: 'rgba(225, 29, 72, 0.14)',
  epic: '#c2186e',
  epicSoft: 'rgba(255, 46, 147, 0.16)',
  feature: '#007799',
  featureSoft: 'rgba(0, 229, 255, 0.18)',
  task: '#15803d',
  taskSoft: 'rgba(74, 222, 128, 0.2)',
  bug: '#be123c',
  bugSoft: 'rgba(225, 29, 72, 0.15)',
};

export const RADII = {
  xl: 2,
  lg: 2,
  md: 0,
  sm: 0,
  xs: 0,
  pill: 0,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;
