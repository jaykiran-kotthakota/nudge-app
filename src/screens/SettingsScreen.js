import React from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

export default function SettingsScreen() {
  const { colors, fonts } = useTheme();
  return (
    <View style={{ flex: 1, padding: 24, backgroundColor: colors.bg }}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 32, color: colors.text }}>Settings</Text>
    </View>
  );
}
