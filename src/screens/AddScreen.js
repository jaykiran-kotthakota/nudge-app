import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { useReminders } from '../data/RemindersContext';
import { parseQuickAdd, withRecurrence } from '../core/parse';
import { deviceTz } from '../core/model';
import { formatDue, describeRecurrence } from '../core/selectors';
import { Chip, Button } from '../components/ui';
import RepeatPicker, { DEFAULTS as REPEAT_DEFAULTS } from '../components/RepeatPicker';

const QUICK_TIMES = ['in 1 hour', 'tonight 8pm', 'tomorrow 9am', 'every day 9am', 'every week', 'every month'];
const IDEAS = ['Drink water every day 11am', 'Call mom sunday 6pm', 'Pay rent on 1st !high', 'Stretch in 20 min'];
const PRIORITIES = [
  { id: 'low', label: 'Low-key', icon: 'leaf-outline' },
  { id: 'normal', label: 'Normal', icon: 'ellipse-outline' },
  { id: 'high', label: 'Important', icon: 'flame-outline' },
];

export default function AddScreen({ navigation, route }) {
  const { colors, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const { save, settings } = useReminders();
  const [text, setText] = useState(route?.params?.prefill || '');
  const [priority, setPriority] = useState(null);
  const [nag, setNag] = useState(settings?.defaultNag ?? true);

  const [repeatMode, setRepeatMode] = useState(null); // null = picker closed
  const [customRepeat, setCustomRepeat] = useState(null);

  // A repeat picked in the UI wins over one typed in the text.
  const parsed = useMemo(
    () => withRecurrence(parseQuickAdd(text, new Date(), deviceTz()), customRepeat, new Date(), deviceTz()),
    [text, customRepeat],
  );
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
  const canSave = text.trim().length > 0;

  const append = (s) => setText((t) => `${t.trim()} ${s}`.trim() + ' ');

  const onSave = async () => {
    if (!canSave) return;
    await save({
      title: parsed.title,
      dueLocal: parsed.dueLocal,
      recurrence: parsed.recurrence,
      priority: effectivePriority,
      nag,
      tz: deviceTz(),
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    navigation.goBack();
  };

  const recurrence = describeRecurrence(parsed.recurrence);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.wrap, { paddingTop: Platform.OS === 'android' ? insets.top + 12 : 20 }]}>
        <View style={styles.header}>
          <Pressable accessibilityLabel="Close" onPress={() => navigation.goBack()} hitSlop={12}>
            <Ionicons name="close" size={26} color={colors.textMuted} />
          </Pressable>
        </View>

        <Text style={{ fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, color: colors.text, marginBottom: 18 }}>
          What should I nudge you about?
        </Text>

        <TextInput
          autoFocus
          value={text}
          onChangeText={setText}
          onSubmitEditing={onSave}
          returnKeyType="done"
          placeholder="Call mom tomorrow 7pm"
          placeholderTextColor={colors.textFaint}
          style={[styles.input, { fontFamily: fonts.sans, color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
        />

        {canSave ? (
          <View style={styles.row}>
            <Chip tone="primary" icon={<Ionicons name="alarm-outline" size={14} color={colors.primary} />} label={parsed.dueLocal ? formatDue(parsed.dueLocal) : 'No time — goes to Someday'} />
            {recurrence ? <Chip tone="primary" icon={<Ionicons name="repeat" size={14} color={colors.primary} />} label={recurrence} /> : null}
          </View>
        ) : (
          <View style={{ marginTop: 18 }}>
            <Text style={[styles.hint, { color: colors.textMuted, fontFamily: fonts.sans }]}>Try one of these</Text>
            <View style={styles.row}>
              {IDEAS.map((idea) => <Chip key={idea} label={idea} onPress={() => setText(idea)} />)}
            </View>
          </View>
        )}

        <Text style={[styles.hint, { color: colors.textMuted, fontFamily: fonts.sans }]}>When</Text>
        <View style={styles.row}>
          {QUICK_TIMES.map((t) => <Chip key={t} label={t} onPress={() => append(t)} />)}
          <Chip
            label="Custom repeat"
            active={!!repeatMode}
            icon={<Ionicons name="options-outline" size={14} color={repeatMode ? colors.onInk : colors.text} />}
            onPress={openRepeat}
          />
        </View>
        {repeatMode ? <RepeatPicker mode={repeatMode} value={customRepeat} onMode={changeMode} onChange={setCustomRepeat} /> : null}

        <Text style={[styles.hint, { color: colors.textMuted, fontFamily: fonts.sans }]}>How loud</Text>
        <View style={styles.row}>
          {PRIORITIES.map((p) => (
            <Chip
              key={p.id}
              active={effectivePriority === p.id}
              label={p.label}
              icon={<Ionicons name={p.icon} size={14} color={effectivePriority === p.id ? colors.onInk : colors.text} />}
              onPress={() => setPriority(p.id)}
            />
          ))}
          <Chip
            active={nag}
            label={nag ? 'Nag until done' : 'Remind once'}
            icon={<Ionicons name={nag ? 'notifications' : 'notifications-outline'} size={14} color={nag ? colors.onInk : colors.text} />}
            onPress={() => setNag((n) => !n)}
          />
        </View>
        {effectivePriority === 'low' ? (
          <Text style={[styles.note, { color: colors.textFaint, fontFamily: fonts.sans }]}>Low-key items skip individual pings and arrive in your morning digest.</Text>
        ) : null}

        <View style={{ marginTop: 'auto', paddingTop: 24, paddingBottom: insets.bottom + 16 }}>
          <Button label="Save" onPress={onSave} disabled={!canSave} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, paddingHorizontal: 20, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 8 },
  input: { fontSize: 18, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  hint: { fontSize: 13, marginTop: 22 },
  note: { fontSize: 13, marginTop: 10, lineHeight: 18 },
});
