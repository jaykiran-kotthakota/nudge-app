import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, Platform, AppState, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useReminders } from '../data/RemindersContext';
import { requestPermission, capability } from '../notify';
import {
  getReliability, batterySettingsHint, openBatterySettings, openOemSettings,
  openExactAlarmSettings, openNotificationSettings,
} from '../notify/reliability';
import { Screen, Title, Card, Button } from '../components/ui';
import InstallHint from '../components/InstallHint';

function Check({ ok, title, body, action, onAction }) {
  const { colors, fonts } = useTheme();
  return (
    <Card style={{ marginBottom: 10 }}>
      <View style={styles.checkRow}>
        <Ionicons name={ok ? 'checkmark-circle' : 'alert-circle'} size={24} color={ok ? colors.success : colors.danger} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.sansSemi, fontSize: 15, color: colors.text }}>{title}</Text>
          <Text style={{ fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.textMuted, marginTop: 3 }}>{body}</Text>
          {!ok && action ? (
            <Pressable onPress={onAction} style={{ marginTop: 10 }}>
              <Text style={{ fontFamily: fonts.sansSemi, fontSize: 14, color: colors.primary }}>{action} →</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

/** Walks the user through every OS setting that can delay or drop reminders. */
export default function ReliabilityScreen({ navigation }) {
  const { colors, fonts } = useTheme();
  const { refresh } = useReminders();
  const [caps, setCaps] = useState(null);
  const [maker, setMaker] = useState('n/a');

  const check = useCallback(async () => {
    setCaps(await capability());
    setMaker((await getReliability()).manufacturer);
    refresh();
  }, [refresh]);

  // Re-check when the user returns from system settings.
  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [check]);

  if (!caps) return <Screen><Title>Checking…</Title></Screen>;
  const allGood = caps.notifications && caps.exactAlarms && caps.batteryUnrestricted;

  const enableNotifications = async () => {
    if (!(await requestPermission())) openNotificationSettings();
    check();
  };

  return (
    <Screen>
      <View style={{ alignItems: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" onPress={() => navigation.goBack()} hitSlop={12}>
          <Ionicons name="close" size={26} color={colors.textMuted} />
        </Pressable>
      </View>
      <Title eyebrow="Reliability check">{allGood ? 'You’re all set.' : 'Let’s make sure nothing slips.'}</Title>
      <Text style={{ fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.textMuted, marginBottom: 20 }}>
        Phones quietly delay or block reminders to save battery. Nudge checks the settings that matter and shows you how to fix each one.
      </Text>

      <InstallHint />
      <Check
        ok={caps.notifications}
        title="Notifications allowed"
        body={Platform.OS === 'web' ? 'Your browser needs permission. Once allowed, reminders arrive even with this tab closed.' : 'Without this, no reminder can reach you.'}
        action="Allow notifications"
        onAction={enableNotifications}
      />
      {Platform.OS === 'android' ? (
        <>
          <Check
            ok={caps.exactAlarms}
            title="Alarms & reminders"
            body="Android 14 turns this off by default. Without it, reminders can arrive up to 10+ minutes late."
            action="Turn on exact alarms"
            onAction={openExactAlarmSettings}
          />
          <Check
            ok={caps.batteryUnrestricted}
            title="Battery unrestricted"
            body={`Find Nudge in the list and choose "Don't optimise". ${batterySettingsHint(maker)}`}
            action="Open battery settings"
            onAction={openBatterySettings}
          />
          <Check
            ok={caps.batteryUnrestricted}
            title={`${maker} background limits`}
            body={batterySettingsHint(maker)}
            action="Open phone settings"
            onAction={openOemSettings}
          />
        </>
      ) : null}

      <View style={{ marginTop: 16 }}>
        <Button label={allGood ? 'Done' : 'I’ll do this later'} variant={allGood ? 'primary' : 'secondary'} onPress={() => navigation.goBack()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  checkRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
});
