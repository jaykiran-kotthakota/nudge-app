// Minute dispatcher: delivers due alerts as push messages, exactly once.
const EXPIRE_MS = 2 * 3600000;
const EXPO_URL = 'https://exp.host/--/api/v2/push/send';

/**
 * Server push targets web only. Native devices already schedule locally; an extra push there would
 * show every alert twice (on-device dedupe of data-only pushes is Plan 3).
 */
export const eligible = (d) => !!d.token && d.platform === 'web';

/**
 * @param {{ store: Store, transport: Transport, now: Date }} deps
 * Store:     dueAlerts(now, limit), claim(alert) → bool, markSent(alert, status), devices(uid), pruneToken(uid, deviceId)
 * Transport: fcm(tokens, alert) / expo(tokens, alert) → [{ ok, dead }] in token order
 */
export async function sendDue({ store, transport, now, limit = 500 }) {
  const result = { sent: 0, skipped: 0, pruned: 0, expired: 0 };
  for (const a of await store.dueAlerts(now, limit)) {
    // Claim first: if we crash after sending, the alert stays 'sending' and is never sent twice.
    if (!(await store.claim(a))) {
      result.skipped++;
      continue;
    }
    if (now - a.fireAt > EXPIRE_MS) {
      await store.markSent(a, 'expired');
      result.expired++;
      continue;
    }
    const targets = (await store.devices(a.uid)).filter(eligible);
    if (!targets.length) {
      await store.markSent(a, 'no-target');
      continue;
    }
    for (const kind of ['fcm', 'expo']) {
      const group = targets.filter((d) => (d.tokenType || (d.platform === 'web' ? 'fcm' : 'expo')) === kind);
      if (!group.length) continue;
      const outcomes = await transport[kind](group.map((d) => d.token), a).catch(() => group.map(() => ({ ok: false })));
      for (const [i, o] of outcomes.entries()) {
        if (o.dead) {
          await store.pruneToken(a.uid, group[i].id);
          result.pruned++;
        }
      }
    }
    await store.markSent(a, true);
    result.sent++;
  }
  return result;
}

/** Firestore (admin) implementation of Store. */
export function adminStore(db, { Timestamp, FieldValue }) {
  return {
    async dueAlerts(now, limit) {
      const snap = await db.collectionGroup('alerts')
        .where('sent', '==', false)
        .where('fireAt', '<=', Timestamp.fromDate(now))
        .orderBy('fireAt')
        .limit(limit)
        .get();
      return snap.docs.map((d) => ({ ...d.data(), ref: d.ref, key: d.id, fireAt: d.get('fireAt').toDate() }));
    },
    claim(a) {
      return db.runTransaction(async (tx) => {
        const cur = await tx.get(a.ref);
        if (!cur.exists || cur.get('sent') !== false) return false;
        tx.update(a.ref, { sent: 'sending' });
        return true;
      });
    },
    markSent(a, status) {
      return a.ref.update({ sent: status, sentAt: FieldValue.serverTimestamp() });
    },
    async devices(uid) {
      const snap = await db.collection(`users/${uid}/devices`).get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    pruneToken(uid, deviceId) {
      return db.doc(`users/${uid}/devices/${deviceId}`).update({ token: null });
    },
  };
}

const DEAD_FCM = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']);

/** FCM (web) + Expo push (native) implementation of Transport. */
export function liveTransport(messaging, fetchImpl = fetch) {
  return {
    async fcm(tokens, a) {
      const res = await messaging.sendEachForMulticast({
        tokens,
        data: { key: a.key, title: a.title, body: a.body, reminderId: a.reminderId || '' },
        webpush: {
          headers: { Urgency: 'high' },
          notification: { title: a.title, body: a.body, tag: a.key, renotify: false, icon: '/icons/icon-192.png', requireInteraction: a.channel === 'nudge.high' },
          fcmOptions: { link: '/' },
        },
      });
      return res.responses.map((r) => ({ ok: r.success, dead: !r.success && DEAD_FCM.has(r.error?.code) }));
    },
    async expo(tokens, a) {
      const res = await fetchImpl(EXPO_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(tokens.map((to) => ({
          to, title: a.title, body: a.body, sound: 'default', priority: 'high',
          channelId: a.channel, categoryId: a.reminderId ? 'reminder' : undefined,
          data: { key: a.key, reminderId: a.reminderId },
        }))),
      });
      const { data = [] } = await res.json();
      return tokens.map((_, i) => ({ ok: data[i]?.status === 'ok', dead: data[i]?.details?.error === 'DeviceNotRegistered' }));
    },
  };
}
