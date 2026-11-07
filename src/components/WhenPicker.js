import React, { useState } from 'react';
import { View, Text, Pressable, Platform, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useTheme } from '../theme/ThemeContext';

const pad = (n) => String(n).padStart(2, '0');
const toDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const time12 = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
};
const dateLabel = (ymd) => new Date(`${ymd}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

function Field({ icon, label, value, onPress, a11y }) {
  const { colors, fonts } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} style={[styles.field, { borderColor: value ? colors.primary : colors.border, backgroundColor: value ? colors.primaryMuted : colors.bg }]}>
      <Ionicons name={icon} size={18} color={value ? colors.primary : colors.textMuted} />
      <Text style={{ fontFamily: value ? fonts.sansSemi : fonts.sans, fontSize: 15, color: value ? colors.primary : colors.textMuted }}>{value || label}</Text>
    </Pressable>
  );
}

/** Date + time buttons backed by the OS pickers (HTML inputs on web). picks: { date?: 'YYYY-MM-DD', time?: 'HH:mm' } */
export default function WhenPicker({ picks, onChange }) {
  const [open, setOpen] = useState(null); // 'date' | 'time'

  const set = (mode) => (event, d) => {
    setOpen(null);
    if (event?.type !== 'set' || !d) return;
    onChange({ ...picks, [mode]: mode === 'date' ? toDate(d) : toTime(d) });
  };

  if (Platform.OS === 'web') {
    const input = (type, a11y) => React.createElement('input', {
      type, 'aria-label': a11y, value: picks[type] || '',
      onChange: (e) => onChange({ ...picks, [type]: e.target.value || undefined }),
      style: { flex: 1, fontSize: 15, padding: 12, borderRadius: 12, border: '1px solid #E6E1D6', background: 'transparent', fontFamily: 'inherit' },
    });
    return <View style={styles.row}>{input('date', 'Pick date')}{input('time', 'Pick time')}</View>;
  }

  return (
    <View style={styles.row}>
      <Field icon="calendar-outline" label="Date" a11y="Pick date" value={picks.date && dateLabel(picks.date)} onPress={() => setOpen('date')} />
      <Field icon="time-outline" label="Time" a11y="Pick time" value={picks.time && time12(picks.time)} onPress={() => setOpen('time')} />
      {open ? <DateTimePicker value={new Date()} mode={open} minimumDate={open === 'date' ? new Date() : undefined} onChange={set(open)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, minHeight: 48 },
});
