import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { useReminders } from '../data/RemindersContext';
import { deviceTz } from '../core/model';
import { habitHistory, habitStats, habitMonth } from '../core/habitStats';
import { localString } from '../core/time';
import { describeRecurrence } from '../core/selectors';
import { time12 } from '../components/WhenPicker';
import { Screen, Card, Button, Segmented } from '../components/ui';

const WEEKS = 12;
const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function Stat({ value, label }) {
  const { colors, fonts } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 30, color: colors.onInk }}>{value}</Text>
      <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.onInk, opacity: 0.75 }}>{label}</Text>
    </View>
  );
}

/** Column per week (oldest left), row per weekday; done / missed / not scheduled / future. */
function HistoryGrid({ history }) {
  const { colors, fonts } = useTheme();
  const today = history[history.length - 1].day;
  // Pad the start so columns line up with Sunday-first weeks.
  const firstDow = new Date(`${history[0].day}T12:00:00Z`).getUTCDay();
  const cells = [...Array(firstDow).fill(null), ...history];
  const columns = [];
  for (let i = 0; i < cells.length; i += 7) columns.push(cells.slice(i, i + 7));

  const cellStyle = (d) => {
    if (!d) return { backgroundColor: 'transparent' };
    if (d.done) return { backgroundColor: colors.primary };
    if (d.scheduled && d.day < today) return { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.danger };
    if (d.scheduled) return { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: colors.primary };
    return { backgroundColor: colors.track };
  };
  const label = (d) => `${d.day}: ${d.done ? 'done' : d.scheduled ? (d.day < today ? 'missed' : 'due today') : 'not scheduled'}`;

  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        <View style={{ gap: 4, marginRight: 4 }}>
          {DAY_LETTERS.map((l, i) => <Text key={i} style={{ height: 18, fontFamily: fonts.sans, fontSize: 11, color: colors.textMuted }}>{l}</Text>)}
        </View>
        {columns.map((col, ci) => (
          <View key={ci} style={{ gap: 4, flex: 1 }}>
            {Array.from({ length: 7 }, (_, ri) => {
              const d = col[ri];
              return <View key={ri} accessibilityLabel={d ? label(d) : undefined} style={[styles.cell, cellStyle(d)]} />;
            })}
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        {[['Done', { backgroundColor: colors.primary }], ['Missed', { borderWidth: 1.5, borderColor: colors.danger }], ['Not scheduled', { backgroundColor: colors.track }]].map(([t, s]) => (
          <View key={t} style={styles.legendItem}>
            <View style={[styles.legendDot, s]} />
            <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.textMuted }}>{t}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Calendar month: done filled, missed outlined in danger, not scheduled on the track colour, future faint. */
function MonthView({ habit, now, zone }) {
  const { colors, fonts } = useTheme();
  const current = localString(now, zone).slice(0, 7);
  const start = (habit.dueLocal || current).slice(0, 7);
  const [ym, setYm] = useState(current);
  const [y, m] = ym.split('-').map(Number);
  const month = habitMonth(habit, y, m - 1, now, zone);
  const step = (n) => {
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setYm(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  };
  const canPrev = ym > start;
  const canNext = ym < current;
  const cellStyle = (d) => {
    if (!d.day) return { backgroundColor: 'transparent' };
    if (d.future) return { backgroundColor: colors.track, opacity: 0.4 };
    if (d.done) return { backgroundColor: colors.primary };
    if (d.scheduled) return { borderWidth: 1.5, borderColor: colors.danger };
    return { backgroundColor: colors.track };
  };
  const arrow = (label, icon, enabled, n) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !enabled }} disabled={!enabled} onPress={() => step(n)} hitSlop={12}>
      <Ionicons name={icon} size={22} color={enabled ? colors.text : colors.textFaint} />
    </Pressable>
  );
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        {arrow('Previous month', 'chevron-back', canPrev, -1)}
        <Text style={{ fontFamily: fonts.sansSemi, fontSize: 15, color: colors.text }}>{month.label}</Text>
        {arrow('Next month', 'chevron-forward', canNext, 1)}
      </View>
      <View style={{ flexDirection: 'row', gap: 4, marginBottom: 4 }}>
        {DAY_LETTERS.map((l, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', fontFamily: fonts.sans, fontSize: 11, color: colors.textMuted }}>{l}</Text>)}
      </View>
      {month.weeks.map((w, wi) => (
        <View key={wi} style={{ flexDirection: 'row', gap: 4, marginBottom: 4 }}>
          {w.map((d, di) => (
            <View key={di} style={[styles.monthCell, cellStyle(d)]}>
              {d.day ? <Text style={{ fontFamily: fonts.sans, fontSize: 12, color: d.done ? colors.onPrimary : d.future ? colors.textFaint : colors.text }}>{Number(d.day.slice(8))}</Text> : null}
            </View>
          ))}
        </View>
      ))}
      <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.textMuted, marginTop: 10 }}>{`${month.done} of ${month.scheduled} days · ${month.rate}%`}</Text>
    </View>
  );
}

export default function HabitDetailScreen({ navigation, route }) {
  const { colors, fonts } = useTheme();
  const { reminders, complete, now } = useReminders();
  const habit = reminders.find((r) => r.id === route.params.id);
  const [layout, setLayout] = useState('weeks');

  const back = (
    <Pressable accessibilityLabel="Back" onPress={() => navigation.goBack()} hitSlop={12} style={{ marginBottom: 12 }}>
      <Ionicons name="chevron-back" size={26} color={colors.textMuted} />
    </Pressable>
  );

  if (!habit) {
    return (
      <Screen>
        {back}
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.text }}>This habit was deleted.</Text>
      </Screen>
    );
  }

  const zone = deviceTz();
  const at = now || new Date();
  const stats = habitStats(habit, at, zone);
  const history = habitHistory(habit, at, zone, WEEKS * 7);
  const scheduledToday = history[history.length - 1].scheduled;
  const schedule = [describeRecurrence(habit.recurrence), habit.dueLocal ? time12(habit.dueLocal.slice(11)) : null].filter(Boolean).join(' · ');

  const markDone = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    await complete(habit);
  };

  return (
    <Screen>
      {back}
      <Text style={{ fontFamily: fonts.serif, fontSize: 32, lineHeight: 38, color: colors.text }}>{habit.title}</Text>
      <Text style={{ fontFamily: fonts.sans, fontSize: 15, color: colors.textMuted, marginTop: 4, marginBottom: 18 }}>{schedule}</Text>

      <Card style={{ backgroundColor: colors.ink, borderColor: colors.ink }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Stat value={stats.current} label="Current streak" />
          <Stat value={stats.best} label="Best streak" />
          <Stat value={`${stats.rate30}%`} label="Last 30 days" />
        </View>
        <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.onInk, opacity: 0.75, marginTop: 12 }}>
          {stats.total} day{stats.total === 1 ? '' : 's'} done in total
        </Text>
      </Card>

      <View style={{ marginTop: 24, marginBottom: 8 }}>
        <Segmented options={[{ value: 'weeks', label: `${WEEKS} weeks` }, { value: 'month', label: 'Month' }]} value={layout} onChange={setLayout} />
      </View>
      {layout === 'weeks' ? (
        <>
          <Text style={{ fontFamily: fonts.sansSemi, fontSize: 13, color: colors.textMuted, marginBottom: 8 }}>Last {WEEKS} weeks</Text>
          <Card><HistoryGrid history={history} /></Card>
        </>
      ) : (
        <Card><MonthView habit={habit} now={at} zone={zone} /></Card>
      )}

      <View style={{ marginTop: 24, gap: 10 }}>
        {stats.doneToday ? (
          <View style={[styles.doneBanner, { backgroundColor: colors.primaryMuted }]}>
            <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
            <Text style={{ fontFamily: fonts.sansSemi, fontSize: 15, color: colors.primary }}>Done for today</Text>
          </View>
        ) : (
          <Button label="Mark today done" onPress={markDone} disabled={!scheduledToday} />
        )}
        {!stats.doneToday && !scheduledToday ? (
          <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>Not scheduled today.</Text>
        ) : null}
        <Button label="Edit habit" variant="secondary" onPress={() => navigation.navigate('Add', { id: habit.id })} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cell: { height: 18, borderRadius: 5 },
  monthCell: { flex: 1, aspectRatio: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 12, height: 12, borderRadius: 3 },
  doneBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14 },
});
