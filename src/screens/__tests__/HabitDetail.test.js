import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

const mockComplete = jest.fn(async () => {});
const today = new Date();
const iso = (daysAgo) => new Date(today.getTime() - daysAgo * 86400000).toISOString();
const mockHabit = { id: 'h1', title: 'Journal', dueLocal: '2026-01-01T22:00', tz: 'UTC', tzMode: 'floating', recurrence: { freq: 'daily', interval: 1 }, priority: 'normal', nag: true, status: 'open', completions: [iso(1), iso(2), iso(3)] };
jest.mock('../../data/RemindersContext', () => ({ useReminders: () => ({ reminders: [mockHabit], complete: mockComplete, now: new Date() }) }));
import HabitDetailScreen from '../HabitDetailScreen';

const nav = { navigate: jest.fn(), goBack: jest.fn() };

test('shows the tracker: streaks, rate and a history grid', async () => {
  const { getByText, getAllByLabelText } = await render(<HabitDetailScreen navigation={nav} route={{ params: { id: 'h1' } }} />);
  expect(getByText('Journal')).toBeTruthy();
  expect(getByText('Current streak')).toBeTruthy();
  expect(getByText('Best streak')).toBeTruthy();
  expect(getAllByLabelText(/: done$/).length).toBe(3);
});

test('Edit opens the reminder editor; Mark today done completes it', async () => {
  const { getByText } = await render(<HabitDetailScreen navigation={nav} route={{ params: { id: 'h1' } }} />);
  await fireEvent.press(getByText('Edit habit'));
  expect(nav.navigate).toHaveBeenCalledWith('Add', { id: 'h1' });
  await fireEvent.press(getByText('Mark today done'));
  expect(mockComplete).toHaveBeenCalledWith(expect.objectContaining({ id: 'h1' }));
});

test('missing habit (deleted elsewhere) shows a specific message', async () => {
  const { getByText } = await render(<HabitDetailScreen navigation={nav} route={{ params: { id: 'gone' } }} />);
  expect(getByText('This habit was deleted.')).toBeTruthy();
});
