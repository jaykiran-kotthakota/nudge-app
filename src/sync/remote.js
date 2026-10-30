import { collection, doc, getDocs, onSnapshot, setDoc, writeBatch } from 'firebase/firestore';

const BATCH = 400; // Firestore allows 500 writes per batch

const toMap = (snap) => Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));

/** Firestore-backed Remote for one user: users/{uid}/reminders/{id} plus the users/{uid} profile. */
export function firestoreRemote(db, uid) {
  const reminders = collection(db, 'users', uid, 'reminders');
  return {
    async pull() {
      return toMap(await getDocs(reminders));
    },
    async push(docs) {
      for (let i = 0; i < docs.length; i += BATCH) {
        const batch = writeBatch(db);
        docs.slice(i, i + BATCH).forEach((r) => batch.set(doc(reminders, r.id), r));
        await batch.commit();
      }
    },
    subscribe(cb) {
      return onSnapshot(reminders, (snap) => {
        // Skip echoes of our own pending writes; the server-confirmed snapshot follows.
        if (!snap.metadata.hasPendingWrites) cb(toMap(snap));
      }, (e) => console.warn('sync snapshot', e?.code || e));
    },
    setProfile({ tz, settings }) {
      return setDoc(doc(db, 'users', uid), { tz, settings, updatedAt: new Date().toISOString() }, { merge: true });
    },
    deviceRef(deviceId) {
      return doc(db, 'users', uid, 'devices', deviceId);
    },
  };
}
