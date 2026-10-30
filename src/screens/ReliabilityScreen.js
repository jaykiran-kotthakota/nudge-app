import React from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

export default function ReliabilityScreen() {
  const { colors, fonts } = useTheme();
  return (
    <View style={{ flex: 1, padding: 24, backgroundColor: colors.bg }}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 32, color: colors.text }}>Reliability</Text>
    </View>
  );
}
