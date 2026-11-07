import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

const mockSave = jest.fn(async (r) => r);
const mockRemove = jest.fn(async () => {});
const mockExisting = { id: 'r1', title: 'Gym', dueLocal: '2026-11-09T07:00', tz: 'UTC', tzMode: 'floating', recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 3] }, priority: 'high', nag: false, status: 'open', completions: [] };
jest.mock('../../data/RemindersContext', () => ({ useReminders: () => ({ save: mockSave, remove: mockRemove, reminders: [mockExisting], settings: { defaultNag: true } }) }));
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

test('When chips include every week and every month', async () => {
  const { getByText } = await render(<AddScreen navigation={nav} route={{ params: {} }} />);
  expect(getByText('every week')).toBeTruthy();
  expect(getByText('every month')).toBeTruthy();
});

test('custom repeat: pick Mon + Thu', async () => {
  mockSave.mockClear();
  const { getByPlaceholderText, getByText, getByLabelText } = await render(<AddScreen navigation={nav} route={{ params: {} }} />);
  await fireEvent.changeText(getByPlaceholderText('Call mom tomorrow 7pm'), 'gym 7am');
  await fireEvent.press(getByText('Custom repeat'));
  await fireEvent.press(getByLabelText('Mon'));
  await fireEvent.press(getByLabelText('Thu'));
  expect(getByText('Every Mon, Thu')).toBeTruthy();
  await fireEvent.press(getByText('Save'));
  // Fri 30 Oct → first Mon/Thu at 07:00 is Mon 2 Nov
  expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'gym', recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 4] }, dueLocal: '2026-11-02T07:00' }));
});

test('custom repeat: 2 days on, 1 off', async () => {
  mockSave.mockClear();
  const { getByPlaceholderText, getByText } = await render(<AddScreen navigation={nav} route={{ params: {} }} />);
  await fireEvent.changeText(getByPlaceholderText('Call mom tomorrow 7pm'), 'workout');
  await fireEvent.press(getByText('Custom repeat'));
  await fireEvent.press(getByText('On / off'));
  expect(getByText('2 days on, 1 off')).toBeTruthy();
  await fireEvent.press(getByText('Save'));
  expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ recurrence: { freq: 'cycle', interval: 1, on: 2, off: 1 } }));
});

test('custom repeat: every N days stepper', async () => {
  mockSave.mockClear();
  const { getByPlaceholderText, getByText, getByLabelText } = await render(<AddScreen navigation={nav} route={{ params: {} }} />);
  await fireEvent.changeText(getByPlaceholderText('Call mom tomorrow 7pm'), 'water cactus');
  await fireEvent.press(getByText('Custom repeat'));
  await fireEvent.press(getByText('Every N days'));
  await fireEvent.press(getByLabelText('Increase days'));
  expect(getByText('Every 3 days')).toBeTruthy();
});

test('time picker sets the time without typing it', async () => {
  mockSave.mockClear();
  const { getByPlaceholderText, getByText, getByLabelText } = await render(<AddScreen navigation={nav} route={{ params: {} }} />);
  await fireEvent.changeText(getByPlaceholderText('Call mom tomorrow 7pm'), 'drink water every day');
  await fireEvent.press(getByLabelText('Pick time'));
  expect(getByText('6:30 PM')).toBeTruthy();
  await fireEvent.press(getByText('Save'));
  expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'drink water', recurrence: { freq: 'daily', interval: 1 }, dueLocal: expect.stringMatching(/T18:30$/) }));
});

test('saving with no text shows a specific inline error', async () => {
  mockSave.mockClear();
  const { getByText } = await render(<AddScreen navigation={nav} route={{ params: {} }} />);
  await fireEvent.press(getByText('Save'));
  expect(getByText('Type what you want to be reminded about.')).toBeTruthy();
  expect(mockSave).not.toHaveBeenCalled();
});

test('fields are grouped into What / When / Repeat / Alerts', async () => {
  const { getByText } = await render(<AddScreen navigation={nav} route={{ params: {} }} />);
  ['What', 'When', 'Repeat', 'Alerts'].forEach((label) => expect(getByText(label)).toBeTruthy());
});


test('edit mode: opens pre-filled and saves back to the same reminder', async () => {
  mockSave.mockClear();
  const { getByText, getByDisplayValue } = await render(<AddScreen navigation={nav} route={{ params: { id: 'r1' } }} />);
  expect(getByText('Edit reminder')).toBeTruthy();
  expect(getByDisplayValue('Gym')).toBeTruthy();
  expect(getByText('Every Mon, Wed')).toBeTruthy();
  await fireEvent.press(getByText('Save changes'));
  expect(mockSave).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1', title: 'Gym', priority: 'high', nag: false, dueLocal: expect.stringMatching(/T07:00$/), recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 3] }, completions: [] }));
});

test('edit mode: delete is a secondary action', async () => {
  const { getByText } = await render(<AddScreen navigation={nav} route={{ params: { id: 'r1' } }} />);
  expect(getByText('Delete reminder')).toBeTruthy();
});
