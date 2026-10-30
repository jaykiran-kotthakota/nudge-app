import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';

export const atRisk = (caps) => !caps.notifications || !caps.exactAlarms || !caps.batteryUnrestricted;

/** Shown on Today whenever the OS could silently drop or delay reminders. */
export default function RiskBanner({ caps, onPress }) {
  const { colors, fonts } = useTheme();
  if (!atRisk(caps)) return null;
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, marginBottom: 16, backgroundColor: colors.danger }}>
      <Ionicons name="warning-outline" size={18} color="#FFFFFF" />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fonts.sansSemi, fontSize: 14, color: '#FFFFFF' }}>Reminders at risk — tap to fix</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
    </Pressable>
  );
}
