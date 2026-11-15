import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, Image, StyleSheet, ScrollView, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { useReminders } from '../data/RemindersContext';
import { useDialog } from '../components/Dialog';
import { signInWithGoogle, signOutGoogle, currentUser } from '../sync/googleAuth';
import { profileSummary } from '../core/profile';
import { describeError } from '../utils/errors';
import { Card, Segmented } from '../components/ui';

const CANCELLED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'cancelled', '-5', '12501', 'SIGN_IN_CANCELLED']);
const GENDER_OPTIONS = ['Male', 'Female', 'Other'].map((v) => ({ value: v, label: v }));

function SectionLabel({ children }) {
  const { colors, fonts } = useTheme();
  return <Text style={[styles.sectionLabel, { color: colors.text, fontFamily: fonts.sansSemi }]}>{children}</Text>;
}

function Row({ children, onPress, last }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, !last && { borderBottomWidth: 1, borderBottomColor: colors.border }, pressed && onPress && { opacity: 0.6 }]}
    >
      {children}
    </Pressable>
  );
}

function Value({ children, chevron }) {
  const { colors, fonts } = useTheme();
  return (
    <View style={styles.valueContainer}>
      {children ? <Text style={[styles.value, { color: colors.textMuted, fontFamily: fonts.sans }]}>{children}</Text> : null}
      {chevron && <Ionicons name="chevron-forward" size={16} color={colors.textMuted} style={styles.chevron} />}
    </View>
  );
}

export default function ProfileScreen({ navigation }) {
  const { colors, fonts, isDarkMode, toggleTheme } = useTheme();
  const { reminders, settings, updateSettings, cloud } = useReminders();
  const dialog = useDialog();
  const [busy, setBusy] = useState(false);
  const [, refresh] = useState(0);
  const p = profileSummary({ user: currentUser(), displayName: settings?.displayName, reminders });

  // Edit modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState(settings?.displayName || '');
  const [editAge, setEditAge] = useState('');
  const [editGender, setEditGender] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('user_profile').then((data) => {
      if (data) {
        try {
          const profile = JSON.parse(data);
          setEditAge(profile.age || '');
          setEditGender(profile.gender || '');
        } catch {}
      }
    });
  }, []);

  const openEditModal = () => {
    setEditName(settings?.displayName || p.name || '');
    AsyncStorage.getItem('user_profile').then((data) => {
      if (data) {
        try {
          const profile = JSON.parse(data);
          setEditAge(profile.age || '');
          setEditGender(profile.gender || '');
        } catch {}
      }
    });
    setShowEditModal(true);
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      dialog.notify({ title: 'Name is empty', message: 'Enter a name to save your profile.' });
      return;
    }
    setSaving(true);
    try {
      await updateSettings({ displayName: editName.trim() });

      // Save age and gender matching FinTrack
      const existing = await AsyncStorage.getItem('user_profile');
      const profile = existing ? JSON.parse(existing) : {};
      profile.age = editAge.trim();
      profile.gender = editGender;
      await AsyncStorage.setItem('user_profile', JSON.stringify(profile));

      setShowEditModal(false);
    } catch (e) {
      dialog.notify({ title: "Couldn't save", message: describeError(e, 'Saving your profile') });
    } finally {
      setSaving(false);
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

  const subtitle = p.method === 'google'
    ? `${p.counts.reminders} reminders · ${p.counts.habits} habits`
    : 'Not signed in — this phone only';
  const memberDate = p.memberSince ? new Date(p.memberSince).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Navigation bar with back button */}
        <View style={styles.topRow}>
          <Pressable accessibilityLabel="Back" onPress={() => navigation.goBack()} hitSlop={12} style={[styles.backBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </Pressable>
        </View>

        {/* Header row like FinTrack */}
        <View style={styles.header}>
          {p.photo ? <Image source={{ uri: p.photo }} style={styles.avatar} /> : (
            <View style={[styles.avatar, styles.avatarPlaceholder, { backgroundColor: colors.primaryMuted }]}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 26, color: colors.primary }}>{p.initials}</Text>
            </View>
          )}
          <View style={styles.headerInfo}>
            <Text style={[styles.name, { color: colors.text, fontFamily: fonts.serif }]} numberOfLines={1}>{p.name}</Text>
            <Text style={[styles.sub, { color: colors.textMuted, fontFamily: fonts.sans }]}>{subtitle}</Text>
          </View>
          <Pressable accessibilityLabel="Edit profile" style={[styles.editBtn, { borderColor: colors.border, backgroundColor: colors.surface }]} onPress={openEditModal}>
            <Ionicons name="pencil-outline" size={20} color={colors.text} />
          </Pressable>
        </View>

        {/* Account section */}
        <SectionLabel>Account</SectionLabel>
        <Card style={styles.group}>
          <Row>
            <Text style={[styles.rowLabel, { color: colors.text, fontFamily: fonts.sans }]}>Sign-in</Text>
            <Value>{p.method === 'google' ? 'Google' : 'This phone only'}</Value>
          </Row>
          {editAge ? (
            <Row>
              <Text style={[styles.rowLabel, { color: colors.text, fontFamily: fonts.sans }]}>Age</Text>
              <Value>{editAge}</Value>
            </Row>
          ) : null}
          {editGender ? (
            <Row>
              <Text style={[styles.rowLabel, { color: colors.text, fontFamily: fonts.sans }]}>Gender</Text>
              <Value>{editGender}</Value>
            </Row>
          ) : null}
          <Row>
            <Text style={[styles.rowLabel, { color: colors.text, fontFamily: fonts.sans }]}>Member since</Text>
            <Value>{memberDate}</Value>
          </Row>
          <Row>
            <Text style={[styles.rowLabel, { color: colors.text, fontFamily: fonts.sans }]}>Reminders</Text>
            <Value>{String(p.counts.reminders)}</Value>
          </Row>
          <Row last>
            <Text style={[styles.rowLabel, { color: colors.text, fontFamily: fonts.sans }]}>Habits</Text>
            <Value>{String(p.counts.habits)}</Value>
          </Row>
        </Card>

        {/* Appearance */}
        <SectionLabel>Appearance</SectionLabel>
        <Card style={styles.group}>
          <Row last onPress={toggleTheme}>
            <Text style={[styles.rowLabel, { color: colors.text, fontFamily: fonts.sans }]}>Theme</Text>
            <Value chevron>{isDarkMode ? 'Dark' : 'Light'}</Value>
          </Row>
        </Card>

        {/* Sign in/out */}
        {p.method === 'google' ? (
          <Pressable onPress={signOut} style={styles.signOut}>
            <Text style={[styles.signOutText, { color: colors.danger, fontFamily: fonts.sansMedium }]}>{busy ? 'Signing out…' : 'Sign out'}</Text>
          </Pressable>
        ) : cloud ? (
          <View style={styles.cloudSection}>
            <Pressable
              style={({ pressed }) => [styles.googleBtn, { backgroundColor: colors.text }, pressed && { opacity: 0.85 }, busy && { opacity: 0.7 }]}
              onPress={() => run(signInWithGoogle, 'Google sign-in')}
              disabled={busy}
            >
              <Ionicons name="logo-google" size={20} color={colors.bg} style={styles.googleIcon} />
              <Text style={[styles.googleBtnText, { color: colors.bg, fontFamily: fonts.sansSemi }]}>{busy ? 'Signing in…' : 'Sign in with Google'}</Text>
            </Pressable>
            <Text style={[styles.cloudHint, { fontFamily: fonts.sans, color: colors.textMuted }]}>
              Backs up your reminders and syncs them to your other devices.
            </Text>
          </View>
        ) : (
          <Text style={[styles.offlineHint, { fontFamily: fonts.sans, color: colors.textMuted }]}>Connecting to the cloud… sign-in appears when you're online.</Text>
        )}
        {p.method === 'google' && <Text style={[styles.email, { color: colors.textMuted, fontFamily: fonts.sans }]}>{p.email}</Text>}
      </ScrollView>

      {/* Edit profile modal */}
      <Modal visible={showEditModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text, fontFamily: fonts.serif }]}>Edit profile</Text>
            <Text style={[styles.fieldLabel, { color: colors.textMuted, fontFamily: fonts.sansSemi }]}>Name</Text>
            <TextInput
              accessibilityLabel="Display name"
              style={[styles.modalInput, { color: colors.text, backgroundColor: colors.bg, borderColor: colors.border, fontFamily: fonts.sans }]}
              value={editName}
              onChangeText={setEditName}
              placeholder="Enter your name"
              placeholderTextColor={colors.textFaint}
              autoFocus
            />

            <Text style={[styles.fieldLabel, { color: colors.textMuted, fontFamily: fonts.sansSemi }]}>Age</Text>
            <TextInput
              accessibilityLabel="Age"
              style={[styles.modalInput, { color: colors.text, backgroundColor: colors.bg, borderColor: colors.border, fontFamily: fonts.sans }]}
              value={editAge}
              onChangeText={setEditAge}
              placeholder="Optional"
              placeholderTextColor={colors.textFaint}
              keyboardType="number-pad"
            />

            <Text style={[styles.fieldLabel, { color: colors.textMuted, fontFamily: fonts.sansSemi }]}>Gender</Text>
            <Segmented options={GENDER_OPTIONS} value={editGender} onChange={setEditGender} />

            <Pressable style={[styles.primaryBtn, { backgroundColor: colors.primary }]} onPress={handleSaveProfile} disabled={saving}>
              <Text style={[styles.modalBtnText, { color: colors.onPrimary, fontFamily: fonts.sansSemi }]}>{saving ? 'Saving…' : 'Save'}</Text>
            </Pressable>
            <Pressable style={styles.textBtn} onPress={() => setShowEditModal(false)}>
              <Text style={[styles.modalBtnText, { color: colors.textMuted, fontFamily: fonts.sansSemi }]}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  avatar: { width: 64, height: 64, borderRadius: 32 },
  avatarPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  headerInfo: { flex: 1, marginLeft: 16 },
  name: { fontSize: 30, letterSpacing: -0.5 },
  sub: { fontSize: 14, lineHeight: 19, marginTop: 2 },
  editBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
  sectionLabel: { fontSize: 15, marginTop: 24, marginBottom: 10 },
  group: { paddingVertical: 0, paddingHorizontal: 18 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, paddingVertical: 14 },
  rowLabel: { fontSize: 16, flex: 1 },
  valueContainer: { flexDirection: 'row', alignItems: 'center' },
  value: { fontSize: 15 },
  chevron: { marginLeft: 4 },
  signOut: { alignItems: 'center', paddingVertical: 16, marginTop: 24 },
  signOutText: { fontSize: 16 },
  email: { fontSize: 13, textAlign: 'center', marginTop: 4 },
  cloudSection: { marginTop: 28 },
  googleBtn: { paddingVertical: 18, borderRadius: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  googleBtnText: { fontSize: 16 },
  googleIcon: { marginRight: 10 },
  cloudHint: { fontSize: 13, textAlign: 'center', marginTop: 10 },
  offlineHint: { fontSize: 14, textAlign: 'center', marginTop: 28 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalContent: { width: '100%', maxWidth: 400, borderRadius: 24, padding: 24 },
  modalTitle: { fontSize: 26, marginBottom: 16 },
  fieldLabel: { fontSize: 13, marginBottom: 6 },
  modalInput: { borderWidth: 1, borderRadius: 14, padding: 14, fontSize: 16, marginBottom: 12 },
  primaryBtn: { marginTop: 14, minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { fontSize: 15 },
  textBtn: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
