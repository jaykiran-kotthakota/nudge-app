jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(() => Promise.reject(new Error('boom'))),
  getExactAlarmPermissionsAsync: jest.fn(() => Promise.reject(new Error('boom'))),
  IosAuthorizationStatus: { PROVISIONAL: 3 },
}));
import { adapter } from '../adapter.native';

test('I1: capability fails closed when a permission check throws', async () => {
  const caps = await adapter.capability();
  expect(caps.notifications).toBe(false);
});
