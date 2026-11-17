import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

const mockNow = new Date('2026-11-17T12:00:00Z');
const mockHabit = { id: 'h1', title: 'Journal', dueLocal: '2026-10-05T07:00', tz: 'UTC', tzMode: 'floating', recurrence: { freq: 'daily', interval: 1 }, priority: 'normal', nag: true, status: 'open', completions: ['2026-11-02T08:00:00.000Z'] };
jest.mock('../../data/RemindersContext', () => ({ useReminders: () => ({ reminders: [mockHabit], complete: jest.fn(), now: mockNow }) }));
import HabitDetailScreen from '../HabitDetailScreen';

const nav = { navigate: jest.fn(), goBack: jest.fn() };
const show = () => render(<HabitDetailScreen navigation={nav} route={{ params: { id: 'h1' } }} />);

test('defaults to the 12-week grid', async () => {
  const { getByText, queryByText } = await show();
  expect(getByText('Last 12 weeks')).toBeTruthy();
  expect(queryByText('November 2026')).toBeNull();
});

test('Month shows the current month and the N of M days summary; next is disabled', async () => {
  const { getByText, getByLabelText, queryByText } = await show();
  await fireEvent.press(getByText('Month'));
  expect(getByText('November 2026')).toBeTruthy();
  expect(getByText(/^\d+ of \d+ days · \d+%$/)).toBeTruthy();
  expect(queryByText('Last 12 weeks')).toBeNull();
  expect(getByLabelText('Next month').props.accessibilityState).toMatchObject({ disabled: true });
});

test('‹ goes back to October, and stops at the month the habit started', async () => {
  const { getByText, getByLabelText } = await show();
  await fireEvent.press(getByText('Month'));
  await fireEvent.press(getByLabelText('Previous month'));
  expect(getByText('October 2026')).toBeTruthy();
  expect(getByLabelText('Previous month').props.accessibilityState).toMatchObject({ disabled: true });
  expect(getByLabelText('Next month').props.accessibilityState).toMatchObject({ disabled: false });
  await fireEvent.press(getByLabelText('Next month'));
  expect(getByText('November 2026')).toBeTruthy();
});

test('switching back to 12 weeks restores the grid', async () => {
  const { getByText } = await show();
  await fireEvent.press(getByText('Month'));
  await fireEvent.press(getByText('12 weeks'));
  expect(getByText('Last 12 weeks')).toBeTruthy();
});
