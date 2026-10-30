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
  const app = getApps()[0] || initializeApp(config);
  let auth;
  try {
    auth = Platform.OS === 'web'
      ? initializeAuth(app, { persistence: browserLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver })
      : initializeAuth(app, { persistence: FirebaseAuth.getReactNativePersistence(AsyncStorage) });
  } catch {
    auth = getAuth(app); // already initialised (fast refresh)
  }
  let db;
  try {
    db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  } catch {
    db = getFirestore(app);
  }
  services = { app, auth, db };
  return services;
}

const firstAuthState = (auth) => new Promise((resolve) => {
  const off = onAuthStateChanged(auth, (u) => {
    off();
    resolve(u);
  });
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
