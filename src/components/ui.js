import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { pillClearance } from './PillTabBar';

// Scrollable page with FinTrack's generous gutters; content is capped for wide web screens.
export function Screen({ children, scroll = true }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const inner = <View style={[styles.inner, { paddingTop: insets.top + 20 }]}>{children}</View>;
  return scroll
    ? <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: pillClearance(insets), flexGrow: 1, width: '100%' }}>{inner}</ScrollView>
    : <View style={{ flex: 1, backgroundColor: colors.bg }}>{inner}</View>;
}

export function Title({ eyebrow, children }) {
  const { colors, fonts } = useTheme();
  return (
    <View style={{ marginBottom: 20 }}>
      {eyebrow ? <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, letterSpacing: 0.4, color: colors.textMuted, textTransform: 'uppercase' }}>{eyebrow}</Text> : null}
      <Text style={{ fontFamily: fonts.serif, fontSize: 34, lineHeight: 40, color: colors.text, marginTop: 4 }}>{children}</Text>
    </View>
  );
}

export function SectionLabel({ children, right }) {
  const { colors, fonts } = useTheme();
  return (
    <View style={styles.sectionRow}>
      <Text style={{ fontFamily: fonts.sansSemi, fontSize: 13, color: colors.textMuted, letterSpacing: 0.3 }}>{children}</Text>
      {right ? <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.textFaint }}>{right}</Text> : null}
    </View>
  );
}

export function Card({ children, style }) {
  const { colors } = useTheme();
  return <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>{children}</View>;
}

export function Chip({ label, icon, active, onPress, tone }) {
  const { colors, fonts } = useTheme();
  const bg = active ? colors.ink : tone === 'primary' ? colors.primaryMuted : colors.surfaceAlt;
  const fg = active ? colors.onInk : tone === 'primary' ? colors.primary : colors.text;
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={[styles.chip, { backgroundColor: bg }]}>
      {icon}
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: fg }}>{label}</Text>
    </Pressable>
  );
}

export function Button({ label, onPress, disabled, variant = 'primary' }) {
  const { colors, fonts } = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [styles.button, {
        backgroundColor: primary ? colors.primary : 'transparent',
        borderColor: primary ? colors.primary : colors.border,
        opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
      }]}
    >
      <Text style={{ fontFamily: fonts.sansSemi, fontSize: 15, color: primary ? colors.onPrimary : colors.text }}>{label}</Text>
    </Pressable>
  );
}

// Segmented control matching FinTrack styling
export function Segmented({ options, value, onChange }) {
  const { colors, fonts, isDarkMode } = useTheme();
  return (
    <View style={[styles.segTrack, { backgroundColor: colors.surfaceAlt }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.segItem, active && { backgroundColor: isDarkMode ? colors.border : colors.surface }]}
          >
            <Text style={[styles.segText, { fontFamily: active ? fonts.sansSemi : fonts.sans, color: active ? colors.text : colors.textMuted }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  inner: { paddingHorizontal: 20, width: '100%', maxWidth: 720, marginHorizontal: 'auto' },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 24, marginBottom: 10 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, ...Platform.select({ web: { boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }, default: {} }) },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  button: { borderRadius: 14, borderWidth: 1, paddingVertical: 14, paddingHorizontal: 18, alignItems: 'center' },
  segTrack: { flexDirection: 'row', borderRadius: 14, padding: 4, marginTop: 4, marginBottom: 12 },
  segItem: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segText: { fontSize: 14 },
});
