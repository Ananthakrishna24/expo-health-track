// Dark, data-first visual language for the app.
export const colors = {
  bg: '#0B0E11',
  card: '#151A1F',
  cardRaised: '#1C2228',
  border: '#252C33',
  text: '#F2F4F5',
  textSecondary: '#9AA4AD',
  textMuted: '#5F6A73',
  // Recovery zones
  green: '#2FD67B',
  yellow: '#F5C344',
  red: '#F2545B',
  // Metric accents
  strain: '#3FA9F5',
  sleep: '#8E86F7',
  hrv: '#2FD67B',
  rhr: '#F2545B',
  steps: '#F5A35B',
  // Sleep stages
  awake: '#E9EDF0',
  light: '#8E86F7',
  deep: '#4B3FD1',
  rem: '#4FC3F7',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 14, lg: 20 };

export const font = {
  hero: { fontSize: 34, fontWeight: '800' as const, color: colors.text },
  h1: { fontSize: 24, fontWeight: '700' as const, color: colors.text },
  h2: { fontSize: 18, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 15, color: colors.text },
  label: {
    fontSize: 11,
    fontWeight: '700' as const,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
    color: colors.textSecondary,
  },
  small: { fontSize: 12, color: colors.textSecondary },
};

export function recoveryColor(score: number): string {
  if (score >= 67) return colors.green;
  if (score >= 34) return colors.yellow;
  return colors.red;
}

export function recoveryZone(score: number): 'green' | 'yellow' | 'red' {
  if (score >= 67) return 'green';
  if (score >= 34) return 'yellow';
  return 'red';
}
