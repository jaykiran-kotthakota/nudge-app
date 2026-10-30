import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

const mockSave = jest.fn(async (r) => r);
jest.mock('../../data/RemindersContext', () => ({ useReminders: () => ({ save: mockSave, settings: { defaultNag: true } }) }));
import AddScreen from '../AddScreen';

beforeAll(() => jest.useFakeTimers({ now: new Date('2026-10-30T12:00:00Z') }));
afterAll(() => jest.useRealTimers());

const nav = { goBack: jest.fn() };

test('live preview chip and save with parsed values', async () => {
  const { getByPlaceholderText, getByText } = await render(<AddScreen navigation={nav} route={{ params: {} }} />);
  await fireEvent.changeText(getByPlaceholderText('Call mom tomorrow 7pm'), 'call mom tomorrow 7pm');
  expect(getByText('Sat, 31 Oct · 7:00 PM')).toBeTruthy();
  await fireEvent.press(getByText('Save'));
  expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'call mom', dueLocal: '2026-10-31T19:00', priority: 'normal' }));
  expect(nav.goBack).toHaveBeenCalled();
});

test('prefill from Habits tab shows daily chip', async () => {
  const { getByText } = await render(<AddScreen navigation={nav} route={{ params: { prefill: 'every day ' } }} />);
  expect(getByText('Every day')).toBeTruthy();
});

test('save disabled for empty text', async () => {
  mockSave.mockClear();
  const { getByText } = await render(<AddScreen navigation={nav} route={{ params: {} }} />);
  await fireEvent.press(getByText('Save'));
  expect(mockSave).not.toHaveBeenCalled();
});
