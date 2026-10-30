import { diffAlerts, processReplanRequests } from '../plan';
import { eligible } from '../dispatch';

const now = new Date('2026-10-31T09:00:00Z');

test('I3: native devices are never push targets (would duplicate local alerts)', () => {
  expect(eligible({ platform: 'android', token: 'x', atRisk: true })).toBe(false);
  expect(eligible({ platform: 'web', token: 'x' })).toBe(true);
});

test('I4: a due-but-unsent alert is never removed by a replan', () => {
  const existing = [{ key: 'due', sent: false, fireAt: new Date(now.getTime() - 30000) }, { key: 'stale', sent: false, fireAt: new Date(now.getTime() + 60000) }];
  expect(diffAlerts(existing, [], now).remove).toEqual(['stale']);
});

test('I5: queued replans run once per user and only clear the request they read', async () => {
  const requests = [{ uid: 'u1', requestedAt: 5 }, { uid: 'u2', requestedAt: 7 }];
  const replanned = [];
  const cleared = [];
  await processReplanRequests({
    list: async () => requests,
    replan: async (uid) => replanned.push(uid),
    clear: async (uid, requestedAt) => cleared.push([uid, requestedAt]),
  });
  expect(replanned).toEqual(['u1', 'u2']);
  expect(cleared).toEqual([['u1', 5], ['u2', 7]]);
});
