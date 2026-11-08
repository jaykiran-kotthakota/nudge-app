import React, { useState } from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useAppUpdate } from './UpdateProvider';
import { versionLabel, restartIntoUpdate, downloadApk } from '../services/appUpdates';
import { Card, Button } from './ui';

/** Settings → About & updates. */
export default function UpdateCard() {
  const { colors, fonts } = useTheme();
  const { status, check } = useAppUpdate();
  const [checking, setChecking] = useState(false);
  const [checkedNow, setCheckedNow] = useState(false);

  const run = async () => {
    setChecking(true);
    await check();
    setChecking(false);
    setCheckedNow(true);
  };

  const ready = status?.ota === 'downloaded';
  const apk = status?.apk?.available ? status.apk : null;
  let line = 'Checks automatically once a day.';
  if (status?.error) line = status.error;
  else if (apk) line = `Version ${apk.version} is available${apk.notes ? ` — ${apk.notes}` : ''}.`;
  else if (ready) line = 'An update is downloaded. Restart to use it.';
  else if (checkedNow && status?.ota === 'unsupported' && !__DEV__) line = 'This build can’t receive over-the-air updates. Install the latest version from the download link.';
  else if (checkedNow && status?.ota === 'unsupported') line = 'Developer build — changes arrive live from your computer.';
  else if (checkedNow) line = "You're on the latest version.";

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Ionicons name={apk || ready ? 'arrow-up-circle' : 'information-circle-outline'} size={22} color={apk || ready ? colors.primary : colors.textMuted} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.text }}>{versionLabel()}</Text>
          <Text style={{ fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: status?.error ? colors.danger : colors.textMuted, marginTop: 2 }}>{line}</Text>
        </View>
        {!apk && !ready ? (
          checking ? <ActivityIndicator color={colors.primary} /> : (
            <Pressable onPress={run} hitSlop={12} accessibilityRole="button">
              <Text style={{ fontFamily: fonts.sansSemi, fontSize: 14, color: colors.primary }}>Check</Text>
            </Pressable>
          )
        ) : null}
      </View>
      {apk ? <View style={{ marginTop: 14 }}><Button label={`Download version ${apk.version}`} onPress={() => downloadApk(apk.apkUrl)} /></View> : null}
      {!apk && ready ? <View style={{ marginTop: 14 }}><Button label="Restart to update" onPress={restartIntoUpdate} /></View> : null}
    </Card>
  );
}
