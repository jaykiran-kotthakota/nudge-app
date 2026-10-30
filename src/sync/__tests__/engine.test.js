import { startSync } from '../engine';
import { createRepo } from '../../data/repo';
import { makeReminder } from '../../core/model';

function memoryStorage() {
  const m = new Map();
  return { getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => { m.set(k, v); } };
}

function fakeRemote() {
  const store = {};
  const subs = new Set();
  const remote = {
    store,
    offline: false,
    profile: null,
    async pull() { if (remote.offline) throw new Error('offline'); return JSON.parse(JSON.stringify(store)); },
    async push(rs) {
      if (remote.offline) throw new Error('offline');
      rs.forEach((r) => { store[r.id] = JSON.parse(JSON.stringify(r)); });
      subs.forEach((cb) => cb(JSON.parse(JSON.stringify(store))));
    },
    subscribe(cb) { subs.add(cb); return () => subs.delete(cb); },
    async setProfile(p) { remote.profile = p; },
  };
  return remote;
}

const device = async (remote) => {
  const repo = createRepo(memoryStorage());
  const sync = await startSync({ repo, remote, onChange: () => {}, debounceMs: 0 });
  return { repo, sync };
};

test('two devices converge after edits on each side', async () => {
  const remote = fakeRemote();
  const A = await device(remote);
  const B = await device(remote);
  await A.repo.upsert(makeReminder({ title: 'from A' }));
  await A.sync.flush();
  await B.repo.upsert(makeReminder({ title: 'from B' }));
  await B.sync.flush();
  await A.sync.flush();
  const titles = async (d) => (await d.repo.all()).map((r) => r.title).sort();
  expect(await titles(A)).toEqual(['from A', 'from B']);
  expect(await titles(B)).toEqual(['from A', 'from B']);
});

test('delete on A disappears from B', async () => {
  const remote = fakeRemote();
  const A = await device(remote);
  const B = await device(remote);
  const r = makeReminder({ title: 'x' });
  await A.repo.upsert(r);
  await A.sync.flush();
  expect(await B.repo.all()).toHaveLength(1);
  await A.repo.remove(r.id);
  await A.sync.flush();
  expect(await B.repo.all()).toHaveLength(0);
});

test('offline push is retried on the next write', async () => {
  const remote = fakeRemote();
  const A = await device(remote);
  remote.offline = true;
  await A.repo.upsert(makeReminder({ title: 'offline' }));
  await A.sync.flush();
  expect(Object.keys(remote.store)).toHaveLength(0);
  remote.offline = false;
  await A.repo.upsert(makeReminder({ title: 'online' }));
  await A.sync.flush();
  expect(Object.values(remote.store).map((r) => r.title).sort()).toEqual(['offline', 'online']);
});

test('profile carries tz and settings', async () => {
  const remote = fakeRemote();
  await device(remote);
  expect(remote.profile).toEqual(expect.objectContaining({ tz: expect.any(String), settings: expect.objectContaining({ digestTime: '08:30' }) }));
});

test('starting offline still works locally', async () => {
  const remote = fakeRemote();
  remote.offline = true;
  const A = await device(remote);
  await A.repo.upsert(makeReminder({ title: 'local' }));
  expect(await A.repo.all()).toHaveLength(1);
  await A.sync.flush();
  A.sync.stop();
});
