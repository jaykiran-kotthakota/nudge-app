jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@expo/vector-icons', () => {
  const { Text } = require('react-native');
  return { Ionicons: ({ name }) => require('react').createElement(Text, null, `icon:${name}`) };
});
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => {}), notificationAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' }, NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
// Native picker: when opened, immediately "picks" 18:30 today (local) so screens can be tested.
jest.mock('@react-native-community/datetimepicker', () => {
  const React = require('react');
  return function MockPicker({ onChange, mode }) {
    React.useEffect(() => {
      const d = new Date();
      if (mode === 'time') d.setHours(18, 30, 0, 0);
      else d.setDate(d.getDate() + 3);
      onChange({ type: 'set' }, d);
    }, []);
    return null;
  };
});
