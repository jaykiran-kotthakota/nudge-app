# Deploying Nudge (Firebase project `nudge-e8f56`)

Everything below runs from the repo root. The Firebase CLI needs **Java 21+** for emulators:
`export JAVA_HOME=/opt/homebrew/opt/openjdk@21`.

## One-time console setup

1. **Firestore** — Build → Firestore Database → *Create database* → production mode, region close to users (e.g. `asia-south1`). Rules get replaced on deploy.
2. **Blaze plan** — required for scheduled Cloud Functions (dispatch every minute, top-up hourly). Free tier covers small usage; set a budget alert.
3. **Authentication** — Anonymous ✅ and Google ✅ enabled.
4. **Authorized domains** — Authentication → Settings → add the domain the web app is served from (`nudge-e8f56.web.app` is pre-added).
5. **Web Push key** — Project settings → Cloud Messaging → Web Push certificates (already generated; value is in `.env`).

## Environment

Copy `.env.example` to `.env` and fill in the values (already done on the dev machine). `.env` is git-ignored.

## Deploy backend + web

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore          # rules + indexes
npx firebase-tools deploy --only functions          # builds functions/lib first (predeploy)
npx expo export --platform web --output-dir dist
npx firebase-tools deploy --only hosting            # https://nudge-e8f56.web.app
```

The `alerts` collection-group index takes a few minutes to build after the first deploy; the dispatcher logs an index error until it's ready.

## Native push backup (optional, for at-risk phones)

Native devices get server push only when their Reliability Check fails. This uses Expo push tokens:

1. `npx eas-cli@latest init` — writes `extra.eas.projectId` into app.json.
2. Android: Firebase console → add Android app `ai.prognoslabs.nudge` → download `google-services.json` to the repo root, set `android.googleServicesFile`, and upload the FCM V1 service-account key in EAS (`eas credentials`).
3. iOS: add iOS app `ai.prognoslabs.nudge`, `GoogleService-Info.plist` → `ios.googleServicesFile`; EAS manages the APNs key on first `eas build -p ios`.

## Tests

```bash
npx jest                 # app + functions unit tests
npm run test:rules       # Firestore rules on the emulator
```
