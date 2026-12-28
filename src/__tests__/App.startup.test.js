jest.mock('expo-font', () => ({ useFonts: jest.fn(() => [true, null]) }));
jest.mock('expo-notifications', () => ({
  getLastNotificationResponseAsync: jest.fn(async () => { throw new Error('play services unavailable'); }),
  clearLastNotificationResponseAsync: jest.fn(async () => {}),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => {}),
  setNotificationCategoryAsync: jest.fn(async () => {}),
  AndroidImportance: { LOW: 2, DEFAULT: 3, HIGH: 4 },
}));
jest.mock('../notify', () => ({
  initNotifications: jest.fn(async () => { throw new Error('notify init failed'); }),
  handleResponse: jest.fn(async () => {}),
  resync: jest.fn(async () => { throw new Error('resync failed'); }),
  handleAction: jest.fn(async () => {}),
  capability: jest.fn(async () => ({ notifications: false, exactAlarms: false, batteryUnrestricted: true })),
}));
jest.mock('../notify/background', () => ({
  registerBackgroundTasks: jest.fn(async () => {}),
}));
jest.mock('../services/appUpdates', () => ({
  checkForUpdatesIfDue: jest.fn(async () => null),
  checkForUpdates: jest.fn(async () => ({})),
  restartIntoUpdate: jest.fn(),
  downloadApk: jest.fn(),
}));
jest.mock('../sync', () => ({
  startCloudSync: jest.fn(async () => {}),
  onSession: jest.fn(() => () => {}),
}));
jest.mock('../sync/firebase', () => ({
  getServices: jest.fn(() => null),
}));
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(),
}));

import React from 'react';
import { Text } from 'react-native';
import { render, act, fireEvent, waitFor } from '@testing-library/react-native';
import { useFonts } from 'expo-font';
import { onAuthStateChanged } from 'firebase/auth';
import { getServices } from '../sync/firebase';
import ErrorBoundary from '../components/ErrorBoundary';
import App from '../../App';

beforeEach(() => {
  jest.clearAllMocks();
  useFonts.mockReturnValue([true, null]);
  getServices.mockReturnValue(null);
});

test('renders Welcome screen even when font loading fails and notify/resync reject', async () => {
  const errSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  useFonts.mockReturnValue([false, new Error('font asset failed')]);

  const { findByText } = await render(<App />);
  expect(await findByText('Never forget what matters.')).toBeTruthy();
  errSpy.mockRestore();
});

test('falls back to signed-out Welcome screen when onAuthStateChanged errors or stalls', async () => {
  jest.useFakeTimers();
  getServices.mockReturnValue({ auth: {} });
  onAuthStateChanged.mockImplementation((_auth, _next, onErr) => {
    onErr(new Error('auth init failed'));
    return () => {};
  });

  const r = await render(<App />);
  expect(await r.findByText('Never forget what matters.')).toBeTruthy();

  // Now simulate auth stalling without invoking callbacks; timeout unblocks blank screen.
  onAuthStateChanged.mockImplementation(() => () => {});
  const r2 = await render(<App />);
  await act(async () => {
    jest.advanceTimersByTime(3100);
  });
  await waitFor(() => expect(r2.getByText('Never forget what matters.')).toBeTruthy());
  jest.useRealTimers();
});

test('ErrorBoundary displays recovery view and resets on Try again', async () => {
  const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  let shouldThrow = true;
  function Boom() {
    if (shouldThrow) throw new Error('boom on launch');
    return <Text>Recovered</Text>;
  }

  const { getByText, findByText } = await render(<ErrorBoundary><Boom /></ErrorBoundary>);
  expect(getByText('Nudge hit a snag')).toBeTruthy();
  expect(getByText('boom on launch')).toBeTruthy();

  shouldThrow = false;
  await act(async () => { fireEvent.press(getByText('Try again')); });
  expect(await findByText('Recovered')).toBeTruthy();
  errSpy.mockRestore();
});
