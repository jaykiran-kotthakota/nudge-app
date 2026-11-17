import React from 'react';
import { render, act, waitFor } from '@testing-library/react-native';

jest.mock('../../widgets/refresh', () => ({ refreshWidgets: jest.fn(async () => {}) }));
jest.mock('../../notify', () => ({ resync: jest.fn(async () => {}), handleAction: jest.fn(async () => {}), capability: jest.fn(async () => ({})) }));
jest.mock('../../sync', () => ({ startCloudSync: jest.fn(async () => {}), onSession: jest.fn(() => () => {}) }));
jest.mock('../../sync/devices', () => ({ registerDevice: jest.fn(async () => {}) }));

const { refreshWidgets } = require('../../widgets/refresh');
const { RemindersProvider, useReminders } = require('../RemindersContext');

test('saving or removing a reminder redraws the home-screen widgets', async () => {
  let api;
  const Probe = () => { api = useReminders(); return null; };
  render(<RemindersProvider><Probe /></RemindersProvider>);
  await waitFor(() => expect(api.settings).toBeTruthy());
  refreshWidgets.mockClear();
  let r;
  await act(async () => { r = await api.save({ title: 'x', dueLocal: null }); });
  expect(refreshWidgets).toHaveBeenCalledTimes(1);
  await act(async () => { await api.remove(r.id); });
  expect(refreshWidgets).toHaveBeenCalledTimes(2);
});
