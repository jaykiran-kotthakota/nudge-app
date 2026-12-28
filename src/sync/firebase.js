import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp, getApps } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { initializeFirestore, getFirestore } from 'firebase/firestore';
import { firebaseConfig } from './config';

const { initializeAuth, getAuth, signInAnonymously, onAuthStateChanged, browserLocalPersistence, browserPopupRedirectResolver } = FirebaseAuth;

let services = null;

/** Lazily initialised app/auth/db, or null when Firebase isn't configured. */
export function getServices() {
  if (services) return services;
  const config = firebaseConfig();
  if (!config) return null;
  try {
    const app = getApps()[0] || initializeApp(config);
    let auth;
    try {
      auth = Platform.OS === 'web'
        ? initializeAuth(app, { persistence: browserLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver })
        : initializeAuth(app, { persistence: FirebaseAuth.getReactNativePersistence?.(AsyncStorage) });
    } catch {
      auth = getAuth(app); // already initialised (fast refresh)
    }
    let db;
    try {
      const fsOpts = Platform.OS === 'web'
        ? { ignoreUndefinedProperties: true }
        : { ignoreUndefinedProperties: true, experimentalForceLongPolling: true };
      db = initializeFirestore(app, fsOpts);
    } catch {
      db = getFirestore(app);
    }
    services = { app, auth, db };
    return services;
  } catch (e) {
    console.warn('firebase init failed, staying local', e?.code || e);
    return null;
  }
}

const firstAuthState = (auth) => new Promise((resolve) => {
  let done = false;
  let off = () => {};
  const finish = (u) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    off();
    resolve(u);
  };
  const timer = setTimeout(() => finish(null), 3000);
  try {
    off = onAuthStateChanged(auth, finish, () => finish(null));
  } catch {
    finish(null);
  }
});

/**
 * The signed-in user, signing in anonymously on first run. Reuses the persisted session so an
 * install keeps one uid (which Google sign-in later links to). Never throws; null = stay local.
 */
export async function ensureUser() {
  const s = getServices();
  if (!s) return null;
  try {
    const existing = s.auth.currentUser || (await firstAuthState(s.auth));
    if (existing) return existing;
    return (await signInAnonymously(s.auth)).user;
  } catch (e) {
    console.warn('sign-in unavailable, staying local', e?.code || e);
    return null;
  }
}
