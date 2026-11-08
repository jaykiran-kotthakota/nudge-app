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


test('editing the name shows Save changes; saving stores it and confirms', async () => {
  mockAccount = null;
  const { getByLabelText, getByText, queryByText } = await render(<ProfileScreen navigation={nav} />);
  expect(queryByText('Save changes')).toBeNull();
  await fireEvent.changeText(getByLabelText('Display name'), 'Jay');
  await fireEvent.press(getByText('Save changes'));
  expect(mockUpdateSettings).toHaveBeenCalledWith({ displayName: 'Jay' });
  expect(getByText('Saved')).toBeTruthy();
  expect(queryByText('Save changes')).toBeNull();
});

test('changing the name back hides Save changes', async () => {
  const { getByLabelText, queryByText } = await render(<ProfileScreen navigation={nav} />);
  await fireEvent.changeText(getByLabelText('Display name'), 'Jay');
  await fireEvent.changeText(getByLabelText('Display name'), '');
  expect(queryByText('Save changes')).toBeNull();
});
