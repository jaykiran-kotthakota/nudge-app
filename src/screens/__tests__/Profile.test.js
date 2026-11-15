import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

const mockSignIn = jest.fn(async () => ({ uid: 'u', linked: true }));
const mockSignOut = jest.fn(async () => {});
let mockAccount = null;
jest.mock('../../sync/googleAuth', () => ({ signInWithGoogle: (...a) => mockSignIn(...a), signOutGoogle: (...a) => mockSignOut(...a), googleAccount: () => mockAccount, currentUser: () => (mockAccount ? { isAnonymous: false, email: mockAccount.email, displayName: mockAccount.name } : null) }));
const mockUpdateSettings = jest.fn(async () => {});
jest.mock('../../data/RemindersContext', () => ({ useReminders: () => ({ reminders: [], settings: { displayName: '' }, updateSettings: mockUpdateSettings, cloud: {} }) }));
jest.mock('../../components/Dialog', () => ({ useDialog: () => ({ confirm: async () => true, notify: async () => {} }) }));
import ProfileScreen from '../ProfileScreen';

const nav = { goBack: jest.fn() };

test('signed out: primary "Sign in with Google"', async () => {
  mockAccount = null;
  const { getByText } = await render(<ProfileScreen navigation={nav} />);
  expect(getByText('Not signed in — this phone only')).toBeTruthy();
  await fireEvent.press(getByText('Sign in with Google'));
  expect(mockSignIn).toHaveBeenCalled();
});

test('signed in: shows email, sign out confirms then signs out', async () => {
  mockAccount = { email: 'jay@example.com', name: 'Jay Kiran' };
  const { getByText } = await render(<ProfileScreen navigation={nav} />);
  expect(getByText('jay@example.com')).toBeTruthy();
  await fireEvent.press(getByText('Sign out'));
  expect(mockSignOut).toHaveBeenCalled();
});


test('editing the name in modal stores it', async () => {
  mockAccount = null;
  const { getByLabelText, getByText } = await render(<ProfileScreen navigation={nav} />);
  await fireEvent.press(getByLabelText('Edit profile'));
  await fireEvent.changeText(getByLabelText('Display name'), 'Jay');
  await fireEvent.press(getByText('Save'));
  expect(mockUpdateSettings).toHaveBeenCalledWith({ displayName: 'Jay' });
});

test('back button calls navigation.goBack()', async () => {
  mockAccount = null;
  const { getByLabelText } = await render(<ProfileScreen navigation={nav} />);
  await fireEvent.press(getByLabelText('Back'));
  expect(nav.goBack).toHaveBeenCalled();
});
