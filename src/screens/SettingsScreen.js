import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Switch, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useReminders } from '../data/RemindersContext';
import { repo } from '../data/repo';
import { atRisk } from '../components/RiskBanner';
import UpdateCard from '../components/UpdateCard';
import { Screen, Title, SectionLabel, Card, Chip } from '../components/ui';
import AccountCard from '../components/AccountCard';

const DIGEST_TIMES = ['07:30', '08:30', '09:30'];
const PLAN_TIMES = ['20:00', '21:00', '22:00'];
const label12 = (t) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

function Row({ icon, title, subtitle, right, onPress }) {
  const { colors, fonts } = useTheme();
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={styles.row}>
      <Ionicons name={icon} size={20} color={colors.textMuted} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.text }}>{title}</Text>
        {subtitle ? <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.textMuted, marginTop: 2 }}>{subtitle}</Text> : null}
      </View>
      {right}
    </Pressable>
  );
}

export default function SettingsScreen({ navigation }) {
  const { colors, fonts, isDarkMode, toggleTheme } = useTheme();
  const { settings, updateSettings, caps, cloud } = useReminders();
  const [rate, setRate] = useState(null);

  useEffect(() => {
    repo.onTimeRate(30).then(setRate).catch(() => {});
  }, [settings]);

  if (!settings) return <Screen><Title>Settings</Title></Screen>;
  const risky = atRisk(caps);

  return (
    <Screen>
      <Title eyebrow="Make it yours">Settings</Title>

      <Card style={{ backgroundColor: colors.ink, borderColor: colors.ink }}>
        <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.onInk, opacity: 0.7 }}>Delivered on time · last 30 days</Text>
        <Text style={{ fontFamily: fonts.serif, fontSize: 40, color: colors.onInk, marginTop: 4 }}>
          {rate == null ? '—' : `${Math.round(rate * 100)}%`}
        </Text>
        <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.onInk, opacity: 0.7 }}>
          {rate == null ? 'We measure every reminder against the minute it was due.' : 'Within 2 minutes of the time you set.'}
        </Text>
      </Card>

      {cloud ? (
        <>
          <SectionLabel>Account</SectionLabel>
          <AccountCard />
        </>
      ) : null}

      <SectionLabel>Reliability</SectionLabel>
      <Card>
        <Row
          icon={risky ? 'warning-outline' : 'shield-checkmark-outline'}
          title={risky ? 'Some reminders may be late' : 'Reminders are protected'}
          subtitle="Permissions and battery settings"
          right={<Ionicons name="chevron-forward" size={18} color={colors.textFaint} />}
          onPress={() => navigation.navigate('Reliability')}
        />
      </Card>

      <SectionLabel>Reminders</SectionLabel>
      <Card>
        <Row
          icon="notifications-outline"
          title="Nag until done"
          subtitle="Repeat at 1, 5, 15, 30 and 60 min"
          right={<Switch value={settings.defaultNag} onValueChange={(v) => updateSettings({ defaultNag: v })} trackColor={{ true: colors.primary }} />}
        />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Row icon="leaf-outline" title="Morning digest" subtitle="Low-key items arrive together" />
        <View style={styles.chips}>
          {DIGEST_TIMES.map((t) => <Chip key={t} label={label12(t)} active={settings.digestTime === t} onPress={() => updateSettings({ digestTime: t })} />)}
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Row
          icon="moon-outline"
          title="Plan tomorrow"
          subtitle="An evening nudge to line up tomorrow"
          right={<Switch value={settings.planTomorrow} onValueChange={(v) => updateSettings({ planTomorrow: v })} trackColor={{ true: colors.primary }} />}
        />
        {settings.planTomorrow ? (
          <View style={styles.chips}>
            {PLAN_TIMES.map((t) => <Chip key={t} label={label12(t)} active={settings.planTomorrowTime === t} onPress={() => updateSettings({ planTomorrowTime: t })} />)}
          </View>
        ) : null}
      </Card>

      <SectionLabel>Appearance</SectionLabel>
      <Card>
        <Row
          icon="contrast-outline"
          title="Dark mode"
          right={<Switch value={isDarkMode} onValueChange={toggleTheme} trackColor={{ true: colors.primary }} />}
        />
      </Card>

      <SectionLabel>About & updates</SectionLabel>
      <UpdateCard />

      <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.textMuted, textAlign: 'center', marginTop: 28 }}>
        {cloud ? 'Nudge · synced securely with your account' : 'Nudge · everything stays on this device'}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 6 },
  divider: { height: 1, marginVertical: 12 },
  chips: { flexDirection: 'row', gap: 8, marginTop: 10, marginLeft: 34 },
});
