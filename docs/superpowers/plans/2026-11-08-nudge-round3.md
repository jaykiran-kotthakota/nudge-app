# Nudge Round 3: Profile, Working Google Sign-In, In-App Dialogs, Update Fix

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Google sign-in works on the Android build, Settings has a Profile, every confirmation is an in-app dialog, and "Check for updates" no longer shows errors.

**Architecture:** The sign-in code already exists (`src/sync/google.js`, `googleAuth.js`, `AccountCard.js`). What's missing is the native config for Android: an Android Firebase app with SHA-1 fingerprints, `google-services.json` and the google-signin plugin. The Dialog and Profile pieces follow suite spec sections 8–9.

**Tech Stack:** Expo SDK 58, `@react-native-google-signin/google-signin`, firebase JS SDK, expo-updates, expo-application.

**Spec:** `/Users/jay/Downloads/Development/docs/suite-spec-2026-11.md` §5, §6, §8, §9, plus the user's requests of 2026-11-08 (items 1–4).

## Global Constraints
- Work on branch `round3`, cut from `ux-2026-11`.
- Firebase project: `nudge-e8f56`. Android packages: `com.jaykiran.nudge` (release) and `com.jaykiran.nudge.dev` (dev variant).
- Remove every `Alert.alert`, `window.confirm` and `window.alert` from `src/`. `grep -rn "Alert.alert\|window.confirm\|window.alert" src` must return nothing.
- Every new user-facing error goes through `describeError`.

## Review Focus
1. **Sign-in cancelled on the Google account picker:** no dialog, no error, stays signed out (Task 2).
2. **Update check offline:** the card says "Update check failed — no internet connection…", and nothing else in the app breaks (Task 4).
3. **`releases.json` missing or returning 404:** this is treated as "no new version", not an error (Task 4).
4. **Dialog open while the screen unmounts** (for example, the reminder is deleted on another device): no crash, and the dialog closes (Task 1).
5. **Profile display name left empty:** it falls back to the Google name, then to "You" (Task 3).

---

### Task 1: In-app Dialog, replacing every system dialog

**Files:** create `src/components/Dialog.js`; modify `App.js`, `src/screens/AddScreen.js`, `src/components/TaskRow.js`, `src/components/AccountCard.js`. Test: `src/components/__tests__/Dialog.test.js`

**Interfaces:**
- Produces: `DialogProvider` and `useDialog() → { confirm(opts): Promise<boolean>, notify(opts): Promise<void> }`, as defined in spec §8.

- [ ] **Step 1: Failing tests**
  - `confirm` renders the title and message. Pressing the confirm label resolves `true`; pressing Cancel resolves `false`; pressing the scrim resolves `false`.
  - With `destructive: true`, the confirm button uses the `danger` colour.
  - Unmounting the provider while a dialog is open resolves `false` without throwing.
  - `notify` resolves after its button is pressed.
- [ ] **Step 2:** Run `npx jest src/components/__tests__/Dialog` and expect FAIL.
- [ ] **Step 3:** Implement with a React Native `Modal` (`transparent`, `animationType="fade"`, `onRequestClose` → cancel). Replace the 3 call sites:
  - delete a reminder (`AddScreen` and the `TaskRow` long-press)
  - sign-out confirmation and sign-in errors (`AccountCard`)
- [ ] **Step 4:** Run `npx jest` and expect all PASS, then run the grep from Global Constraints and expect empty output.
- [ ] **Step 5:** Commit `feat(ui): in-app dialogs replace system alerts`.

### Task 2: Google sign-in on Android (native config)

**Files:** `app.json` (plugins, `android.googleServicesFile`), `google-services.json` (new, committed — it is client config, not a secret), `app.config.js` (the dev variant points at the same file).

- [ ] **Step 1:** Get the SHA-1 fingerprints:
  - preview and production keystores: run `npx eas-cli credentials -p android` and read the SHA-1 for each.
  - dev variant: run `keytool -list -v -keystore android/app/debug.keystore -storepass android`.
- [ ] **Step 2 (user, in the Firebase console):** add the Android app `com.jaykiran.nudge` with both EAS SHA-1s, and the Android app `com.jaykiran.nudge.dev` with the debug SHA-1. Download `google-services.json`; it will then contain both clients.
- [ ] **Step 3:** Write a failing test checking that `signInWithGoogle` maps the error codes `SIGN_IN_CANCELLED`, `12501` and `-5` to a silent `{ cancelled: true }`. In `src/sync/__tests__/google.test.js`, also check that `PLAY_SERVICES_NOT_AVAILABLE` maps to `describeError` → "Google sign-in needs Google Play services…".
- [ ] **Step 4:** Implement:
  - Add the plugin entry `["@react-native-google-signin/google-signin"]` and set `android.googleServicesFile: "./google-services.json"`.
  - In `src/sync/googleAuth.js`, return `{ cancelled: true }` instead of throwing on a cancel.
  - Extend `describeError` with the Google sign-in codes.
- [ ] **Step 5:** Run `npx jest`; expect PASS. Then do a dev build on the phone (`APP_VARIANT=dev`): Settings → Sign in with Google → pick an account. Expect the account card to show the email, and the uid to be unchanged in Firestore.
- [ ] **Step 6:** Commit `feat(auth): Google sign-in works on Android`.

### Task 3: Profile screen

**Files:** create `src/screens/ProfileScreen.js`; modify `src/components/AccountCard.js` (it becomes the Account row that opens Profile), `App.js` (adds the `Profile` route), `src/sync/remote.js` (adds `setDisplayName`). Test: `src/screens/__tests__/Profile.test.js`

**Interfaces:**
- Produces: `profileSummary({ user, displayName, reminders }) → { name, email, method: 'google'|'local', initials, memberSince, counts: { reminders, habits } }`, in `src/core/profile.js`.

- [ ] **Step 1: Failing tests**
  - `profileSummary` with no user gives `{ method: 'local', name: 'You', initials: 'Y' }`.
  - With a Google user, an empty `displayName` falls back to `user.displayName`.
  - The counts split recurring reminders (habits) from one-off reminders.
  - The screen shows "Sign in with Google" when signed out and "Sign out" when signed in.
- [ ] **Step 2:** Run the tests and expect FAIL.
- [ ] **Step 3:** Implement per spec §9. The display name saves to `users/{uid}.displayName` and, when signed out, to local settings.
- [ ] **Step 4:** Run the tests and expect PASS.
- [ ] **Step 5:** Commit `feat: profile under Settings`.

### Task 4: Fix the update errors

**Files:** `src/services/appUpdates.js`, `src/components/UpdateCard.js`, `nudge-app/public/releases.json`. Test: `src/services/__tests__/appUpdates.test.js` (with `expo-updates` and `fetch` mocked).

- [ ] **Step 1:** Reproduce the problem on the phone. In the installed build, tap Check, then capture the exact message and `adb logcat -s ReactNativeJS`. Likely causes:
  1. **Updates disabled:** `Updates.checkForUpdateAsync` throws ("Updates are disabled" / ERR_UPDATES_DISABLED) in debug, dev and pre-expo-updates builds.
  2. **No update published:** there is no EAS Update on the `preview` channel for runtime `1.0.0` yet, so the manifest fetch fails.
  3. **`releases.json` not deployed:** the hosting fetch returns 404 or HTML, and `res.json()` throws.
- [ ] **Step 2: Failing tests**
  - `checkForUpdates` with `Updates.isEnabled === false` gives `{ ota: 'unsupported' }` with no `error`.
  - An `ERR_UPDATES_DISABLED` or "no update available" error → `ota: 'latest'`, no error.
  - `fetch` returning a non-JSON 404 page → `apk.available === false`, no error.
  - A real network failure → `error` from `describeError` ("Update check failed — no internet connection…").
- [ ] **Step 3:** Implement:
  - Wrap the OTA layer and the APK layer in separate `try` blocks.
  - Treat "no update" and "updates disabled" as normal results.
  - Parse the response with `res.headers.get('content-type')?.includes('json')`.
  - The card says "Updates are installed by the developer build" in dev builds.
- [ ] **Step 4:** Run the tests and expect PASS. Then:
  - Publish one update with `npx eas-cli update --channel preview --message "update check smoke test"`.
  - Fill in the `nudge` entry in `releases.json` and deploy it with `npx firebase-tools deploy --only hosting` **after the user confirms**.
  - Tap Check on the phone; it should say "You're on the latest version" or "Update ready".
- [ ] **Step 5:** Commit `fix(updates): no false errors; separate OTA and APK checks`.
