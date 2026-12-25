import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { GTA_HARD_SHADOW, GTA_MOBILE_COLORS, GTA_MOBILE_TIPS } from '../constants/gtaTheme';
import { RADII, SPACING } from '../constants/theme';
import { useApp } from '../context/AppContext';

const SPLASH_LOGO = require('../../assets/icon.png');
const LOADER_DURATION_MS = 1800;
const TIP_ROTATE_MS = 1400;

export function AppSplashScreen() {
  const { palette } = useApp();
  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 65,
        useNativeDriver: true,
      }),
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: LOADER_DURATION_MS,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: false,
      }),
    ]).start();

    const tipTimer = setInterval(() => {
      setTipIndex(prev => (prev + 1) % GTA_MOBILE_TIPS.length);
    }, TIP_ROTATE_MS);
    return () => clearInterval(tipTimer);
  }, [fadeAnim, scaleAnim, progressAnim]);

  const barWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['8%', '100%'],
  });

  return (
    <View style={[styles.root, { backgroundColor: GTA_MOBILE_COLORS.asphalt }]}>
      <Animated.View
        style={[
          styles.centerCard,
          GTA_HARD_SHADOW,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
            backgroundColor: palette.surface,
            borderColor: palette.primary,
          },
        ]}
      >
        <View style={styles.badgeTag}>
          <Text style={styles.badgeIdx}>VICE OPS</Text>
          <Text style={styles.badgeCode}>/ MOBILE HUD</Text>
        </View>

        <View style={[styles.logoTile, GTA_HARD_SHADOW]}>
          <Image source={SPLASH_LOGO} style={styles.logoImage} resizeMode="cover" />
        </View>

        <Text style={styles.brand}>DEVPILOT</Text>
        <Text style={styles.tagline}>WORKFLOW COMMAND · VICE CITY</Text>

        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              { width: barWidth, backgroundColor: GTA_MOBILE_COLORS.cobalt },
            ]}
          />
        </View>

        <Text style={styles.tipText}>{GTA_MOBILE_TIPS[tipIndex]}</Text>

        <View style={styles.pillRow}>
          {['SQLITE VAULT', 'REDMINE SYNC', 'PR & EOD OPS'].map(label => (
            <View key={label} style={styles.chip}>
              <Text style={styles.chipText}>{label}</Text>
            </View>
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  centerCard: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: 12,
    padding: 24,
    borderWidth: 2,
    borderTopWidth: 4,
  },
  badgeTag: {
    flexDirection: 'row',
    gap: 5,
    backgroundColor: GTA_MOBILE_COLORS.cobalt,
    borderWidth: 1.5,
    borderColor: GTA_MOBILE_COLORS.black,
    paddingHorizontal: 10,
    paddingVertical: 3,
    transform: [{ skewX: '-8deg' }],
  },
  badgeIdx: {
    color: GTA_MOBILE_COLORS.sky,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  badgeCode: {
    color: GTA_MOBILE_COLORS.white,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  logoTile: {
    width: 82,
    height: 82,
    borderRadius: RADII.xs,
    borderWidth: 2,
    borderColor: GTA_MOBILE_COLORS.sky,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  logoImage: {
    width: 82,
    height: 82,
  },
  brand: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 2,
    color: GTA_MOBILE_COLORS.white,
  },
  tagline: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.6,
    color: GTA_MOBILE_COLORS.sky,
    textAlign: 'center',
  },
  progressTrack: {
    width: '100%',
    height: 10,
    backgroundColor: GTA_MOBILE_COLORS.black,
    borderWidth: 1.5,
    borderColor: GTA_MOBILE_COLORS.sky,
    overflow: 'hidden',
    marginTop: 4,
  },
  progressFill: {
    height: '100%',
  },
  tipText: {
    color: GTA_MOBILE_COLORS.mutedText,
    fontSize: 11.5,
    textAlign: 'center',
    lineHeight: 16,
    minHeight: 34,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
  chip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: GTA_MOBILE_COLORS.black,
    borderWidth: 1,
    borderColor: GTA_MOBILE_COLORS.gridBorder,
  },
  chipText: {
    color: GTA_MOBILE_COLORS.green,
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
});
