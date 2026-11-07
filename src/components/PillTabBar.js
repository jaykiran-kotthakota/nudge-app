import React from 'react';
import { View, Pressable, Text, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';

export const PILL_HEIGHT = 64;
/** Space screens leave at the bottom so content never hides behind the floating pill. */
export const pillClearance = (insets) => PILL_HEIGHT + 24 + Math.max(insets.bottom, 12);

/**
 * Floating pill bottom navigation shared by FinTrack, Nudge and Leaf.
 * Tabs split evenly around the centre "+"; active tab = filled icon + accent dot.
 * @param {{ state, navigation, tabs: Record<string,{label,active,inactive}>, onAdd: () => void, addLabel: string }} props
 */
export default function PillTabBar({ state, navigation, tabs, onAdd, addLabel }) {
  const { colors, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const half = Math.ceil(state.routes.length / 2);

  const renderTab = (route, index) => {
    const focused = state.index === index;
    const tab = tabs[route.name];
    const press = () => {
      const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !e.defaultPrevented) navigation.navigate(route.name);
    };
    return (
      <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={tab.label} onPress={press} style={styles.tab}>
        <Ionicons name={focused ? tab.active : tab.inactive} size={22} color={focused ? colors.text : colors.textMuted} />
        <Text style={[styles.label, { color: focused ? colors.text : colors.textMuted, fontFamily: focused ? fonts.sansSemi : fonts.sansMedium }]}>{tab.label}</Text>
        <View style={[styles.dot, { backgroundColor: focused ? colors.primary : 'transparent' }]} />
      </Pressable>
    );
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) + 8 }]}>
      <View style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {state.routes.slice(0, half).map((r, i) => renderTab(r, i))}
        <View style={styles.tab}>
          <Pressable accessibilityRole="button" accessibilityLabel={addLabel} onPress={onAdd} style={({ pressed }) => [styles.add, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}>
            <Ionicons name="add" size={26} color={colors.onPrimary} />
          </Pressable>
        </View>
        {state.routes.slice(half).map((r, i) => renderTab(r, i + half))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16 },
  pill: {
    height: PILL_HEIGHT, borderRadius: 32, borderWidth: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
      android: { elevation: 8 },
      web: { boxShadow: '0 6px 24px rgba(0,0,0,0.08)' },
    }),
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  label: { fontSize: 11, marginTop: 2 },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 3 },
  add: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
