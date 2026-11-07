import React from 'react';
import { Text } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useReminders } from '../data/RemindersContext';
import { formatDayHeading } from '../core/selectors';
import { Screen, Title, SectionLabel, Card } from '../components/ui';
import TaskRow from '../components/TaskRow';

const DAY = 86400000;

export default function UpcomingScreen({ navigation }) {
  const open = (r) => navigation.navigate(r.recurrence ? 'Habit' : 'Add', { id: r.id });

  const { colors, fonts } = useTheme();
  const { groups, now, complete, snooze, remove } = useReminders();
  const until = new Date(now.getTime() + 14 * DAY).toISOString().slice(0, 10);
  const days = Object.entries(groups.upcoming).filter(([day]) => day <= until);
  const tomorrow = new Date(now.getTime() + DAY).toDateString();

  const heading = (day) => {
    const d = new Date(`${day}T12:00:00`);
    return d.toDateString() === tomorrow ? 'Tomorrow' : formatDayHeading(day);
  };

  return (
    <Screen>
      <Title eyebrow="Next two weeks">Upcoming</Title>
      {days.length ? days.map(([day, items]) => (
        <React.Fragment key={day}>
          <SectionLabel right={`${items.length}`}>{heading(day)}</SectionLabel>
          {items.map((r) => <TaskRow onOpen={open} key={r.id} item={r} onComplete={complete} onSnooze={(x) => snooze(x)} onDelete={(x) => remove(x.id)} />)}
        </React.Fragment>
      )) : (
        <Card>
          <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.text }}>Clear skies ahead.</Text>
          <Text style={{ fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted, marginTop: 6 }}>
            Anything you schedule for later shows up here, grouped by day.
          </Text>
        </Card>
      )}
    </Screen>
  );
}
