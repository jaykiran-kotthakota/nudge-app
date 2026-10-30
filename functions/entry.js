// Cloud Functions entry. Bundled by esbuild (npm run build) so it can share ../src/core with the app.
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp, FieldValue } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { logger } from 'firebase-functions';
import { planForUser, diffAlerts, processReplanRequests, HORIZON_HOURS } from './plan';
import { sendDue, adminStore, liveTransport } from './dispatch';

initializeApp();
const db = getFirestore();
const HOUR = 3600000;

/** Rewrite users/{uid}/alerts to match the current plan. */
async function replanUser(uid, now = new Date()) {
  const userRef = db.doc(`users/${uid}`);
  const [profileSnap, remindersSnap, alertsSnap] = await Promise.all([
    userRef.get(),
    userRef.collection('reminders').get(),
    userRef.collection('alerts').where('fireAt', '>=', Timestamp.fromDate(new Date(now.getTime() - 6 * HOUR))).get(),
  ]);
  const wanted = planForUser(remindersSnap.docs.map((d) => d.data()), profileSnap.data(), now);
  const existing = alertsSnap.docs.map((d) => ({ key: d.id, sent: d.get('sent'), fireAt: d.get('fireAt')?.toDate() }));
  const { create, remove } = diffAlerts(existing, wanted, now);

  const writes = [
    ...create.map((a) => (b) => b.set(userRef.collection('alerts').doc(a.key), { ...a, uid, fireAt: Timestamp.fromDate(a.fireAt) })),
    ...remove.map((key) => (b) => b.delete(userRef.collection('alerts').doc(key))),
  ];
  for (let i = 0; i < writes.length; i += 450) {
    const batch = db.batch();
    writes.slice(i, i + 450).forEach((w) => w(batch));
    await batch.commit();
  }
  await userRef.set({ plannedUntil: Timestamp.fromDate(new Date(now.getTime() + HORIZON_HOURS * HOUR)) }, { merge: true });
  logger.info('replanned', { uid, created: create.length, removed: remove.length });
}

// Bulk syncs write many reminders at once; flag the user and replan once on the next dispatcher tick.
export const onReminderWritten = onDocumentWritten('users/{uid}/reminders/{id}', (event) =>
  db.doc(`users/${event.params.uid}`).set({ replanRequestedAt: Timestamp.now() }, { merge: true }));

const replanQueue = {
  async list() {
    const snap = await db.collection('users').where('replanRequestedAt', '!=', null).limit(200).get();
    return snap.docs.map((d) => ({ uid: d.id, requestedAt: d.get('replanRequestedAt') }));
  },
  replan: (uid) => replanUser(uid),
  clear: (uid, requestedAt) => db.runTransaction(async (tx) => {
    const ref = db.doc(`users/${uid}`);
    const cur = await tx.get(ref);
    if (cur.get('replanRequestedAt')?.isEqual(requestedAt)) tx.update(ref, { replanRequestedAt: null });
  }),
};

export const onProfileWritten = onDocumentWritten('users/{uid}', (event) => {
  const before = event.data?.before?.data() || {};
  const after = event.data?.after?.data();
  if (!after) return null;
  const changed = before.tz !== after.tz || JSON.stringify(before.settings) !== JSON.stringify(after.settings);
  return changed ? replanUser(event.params.uid) : null;
});

// Recurring reminders need alerts beyond the 48h window planned at write time.
export const topUp = onSchedule('every 60 minutes', async () => {
  const soon = Timestamp.fromDate(new Date(Date.now() + 24 * HOUR));
  const due = await db.collection('users').where('plannedUntil', '<', soon).limit(500).get();
  for (const u of due.docs) await replanUser(u.id).catch((e) => logger.error('topUp', u.id, e));
});

export const dispatch = onSchedule('every 1 minutes', async () => {
  await processReplanRequests(replanQueue).catch((e) => logger.error('replan queue', e));
  const result = await sendDue({ store: adminStore(db, { Timestamp, FieldValue }), transport: liveTransport(getMessaging()), now: new Date() });
  if (result.sent || result.pruned) logger.info('dispatch', result);
});
