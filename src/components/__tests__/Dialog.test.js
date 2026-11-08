import React from 'react';
import { Text, Pressable } from 'react-native';
import { render, fireEvent, act } from '@testing-library/react-native';
import { DialogProvider, useDialog } from '../Dialog';

let api;
function Grab() {
  api = useDialog();
  return null;
}
const mount = () => render(<DialogProvider><Grab /></DialogProvider>);

test('confirm resolves true on the confirm button', async () => {
  const { getByText } = await mount();
  let p;
  await act(async () => { p = api.confirm({ title: 'Delete reminder?', message: '"Gym" will be deleted.', confirmLabel: 'Delete', destructive: true }); });
  expect(getByText('Delete reminder?')).toBeTruthy();
  expect(getByText('"Gym" will be deleted.')).toBeTruthy();
  await fireEvent.press(getByText('Delete'));
  await expect(p).resolves.toBe(true);
});

test('Cancel and the scrim resolve false', async () => {
  const { getByText, getByLabelText } = await mount();
  let p;
  await act(async () => { p = api.confirm({ title: 'Sure?', message: 'x', confirmLabel: 'Yes' }); });
  await fireEvent.press(getByText('Cancel'));
  await expect(p).resolves.toBe(false);
  await act(async () => { p = api.confirm({ title: 'Sure?', message: 'x', confirmLabel: 'Yes' }); });
  await fireEvent.press(getByLabelText('Dismiss dialog'));
  await expect(p).resolves.toBe(false);
});

test('destructive confirm uses the danger colour', async () => {
  const { getByLabelText } = await mount();
  await act(async () => { api.confirm({ title: 'Delete?', message: 'x', confirmLabel: 'Delete', destructive: true }); });
  const style = [getByLabelText('Delete').props.style].flat(Infinity).filter(Boolean);
  expect(style.some((s) => s.backgroundColor === '#B4442F')).toBe(true);
});

test('unmounting while open resolves false without throwing', async () => {
  const { unmount } = await mount();
  let p;
  await act(async () => { p = api.confirm({ title: 'Sure?', message: 'x', confirmLabel: 'Yes' }); });
  unmount();
  await expect(p).resolves.toBe(false);
});

test('notify resolves after OK', async () => {
  const { getByText } = await mount();
  let p;
  await act(async () => { p = api.notify({ title: 'Sign-in failed', message: 'Google sign-in was cancelled.' }); });
  await fireEvent.press(getByText('OK'));
  await expect(p).resolves.toBeUndefined();
});
