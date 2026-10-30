# Nudge — Sync & Server Push (Plan 2 of 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reminders sync across a user's phones and browsers, and a server-side push path delivers web reminders with the tab closed (and backs up Android/iOS devices whose local delivery is at risk).

**Architecture:**
- **Sign-in:** Firebase anonymous auth gives every install a uid with no login screen. A Google account can be linked to that same uid later, the way FinTrack does.
- **Sync:** Firestore stores each reminder under `users/{uid}/reminders/{id}`. A pure `mergeReminder` (last writer wins per document, completions unioned) reconciles local and remote copies. The local AsyncStorage repo stays the source of truth for the UI.
- **Server push:**
  - A Cloud Function trigger re-plans a reminder's alerts whenever it is written, into `users/{uid}/alerts/{key}`. It reuses Plan 1's pure `src/core` planner.
  - A function scheduled every minute sends due alerts through FCM to the user's *push-eligible* devices.
  - An hourly function tops up recurring reminders.

**Tech Stack:**
- Client: `firebase` JS SDK v11 (as in FinTrack) and `expo-notifications` `getDevicePushTokenAsync` (native FCM/APNs tokens).
- Server: Cloud Functions for Firebase v2 (Node 22, ESM) with `firebase-admin`.
- Web: Firebase Messaging plus a service worker in `public/`.
- Testing: jest with `@firebase/rules-unit-testing` and the Firestore emulator.

**Spec:** the decisions below plus Plan 1's spec (`2026-10-30-nudge-core.md`). The user decided:
- **Firebase project:** a new `nudge` project on the Blaze plan. The user creates it and supplies the web config.
- **Login:** no Google login in this plan, but nothing may block linking it later.

## Global Constraints

- **Config:** read Firebase config from `EXPO_PUBLIC_FIREBASE_*` env vars (`.env`, git-ignored, with a `.env.example` committed). If the config is missing, the app runs exactly as Plan 1 does: local-only, no errors.
- **Login:** auth starts with `signInAnonymously`. Google sign-in is optional (Task 9) and *links* to the anonymous uid, so it never needs a data migration.
- **Server-only alerts:** clients never write to `users/{uid}/alerts/**`; only the server does.
- **Push eligibility:** a device receives server push only if:
  - its `platform` is `web`, or
  - it is a native device whose last capability check reported `atRisk: true`.

  On-device local notifications stay the primary path, so healthy phones never get duplicate alerts.
- **Display key:** push payloads carry the alert `key`. Web uses it as the Notification `tag`, so a timer alert and a push alert for the same key collapse into one.
- **Planning horizon:** the server plans 48 hours ahead, in the user's timezone `users/{uid}.tz`, using `users/{uid}.settings`.
- **Dispatch cadence:** the dispatcher runs every 1 minute and sends at most 500 alerts per run.
- **Bad tokens:** a token that FCM reports as `messaging/registration-token-not-registered` is deleted from its device doc.

## Review Focus

1. **Offline edits on two devices** to the same reminder: the later `updatedAt` wins, and completions from both survive. Tested in Task 2.
2. **Deleting on one device while editing on another:** the deletion is a tombstone (`deleted: true`), and a tombstone beats any edit made before the deletion time. Tested in Task 2.
3. **Dispatcher crashes after sending but before marking `sent`:** the next run must not send the alert again. Mark `sent: 'sending'` first inside a transaction. Tested in Task 6.
4. **The user's timezone changes:** the device updates `users/{uid}.tz`, the server re-plans, and floating reminders follow. Tested in Task 5.
5. **No Firebase config, or offline at launch:** the app works locally and sync starts silently later. Tested in Task 1.

---

## File Structure

```
src/sync/config.js        env → firebase config | null
src/sync/firebase.js      app/auth/db init, ensureUser()
src/sync/merge.js         pure mergeReminder / mergeAll
src/sync/engine.js        startSync({repo, remote}) push+pull loop
src/sync/remote.js        Firestore implementation of the Remote interface
src/sync/devices.js       registerDevice(): token, platform, tz, atRisk
src/data/repo.js          + dirty tracking, tombstones, applyRemote()
public/manifest.json, public/firebase-messaging-sw.js, public/icons/*
functions/package.json, functions/index.js
functions/plan.js         planForReminder → alert docs; diffAlerts
functions/dispatch.js     sendDue(db, messaging, now)
functions/__tests__/*
firestore.rules, firestore.indexes.json, firebase.json, .firebaserc
tests/rules.test.js       (emulator)
```

### Task 1: Firebase bootstrap (anonymous, optional)

**Files:**
- Create: `src/sync/config.js`, `src/sync/firebase.js`, `.env.example`
- Modify: `.gitignore` (add `.env`)
- Test: `src/sync/__tests__/config.test.js`

**Interfaces:**
- Produces:
  - `firebaseConfig(env = process.env): object | null`. Returns null unless `EXPO_PUBLIC_FIREBASE_API_KEY`, `..._PROJECT_ID`, `..._APP_ID` and `..._MESSAGING_SENDER_ID` are all set.
  - `ensureUser(): Promise<{ uid: string } | null>`. Signs in anonymously once and reuses the persisted session (AsyncStorage persistence on native, browserLocal on web). Returns null when there is no config or the network is offline; it never throws.

- [ ] **Step 1:** Write failing tests:
  - Missing keys → `null`.
  - All keys present → an object with `apiKey`, `projectId`, `appId`, `messagingSenderId`, `authDomain` (defaults to `${projectId}.firebaseapp.com`) and `storageBucket`.
- [ ] **Step 2:** Run `npx jest src/sync`. Expected: FAIL.
- [ ] **Step 3:** Implement. `firebase.js` mirrors FinTrack's `src/services/firebase.js` init (`initializeAuth` with `getReactNativePersistence(AsyncStorage)` on native). It does not import GoogleAuthProvider yet.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then run `npx expo export --platform web` with no `.env` and expect exit 0.
- [ ] **Step 5:** Commit `feat(sync): optional firebase bootstrap with anonymous auth`.

### Task 2: Merge rules

**Files:**
- Create: `src/sync/merge.js`
- Test: `src/sync/__tests__/merge.test.js`

**Interfaces:**
- Produces:
  - `mergeReminder(local: Reminder|undefined, remote: Reminder|undefined): Reminder`. The newer `updatedAt` wins for every field except `completions`, which is the sorted union of both sides. A tombstone `{deleted: true, updatedAt}` wins whenever its `updatedAt` is ≥ the other side's.
  - `mergeAll(localMap, remoteMap): { merged: Record<id, Reminder>, toPush: Reminder[] }`. `toPush` holds the docs where local is newer than remote, or remote is missing.

- [ ] **Step 1: Failing tests**
  - Remote newer → remote fields, completions unioned.
  - Local newer → local fields, listed in `toPush`.
  - Equal `updatedAt` → deterministic result (the remote copy wins) and nothing to push.
  - Tombstone newer than an edit → deleted.
  - Edit newer than a tombstone → resurrected.
  - Only local → pushed. Only remote → adopted.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(sync): reminder merge rules`.

### Task 3: Sync engine and repo integration

**Files:**
- Create: `src/sync/engine.js`, `src/sync/remote.js`
- Modify:
  - `src/data/repo.js`: `remove` writes a tombstone and `all()` hides tombstones. Add `raw()` and `applyRemote(map)`.
  - `src/data/RemindersContext.js`: call `startSync` after the first refresh.
- Test: `src/sync/__tests__/engine.test.js` (in-memory fake Remote)

**Interfaces:**
- Consumes: `mergeAll` and `ensureUser`.
- Produces:
  - `Remote { pull(): Promise<Record<id, Reminder>>; push(rs: Reminder[]): Promise<void>; subscribe(cb: (map) => void): () => void; setProfile({ tz, settings }): Promise<void> }`
  - `startSync({ repo, remote, onChange }): Promise<() => void>`. It pulls, merges and pushes on start; applies remote snapshots as they arrive; pushes after every local write (debounced 1 s); and calls `onChange` so the UI refreshes and the notification resync runs.

- [ ] **Step 1: Failing tests**
  - Two repos sharing one fake remote converge after an edit on each side.
  - A delete on A removes the reminder from B's `all()`.
  - Push failure while offline → retried on the next write and nothing is lost.
  - `setProfile` is called with `deviceTz()` and the settings.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement. `remote.js` uses Firestore `onSnapshot` on `users/{uid}/reminders` and a `writeBatch` for pushes (in chunks of 400).
- [ ] **Step 4:** Run `npx jest`. Expected: all PASS.
- [ ] **Step 5:** Commit `feat(sync): two-way sync engine`.

### Task 4: Device registration

**Files:**
- Create: `src/sync/devices.js`
- Modify: `src/data/RemindersContext.js` (register on start, and again whenever `caps` changes)
- Test: `src/sync/__tests__/devices.test.js`

**Interfaces:**
- Produces:
  - `deviceId(): Promise<string>`. A UUID stored once in AsyncStorage.
  - `registerDevice({ remote, caps }): Promise<void>`. Writes `users/{uid}/devices/{deviceId}` = `{ platform, token, tz, atRisk, updatedAt }`.
  - Token source: native uses `getDevicePushTokenAsync()`; web uses Firebase Messaging `getToken({ vapidKey: EXPO_PUBLIC_FIREBASE_VAPID_KEY, serviceWorkerRegistration })`.
  - If permission is missing, the token is null.

- [ ] **Step 1:** Write failing tests:
  - `atRisk` is true when any cap is false.
  - The same `deviceId` comes back across calls.
  - A null token is still written (the device stays visible but isn't push-eligible).
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(sync): device + push token registration`.

### Task 5: Functions: planning trigger and hourly top-up

**Files:**
- Create:
  - `functions/package.json`: `type: module`, Node 22, `firebase-functions` v6, `firebase-admin` v13, `date-fns-tz`, `uuid`, `jest`.
  - `functions/plan.js` and `functions/index.js`.
- Modify: `firebase.json` adds a functions `predeploy` step that copies `src/core/*.js` to `functions/core/`, so client and server share one planner.
- Test: `functions/__tests__/plan.test.js`

**Interfaces:**
- Consumes: `planAlerts`, `NAG_LADDER` (Plan 1).
- Produces:
  - `planForUser(reminders, { tz, settings }, now): AlertDoc[]`, where `AlertDoc = { key, reminderId, fireAt: Date, title, body, channel, step, sent: false }`. Horizon 48 hours.
  - `diffAlerts(existing: {key, sent}[], wanted: AlertDoc[]): { create: AlertDoc[], remove: string[] }`. Alerts already sent are never removed or re-created.
  - Triggers:
    - `onReminderWritten` (`users/{uid}/reminders/{id}`) re-plans that user.
    - `onProfileWritten` (`users/{uid}`, when `tz` or `settings` change) re-plans that user.
    - `topUp` runs every 60 minutes and re-plans users whose `plannedUntil < now + 24h`.

- [ ] **Step 1: Failing tests**
  - Editing the time → old unsent keys are removed and new ones created.
  - Sent keys are kept.
  - Changing tz from `Asia/Kolkata` to `Europe/London` moves a floating 09:00 alert to 09:00 London time.
  - Low-priority reminders → only the digest alert.
  - Tombstoned reminders → no alerts.
- [ ] **Step 2:** Run `cd functions && npx jest`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(functions): server-side alert planning`.

### Task 6: Functions: the minute dispatcher

**Files:**
- Create: `functions/dispatch.js`. Modify: `functions/index.js` to add a `dispatch` function scheduled `every 1 minutes`.
- Test: `functions/__tests__/dispatch.test.js` (fake db and messaging)

**Interfaces:**
- Produces: `sendDue({ db, messaging, now, limit = 500 }): Promise<{ sent: number, skipped: number, pruned: number }>`.
  - Query: collectionGroup `alerts` with `fireAt <= now` and `sent == false`, ordered by `fireAt`.
  - Each alert is claimed in a transaction by setting `sent: 'sending'`.
  - Recipients: the user's push-eligible devices with a token.
  - Message: `sendEachForMulticast` with a data payload `{ key, title, body, reminderId }`, `webpush.notification` (with `tag: key` and an action link to `/`) and `android.priority: 'high'`.
  - Afterwards the alert is marked `sent: true, sentAt`. Dead tokens are pruned. Alerts more than 2 hours old are marked `sent: 'expired'` without sending.

- [ ] **Step 1: Failing tests**
  - A due alert goes to the web device only, not to a healthy native device.
  - A native device with `atRisk: true` receives it.
  - An alert already `'sending'` (crash recovery) is not resent.
  - A dead token is removed from its device doc.
  - A 3-hour-old alert is marked expired.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(functions): minute dispatcher with idempotent send`.

### Task 7: Web PWA and closed-tab push

**Files:**
- Create: `public/manifest.json`, `public/firebase-messaging-sw.js`, `public/icons/icon-192.png` and `public/icons/icon-512.png` (generated from `assets/icon.png`), and `src/components/InstallHint.js`.
- Modify:
  - `app.json`: set `web.output: 'single'`, add the manifest link, and make sure `public/` is copied.
  - `src/screens/ReliabilityScreen.js`: add a web "Install to Home Screen" check for iOS Safari, since iOS web push requires a home-screen install.
- Test: `src/components/__tests__/InstallHint.test.js`

**Interfaces:**
- Produces:
  - The service worker shows `notification.title` and `body` with `tag = data.key`, and clicking a notification focuses or opens `/`.
  - `shouldShowInstallHint(ua: string, standalone: boolean): boolean` is true for iPhone/iPad Safari when the app isn't installed.

- [ ] **Step 1:** Write failing tests:
  - iOS Safari user agent and not standalone → true.
  - Already standalone → false.
  - Android Chrome → false.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS. Then run `npx expo export --platform web` and check that `dist/firebase-messaging-sw.js` and `dist/manifest.json` exist.
- [ ] **Step 5:** Commit `feat(web): installable PWA with closed-tab push`.

### Task 8: Security rules, emulator test, deploy runbook

**Files:**
- Create: `firestore.rules`, `firestore.indexes.json` (a collectionGroup `alerts` index on `sent` and `fireAt`), `firebase.json`, `.firebaserc` (project alias `default: <user's project id>`), `tests/rules.test.js` and `docs/DEPLOY.md`.

**Interfaces:**
- Produces: these rules:
  - `users/{uid}/{doc=**}` can be read and written only when `request.auth.uid == uid`,
  - except `alerts/**`, which clients may only read.
  - Reminder writes must have `updatedAt is string` and an `id` equal to the doc id.

- [ ] **Step 1:** Write failing rules tests, run with `firebase emulators:exec --only firestore "npx jest tests/rules.test.js"`:
  - A user can't read another user's reminders.
  - A user can't write to `alerts`.
  - A user can write their own reminder.
  - Unauthenticated → denied.
- [ ] **Step 2:** Run them. Expected: FAIL (no rules file yet).
- [ ] **Step 3:** Write the rules, the indexes and DEPLOY.md. DEPLOY.md covers:
  - creating the project (Blaze plan)
  - enabling Anonymous auth
  - creating the web app and copying its config to `.env`
  - generating the Web Push VAPID key
  - adding the Android app with `google-services.json` and iOS with an APNs key
  - `firebase deploy --only firestore,functions`
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit `chore(firebase): rules, indexes, deploy runbook`.

### Task 9: Optional Google sign-in (upgrade anonymous → Google, same uid)

User decision (2026-10-30): add Google in this plan. Sign-in stays **optional**: the app still opens with no login, and Settings gets a "Sign in with Google to back up & sync" card.

**Files:**
- Create: `src/sync/google.js`, `src/components/GoogleSignInButton.js` and `src/components/GoogleSignInButton.web.js` (ported from FinTrack).
- Modify: `src/screens/SettingsScreen.js` (account card) and `app.json` (the `@react-native-google-signin/google-signin` config plugin, `ios.googleServicesFile`, `android.googleServicesFile`).
- Test: `src/sync/__tests__/google.test.js` (mocked firebase/auth)

**Interfaces:**
- Produces:
  - `signInWithGoogle(): Promise<{ uid, email, linked: boolean }>`.
    - It first tries `linkWithCredential(currentAnonUser, GoogleAuthProvider.credential(idToken))`, so the uid and all reminders are kept.
    - If it gets `auth/credential-already-in-use` (the Google account was already used on another device), it signs in to that account instead with `signInWithCredential`. It then merges this device's local reminders into that account by pushing them through `mergeAll`. The result is `linked: false`.
    - On web it uses `signInWithPopup` / `linkWithPopup`. On native it gets the idToken from `@react-native-google-signin/google-signin` using the Web client ID (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`).
  - `signOutGoogle(): Promise<void>`. Signs out, then signs in anonymously again, and keeps the local data on the device.

- [ ] **Step 1:** Write failing tests:
  - Anonymous user + link succeeds → same uid, `linked: true`.
  - `credential-already-in-use` → switches to the existing uid, and local reminders are pushed to it (the fake remote receives them).
  - Sign-out → a new anonymous user and the local repo is untouched.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests. Expected: PASS. Manual check on web: sign in with a popup, then confirm that Settings shows the email and that the reminders are still there.
- [ ] **Step 5:** Commit `feat(auth): optional Google sign-in linked to anonymous account`.

**Deployment itself is out of scope for this plan's execution:** it is an outward-facing action, and it happens with the user once the project exists.
