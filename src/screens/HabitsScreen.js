import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useReminders } from '../data/RemindersContext';
import { deviceTz } from '../core/model';
import { habitStreak, describeRecurrence, currentOccurrence } from '../core/selectors';
import { localString } from '../core/time';
import { Screen, Title, Card, Chip } from '../components/ui';
import TaskRow from '../components/TaskRow';

const DAY = 86400000;
const STARTERS = ['Drink water every day 11am', 'Walk every day 6pm', 'Gym every mon wed fri 7am', 'Journal every day 10pm'];

function Last7({ habit, now }) {
  const { colors } = useTheme();
  const zone = deviceTz();
  const done = new Set((habit.completions || []).map((c) => localString(new Date(c), zone).slice(0, 10)));
  return (
    <View style={styles.last7}>
      {Array.from({ length: 7 }, (_, i) => {
        const day = localString(new Date(now.getTime() - (6 - i) * DAY), zone).slice(0, 10);
        return <View key={day} style={[styles.cell, { backgroundColor: done.has(day) ? colors.success : colors.track }]} />;
      })}
    </View>
  );
}

export default function HabitsScreen({ navigation }) {
  const { colors, fonts } = useTheme();
  const { reminders, now, complete, remove } = useReminders();
  const open = (r) => navigation.navigate(r.recurrence ? 'Habit' : 'Add', { id: r.id });
  const zone = deviceTz();
  const habits = reminders.filter((r) => r.recurrence && r.status !== 'done');
  const today = localString(now, zone).slice(0, 10);

  return (
    <Screen>
      <Title eyebrow="Small things, every day">Habits</Title>
      {habits.length ? habits.map((h) => {
        const streak = habitStreak(h, now, zone);
        const occ = currentOccurrence(h, now, zone);
        const doneToday = (h.completions || []).some((c) => localString(new Date(c), zone).slice(0, 10) === today);
        return (
          <View key={h.id} style={{ marginBottom: 6 }}>
            <TaskRow
              onOpen={open}
              item={{ ...h, at: occ }}
              done={doneToday}
              onComplete={complete}
              onDelete={(x) => remove(x.id)}
              extra={streak ? `${streak} in a row` : 'Start a streak'}
            />
            <Last7 habit={h} now={now} />
          </View>
        );
      }) : (
        <Card>
          <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.text }}>Build something daily.</Text>
          <Text style={{ fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted, marginTop: 6, marginBottom: 14 }}>
            Repeating reminders live here with their streaks. Pick one to start:
          </Text>
          <View style={styles.ideas}>
            {STARTERS.map((s) => <Chip key={s} label={s} onPress={() => navigation.navigate('Add', { prefill: s })} />)}
          </View>
        </Card>
      )}
      {habits.length ? (
        <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.textFaint, marginTop: 12 }}>
          {habits.map((h) => describeRecurrence(h.recurrence)).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  last7: { flexDirection: 'row', gap: 4, paddingHorizontal: 18, marginTop: -2, marginBottom: 10 },
  cell: { flex: 1, height: 5, borderRadius: 3 },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
