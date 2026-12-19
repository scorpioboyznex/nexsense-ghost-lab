import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { COLORS, glow } from '../theme';

/**
 * Komponen 3D neon NEXSENSE v0.4.0: panel kaca bergradien dengan rim light,
 * tombol hero timbul bercahaya miring (skew cyberpunk), dan judul neon.
 * Depth datang dari gradien + border terang di tepi atas + glow berwarna,
 * bukan dari kartu flat.
 */

export function NeonPanel({
  children,
  style,
  accent = COLORS.electric,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  accent?: string;
}): React.JSX.Element {
  return (
    <LinearGradient
      colors={['rgba(16,58,128,0.92)', 'rgba(4,18,48,0.94)', 'rgba(2,8,28,0.96)']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.panel, { borderColor: accent, ...glow(accent, 20, 0.5) }, style]}
    >
      {/* Rim light: garis cahaya tipis di tepi atas panel */}
      <View pointerEvents="none" style={styles.rim} />
      {children}
    </LinearGradient>
  );
}

export function HeroButton({
  label,
  sub,
  onPress,
  colors = ['#00e5ff', '#2979ff', '#123a9e'] as const,
  glowColor = COLORS.neon,
}: {
  label: string;
  sub?: string;
  onPress: () => void;
  colors?: readonly [string, string, string];
  glowColor?: string;
}): React.JSX.Element {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.heroBtnWrap,
        { transform: [{ scale: pressed ? 0.97 : 1 }], ...glow(glowColor, 26, 0.85) },
      ]}
    >
      <LinearGradient
        colors={[...colors]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroBtn}
      >
        <View pointerEvents="none" style={styles.heroSheen} />
        <Text style={styles.heroBtnLabel}>{label}</Text>
        {sub ? <Text style={styles.heroBtnSub}>{sub}</Text> : null}
      </LinearGradient>
    </Pressable>
  );
}

export function NeonTitle({ children, size = 52 }: { children: string; size?: number }): React.JSX.Element {
  return (
    <View>
      {/* Bayangan teks berlapis: salinan violet bergeser = efek 3D chromatic cyberpunk */}
      <Text style={[styles.titleGhost, { fontSize: size, lineHeight: size + 6 }]}>{children}</Text>
      <Text style={[styles.titleMain, { fontSize: size, lineHeight: size + 6 }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 22,
    borderWidth: 1.5,
    borderTopColor: '#9be9ff',
    padding: 18,
    overflow: 'hidden',
  },
  rim: {
    position: 'absolute', top: 0, left: 16, right: 16, height: 2,
    backgroundColor: 'rgba(179,242,255,0.85)', borderRadius: 1,
  },
  heroBtnWrap: { borderRadius: 18, marginTop: 14 },
  heroBtn: {
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#b3f2ff',
    paddingVertical: 18,
    paddingHorizontal: 20,
    alignItems: 'center',
    overflow: 'hidden',
    transform: [{ skewX: '-4deg' }],
  },
  heroSheen: {
    position: 'absolute', top: 0, left: 0, right: 0, height: '45%',
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  heroBtnLabel: {
    color: '#ffffff', fontSize: 22, fontWeight: '900', letterSpacing: 2,
    textShadowColor: '#003a66', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 },
  },
  heroBtnSub: { color: 'rgba(234,246,255,0.92)', fontSize: 12, fontWeight: '700', marginTop: 3, letterSpacing: 1 },
  titleGhost: {
    position: 'absolute', left: 3, top: 3,
    color: COLORS.violet, fontWeight: '900', letterSpacing: 3, opacity: 0.75,
  },
  titleMain: {
    color: COLORS.text, fontWeight: '900', letterSpacing: 3,
    textShadowColor: COLORS.neon, textShadowRadius: 24, textShadowOffset: { width: 0, height: 0 },
  },
});
