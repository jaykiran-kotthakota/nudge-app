import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { View, Text, Pressable, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { checkForUpdates, checkForUpdatesIfDue, restartIntoUpdate, downloadApk } from '../services/appUpdates';

const UpdateContext = createContext({ status: null, check: async () => {} });
export const useAppUpdate = () => useContext(UpdateContext);

/** Runs the daily update check and shows a small top banner when something is ready. */
export function UpdateProvider({ appKey, children }) {
  const { colors, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    checkForUpdatesIfDue(appKey).then((s) => s && setStatus(s)).catch(() => {});
  }, [appKey]);

  const check = useCallback(async () => {
    const s = await checkForUpdates(appKey);
    setStatus(s);
    setDismissed(false);
    return s;
  }, [appKey]);

  const apk = status?.apk?.available ? status.apk : null;
  const ready = status?.ota === 'downloaded';
  const show = !dismissed && (apk || ready);

  return (
    <UpdateContext.Provider value={{ status, check }}>
      {children}
      {show ? (
        <View style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: colors.ink }}>
          <Text style={{ flex: 1, fontFamily: fonts.sansMedium, fontSize: 14, color: colors.onInk }}>
            {apk ? `Version ${apk.version} is available` : 'Update ready'}
          </Text>
          <Pressable onPress={() => setDismissed(true)} hitSlop={10}>
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: colors.onInk, opacity: 0.7 }}>Later</Text>
          </Pressable>
          <Pressable onPress={() => (apk ? downloadApk(apk.apkUrl) : restartIntoUpdate())} hitSlop={10}>
            <Text style={{ fontFamily: fonts.sansSemi, fontSize: 14, color: colors.accent }}>{apk ? 'Download' : 'Restart'}</Text>
          </Pressable>
        </View>
      ) : null}
    </UpdateContext.Provider>
  );
}
