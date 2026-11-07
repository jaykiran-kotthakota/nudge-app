import React, { useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, Platform, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useReminders } from '../data/RemindersContext';
import { signInWithGoogle, signOutGoogle, googleAccount } from '../sync/googleAuth';
import { Card } from './ui';
import { describeError } from '../utils/errors';

const notify = (title, msg) => (Platform.OS === 'web' ? window.alert(`${title}\n\n${msg}`) : Alert.alert(title, msg));
const confirmSignOut = () => new Promise((resolve) => {
  const msg = 'Your reminders stay safe in your Google account, but will be removed from this device.';
  if (Platform.OS === 'web') return resolve(window.confirm(`Sign out?\n\n${msg}`));
  Alert.alert('Sign out?', msg, [
    { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
    { text: 'Sign out', style: 'destructive', onPress: () => resolve(true) },
  ]);
});

const CANCELLED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'cancelled', '-5', '12501', 'SIGN_IN_CANCELLED']);

/** Optional Google backup. Hidden entirely when cloud sync isn't available. */
export default function AccountCard() {
  const { colors, fonts } = useTheme();
  const { cloud } = useReminders();
  const [busy, setBusy] = useState(false);
  const [, rerender] = useState(0);
  if (!cloud) return null;
  const account = googleAccount();

  const run = (fn) => async () => {
    setBusy(true);
    try {
      const res = await fn();
      if (res && res.linked === false && account == null) notify('Welcome back', 'Signed in to your existing Nudge account. Reminders from this device were merged in.');
    } catch (e) {
      if (!CANCELLED.has(String(e?.code))) notify(account ? 'Sign-out failed' : 'Sign-in failed', describeError(e, account ? 'Signing out' : 'Google sign-in'));
    } finally {
      setBusy(false);
      rerender((n) => n + 1);
    }
  };

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Ionicons name={account ? 'cloud-done-outline' : 'cloud-outline'} size={22} color={account ? colors.success : colors.textMuted} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.text }}>
            {account ? account.email : 'Back up & sync with Google'}
          </Text>
          <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.textMuted, marginTop: 2 }}>
            {account ? 'Your reminders sync across your devices' : 'Optional. Keeps reminders if you change phones.'}
          </Text>
        </View>
        {busy ? <ActivityIndicator color={colors.primary} /> : (
          <Pressable onPress={run(account ? async () => ((await confirmSignOut()) ? signOutGoogle() : null) : signInWithGoogle)} hitSlop={8}>
            <Text style={{ fontFamily: fonts.sansSemi, fontSize: 14, color: account ? colors.textMuted : colors.primary }}>
              {account ? 'Sign out' : 'Sign in'}
            </Text>
          </Pressable>
        )}
      </View>
    </Card>
  );
}
