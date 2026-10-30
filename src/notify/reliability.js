import * as Notifications from 'expo-notifications';
import { Platform, Linking } from 'react-native';
import Reliability from '../../modules/reliability';

/** @returns {Promise<{ batteryUnrestricted: boolean, manufacturer: string }>} */
export async function getReliability() {
  if (!Reliability) return { batteryUnrestricted: true, manufacturer: 'n/a' };
  return Reliability.getState();
}

export async function getBatteryUnrestricted() {
  return (await getReliability()).batteryUnrestricted;
}

export const openBatterySettings = () => Reliability?.openBatterySettings();
export const openOemSettings = () => Reliability?.openOemSettings();
export const openExactAlarmSettings = () => Notifications.requestExactAlarmPermissionsAsync().catch(() => {});
export const openNotificationSettings = () => (Platform.OS === 'web' ? null : Linking.openSettings());

// Plain-language instruction per OEM, shown beside the "Open settings" button (see dontkillmyapp.com).
const HINTS = {
  xiaomi: 'Turn on Autostart and set Battery saver to "No restrictions".',
  redmi: 'Turn on Autostart and set Battery saver to "No restrictions".',
  poco: 'Turn on Autostart and set Battery saver to "No restrictions".',
  samsung: 'Add Nudge to "Never sleeping apps" in Battery → Background usage limits.',
  huawei: 'In App launch, switch Nudge to "Manage manually" and enable all three toggles.',
  honor: 'In App launch, switch Nudge to "Manage manually" and enable all three toggles.',
  oneplus: 'Set Battery optimisation to "Don\'t optimise" and allow Auto-launch.',
  oppo: 'Allow Auto-launch and background activity for Nudge.',
  realme: 'Allow Auto-launch and background activity for Nudge.',
  vivo: 'Allow background power consumption and Auto-start for Nudge.',
};

export const batterySettingsHint = (manufacturer = '') =>
  HINTS[manufacturer.toLowerCase()] || 'Set Nudge\'s battery usage to "Unrestricted".';
