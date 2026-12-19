import { StyleSheet } from 'react-native';

/**
 * Tema NEXSENSE v0.4.0 — 3D blue neon glowing cyberpunk.
 * Bukan sekadar warna: panel kaca berlapis dengan rim light neon,
 * bayangan berwarna (glow), gradien midnight→biru di root aplikasi,
 * tombol timbul bercahaya, tipografi teknis besar dengan text-shadow neon.
 */
export const COLORS = {
  bg: '#01040f',
  bgMid: '#03102e',
  bgBlue: '#062a63',
  card: 'rgba(6, 24, 56, 0.82)',
  cardSolid: '#061838',
  border: '#1d6fd1',
  borderBright: '#38bdf8',
  cyan: '#22d3ee',
  cyanSoft: '#7dd3fc',
  neon: '#00e5ff',
  electric: '#2979ff',
  violet: '#7c4dff',
  text: '#eaf6ff',
  body: '#c7dcf5',
  muted: '#8fb3d9',
  faint: '#4d6f96',
  amber: '#fbbf24',
  pink: '#ff2e88',
  green: '#00ff9d',
  red: '#ff3355',
};

/** Bayangan neon berwarna — sumber kesan depth/glow di Android (elevation) + iOS (shadow). */
export const glow = (color: string, radius = 16, opacity = 0.55) => ({
  shadowColor: color,
  shadowOpacity: opacity,
  shadowRadius: radius,
  shadowOffset: { width: 0, height: 0 },
  elevation: 10,
});

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: 'transparent' },
  content: { padding: 18, paddingTop: 46, paddingBottom: 36 },
  brand: {
    color: COLORS.neon, fontSize: 12, letterSpacing: 4, fontWeight: '800',
    textShadowColor: COLORS.neon, textShadowRadius: 10, textShadowOffset: { width: 0, height: 0 },
  },
  title: {
    color: COLORS.text, fontSize: 38, fontWeight: '900', letterSpacing: 2, marginTop: 4,
    textShadowColor: COLORS.electric, textShadowRadius: 18, textShadowOffset: { width: 0, height: 0 },
  },
  subtitle: { color: COLORS.cyanSoft, fontSize: 15, marginTop: 2 },
  honest: { color: COLORS.muted, fontSize: 13, lineHeight: 19, marginTop: 12 },
  sectionTitle: {
    color: COLORS.text, fontSize: 19, fontWeight: '900', letterSpacing: 1,
    marginTop: 28, marginBottom: 10,
    textShadowColor: COLORS.electric, textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 },
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderTopColor: COLORS.borderBright,
    ...glow(COLORS.electric, 18, 0.45),
  },
  cardTitle: { color: COLORS.text, fontSize: 14, lineHeight: 20, marginBottom: 8, fontWeight: '700' },
  bullet: { color: COLORS.body, fontSize: 14, lineHeight: 21, marginTop: 4 },
  notice: { color: '#a5f3fc', fontSize: 13, lineHeight: 19, marginTop: 14 },
  button: {
    marginTop: 16,
    backgroundColor: '#0369c9',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.neon,
    borderTopColor: '#b3f2ff',
    paddingVertical: 14,
    paddingHorizontal: 22,
    alignSelf: 'stretch',
    alignItems: 'center',
    ...glow(COLORS.neon, 18, 0.65),
  },
  buttonSecondary: {
    marginTop: 10,
    backgroundColor: 'rgba(8, 32, 72, 0.85)',
    borderColor: COLORS.cyan,
    borderWidth: 1.5,
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 22,
    alignSelf: 'stretch',
    alignItems: 'center',
    ...glow(COLORS.electric, 12, 0.4),
  },
  buttonDanger: {
    marginTop: 16,
    backgroundColor: '#8f0f3d',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.pink,
    paddingVertical: 14,
    paddingHorizontal: 22,
    alignSelf: 'stretch',
    alignItems: 'center',
    ...glow(COLORS.pink, 18, 0.6),
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: {
    color: '#f0fdff', fontWeight: '900', fontSize: 15, letterSpacing: 0.5,
    textShadowColor: COLORS.neon, textShadowRadius: 8, textShadowOffset: { width: 0, height: 0 },
  },
  link: { color: COLORS.neon, fontWeight: '800', marginTop: 4 },
  warnLabel: { color: COLORS.amber, fontSize: 13, lineHeight: 19 },
  footer: { color: COLORS.faint, fontSize: 12, textAlign: 'center', marginTop: 32 },
});
