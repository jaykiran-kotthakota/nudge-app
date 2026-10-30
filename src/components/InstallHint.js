import React from 'react';
import { View, Text, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';

/**
 * iOS only delivers web push to sites added to the Home Screen (iOS 16.4+), so we ask iPhone/iPad
 * visitors to install. iPadOS reports a Mac user agent; touch support tells them apart.
 */
export function shouldShowInstallHint(ua, standalone, maxTouchPoints = 0) {
  if (standalone) return false;
  const iPhone = /iPhone|iPod/.test(ua);
  const iPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
  return iPhone || iPad;
}

export function isInstallHintNeeded() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
  return shouldShowInstallHint(navigator.userAgent, standalone, navigator.maxTouchPoints);
}

export default function InstallHint() {
  const { colors, fonts } = useTheme();
  if (!isInstallHintNeeded()) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 14, marginBottom: 16, backgroundColor: colors.primaryMuted }}>
      <Ionicons name="share-outline" size={20} color={colors.primary} />
      <Text style={{ flex: 1, fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.text }}>
        To get reminders on this iPhone, tap <Text style={{ fontFamily: fonts.sansSemi }}>Share</Text> → <Text style={{ fontFamily: fonts.sansSemi }}>Add to Home Screen</Text>, then open Nudge from there.
      </Text>
    </View>
  );
}
