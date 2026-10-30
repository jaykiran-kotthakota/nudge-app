import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import RiskBanner from '../RiskBanner';

const ok = { notifications: true, exactAlarms: true, batteryUnrestricted: true };

test('renders nothing when every capability is fine', async () => {
  const { toJSON } = await render(<RiskBanner caps={ok} onPress={() => {}} />);
  expect(toJSON()).toBeNull();
});

test.each(['notifications', 'exactAlarms', 'batteryUnrestricted'])('shows warning when %s is off', async (k) => {
  const onPress = jest.fn();
  const { getByText } = await render(<RiskBanner caps={{ ...ok, [k]: false }} onPress={onPress} />);
  await fireEvent.press(getByText('Reminders at risk — tap to fix'));
  expect(onPress).toHaveBeenCalled();
});
