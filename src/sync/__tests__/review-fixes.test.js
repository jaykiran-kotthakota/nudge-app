import { startSync } from '../engine';
import { mergeReminder } from '../merge';
import { createRepo } from '../../data/repo';
import { makeReminder } from '../../core/model';
import { downgradeToAnonymous } from '../google';

function memoryStorage() {
  const m = new Map();
  return { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); } };
}

test('I1: a local edit landing during a remote merge is not lost', async () => {
  const repo = createRepo(memoryStorage());
  let emit;
  const pushed = [];
  const remote = {
    pull: async () => ({}), push: async (rs) => pushed.push(...rs),
    subscribe: (cb) => { emit = cb; return () => {}; }, setProfile: async () => {},
  };
  const sync = await startSync({ repo, remote, debounceMs: 0 });
  const r = makeReminder({ title: 'mine' });
  emit({});                 // snapshot arrives…
  await repo.upsert(r);     // …while the user saves
  await sync.flush();
  expect((await repo.all()).map((x) => x.title)).toEqual(['mine']);
  expect(pushed.map((x) => x.title)).toContain('mine');
  sync.stop();
});

test('I2: undoing a synced completion survives the merge', () => {
  const done = '2026-10-31T09:00:00.000Z';
  const remote = { id: 'a', completions: [done], updatedAt: '2026-10-31T09:00:01.000Z' };
  const local = { id: 'a', completions: [], uncompleted: [done], updatedAt: '2026-10-31T09:00:05.000Z' };
  expect(mergeReminder(local, remote).completions).toEqual([]);
  expect(mergeReminder(remote, local).completions).toEqual([]);
});

test('I6: signing out clears local reminders before starting the new anonymous account', async () => {
  const order = [];
  const api = { signOut: async () => order.push('signOut'), signInAnonymously: async () => { order.push('anon'); return { user: { uid: 'anon-2' } }; } };
  await downgradeToAnonymous({ auth: {}, api, clearLocal: async () => order.push('clear'), restartSync: async () => order.push('restart') });
  expect(order).toEqual(['signOut', 'clear', 'anon', 'restart']);
});
