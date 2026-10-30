// Expo inlines EXPO_PUBLIC_* only for literal `process.env.NAME` reads, so list them explicitly.
const ENV = {
  EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  EXPO_PUBLIC_FIREBASE_VAPID_KEY: process.env.EXPO_PUBLIC_FIREBASE_VAPID_KEY,
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
};

/** Firebase web config, or null when the app should stay local-only. */
export function firebaseConfig(env = ENV) {
  const projectId = env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
  const required = [env.EXPO_PUBLIC_FIREBASE_API_KEY, projectId, env.EXPO_PUBLIC_FIREBASE_APP_ID, env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID];
  if (required.some((v) => !v)) return null;
  return {
    apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY,
    projectId,
    appId: env.EXPO_PUBLIC_FIREBASE_APP_ID,
    messagingSenderId: env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
    storageBucket: env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || `${projectId}.firebasestorage.app`,
  };
}

export const vapidKey = () => ENV.EXPO_PUBLIC_FIREBASE_VAPID_KEY || null;
export const googleWebClientId = () => ENV.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || null;
