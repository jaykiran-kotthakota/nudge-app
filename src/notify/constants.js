export const CATEGORY = 'reminder';
export const ACTIONS = [
  { identifier: 'done', buttonTitle: 'Done' },
  { identifier: 'snooze10', buttonTitle: '10 min' },
  { identifier: 'snooze60', buttonTitle: '1 hr' },
  { identifier: 'tomorrow', buttonTitle: 'Tomorrow' },
];
export const CHANNELS = {
  'nudge.high': { name: 'Important reminders', importance: 'MAX' },
  'nudge.default': { name: 'Reminders', importance: 'HIGH' },
  'nudge.digest': { name: 'Digest & planning', importance: 'LOW' },
};
export const BACKGROUND_RESYNC = 'nudge-background-resync';
export const BACKGROUND_NOTIFICATION = 'nudge-background-notification';
