import { profileSummary } from '../profile';

const reminders = [
  { id: 'a', recurrence: null, status: 'open', createdAt: '2026-10-10T00:00:00Z' },
  { id: 'b', recurrence: { freq: 'daily', interval: 1 }, status: 'open', createdAt: '2026-10-05T00:00:00Z' },
  { id: 'c', recurrence: null, status: 'done', createdAt: '2026-10-20T00:00:00Z' },
];

test('signed out: local, "You", earliest reminder as member-since', () => {
  expect(profileSummary({ user: null, displayName: '', reminders })).toEqual({
    name: 'You', email: null, photo: null, method: 'local', initials: 'Y',
    memberSince: '2026-10-05T00:00:00Z', counts: { reminders: 2, habits: 1 },
  });
});

test('Google user: custom name wins, else Google name; initials from two words', () => {
  const user = { isAnonymous: false, email: 'jay@example.com', displayName: 'Jay Kiran', photoURL: 'p', metadata: { creationTime: 'Mon, 02 Nov 2026 10:00:00 GMT' } };
  expect(profileSummary({ user, displayName: '', reminders })).toMatchObject({ name: 'Jay Kiran', initials: 'JK', method: 'google', email: 'jay@example.com', photo: 'p', memberSince: '2026-11-02T10:00:00.000Z' });
  expect(profileSummary({ user, displayName: '  Jaykiran ', reminders }).name).toBe('Jaykiran');
});

test('anonymous Firebase user counts as local', () => {
  expect(profileSummary({ user: { isAnonymous: true }, displayName: '', reminders: [] })).toMatchObject({ method: 'local', counts: { reminders: 0, habits: 0 }, memberSince: null });
});
