import AsyncStorage from '@react-native-async-storage/async-storage';
jest.mock('../engine', () => ({ ...jest.requireActual('../engine'), handleAction: jest.fn(async () => {}), recordDeliveries: jest.fn(async () => {}) }));
import { handleAction } from '../engine';
import { handleResponse } from '../index';

const resp = { actionIdentifier: 'snooze10', notification: { date: 1793350800000, request: { identifier: 'rid:2026-10-30T08:00:00.000Z:0', content: { data: { key: 'rid:2026-10-30T08:00:00.000Z:0' } } } } };

test('C1: the same notification response is applied only once (background task + cold-start replay)', async () => {
  await AsyncStorage.clear();
  await handleResponse(resp);
  await handleResponse(resp);
  expect(handleAction).toHaveBeenCalledTimes(1);
});
