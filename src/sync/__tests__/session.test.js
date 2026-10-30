const mockEnsureUser = jest.fn(async () => {
  await new Promise((r) => setTimeout(r, 10));
  return { uid: `anon-${mockEnsureUser.mock.calls.length}` };
});
jest.mock('../firebase', () => ({ ensureUser: (...a) => mockEnsureUser(...a), getServices: () => ({ db: {} }) }));
jest.mock('../remote', () => ({ firestoreRemote: () => ({}) }));
jest.mock('../engine', () => ({ startSync: async () => ({ stop() {}, flush: async () => {} }) }));
import { startCloudSync } from '../index';

test('concurrent starts share one sign-in (no orphan anonymous accounts)', async () => {
  const [a, b] = await Promise.all([startCloudSync({ repo: {}, onChange() {} }), startCloudSync({ repo: {}, onChange() {} })]);
  expect(mockEnsureUser).toHaveBeenCalledTimes(1);
  expect(a.uid).toBe(b.uid);
});
