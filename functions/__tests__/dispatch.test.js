import { sendDue, eligible } from '../dispatch';

const now = new Date('2026-10-31T09:00:00Z');
const alert = (o = {}) => ({ uid: 'u1', key: 'r1:2026-10-31T09:00:00.000Z:0', reminderId: 'r1', title: 'Call mom', body: 'Due now', fireAt: now, sent: false, ...o });

function fakeStore({ alerts, devices }) {
  const state = { alerts: alerts.map((a) => ({ ...a })), devices: { ...devices }, pruned: [] };
  return {
    state,
    async dueAlerts() { return state.alerts.filter((a) => a.sent === false && a.fireAt <= now); },
    async claim(a) {
      const cur = state.alerts.find((x) => x.key === a.key);
      if (cur.sent !== false) return false;
      cur.sent = 'sending';
      return true;
    },
    async markSent(a, status) { state.alerts.find((x) => x.key === a.key).sent = status; },
    async devices(uid) { return state.devices[uid] || []; },
    async pruneToken(uid, id) { state.pruned.push(`${uid}/${id}`); },
  };
}

function fakeTransport(dead = []) {
  const sent = [];
  const send = (kind) => async (tokens, a) => {
    sent.push(...tokens.map((t) => ({ kind, t, key: a.key })));
    return tokens.map((t) => ({ ok: !dead.includes(t), dead: dead.includes(t) }));
  };
  return { sent, fcm: send('fcm'), expo: send('expo') };
}

const web = { id: 'w', platform: 'web', token: 'fcm-web', tokenType: 'fcm', atRisk: false };
const phone = { id: 'p', platform: 'android', token: 'ExponentPushToken[ok]', tokenType: 'expo', atRisk: false };

test('eligibility: web always, native only when at risk, never without a token', () => {
  expect(eligible(web)).toBe(true);
  expect(eligible(phone)).toBe(false);
  expect(eligible({ ...phone, atRisk: true })).toBe(true);
  expect(eligible({ ...web, token: null })).toBe(false);
});

test('due alert goes to the web device only, then is marked sent', async () => {
  const store = fakeStore({ alerts: [alert()], devices: { u1: [web, phone] } });
  const transport = fakeTransport();
  expect(await sendDue({ store, transport, now })).toMatchObject({ sent: 1 });
  expect(transport.sent).toEqual([{ kind: 'fcm', t: 'fcm-web', key: alert().key }]);
  expect(store.state.alerts[0].sent).toBe(true);
});

test('at-risk phone gets an Expo push', async () => {
  const transport = fakeTransport();
  await sendDue({ store: fakeStore({ alerts: [alert()], devices: { u1: [{ ...phone, atRisk: true }] } }), transport, now });
  expect(transport.sent.map((s) => s.kind)).toEqual(['expo']);
});

test('an alert already being sent (crash recovery) is not resent', async () => {
  const store = fakeStore({ alerts: [alert()], devices: { u1: [web] } });
  store.claim = async () => false;
  const transport = fakeTransport();
  expect(await sendDue({ store, transport, now })).toMatchObject({ sent: 0, skipped: 1 });
  expect(transport.sent).toEqual([]);
});

test('dead tokens are pruned', async () => {
  const store = fakeStore({ alerts: [alert()], devices: { u1: [web] } });
  expect(await sendDue({ store, transport: fakeTransport(['fcm-web']), now })).toMatchObject({ pruned: 1 });
  expect(store.state.pruned).toEqual(['u1/w']);
});

test('alerts more than 2h old expire without sending', async () => {
  const store = fakeStore({ alerts: [alert({ fireAt: new Date(now.getTime() - 3 * 3600000) })], devices: { u1: [web] } });
  const transport = fakeTransport();
  await sendDue({ store, transport, now });
  expect(transport.sent).toEqual([]);
  expect(store.state.alerts[0].sent).toBe('expired');
});

test('no eligible devices: alert is closed out, nothing sent', async () => {
  const store = fakeStore({ alerts: [alert()], devices: { u1: [phone] } });
  await sendDue({ store, transport: fakeTransport(), now });
  expect(store.state.alerts[0].sent).toBe('no-target');
});
