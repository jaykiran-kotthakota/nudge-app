import React from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../theme/ThemeContext';
import { useReminders } from '../data/RemindersContext';
import { currentUser } from '../sync/googleAuth';
import { profileSummary } from '../core/profile';
import { Card } from './ui';

/** Settings → Account: who's signed in; opens the Profile screen. */
export default function AccountCard() {
  const { colors, fonts } = useTheme();
  const navigation = useNavigation();
  const { reminders, settings } = useReminders();
  const p = profileSummary({ user: currentUser(), displayName: settings?.displayName, reminders });

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={() => navigation.navigate('Profile')}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          {p.photo ? <Image source={{ uri: p.photo }} style={{ width: 44, height: 44, borderRadius: 22 }} /> : (
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primaryMuted, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: fonts.sansSemi, fontSize: 16, color: colors.primary }}>{p.initials}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.sansSemi, fontSize: 16, color: colors.text }}>{p.name}</Text>
            <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.textMuted, marginTop: 2 }}>
              {p.method === 'google' ? p.email : 'Not signed in — tap to back up with Google'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </View>
      </Card>
    </Pressable>
  );
}
