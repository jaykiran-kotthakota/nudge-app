import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { useReminders } from '../data/RemindersContext';
import { parseQuickAdd, withRecurrence } from '../core/parse';
import { applyWhen } from '../core/when';
import { deviceTz } from '../core/model';
import { formatDue, describeRecurrence } from '../core/selectors';
import { describeError } from '../utils/errors';
import { Chip, Button, Card } from '../components/ui';
import RepeatPicker, { DEFAULTS as REPEAT_DEFAULTS } from '../components/RepeatPicker';
import WhenPicker from '../components/WhenPicker';

const QUICK_TIMES = ['in 1 hour', 'tonight 8pm', 'tomorrow 9am'];
const QUICK_REPEATS = ['every day', 'every week', 'every month'];
const IDEAS = ['Drink water every day 11am', 'Call mom sunday 6pm', 'Pay rent on 1st !high', 'Stretch in 20 min'];
const PRIORITIES = [
  { id: 'low', label: 'Low-key', icon: 'leaf-outline' },
  { id: 'normal', label: 'Normal', icon: 'ellipse-outline' },
  { id: 'high', label: 'Important', icon: 'flame-outline' },
];

function Section({ label, children, footer }) {
  const { colors, fonts } = useTheme();
  return (
    <View style={{ marginTop: 18 }}>
      <Text style={{ fontFamily: fonts.sansSemi, fontSize: 13, color: colors.textMuted, marginBottom: 8 }}>{label}</Text>
      <Card style={{ padding: 14 }}>{children}</Card>
      {footer}
    </View>
  );
}

export default function AddScreen({ navigation, route }) {
  const { colors, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const { save, remove, reminders = [], settings } = useReminders();
  // Edit mode: start from the stored reminder; its date/time/repeat become explicit picks.
  const existing = route?.params?.id ? reminders.find((r) => r.id === route.params.id) : null;
  const [text, setText] = useState(existing ? existing.title : route?.params?.prefill || '');
  const [priority, setPriority] = useState(existing ? existing.priority : null);
  const [nag, setNag] = useState(existing ? existing.nag : settings?.defaultNag ?? true);
  const [picks, setPicks] = useState(existing?.dueLocal
    ? { ...(existing.recurrence ? {} : { date: existing.dueLocal.slice(0, 10) }), time: existing.dueLocal.slice(11) }
    : {});
  const [repeatMode, setRepeatMode] = useState(existing?.recurrence ? 'weekdays' : null); // null = custom picker closed
  const [customRepeat, setCustomRepeat] = useState(existing?.recurrence || null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  // Precedence: picked date/time > picked repeat > typed text.
  const parsed = useMemo(() => {
    const now = new Date();
    const typed = withRecurrence(parseQuickAdd(text, now, deviceTz()), customRepeat, now, deviceTz());
    return applyWhen(typed, picks, now, deviceTz());
  }, [text, customRepeat, picks]);

  const openRepeat = () => {
    if (repeatMode) {
      setRepeatMode(null);
      setCustomRepeat(null);
    } else {
      setRepeatMode('weekdays');
    }
  };
  const changeMode = (m) => {
    setRepeatMode(m);
    setCustomRepeat(REPEAT_DEFAULTS[m]);
  };
  const effectivePriority = priority || parsed.priority;
  const hasText = text.trim().length > 0;
  const append = (s) => setText((t) => `${t.trim()} ${s}`.trim() + ' ');

  const onSave = async () => {
    if (!hasText) {
      setError('Type what you want to be reminded about.');
      return;
    }
    setSaving(true);
    try {
      const fields = { title: parsed.title, dueLocal: parsed.dueLocal, recurrence: parsed.recurrence, priority: effectivePriority, nag, tz: deviceTz() };
      // Editing keeps id, completions and streak history; a changed time clears any snooze.
      await save(existing ? { ...existing, ...fields, snoozedUntil: undefined } : fields);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      navigation.goBack();
    } catch (e) {
      setError(describeError(e, 'Saving the reminder'));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    const go = async () => {
      await remove(existing.id);
      navigation.popToTop?.() ?? navigation.goBack();
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete "${existing.title}"? Its streak history is deleted too.`)) go();
      return;
    }
    Alert.alert('Delete reminder?', `"${existing.title}" and its streak history will be deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: go },
    ]);
  };

  const recurrence = describeRecurrence(parsed.recurrence);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.wrap, { paddingTop: Platform.OS === 'android' ? insets.top + 12 : 20 }]}>
        <View style={styles.header}>
          <Text style={{ flex: 1, fontFamily: fonts.serif, fontSize: 28, lineHeight: 34, color: colors.text }}>{existing ? 'Edit reminder' : 'New reminder'}</Text>
          <Pressable accessibilityLabel="Close" onPress={() => navigation.goBack()} hitSlop={12}>
            <Ionicons name="close" size={26} color={colors.textMuted} />
          </Pressable>
        </View>

        <Section label="What">
          <TextInput
            autoFocus
            value={text}
            onChangeText={(t) => { setText(t); if (error) setError(null); }}
            onSubmitEditing={onSave}
            returnKeyType="done"
            placeholder="Call mom tomorrow 7pm"
            placeholderTextColor={colors.textFaint}
            style={[styles.input, { fontFamily: fonts.sans, color: colors.text, borderColor: error ? colors.danger : colors.border }]}
          />
          {error ? <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.danger, marginTop: 8 }}>{error}</Text> : null}
          {hasText ? (
            <View style={styles.row}>
              <Chip tone="primary" icon={<Ionicons name="alarm-outline" size={14} color={colors.primary} />} label={parsed.dueLocal ? formatDue(parsed.dueLocal) : 'No time — goes to Someday'} />
              {recurrence ? <Chip tone="primary" icon={<Ionicons name="repeat" size={14} color={colors.primary} />} label={recurrence} /> : null}
            </View>
          ) : (
            <View style={styles.row}>
              {IDEAS.map((idea) => <Chip key={idea} label={idea} onPress={() => setText(idea)} />)}
            </View>
          )}
        </Section>

        <Section label="When">
          <WhenPicker picks={picks} onChange={setPicks} />
          <View style={styles.row}>
            {QUICK_TIMES.map((t) => <Chip key={t} label={t} onPress={() => { setPicks({}); append(t); }} />)}
          </View>
        </Section>

        <Section label="Repeat">
          <View style={[styles.row, { marginTop: 0 }]}>
            {QUICK_REPEATS.map((t) => <Chip key={t} label={t} onPress={() => append(t)} />)}
            <Chip label="Custom repeat" active={!!repeatMode} icon={<Ionicons name="options-outline" size={14} color={repeatMode ? colors.onInk : colors.text} />} onPress={openRepeat} />
          </View>
          {repeatMode ? <RepeatPicker mode={repeatMode} value={customRepeat} onMode={changeMode} onChange={setCustomRepeat} /> : null}
        </Section>

        <Section
          label="Alerts"
          footer={effectivePriority === 'low' ? (
            <Text style={[styles.note, { color: colors.textMuted, fontFamily: fonts.sans }]}>Low-key items skip individual pings and arrive in your morning digest.</Text>
          ) : null}
        >
          <View style={[styles.row, { marginTop: 0 }]}>
            {PRIORITIES.map((p) => (
              <Chip key={p.id} active={effectivePriority === p.id} label={p.label} icon={<Ionicons name={p.icon} size={14} color={effectivePriority === p.id ? colors.onInk : colors.text} />} onPress={() => setPriority(p.id)} />
            ))}
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: nag }} onPress={() => setNag((n) => !n)} style={styles.toggle}>
            <Ionicons name={nag ? 'notifications' : 'notifications-outline'} size={20} color={nag ? colors.primary : colors.textMuted} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.text }}>{nag ? 'Nag until done' : 'Remind once'}</Text>
              <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.textMuted }}>{nag ? 'Repeats at 1, 5, 15, 30 min, then 1, 2, 4 h' : 'One notification, no repeats'}</Text>
            </View>
          </Pressable>
        </Section>

        <View style={{ marginTop: 'auto', paddingTop: 24, paddingBottom: insets.bottom + 16 }}>
          <Button label={saving ? 'Saving…' : existing ? 'Save changes' : 'Save'} onPress={onSave} disabled={saving} />
          {existing ? (
            <Pressable accessibilityRole="button" onPress={confirmDelete} style={{ alignItems: 'center', paddingVertical: 14 }}>
              <Text style={{ fontFamily: fonts.sansSemi, fontSize: 15, color: colors.danger }}>Delete reminder</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, paddingHorizontal: 20, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  input: { fontSize: 17, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  note: { fontSize: 13, marginTop: 8, lineHeight: 18 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 12 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
});
