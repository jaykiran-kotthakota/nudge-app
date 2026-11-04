# Nudge — Plan 3: Reliability Polish, Native Push Backup, Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close every deferred finding from Plans 1–2, add a backup push path for at-risk phones that never shows an alert twice, and ship Plans 1–3 merged to `main` with the backend deployed.

**Architecture:**
- Deferred fixes go in the pure core (`src/core`, `src/notify/engine.js`) and in the functions (`functions/dispatch.js`, `functions/entry.js`).
- **Native backup push:** pushes become *data-only* Expo pushes. The phone shows one only if its local notification for that key hasn't already been delivered, using a background notification task.

**Tech Stack:** as in Plans 1–2 (Expo SDK 58, expo-notifications, Firebase Functions v7).

**Spec:** the deferred lists in Plans 1 and 2 (`2026-10-30-nudge-core.md`, `2026-10-30-nudge-sync-push.md`), referred to below as P1-M1…M4, P1-I5 and P2-M1…M5.

## Global Constraints

- Branch `plan-3-polish`, cut from `plan-2-sync`.
- Every fix gets a test named after its ID.
- Server push stays web-only unless Task 4's on-device dedupe is in place.
- Deploying is outward-facing. Run `firebase deploy` only in Task 6, after the user confirms the project is on Blaze.

## Review Focus

1. **The phone's timezone changes while the app is in the background:** floating reminders re-plan the next time the background task runs, not only when the app opens (Task 1).
2. **"Done" tapped on an old notification after the reminder was edited:** it must not complete the new occurrence (Task 1).
3. **A data push arrives for a key that is already in the tray:** nothing is shown (Task 4).
4. **The FCM send throws for every token:** the alert is retried once, then marked `failed` and logged (Task 3).
5. **A user stores 10,000 reminders:** rules reject docs over the size limits, and top-up paginates (Task 3).

---

### Task 1: Core reliability fixes (P1-M1, P1-M2, P1-M3, P1-I5)

**Files:** `src/notify/engine.js`, `src/notify/index.js`, `src/notify/background.js`, `src/core/time.js`. Tests: `src/notify/__tests__/plan3.test.js` and `src/core/__tests__/time.test.js`

**Interfaces:**
- **Timezone change:** `resync` stores the zone it last planned with (`nudge.last_zone`). The background task triggers a full re-plan when `deviceTz()` differs.
- **Stale "Done" (P1-M2):** `handleAction('done', key)` ignores a key whose occurrence is not in the current plan for that reminder.
- **Tray cleanup (P1-M3):** after "Done", call `adapter.dismiss(reminderId)`, which calls `dismissNotificationAsync` for every presented notification whose `data.reminderId` matches.
- **Every-N-weeks anchoring (P1-I5):** weekly recurrence anchors week blocks to the start of the base date's week (Sunday).

- [ ] **Step 1: Failing tests**
  - A zone change from `Asia/Kolkata` to `Europe/London` → resync re-keys a floating 09:00 alert.
  - Done with key `rid:<old occurrence>:0` after an edit → status stays `open`.
  - Done → `adapter.dismiss` is called with `rid`.
  - "Every 2 weeks Mon+Wed" from base Wed 2026-11-04 → Wed 4, Mon 16, Wed 18 (not Mon 9).
- [ ] **Step 2:** Run the tests and expect FAIL.
- [ ] **Step 3:** Implement as described in Interfaces.
- [ ] **Step 4:** Run the tests and expect PASS.
- [ ] **Step 5:** Commit `fix(notify): tz change resync, stale done, tray cleanup, biweekly anchor`.

### Task 2: iOS refill sentinel (P1-M4)

**Files:** `src/core/budget.js`. Test: `src/core/__tests__/budget.test.js`

- [ ] **Step 1:** Write a failing test. When `alerts.length > budget`, `selectForOS` returns `budget - 1` real alerts plus one sentinel. The sentinel's key is `sentinel:<ISO>`, it fires at the same time as the last real alert, its title is `Open Nudge to keep reminders coming` and its channel is `nudge.default`.
- [ ] **Step 2:** Run it and expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run it and expect PASS.
- [ ] **Step 5:** Commit `feat(ios): refill sentinel when the 60-slot queue is full`.

### Task 3: Functions and rules hardening (P2-M1, P2-M2, P2-M3, P2-M4)

**Files:** `functions/dispatch.js`, `functions/entry.js`, `firestore.rules`, `public/firebase-messaging-sw.js`. Tests: `functions/__tests__/dispatch.test.js` and `tests/rules.test.mjs`

**Interfaces:**
- **P2-M1, failed sends:** `sendDue` marks an alert `sent: 'failed'` only after 2 transport attempts in which every token failed. It returns `failed`.
- **P2-M1, stuck alerts:** a sweep resets alerts left in `'sending'` for more than 10 minutes to `'failed'` and logs them.
- **P2-M2, rules:** reminder docs are under 20 KB and have `title is string && title.size() < 500`. Device docs may only contain the keys `platform, token, tokenType, tz, atRisk, updatedAt`. App Check enforcement is documented in DEPLOY.md, not coded.
- **P2-M3, top-up:** `topUp` paginates 500 users at a time using `startAfter`, until the function has used 50 s.
- **P2-M4, service worker:** the click handler reads `payload.fcmOptions?.link || payload.notification?.click_action || '/'`.

- [ ] **Step 1:** Write failing tests for each item above: the dispatcher's failure and sweep cases, and rules that reject a 25 KB reminder and an extra device key.
- [ ] **Step 2:** Run them and expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run them and expect PASS: `npx jest functions` and `npm run test:rules` (JDK 21).
- [ ] **Step 5:** Commit `fix(functions): retry/fail state, stuck sweep, paginated top-up, tighter rules`.

### Task 4: Native backup push with on-device dedupe

**Files:** `functions/dispatch.js` (`eligible`, expo payload), `src/notify/background.js`, `src/notify/dedupe.js`. Tests: `src/notify/__tests__/dedupe.test.js` and `functions/__tests__/dispatch.test.js`

**Interfaces:**
- `eligible(d)` is true for web devices, and for native devices with `atRisk === true` and `tokenType === 'expo'`.
- **Native payload:** data-only (`_contentAvailable: true`, no `title`/`body`), with `data: {key, title, body, reminderId}`.
- `shouldPresent(key, presentedKeys: string[], deliveredLog: string[]) → boolean` in `src/notify/dedupe.js`: false when the key was already shown or delivered.
- The background notification task calls `shouldPresent`. If it's true, it presents the alert with `scheduleNotificationAsync({ trigger: null, identifier: key })`.

- [ ] **Step 1: Failing tests**
  - `shouldPresent` is false for a key that's already presented or logged, and true otherwise.
  - The dispatcher sends a data-only payload to an at-risk Expo device.
- [ ] **Step 2:** Run the tests and expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and expect PASS. On a device: restrict Nudge's battery, set a reminder, kill the app, and confirm that exactly one alert arrives.
- [ ] **Step 5:** Commit `feat(push): native backup push with on-device dedupe`.

### Task 5: Settings sync across devices + AccountCard (P2-M5)

**Files:** `src/sync/engine.js`, `src/sync/remote.js`, `src/components/AccountCard.js`. Test: `src/sync/__tests__/settings.test.js`

- [ ] **Step 1:** Write failing tests:
  - A profile snapshot with newer `settingsUpdatedAt` replaces local settings.
  - A local change writes `settingsUpdatedAt`.
  - AccountCard shows "Welcome back" based on the returned `linked`, not on captured state.
- [ ] **Step 2:** Run them and expect FAIL.
- [ ] **Step 3:** Implement: `remote.subscribeProfile(cb)`, with last-writer-wins on `settingsUpdatedAt`.
- [ ] **Step 4:** Run them and expect PASS.
- [ ] **Step 5:** Commit `feat(sync): settings follow the account across devices`.

### Task 6: Release, merge and deploy

- [ ] **Step 1:** Merge `plan-1-core` → `plan-2-sync` → `plan-3-polish` into `main` (fast-forward). Run the full jest suite, then `npm run test:rules`.
- [ ] **Step 2:** **With the user's confirmation** that the project is on Blaze, run `npx firebase-tools deploy --only firestore,functions,hosting`. Check the dispatcher logs for one minute with no errors.
- [ ] **Step 3:** Add the Android app to Firebase with the EAS preview and production SHA-1s, so Google sign-in works on Android.
- [ ] **Step 4:** Run `eas build -p android --profile preview` and smoke-test sign-in, sync between two devices, and a web reminder arriving with the tab closed.
- [ ] **Step 5:** Tag `v1.0.0`.
