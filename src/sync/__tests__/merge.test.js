import { mergeReminder, mergeAll } from '../merge';

const r = (o) => ({ id: 'a', title: 't', completions: [], updatedAt: '2026-10-30T10:00:00.000Z', ...o });

test('remote newer wins fields, completions unioned', () => {
  const m = mergeReminder(r({ title: 'local', completions: ['2026-10-29T01:00:00.000Z'] }), r({ title: 'remote', updatedAt: '2026-10-30T11:00:00.000Z', completions: ['2026-10-30T01:00:00.000Z'] }));
  expect(m.title).toBe('remote');
  expect(m.completions).toEqual(['2026-10-29T01:00:00.000Z', '2026-10-30T01:00:00.000Z']);
});

test('local newer wins and is pushed', () => {
  const { merged, toPush } = mergeAll({ a: r({ title: 'local', updatedAt: '2026-10-30T12:00:00.000Z' }) }, { a: r({ title: 'remote' }) });
  expect(merged.a.title).toBe('local');
  expect(toPush.map((x) => x.id)).toEqual(['a']);
});

test('equal updatedAt: remote wins deterministically, nothing pushed', () => {
  const { merged, toPush } = mergeAll({ a: r({ title: 'local' }) }, { a: r({ title: 'remote' }) });
  expect(merged.a.title).toBe('remote');
  expect(toPush).toEqual([]);
});

test('union of completions differing pushes the merged doc even when remote is newer', () => {
  const { toPush } = mergeAll({ a: r({ completions: ['2026-10-29T01:00:00.000Z'] }) }, { a: r({ updatedAt: '2026-10-30T11:00:00.000Z' }) });
  expect(toPush).toHaveLength(1);
});

test('tombstone newer than edit → deleted; edit newer than tombstone → resurrected', () => {
  expect(mergeReminder(r({ title: 'edited' }), r({ deleted: true, updatedAt: '2026-10-30T11:00:00.000Z' })).deleted).toBe(true);
  expect(mergeReminder(r({ title: 'edited', updatedAt: '2026-10-30T12:00:00.000Z' }), r({ deleted: true, updatedAt: '2026-10-30T11:00:00.000Z' })).deleted).toBeFalsy();
});

test('tombstone at the same instant as an edit wins', () => {
  expect(mergeReminder(r({ title: 'edited' }), r({ deleted: true })).deleted).toBe(true);
});

test('only local → pushed; only remote → adopted', () => {
  const { merged, toPush } = mergeAll({ a: r({}) }, { b: r({ id: 'b' }) });
  expect(Object.keys(merged).sort()).toEqual(['a', 'b']);
  expect(toPush.map((x) => x.id)).toEqual(['a']);
});

test('same content with different key order is not re-pushed (Firestore reorders fields)', () => {
  const local = r({ title: 'x', priority: 'high' });
  const remote = { priority: 'high', updatedAt: local.updatedAt, completions: [], title: 'x', id: 'a' };
  expect(mergeAll({ a: local }, { a: remote }).toPush).toEqual([]);
});
