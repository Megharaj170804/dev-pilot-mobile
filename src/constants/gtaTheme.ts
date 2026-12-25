import type { ViewStyle } from 'react-native';

export interface GtaRouteMeta {
  chapter: string;
  code: string;
  wantedLevel: number;
  reward: string;
  progressPct: number;
}

export const GTA_MOBILE_COLORS = {
  asphalt: '#0b0a0f',
  slate: '#14121d',
  panel: '#1b1726',
  cobalt: '#ff2e93',
  cobaltWash: 'rgba(255, 46, 147, 0.14)',
  sky: '#f5c542',
  skyWash: 'rgba(245, 197, 66, 0.15)',
  cyan: '#00e5ff',
  green: '#4ade80',
  red: '#e11d48',
  black: '#000000',
  white: '#ffffff',
  mutedText: 'rgba(255, 255, 255, 0.78)',
  gridBorder: 'rgba(255, 255, 255, 0.18)',
} as const;

export const GTA_HARD_SHADOW: ViewStyle = {
  shadowColor: GTA_MOBILE_COLORS.black,
  shadowOffset: { width: 3, height: 3 },
  shadowOpacity: 1,
  shadowRadius: 0,
  elevation: 5,
};

export const GTA_MAX_WANTED_STARS = 5;
export const GTA_HUD_SEGMENTS = 10;

export const GTA_MOBILE_TIPS = [
  'Offline SQLite vault keeps tasks & EOD drafts ready with zero signal.',
  'Use the Search button anytime to jump screens or paste a GitHub PR URL.',
  'Sync outbox auto-flushes queued Redmine actions when you reconnect.',
  'Switch to KPI Comments or PR Comments from the Tools tab.',
] as const;

const DEFAULT_ROUTE_META: GtaRouteMeta = {
  chapter: 'CH.01',
  code: 'NIGHT OPS',
  wantedLevel: 3,
  reward: '$12,500',
  progressPct: 80,
};

export const GTA_ROUTE_META: Record<string, GtaRouteMeta> = {
  'Daily Workspace': { chapter: 'CH.01', code: 'SAFEHOUSE BRIEFING', wantedLevel: 3, reward: '$12,500', progressPct: 88 },
  'New Sync': { chapter: 'CH.02', code: 'PR HEIST SYNC', wantedLevel: 4, reward: '$20,500', progressPct: 92 },
  'PR -> Redmine': { chapter: 'CH.02', code: 'PR HEIST SYNC', wantedLevel: 4, reward: '$20,500', progressPct: 92 },
  'Quick Task': { chapter: 'CH.03', code: 'FAST RUN DISPATCH', wantedLevel: 2, reward: '$15,000', progressPct: 76 },
  'Work Hierarchy': { chapter: 'CH.04', code: 'SYNDICATE RADAR', wantedLevel: 4, reward: '$19,000', progressPct: 95 },
  'Tools': { chapter: 'OPS', code: 'COMMAND ARSENAL', wantedLevel: 3, reward: '$16,000', progressPct: 85 },
  'EOD Updates': { chapter: 'CH.05', code: 'LEDGER WIRETAP', wantedLevel: 2, reward: '$16,000', progressPct: 84 },
  'PR Comments': { chapter: 'CH.06', code: 'REVIEW RECON', wantedLevel: 3, reward: '$16,500', progressPct: 90 },
  'KPI Comments': { chapter: 'CH.07', code: 'SCORECARD FINALE', wantedLevel: 5, reward: '$22,500', progressPct: 96 },
  'Settings': { chapter: 'SYS', code: 'SAFEHOUSE CONFIG', wantedLevel: 1, reward: '$12,500', progressPct: 100 },
  'About DevPilot': { chapter: 'INFO', code: 'OPS DOSSIER', wantedLevel: 2, reward: '$12,500', progressPct: 100 },
};

export function getGtaRouteMeta(title: string): GtaRouteMeta {
  const exact = GTA_ROUTE_META[title];
  if (exact) return exact;
  const lower = title.toLowerCase();
  const match = Object.entries(GTA_ROUTE_META).find(([key]) => lower.includes(key.toLowerCase()));
  return match ? match[1] : DEFAULT_ROUTE_META;
}
