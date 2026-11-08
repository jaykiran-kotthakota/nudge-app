import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useReminders } from '../data/RemindersContext';
import { useDialog } from '../components/Dialog';
import { signInWithGoogle, signOutGoogle, currentUser } from '../sync/googleAuth';
import { profileSummary } from '../core/profile';
import { describeError } from '../utils/errors';
import { Screen, Card, Button } from '../components/ui';

const CANCELLED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'cancelled', '-5', '12501', 'SIGN_IN_CANCELLED']);

function Row({ label, value }) {
  const { colors, fonts } = useTheme();
  return (
    <View style={styles.row}>
      <Text style={{ fontFamily: fonts.sans, fontSize: 15, color: colors.textMuted }}>{label}</Text>
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.text, flexShrink: 1, textAlign: 'right' }}>{value}</Text>
    </View>
  );
}

export default function ProfileScreen({ navigation }) {
  const { colors, fonts } = useTheme();
  const { reminders, settings, updateSettings, cloud } = useReminders();
  const dialog = useDialog();
  const [busy, setBusy] = useState(false);
  const [, refresh] = useState(0);
  const p = profileSummary({ user: currentUser(), displayName: settings?.displayName, reminders });
  const [name, setName] = useState(settings?.displayName || '');
  const [savedName, setSavedName] = useState(settings?.displayName || '');
  const [justSaved, setJustSaved] = useState(false);
  const dirty = name.trim() !== savedName.trim();

  const saveProfile = async () => {
    try {
      await updateSettings({ displayName: name.trim() });
      setSavedName(name.trim());
      setJustSaved(true);
    } catch (e) {
      await dialog.notify({ title: 'Couldn’t save your name', message: describeError(e, 'Saving your profile') });
    }
  };

  const run = async (fn, context) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      if (!CANCELLED.has(String(e?.code))) await dialog.notify({ title: `${context} failed`, message: describeError(e, context) });
    } finally {
      setBusy(false);
      refresh((n) => n + 1);
    }
  };

  const signOut = async () => {
    const ok = await dialog.confirm({ title: 'Sign out?', message: 'Your reminders stay safe in your Google account, but will be removed from this phone.', confirmLabel: 'Sign out', destructive: true });
    if (ok) await run(signOutGoogle, 'Signing out');
  };

  return (
    <Screen>
      <Pressable accessibilityLabel="Back" onPress={() => navigation.goBack()} hitSlop={12} style={{ marginBottom: 16 }}>
        <Ionicons name="chevron-back" size={26} color={colors.textMuted} />
      </Pressable>

      <View style={{ alignItems: 'center', marginBottom: 20 }}>
        {p.photo ? <Image source={{ uri: p.photo }} style={styles.avatar} /> : (
          <View style={[styles.avatar, { backgroundColor: colors.primaryMuted, alignItems: 'center', justifyContent: 'center' }]}>
            <Text style={{ fontFamily: fonts.serif, fontSize: 34, color: colors.primary }}>{p.initials}</Text>
          </View>
        )}
        <Text style={{ fontFamily: fonts.serif, fontSize: 28, color: colors.text, marginTop: 12 }}>{p.name}</Text>
        <Text style={{ fontFamily: fonts.sans, fontSize: 15, color: colors.textMuted, marginTop: 2 }}>
          {p.method === 'google' ? p.email : 'Not signed in — this phone only'}
        </Text>
      </View>

      <Text style={[styles.label, { color: colors.textMuted, fontFamily: fonts.sansSemi }]}>Display name</Text>
      <Card>
        <TextInput
          accessibilityLabel="Display name"
          value={name}
          onChangeText={(t) => { setName(t); setJustSaved(false); }}
          onSubmitEditing={dirty ? saveProfile : undefined}
          returnKeyType="done"
          placeholder={p.method === 'google' ? 'Use my Google name' : 'Your name'}
          placeholderTextColor={colors.textFaint}
          style={{ fontFamily: fonts.sans, fontSize: 16, color: colors.text, paddingVertical: 4 }}
        />
        {dirty ? (
          <View style={{ marginTop: 12 }}>
            <Button label="Save changes" onPress={saveProfile} />
          </View>
        ) : justSaved ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
            <Ionicons name="checkmark-circle" size={16} color={colors.success} />
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.success }}>Saved</Text>
          </View>
        ) : null}
      </Card>

      <Text style={[styles.label, { color: colors.textMuted, fontFamily: fonts.sansSemi }]}>Account</Text>
      <Card>
        <Row label="Sign-in" value={p.method === 'google' ? 'Google' : 'This phone only'} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Row label="Member since" value={p.memberSince ? new Date(p.memberSince).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—'} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Row label="Reminders" value={String(p.counts.reminders)} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Row label="Habits" value={String(p.counts.habits)} />
      </Card>

      <View style={{ marginTop: 24 }}>
        {p.method === 'google' ? (
          <Button label={busy ? 'Signing out…' : 'Sign out'} variant="secondary" onPress={signOut} disabled={busy} />
        ) : cloud ? (
          <>
            <Button label={busy ? 'Signing in…' : 'Sign in with Google'} onPress={() => run(signInWithGoogle, 'Google sign-in')} disabled={busy} />
            <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.textMuted, textAlign: 'center', marginTop: 10 }}>
              Backs up your reminders and syncs them to your other devices.
            </Text>
          </>
        ) : (
          <Text style={{ fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted, textAlign: 'center' }}>Connecting to the cloud… sign-in appears when you're online.</Text>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 88, height: 88, borderRadius: 44 },
  label: { fontSize: 13, marginTop: 20, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 32 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 10 },
});
