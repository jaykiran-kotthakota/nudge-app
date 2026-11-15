import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { Ionicons } from '@expo/vector-icons';

const SAMPLES = [
  { icon: 'sunny-outline', title: 'Morning digest · 8:30 AM', meta: '3 reminders for today' },
  { icon: 'document-text-outline', title: 'Review Q3 plan · 2 PM', meta: 'Due today' },
  { icon: 'fitness-outline', title: 'Evening run · 6 PM', meta: 'Daily habit' },
];

export default function WelcomeScreen({ navigation }) {
  const { colors, fonts } = useTheme();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.wordmark, { color: colors.text, fontFamily: fonts.serif }]}>Nudge</Text>

        <View style={[styles.preview, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.previewLabel, { color: colors.textMuted, fontFamily: fonts.sans }]}>Today</Text>
          {SAMPLES.map((s, i) => (
            <View key={s.title} style={[styles.sampleRow, i < SAMPLES.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
              <Ionicons name={s.icon} size={22} color={colors.primary} />
              <View style={styles.sampleInfo}>
                <Text style={[styles.sampleName, { color: colors.text, fontFamily: fonts.sansMedium }]}>{s.title}</Text>
                <Text style={[styles.sampleMeta, { color: colors.textMuted, fontFamily: fonts.sans }]}>{s.meta}</Text>
              </View>
            </View>
          ))}
        </View>

        <Text style={[styles.headline, { color: colors.text, fontFamily: fonts.serif }]}>Never forget what matters.</Text>
        <Text style={[styles.body, { color: colors.textMuted, fontFamily: fonts.sans }]}>
          Gentle reminders that actually arrive when you need them. No noise, just the right nudge.
        </Text>

        <View style={styles.spacer} />

        <Pressable
          style={({ pressed }) => [styles.button, { backgroundColor: colors.primary }, pressed && { opacity: 0.85 }]}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={[styles.buttonText, { color: colors.onPrimary, fontFamily: fonts.sansBold }]}>Get started</Text>
        </Pressable>
        <Pressable onPress={() => navigation.navigate('Login')} style={styles.secondary}>
          <Text style={[styles.secondaryText, { color: colors.text, fontFamily: fonts.sans }]}>I already have an account</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 28, paddingTop: 32, paddingBottom: 24, maxWidth: 520, width: '100%', alignSelf: 'center' },
  wordmark: { fontSize: 24 },
  preview: { borderWidth: 1, borderRadius: 24, padding: 20, marginTop: 40, marginBottom: 32, transform: [{ rotate: '-1.5deg' }] },
  previewLabel: { fontSize: 13, marginBottom: 8 },
  sampleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  sampleInfo: { flex: 1, marginLeft: 12 },
  sampleName: { fontSize: 14 },
  sampleMeta: { fontSize: 13, marginTop: 1 },
  headline: { fontSize: 44, lineHeight: 48, letterSpacing: -1 },
  body: { fontSize: 16, lineHeight: 24, marginTop: 16, marginBottom: 32 },
  spacer: { flex: 1 },
  button: { borderRadius: 18, paddingVertical: 18, alignItems: 'center' },
  buttonText: { fontSize: 16 },
  secondary: { paddingVertical: 16, alignItems: 'center' },
  secondaryText: { fontSize: 15 },
});
