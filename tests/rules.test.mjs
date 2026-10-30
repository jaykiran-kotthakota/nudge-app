// Firestore security rules. Run with: npm run test:rules (starts the Firestore emulator).
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'nudge-rules-test', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
after(() => env?.cleanup());
beforeEach(() => env.clearFirestore());

const reminder = (id) => ({ id, title: 'x', updatedAt: '2026-10-31T00:00:00.000Z', completions: [] });

test('owner can write and read own reminder', async () => {
  const db = env.authenticatedContext('alice').firestore();
  await assertSucceeds(setDoc(doc(db, 'users/alice/reminders/r1'), reminder('r1')));
  await assertSucceeds(getDoc(doc(db, 'users/alice/reminders/r1')));
});

test("cannot read another user's reminders", async () => {
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'users/alice/reminders/r1'), reminder('r1')));
  await assertFails(getDoc(doc(env.authenticatedContext('mallory').firestore(), 'users/alice/reminders/r1')));
});

test('unauthenticated access denied', async () => {
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users/alice/reminders/r1')));
});

test('clients cannot write alerts', async () => {
  await assertFails(setDoc(doc(env.authenticatedContext('alice').firestore(), 'users/alice/alerts/k'), { sent: false }));
});

test('reminder id must match doc id and updatedAt is required', async () => {
  const db = env.authenticatedContext('alice').firestore();
  await assertFails(setDoc(doc(db, 'users/alice/reminders/r1'), reminder('other')));
  await assertFails(setDoc(doc(db, 'users/alice/reminders/r1'), { id: 'r1', title: 'x' }));
});

test('hard deletes are refused (tombstones only)', async () => {
  const db = env.authenticatedContext('alice').firestore();
  await setDoc(doc(db, 'users/alice/reminders/r1'), reminder('r1'));
  await assertFails(deleteDoc(doc(db, 'users/alice/reminders/r1')));
});

test('owner can register a device; others cannot', async () => {
  await assertSucceeds(setDoc(doc(env.authenticatedContext('alice').firestore(), 'users/alice/devices/d1'), { platform: 'web', token: null }));
  await assertFails(setDoc(doc(env.authenticatedContext('mallory').firestore(), 'users/alice/devices/d1'), { platform: 'web', token: 't' }));
});
