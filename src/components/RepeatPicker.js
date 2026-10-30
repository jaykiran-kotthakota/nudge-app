import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { Chip } from './ui';

const DAYS = [['Sun', 0], ['Mon', 1], ['Tue', 2], ['Wed', 3], ['Thu', 4], ['Fri', 5], ['Sat', 6]];
const MODES = [['weekdays', 'Weekdays'], ['interval', 'Every N days'], ['cycle', 'On / off']];

export const DEFAULTS = {
  weekdays: null,
  interval: { freq: 'daily', interval: 2 },
  cycle: { freq: 'cycle', interval: 1, on: 2, off: 1 },
};

function Stepper({ label, value, min = 1, max = 30, onChange }) {
  const { colors, fonts } = useTheme();
  const btn = (dir, icon) => (
    <Pressable
      accessibilityLabel={`${dir > 0 ? 'Increase' : 'Decrease'} ${label}`}
      onPress={() => onChange(Math.min(max, Math.max(min, value + dir)))}
      hitSlop={8}
      style={[styles.stepBtn, { borderColor: colors.border }]}
    >
      <Ionicons name={icon} size={16} color={colors.text} />
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {btn(-1, 'remove')}
      <Text style={{ fontFamily: fonts.sansSemi, fontSize: 16, color: colors.text, minWidth: 28, textAlign: 'center' }}>{value}</Text>
      {btn(1, 'add')}
      <Text style={{ fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted }}>{label}</Text>
    </View>
  );
}

/** Custom repeat: specific weekdays, every N days, or an on/off cycle (e.g. 2 days on, 1 off). */
export default function RepeatPicker({ mode, value, onMode, onChange }) {
  const { colors, fonts } = useTheme();
  const selected = value?.byWeekday || [];
  const toggleDay = (d) => {
    const next = selected.includes(d) ? selected.filter((x) => x !== d) : [...selected, d].sort();
    onChange(next.length ? { freq: 'weekly', interval: 1, byWeekday: next } : null);
  };

  return (
    <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.row}>
        {MODES.map(([id, label]) => <Chip key={id} label={label} active={mode === id} onPress={() => onMode(id)} />)}
      </View>

      {mode === 'weekdays' ? (
        <View style={[styles.row, { marginTop: 14 }]}>
          {DAYS.map(([label, d]) => {
            const on = selected.includes(d);
            return (
              <Pressable
                key={label}
                accessibilityLabel={label}
                accessibilityState={{ selected: on }}
                onPress={() => toggleDay(d)}
                style={[styles.day, { backgroundColor: on ? colors.primary : colors.surfaceAlt }]}
              >
                <Text style={{ fontFamily: fonts.sansSemi, fontSize: 13, color: on ? colors.onPrimary : colors.text }}>{label[0]}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {mode === 'interval' ? (
        <View style={{ marginTop: 14 }}>
          <Stepper label="days" value={value?.interval || 2} min={2} onChange={(n) => onChange({ freq: 'daily', interval: n })} />
        </View>
      ) : null}

      {mode === 'cycle' ? (
        <View style={{ marginTop: 14, gap: 10 }}>
          <Stepper label="days on" value={value?.on || 2} onChange={(n) => onChange({ ...DEFAULTS.cycle, ...value, on: n })} />
          <Stepper label="days off" value={value?.off || 1} onChange={(n) => onChange({ ...DEFAULTS.cycle, ...value, off: n })} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 16, padding: 14, marginTop: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
