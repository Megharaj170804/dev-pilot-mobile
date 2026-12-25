import { useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  GTA_HARD_SHADOW,
  GTA_HUD_SEGMENTS,
  GTA_MAX_WANTED_STARS,
  GTA_MOBILE_COLORS,
  getGtaRouteMeta,
} from "../constants/gtaTheme";
import { RADII, SPACING } from "../constants/theme";
import { useApp } from "../context/AppContext";
import { AppIcon } from "./AppIcon";

export function ScreenHeader({
  title,
  subtitle,
  showBack = false,
}: {
  title: string;
  subtitle?: string;
  showBack?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    palette,
    isOnline,
    isSyncing,
    pendingQueueCount,
    setCommandPaletteOpen,
    syncNow,
  } = useApp();

  const meta = getGtaRouteMeta(title);
  const filledSegments = Math.round((meta.progressPct / 100) * GTA_HUD_SEGMENTS);

  return (
    <View
      style={[
        styles.wrap,
        {
          paddingTop: Math.max(insets.top, 10),
          backgroundColor: palette.bgElevated,
          borderBottomColor: palette.primary,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.left}>
          {showBack ? (
            <Pressable
              onPress={() => router.back()}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: palette.surface2,
                  borderColor: palette.primaryInk,
                  borderWidth: 1.5,
                },
              ]}
            >
              <AppIcon name="arrow-back" size={18} color={palette.primaryInk} />
            </Pressable>
          ) : (
            <View
              style={[
                styles.logoBox,
                GTA_HARD_SHADOW,
                { backgroundColor: palette.primary },
              ]}
            >
              <AppIcon name="flash" size={16} color={GTA_MOBILE_COLORS.white} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <View style={styles.chapterTag}>
              <Text style={styles.chapterIdx}>{meta.chapter}</Text>
              <Text style={styles.chapterCode}>/ {meta.code}</Text>
            </View>
            <Text
              style={[styles.title, { color: palette.text }]}
              numberOfLines={1}
            >
              {title}
            </Text>
            {subtitle ? (
              <Text
                style={[styles.sub, { color: palette.textMuted }]}
                numberOfLines={1}
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => setCommandPaletteOpen(true)}
            style={[
              styles.iconBtn,
              {
                backgroundColor: palette.surface2,
                borderColor: palette.border,
                borderWidth: 1.5,
              },
            ]}
          >
            <AppIcon name="search" size={16} color={palette.primaryInk} />
          </Pressable>

          <Pressable
            onPress={() => router.push("/settings")}
            style={[
              styles.iconBtn,
              {
                backgroundColor: palette.surface2,
                borderColor: palette.border,
                borderWidth: 1.5,
              },
            ]}
          >
            <AppIcon
              name="settings-outline"
              size={16}
              color={palette.primaryInk}
            />
          </Pressable>
        </View>
      </View>

      <View
        style={[
          styles.hudStrip,
          {
            backgroundColor:
              palette.mode === "dark" ? "#09080f" : palette.panel2,
            borderColor: palette.border,
          },
        ]}
      >
        <View style={styles.starsRow}>
          {Array.from({ length: GTA_MAX_WANTED_STARS }, (_, i) => {
            const on = i < meta.wantedLevel;
            return (
              <Text
                key={i}
                style={[
                  styles.star,
                  { color: on ? palette.primaryInk : "rgba(148,163,184,0.28)" },
                ]}
              >
                ★
              </Text>
            );
          })}
        </View>

        <Text style={[styles.cashText, { color: palette.success }]}>
          {meta.reward}
        </Text>

        <View style={styles.segBar}>
          {Array.from({ length: GTA_HUD_SEGMENTS }, (_, i) => (
            <View
              key={i}
              style={[
                styles.segBlock,
                {
                  backgroundColor:
                    i < filledSegments
                      ? palette.primary
                      : "rgba(148, 163, 184, 0.22)",
                },
              ]}
            />
          ))}
        </View>

        <Pressable
          onPress={() => syncNow()}
          style={[
            styles.statusPill,
            {
              backgroundColor: isOnline ? palette.success : palette.warning,
              borderColor: GTA_MOBILE_COLORS.black,
            },
          ]}
        >
          <Text
            style={{
              fontSize: 9.5,
              fontWeight: "900",
              letterSpacing: 0.4,
              color: GTA_MOBILE_COLORS.black,
            }}
          >
            {isSyncing ? "SYNC…" : isOnline ? "LIVE" : "OFFLINE"}
            {pendingQueueCount ? ` ${pendingQueueCount}` : ""}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: SPACING.md,
    paddingBottom: 10,
    borderBottomWidth: 2,
    gap: 8,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: RADII.xs,
    borderWidth: 2,
    borderColor: GTA_MOBILE_COLORS.black,
    alignItems: "center",
    justifyContent: "center",
  },
  chapterTag: {
    alignSelf: "flex-start",
    flexDirection: "row",
    gap: 4,
    backgroundColor: GTA_MOBILE_COLORS.cobalt,
    borderWidth: 1,
    borderColor: GTA_MOBILE_COLORS.black,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginBottom: 2,
    transform: [{ skewX: "-8deg" }],
  },
  chapterIdx: {
    fontSize: 9,
    fontWeight: "900",
    color: GTA_MOBILE_COLORS.sky,
    letterSpacing: 0.6,
  },
  chapterCode: {
    fontSize: 9,
    fontWeight: "800",
    color: GTA_MOBILE_COLORS.white,
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    lineHeight: 20,
  },
  sub: {
    fontSize: 11,
    marginTop: 1,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.xs,
    alignItems: "center",
    justifyContent: "center",
  },
  hudStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  starsRow: {
    flexDirection: "row",
    gap: 1,
  },
  star: {
    fontSize: 12,
    lineHeight: 14,
  },
  cashText: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
    fontVariant: ["tabular-nums"],
  },
  segBar: {
    flex: 1,
    flexDirection: "row",
    gap: 2,
    height: 6,
  },
  segBlock: {
    flex: 1,
    borderWidth: 0.5,
    borderColor: GTA_MOBILE_COLORS.black,
  },
  statusPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderRadius: RADII.xs,
  },
});
