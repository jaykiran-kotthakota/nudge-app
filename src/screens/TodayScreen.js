import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Animated, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pillClearance } from '../components/PillTabBar';
import { useReminders } from '../data/RemindersContext';
import { deviceTz } from '../core/model';
import { dayStreak, weekActivity } from '../core/selectors';
import { Screen, Title, SectionLabel, Card, Chip } from '../components/ui';
import TaskRow from '../components/TaskRow';
import RiskBanner from '../components/RiskBanner';
import InstallHint from '../components/InstallHint';

const IDEAS = ['Drink water every day 11am', 'Read 10 pages tonight 9pm', 'Plan the week sunday 6pm'];
const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function greeting(date) {
  const h = date.getHours();
  if (h < 5) return 'Still up?';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function MomentumCard({ reminders, now, doneCount, totalCount }) {
  const { colors, fonts } = useTheme();
  const zone = deviceTz();
  const streak = dayStreak(reminders, now, zone);
  const week = weekActivity(reminders, now, zone);
  const progress = totalCount ? doneCount / totalCount : 0;
  const todayIdx = now.getDay();

  return (
    <Card style={{ backgroundColor: colors.ink, borderColor: colors.ink }}>
      <View style={styles.momentumTop}>
        <View>
          <Text style={{ fontFamily: fonts.serif, fontSize: 40, color: colors.onInk }}>{streak}</Text>
          <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.onInk, opacity: 0.7 }}>
            {streak === 1 ? 'day in a row' : 'days in a row'}{streak >= 3 ? ' 🔥' : ''}
          </Text>
        </View>
        <View style={styles.week}>
          {week.map((n, i) => (
            <View key={i} style={{ alignItems: 'center', gap: 6 }}>
              <View style={[styles.dot, {
                backgroundColor: n ? colors.accent : 'transparent',
                borderColor: n ? colors.accent : colors.onInk,
                opacity: n ? 1 : 0.35,
              }]} />
              <Text style={{ fontFamily: fonts.sans, fontSize: 11, color: colors.onInk, opacity: i === 6 ? 1 : 0.55 }}>
                {DAY_LETTERS[(todayIdx - 6 + i + 7) % 7]}
              </Text>
            </View>
          ))}
        </View>
      </View>
      <View style={[styles.track, { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
        <View style={{ width: `${Math.round(progress * 100)}%`, height: '100%', borderRadius: 4, backgroundColor: colors.accent }} />
      </View>
      <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.onInk, opacity: 0.75, marginTop: 8 }}>
        {totalCount ? `${doneCount} of ${totalCount} done today` : 'Nothing due today'}
      </Text>
    </Card>
  );
}

function UndoToast({ item, onUndo }) {
  const { colors, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(80)).current;
  useEffect(() => {
    Animated.spring(y, { toValue: 0, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [y]);
  return (
    <Animated.View style={[styles.toast, { bottom: pillClearance(insets) - 12, backgroundColor: colors.ink, transform: [{ translateY: y }] }]}>
      <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.sansMedium, color: colors.onInk }}>Done · {item.title}</Text>
      <Pressable onPress={onUndo} hitSlop={10}>
        <Text style={{ fontFamily: fonts.sansSemi, color: colors.accent }}>Undo</Text>
      </Pressable>
    </Animated.View>
  );
}

export default function TodayScreen({ navigation }) {
  const { colors, fonts } = useTheme();
  const { reminders, groups, caps, now, complete, snooze, remove, undo } = useReminders();
  const [lastDone, setLastDone] = useState(null);
  const open = (r) => navigation.navigate(r.recurrence ? 'Habit' : 'Add', { id: r.id });


  useEffect(() => {
    if (!lastDone) return undefined;
    const t = setTimeout(() => setLastDone(null), 4500);
    return () => clearTimeout(t);
  }, [lastDone]);

  const onComplete = async (item) => {
    const { at, ...snapshot } = item;
    setLastDone(snapshot);
    await complete(item);
  };

  const { overdue, today, doneToday, someday } = groups;
  const totalCount = overdue.length + today.length + doneToday.length;
  const allClear = !overdue.length && !today.length;
  const dateLabel = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Title eyebrow={dateLabel}>{greeting(now)}</Title>
        <InstallHint />
        <RiskBanner caps={caps} onPress={() => navigation.navigate('Reliability')} />
        <MomentumCard reminders={reminders} now={now} doneCount={doneToday.length} totalCount={totalCount} />

        {overdue.length ? (
          <>
            <SectionLabel right={`${overdue.length}`}>Overdue</SectionLabel>
            {overdue.map((r) => <TaskRow onOpen={open} key={r.id} item={r} overdue onComplete={onComplete} onSnooze={(x) => snooze(x)} onDelete={(x) => remove(x.id)} />)}
          </>
        ) : null}

        {today.length ? (
          <>
            <SectionLabel right={`${today.length}`}>Today</SectionLabel>
            {today.map((r) => <TaskRow onOpen={open} key={r.id} item={r} onComplete={onComplete} onSnooze={(x) => snooze(x)} onDelete={(x) => remove(x.id)} />)}
          </>
        ) : null}

        {allClear ? (
          <Card style={{ marginTop: 24, alignItems: 'flex-start' }}>
            <Ionicons name="sunny-outline" size={26} color={colors.accent} />
            <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.text, marginTop: 8 }}>
              {doneToday.length ? 'All clear. Nicely done.' : 'A blank page.'}
            </Text>
            <Text style={{ fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted, marginTop: 4, marginBottom: 14 }}>
              {doneToday.length ? 'Line up one small thing for later?' : 'Add one thing you want to remember today.'}
            </Text>
            <View style={styles.ideas}>
              {IDEAS.map((idea) => <Chip key={idea} label={idea} onPress={() => navigation.navigate('Add', { prefill: idea })} />)}
            </View>
          </Card>
        ) : null}

        {someday.length ? (
          <>
            <SectionLabel right={`${someday.length}`}>Someday</SectionLabel>
            {someday.map((r) => <TaskRow onOpen={open} key={r.id} item={r} onComplete={onComplete} onDelete={(x) => remove(x.id)} />)}
          </>
        ) : null}

        {doneToday.length ? (
          <>
            <SectionLabel right={`${doneToday.length}`}>Done today</SectionLabel>
            {doneToday.map((r) => <TaskRow onOpen={open} key={`done-${r.id}`} item={r} done />)}
          </>
        ) : null}
      </Screen>
      {lastDone ? <UndoToast item={lastDone} onUndo={() => { undo(lastDone); setLastDone(null); }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  momentumTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 },
  week: { flexDirection: 'row', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5 },
  track: { height: 6, borderRadius: 4, overflow: 'hidden' },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  toast: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 14, maxWidth: 560, alignSelf: 'center' },
});
