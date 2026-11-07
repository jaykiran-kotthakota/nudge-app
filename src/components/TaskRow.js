import React, { useRef, useState } from 'react';
import { View, Text, Pressable, Animated, StyleSheet, Platform, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { priorityColors } from '../theme/colors';
import { describeRecurrence, formatTime } from '../core/selectors';
import { deviceTz } from '../core/model';

function confirmDelete(title, onConfirm) {
  if (Platform.OS === 'web') {
    if (window.confirm(`Delete "${title}"?`)) onConfirm();
    return;
  }
  Alert.alert('Delete reminder?', title, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onConfirm },
  ]);
}

/**
 * One reminder. Tap the circle to complete (haptic + check pop + strike-through),
 * the clock to snooze an hour, long-press to delete.
 */
export default function TaskRow({ item, done, overdue, onComplete, onSnooze, onDelete, onOpen, extra }) {
  const { colors, fonts } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const [checked, setChecked] = useState(!!done);

  const complete = () => {
    if (checked) return;
    setChecked(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Animated.sequence([
      Animated.spring(scale, { toValue: 1.35, useNativeDriver: Platform.OS !== 'web', speed: 40 }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: Platform.OS !== 'web', speed: 30 }),
      Animated.timing(fade, { toValue: 0.45, duration: 220, useNativeDriver: Platform.OS !== 'web' }),
    ]).start(() => onComplete?.(item));
  };

  const meta = [
    item.at ? formatTime(item.at, deviceTz()) : null,
    describeRecurrence(item.recurrence),
    item.priority === 'low' ? 'Digest' : null,
  ].filter(Boolean).join(' · ');

  return (
    <Animated.View style={{ opacity: fade }}>
      <Pressable
        accessibilityHint={onOpen ? (item.recurrence ? 'Opens the habit tracker' : 'Opens the reminder to edit') : undefined}
        onPress={onOpen ? () => onOpen(item) : undefined}
        onLongPress={onDelete ? () => confirmDelete(item.title, () => onDelete(item)) : undefined}
        style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <View style={[styles.rule, { backgroundColor: priorityColors[item.priority] || colors.primary }]} />
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={`Complete ${item.title}`} onPress={complete} hitSlop={10}>
          <Animated.View style={[styles.check, { borderColor: checked ? colors.success : colors.textFaint, backgroundColor: checked ? colors.success : 'transparent', transform: [{ scale }] }]}>
            {checked ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
          </Animated.View>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text
            numberOfLines={2}
            style={{ fontFamily: fonts.sansMedium, fontSize: 16, color: checked ? colors.textMuted : colors.text, textDecorationLine: checked ? 'line-through' : 'none' }}
          >
            {item.title}
          </Text>
          {meta || extra ? (
            <Text style={{ fontFamily: fonts.sans, fontSize: 13, marginTop: 3, color: overdue ? colors.danger : colors.textMuted }}>
              {[overdue ? 'Overdue' : null, meta, extra].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </View>
        {onSnooze && !checked ? (
          <Pressable accessibilityLabel={`Snooze ${item.title} one hour`} onPress={() => onSnooze(item)} hitSlop={10} style={styles.snooze}>
            <Ionicons name="time-outline" size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingRight: 14, paddingLeft: 18, borderRadius: 16, borderWidth: 1, marginBottom: 8, overflow: 'hidden' },
  rule: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  snooze: { padding: 4 },
});
