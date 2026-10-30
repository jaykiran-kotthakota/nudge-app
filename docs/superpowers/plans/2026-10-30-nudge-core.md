# Nudge — Core Reminders App (Plan 1 of 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A beautiful, offline-first daily reminders app for Android, iOS and web whose reminders reliably fire on time and nag until handled.

**Architecture:** An Expo / React Native app with one codebase for Android, iOS and the web (react-native-web), copying FinTrack's shell: bottom tabs with a centre "+" button, a sidebar on wide web screens, and the "paper" ThemeContext. All data lives on the device first (expo-sqlite). A pure-TypeScript **notification engine** works out which alerts are due and hands them to a platform **delivery adapter**: on Android, exact alarms; on iOS, a queue of at most 64 that is refilled as it drains; on the web, in-tab notifications for now. Server push and cloud sync come in Plan 2.

**Tech Stack:** latest stable Expo SDK (pin it at `create-expo-app`), TypeScript, expo-router (tabs), expo-sqlite, expo-notifications, expo-task-manager + expo-background-fetch, chrono-node (natural-language dates), date-fns + date-fns-tz, jest-expo, @testing-library/react-native, and a small local Expo module written in Kotlin (`modules/reliability`).

**Spec:** This plan is its own spec. The "Product Spec" section below is based on the research summary in this session. The FinTrack reference is `/Users/jay/Downloads/Development/fintrack-app`, mainly `App.js` lines 60–140 and `src/theme/*`.

## Revisions after review (2026-10-30, binding over the text below)

- **Stack = FinTrack's:** JavaScript (JSDoc types, not TS), Expo (SDK 58), React Navigation bottom-tabs + native-stack (not expo-router), AsyncStorage-backed repo (not expo-sqlite — works on web identically). Files are `.js`; `src/core/model.ts` → `src/core/model.js`, etc. Background resync uses `expo-background-task` (successor of expo-background-fetch).
- **Engagement (user ask: "UI should make users come back and add more"):** Task 8 adds:
  - streak counter + 7-day completion ring on Today header
  - an evening "Plan tomorrow" notification (default 21:00) that opens quick-add
  - completion celebration (haptic + confetti-lite check animation) and an "All clear" state with 3 suggested quick-adds
  - Habits tab shows per-habit streaks; tapping "+" from Habits pre-fills "every day"
  - `planAlerts` emits the Plan-tomorrow alert (channel `nudge.digest`, key `plan:<date>`) — tested in Task 4.

---

## Product Spec (research → decisions)

| # | User pain (sourced) | Nudge's answer |
|---|---|---|
| 1 | Android battery killers and Doze make reminders late or lost (dontkillmyapp.com, the MS To Do and Tasks.org help pages) | **Reliability Check:** a screen that reads the actual permission and battery state, links straight to the right system settings for each phone maker, and shows a "Reminders at risk" banner on Today whenever something has slipped |
| 2 | From Android 14, the exact-alarm permission is denied by default | The engine checks `canScheduleExactAlarms()`. When it is false, it falls back to `setAlarmClock`-style alerts for high-priority reminders and puts the issue on the Reliability Check screen |
| 3 | iOS keeps at most 64 pending notifications and silently drops the rest | Keep the queue at ≤ 60 (4 slots spare), soonest first, and refill on app foreground, on background fetch and after every edit |
| 4 | One-shot alerts get swiped away and forgotten | **Nag mode** is on by default: repeats at +1, +5, +15, +30 and +60 minutes until Done or Snooze. Notification actions: Done · 10 min · 1 hr · Tomorrow |
| 5 | Daylight-saving and timezone bugs | Every reminder stores `tzMode: 'floating' or 'fixed'` plus an IANA timezone name. Floating means "9:00 wherever I am"; fixed means one exact instant. The DST edge cases are tested |
| 6 | Paywalls on natural-language input and reminders | Natural-language quick add, nagging and recurrence are free forever. Plan 3 would charge only for sync and sharing |
| 7 | Notification fatigue | Each reminder has a priority. `low` items never ping individually; they go into one Morning Digest at a time the user picks |
| 8 | Onboarding friction | No account needed and fully offline. The first screen is quick-add |
| 9 | Duplicates after sync | IDs are UUIDv7 generated on the device, and every write is an idempotent upsert, so Plan 2's sync can't create duplicates |
| 10 | Nobody can tell whether reminders actually work | A **delivery log** records the scheduled time and the actual delivery time. Settings shows "On-time rate: 98%". No competitor shows this |

**Tabs (mirrors FinTrack: 4 tabs plus a centre "+"):** `Today` · `Upcoming` · **(+)** · `Habits` · `Settings`. Wide web screens get a sidebar, as in FinTrack's `WebSidebar`.

**Aesthetic:** copy FinTrack's paper system. That is the Newsreader serif for headings and Inter for body text, warm neutrals and a light/dark theme. The accent changes to a muted indigo `#3D4A8F` (dark mode `#8C97E0`) so the two apps look like siblings without being identical. Use generous whitespace, one card style, and a haptic plus a soft strike-through animation when a task is completed.

## Global Constraints

- TypeScript strict mode throughout. All domain and engine code in `src/core/**` is pure, with no React Native imports, so it can be unit-tested.
- All times are stored as UTC ISO strings, together with `tz` (an IANA timezone name) and `tzMode`.
- iOS pending-notification budget: **60**.
- Nag ladder in minutes: **[1, 5, 15, 30, 60]**, then stop. A final "missed" entry goes to the Today tab.
- Notification category id: `reminder`. Action ids: `done`, `snooze10`, `snooze60`, `tomorrow`.
- Android channels: `nudge.high` (importance MAX, alarm sound), `nudge.default`, `nudge.digest` (importance LOW).
- Never request `USE_EXACT_ALARM` (Play Store policy). Use `SCHEDULE_EXACT_ALARM` only.
- No account and no network access are needed for any feature in this plan.

## Review Focus

1. **The phone reboots with reminders pending.** They must be rescheduled when the app next starts (Android drops alarms on reboot). Tested in Task 6.
2. **There are more than 60 reminders in the future on iOS.** Only the soonest 60 are queued, and the rest are queued as earlier ones fire. Tested in Task 5.
3. **A floating 09:00 reminder on the day DST starts or ends** must fire exactly once, at 09:00 local time. Tested in Task 2.
4. **A user taps Done on the notification while the app is killed.** No further nags may fire. Tested in Task 6.
5. **Notification permission is denied.** The app keeps working, and the at-risk banner shows and links to Settings. Tested in Task 8.

---

## File Structure

```
nudge-app/
  app/(tabs)/_layout.tsx        tab bar + web sidebar (port of FinTrack)
  app/(tabs)/index.tsx          Today
  app/(tabs)/upcoming.tsx
  app/(tabs)/habits.tsx
  app/(tabs)/settings.tsx
  app/add.tsx                   quick-add modal
  app/reliability.tsx           reliability check screen
  src/theme/{colors,fonts,ThemeContext}.ts
  src/components/{Card,TaskRow,QuickAddBar,RiskBanner}.tsx
  src/core/model.ts             types
  src/core/time.ts              floating/fixed → next instant, recurrence
  src/core/parse.ts             natural-language quick-add
  src/core/planner.ts           reminder → list of PlannedAlert (incl. nag ladder)
  src/core/budget.ts            pick which alerts to hand the OS
  src/data/db.ts                expo-sqlite schema + repo
  src/notify/adapter.ts         DeliveryAdapter interface
  src/notify/adapter.{android,ios,web}.ts
  src/notify/engine.ts          resync(): db → planner → budget → adapter
  src/notify/actions.ts         handle Done / snooze responses
  src/notify/background.ts      background fetch + boot task
  modules/reliability/          Kotlin Expo module
```

---

### Task 1: Scaffold the app, theme and tab shell

**Files:**
- Create: the project via `npx create-expo-app@latest nudge-app -t tabs`, then `src/theme/*`, `app/(tabs)/_layout.tsx` and `app/add.tsx` (a placeholder for now)
- Test: `src/theme/__tests__/colors.test.ts`

**Interfaces:**
- Produces: `useTheme(): { colors: Palette; fonts: Fonts; scheme: 'light' | 'dark' }`. `Palette` keeps FinTrack's keys (`bg`, `surface`, `surfaceAlt`, `primary`, `onPrimary`, `accent`, `text`, `textMuted`, `textFaint`, `border`, `danger`, `success`).

- [ ] **Step 1:** Write a failing test checking that `lightColors` and `darkColors` have identical key sets, and that `lightColors.primary === '#3D4A8F'`.
- [ ] **Step 2:** Run `npx jest src/theme` and expect FAIL.
- [ ] **Step 3:** Port FinTrack's `colors.js`, `fonts.js` and `ThemeContext.js` to TypeScript and swap in the indigo primary. Port `MobileBottomTabs` (centre `AddButton` → `router.push('/add')`) and `WebSidebar` (when `Platform.OS === 'web' && width > 768`) into `app/(tabs)/_layout.tsx`. Tab icons (Ionicons): Today `sunny`, Upcoming `calendar`, Habits `repeat`, Settings `settings`.
- [ ] **Step 4:** Run `npx jest src/theme` and expect PASS. Run `npx expo start --web` and check visually: 4 tabs plus "+", and a sidebar above 768 px.
- [ ] **Step 5:** `git init && git add -A && git commit -m "feat: scaffold Nudge with FinTrack-style tab shell"`

### Task 2: Domain model and time engine

**Files:** Create `src/core/model.ts` and `src/core/time.ts`. Test: `src/core/__tests__/time.test.ts`

**Interfaces:**
- Produces:
  - `type Priority = 'high' | 'normal' | 'low'`
  - `type Recurrence = { freq: 'daily' | 'weekly' | 'monthly'; interval: number; byWeekday?: number[] } | null`
  - `type Reminder = { id: string; title: string; notes?: string; dueLocal: string /* 'YYYY-MM-DDTHH:mm' */; tz: string; tzMode: 'floating' | 'fixed'; recurrence: Recurrence; priority: Priority; nag: boolean; status: 'open' | 'done'; snoozedUntil?: string /* UTC ISO */; updatedAt: string }`
  - `nextOccurrence(r: Reminder, after: Date, deviceTz: string): Date | null`

- [ ] **Step 1: Failing tests**
```ts
test('floating 09:00 fires at 09:00 in the device tz', () => {
  const r = make({ dueLocal: '2026-11-02T09:00', tz: 'Asia/Kolkata', tzMode: 'floating' });
  expect(nextOccurrence(r, new Date('2026-11-01T00:00Z'), 'America/New_York')!.toISOString())
    .toBe('2026-11-02T14:00:00.000Z');
});
test('fixed instant ignores device tz', () => {
  const r = make({ dueLocal: '2026-11-02T09:00', tz: 'Asia/Kolkata', tzMode: 'fixed' });
  expect(nextOccurrence(r, new Date('2026-11-01T00:00Z'), 'America/New_York')!.toISOString())
    .toBe('2026-11-02T03:30:00.000Z');
});
test('daily floating 09:00 across US DST end fires once per day at 09:00 local', () => {
  const r = make({ dueLocal: '2026-10-31T09:00', tz: 'America/New_York', tzMode: 'floating', recurrence: { freq: 'daily', interval: 1 } });
  const a = nextOccurrence(r, new Date('2026-10-31T14:00:01Z'), 'America/New_York')!;
  expect(a.toISOString()).toBe('2026-11-01T14:00:00.000Z'); // EST now
});
test('weekly byWeekday [1,3] from Tuesday returns Wednesday', ...);
test('done non-recurring returns null', ...);
test('snoozedUntil in the future wins over dueLocal', ...);
```
- [ ] **Step 2:** Run `npx jest src/core/__tests__/time.test.ts` and expect FAIL.
- [ ] **Step 3:** Implement with `date-fns-tz` `fromZonedTime`. `floating` resolves in `deviceTz` and `fixed` resolves in `r.tz`. Recurrence steps forward in *local* calendar days, not in 24-hour blocks.
- [ ] **Step 4:** Run again and expect PASS.
- [ ] **Step 5:** Commit `feat(core): reminder model and DST-safe time engine`.

### Task 3: Natural-language quick-add parser

**Files:** Create `src/core/parse.ts`. Test: `src/core/__tests__/parse.test.ts`

**Interfaces:**
- Produces: `parseQuickAdd(text: string, now: Date, tz: string): { title: string; dueLocal: string | null; recurrence: Recurrence; priority: Priority }`

- [ ] **Step 1:** Write failing tests with `now = 2026-10-30T10:00` in Asia/Kolkata:
  - `'call mom tomorrow 7pm'` → title `'call mom'`, dueLocal `'2026-10-31T19:00'`
  - `'gym every mon wed 6:30am'` → weekly, `byWeekday` [1,3], dueLocal `'2026-11-02T06:30'`
  - `'pay rent !high on 1st'` → priority `'high'`, dueLocal `'2026-11-01T09:00'` (no time given defaults to 09:00)
  - `'water plants daily'` → daily, 09:00
  - `'buy milk'` → dueLocal `null`
  - `'in 20 min stretch'` → dueLocal `'2026-10-30T10:20'`, title `'stretch'`
- [ ] **Step 2:** Run and expect FAIL.
- [ ] **Step 3:** Use chrono-node for dates. A regex pre-pass handles `every|daily|weekly` and `!high|!low`, and the matched text is stripped from the title.
- [ ] **Step 4:** Run and expect PASS.
- [ ] **Step 5:** Commit `feat(core): natural-language quick add`.

### Task 4: Planner (nag ladder and digest)

**Files:** Create `src/core/planner.ts`. Test: `src/core/__tests__/planner.test.ts`

**Interfaces:**
- Consumes: `nextOccurrence`
- Produces:
  - `type PlannedAlert = { key: string /* `${reminderId}:${fireAtISO}:${step}` */; reminderId: string; fireAt: Date; step: number /* 0 = main, 1..5 = nag */; channel: 'nudge.high' | 'nudge.default' | 'nudge.digest'; title: string; body: string }`
  - `planAlerts(reminders: Reminder[], now: Date, horizonDays: number, deviceTz: string, digestTime: string /* 'HH:mm' */): PlannedAlert[]`, sorted by `fireAt`

- [ ] **Step 1:** Write failing tests:
  - A normal reminder with nag → 6 alerts at +0, 1, 5, 15, 30 and 60 minutes, with steps 0–5.
  - `nag: false` → 1 alert.
  - Three `low` reminders on one day → exactly 1 `nudge.digest` alert at `digestTime` with body `'3 things today: a, b, c'`.
  - `high` → channel `nudge.high`.
  - A recurring daily reminder with horizon 3 → 3 main alerts.
  - Keys are deterministic: two calls give identical keys.
- [ ] **Step 2:** Run and expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run and expect PASS.
- [ ] **Step 5:** Commit `feat(core): alert planner with nag ladder and digest`.

### Task 5: Budget selector (iOS 64-cap)

**Files:** Create `src/core/budget.ts`. Test: `src/core/__tests__/budget.test.ts`

**Interfaces:**
- Produces: `selectForOS(alerts: PlannedAlert[], budget: number | null): PlannedAlert[]`. `null` means no limit.

- [ ] **Step 1:** Write failing tests:
  - 200 alerts with budget 60 → the soonest 60 by `fireAt`.
  - Ties: nag steps of an earlier main alert come before later main alerts.
  - Budget `null` → all of them.
  - Alerts in the past are excluded.
- [ ] **Step 2:** Run, expect FAIL. **Step 3:** Implement. **Step 4:** Run, expect PASS.
- [ ] **Step 5:** Commit `feat(core): OS notification budget selector`.

### Task 6: Storage, delivery adapters, engine and action handling

**Files:** Create `src/data/db.ts`, `src/notify/adapter*.ts`, `src/notify/engine.ts`, `src/notify/actions.ts` and `src/notify/background.ts`. Test: `src/notify/__tests__/engine.test.ts` (uses an in-memory fake adapter and a fake repo)

**Interfaces:**
- Produces:
  - `ReminderRepo { all(): Promise<Reminder[]>; upsert(r: Reminder): Promise<void>; get(id: string): Promise<Reminder | null>; logDelivery(key: string, scheduledAt: string, deliveredAt: string): Promise<void>; onTimeRate(days: number): Promise<number> }`
  - `DeliveryAdapter { budget: number | null; pendingKeys(): Promise<string[]>; schedule(a: PlannedAlert): Promise<void>; cancel(key: string): Promise<void>; capability(): Promise<{ notifications: boolean; exactAlarms: boolean; batteryUnrestricted: boolean }> }`
  - `resync(repo, adapter, now = new Date()): Promise<{ scheduled: number; cancelled: number }>`. It diffs keys, so it only adds new alerts and only cancels stale ones.
  - `handleAction(actionId: 'done' | 'snooze10' | 'snooze60' | 'tomorrow', reminderId: string, repo, adapter, now): Promise<void>`

- [ ] **Step 1:** Write failing engine tests:
  - Calling resync twice → the second call reports `{scheduled: 0, cancelled: 0}`.
  - Editing a reminder's time → old keys are cancelled and new keys scheduled.
  - `handleAction('done')` → status becomes done and all of that reminder's pending nags are cancelled.
  - `snooze10` → the next alert is `now + 10m` and the nag ladder restarts from there.
  - `tomorrow` → 09:00 local tomorrow.
  - "Reboot": a fresh adapter with 0 pending + resync → everything is restored.
- [ ] **Step 2:** Run and expect FAIL.
- [ ] **Step 3:** Implement:
  - `db.ts`: expo-sqlite tables `reminders` and `delivery_log`, with UUIDv7 IDs.
  - `adapter.ios.ts`: expo-notifications with budget 60.
  - `adapter.android.ts`: budget null and the 3 channels from Global Constraints.
  - `adapter.web.ts`: `setTimeout` plus `Notification` while the tab is open, budget null.
  - The `reminder` category with its 4 actions, registered at startup.
  - `actions.ts` is wired to `addNotificationResponseReceivedListener`, and also runs in the background task so it works when the app is killed.
  - `background.ts` registers a background-fetch task that calls `resync`. On Android it also starts on boot (`startOnBoot: true`).
  - When a notification is delivered, call `logDelivery`.
- [ ] **Step 4:** Run `npx jest src/notify` and expect PASS. Then do it by hand on an Android device: create a reminder 2 minutes out, kill the app, and check that it fires and that the Done action stops the nags.
- [ ] **Step 5:** Commit `feat(notify): engine, adapters, actions, background resync`.

### Task 7: Reliability native module (Android)

**Files:** Create `modules/reliability/` (Kotlin plus a TS wrapper `src/notify/reliability.ts`, with a no-op version for iOS and web). Modify `app.json` to add the `SCHEDULE_EXACT_ALARM`, `POST_NOTIFICATIONS` and `RECEIVE_BOOT_COMPLETED` permissions.

**Interfaces:**
- Produces:
  - `getReliability(): Promise<{ exactAlarms: boolean; batteryUnrestricted: boolean; manufacturer: string }>`
  - `openExactAlarmSettings(): void`
  - `openBatterySettings(): void`. It opens the maker-specific screen for xiaomi, samsung, oneplus, huawei, oppo and vivo, and the generic `ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` screen otherwise.

- [ ] **Step 1:** Write a failing TS-wrapper test checking that the iOS and web fallback returns `{exactAlarms: true, batteryUnrestricted: true, manufacturer: 'n/a'}`.
- [ ] **Step 2:** Run and expect FAIL.
- [ ] **Step 3:** Implement the Kotlin side with `AlarmManager.canScheduleExactAlarms()` and `PowerManager.isIgnoringBatteryOptimizations()`. `adapter.android.capability()` now uses this module.
- [ ] **Step 4:** Run `npx jest` and expect PASS. Then `npx expo run:android` on a Samsung or Xiaomi phone, and check that both flags are correct before and after changing the settings.
- [ ] **Step 5:** Commit `feat(android): reliability native module`.

### Task 8: Screens: Today, Upcoming, Add, Reliability, Settings, Habits

**Files:** Create the screens in `app/` and the components in `src/components/`. Test: `src/components/__tests__/RiskBanner.test.tsx` and `app/__tests__/add.test.tsx`

**Interfaces:**
- Consumes: `parseQuickAdd`, `ReminderRepo`, `resync`, `handleAction`, `getReliability`, `useTheme`
- Produces: `useReminders(): { today: Reminder[]; overdue: Reminder[]; upcoming: Record<string, Reminder[]>; save(r): Promise<void>; complete(id): Promise<void> }`. Every mutation calls `resync`.

- [ ] **Step 1:** Write failing tests:
  - `RiskBanner` renders `"Reminders at risk — tap to fix"` when any capability is false, and renders nothing when all are true.
  - The add screen: typing `'call mom tomorrow 7pm'` shows a live preview chip `"Sat, 31 Oct · 7:00 PM"`, and Save calls `save` with the parsed values.
- [ ] **Step 2:** Run and expect FAIL.
- [ ] **Step 3:** Build the screens:
  - **Today:** a serif greeting with the date, the RiskBanner, then Overdue, Today and Done-today sections. Swiping right completes a task (haptic plus strike-through); swiping left snoozes it.
  - **Upcoming:** a list grouped by day, 14 days ahead.
  - **Habits:** recurring reminders shown with a 7-day streak dot row.
  - **Settings:** theme, digest time, default nag on/off, and the on-time rate from `onTimeRate(30)`.
  - **Reliability:** a checklist with deep-link buttons. It runs on first launch after the notification permission prompt, and again whenever the banner is tapped.
- [ ] **Step 4:** Run `npx jest` and expect all PASS. Then check by hand on web, iOS and Android, in both light and dark themes.
- [ ] **Step 5:** Commit `feat(ui): core screens and reliability check`.

---

## Roadmap (separate plans, not in scope here)

- **Plan 2: Sync and reliable web delivery.** Firebase Auth (as in FinTrack), sync to Firestore with last-writer-wins per field, and a server-side scheduler (Cloud Tasks) that sends FCM and Web Push as a second delivery path. Duplicate alerts are dropped on the device by `key`. The web becomes an installable PWA, so on iOS web push only works after the user adds it to the Home Screen.
- **Plan 3: Delight and monetisation.** Home-screen widgets, location reminders (iOS caps these at 20 regions), shared lists, and a one-time "Pro" purchase for sync and sharing only.
