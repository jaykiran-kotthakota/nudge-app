import { Platform } from 'react-native';
import {
  GoogleAuthProvider, linkWithCredential, linkWithPopup, signInWithCredential,
  signInAnonymously, signOut,
} from 'firebase/auth';
import { getServices } from './firebase';
import { googleWebClientId } from './config';
import { upgradeToGoogle, downgradeToAnonymous } from './google';
import { restartCloudSync } from './index';
import { repo } from '../data/repo';

let nativeConfigured = false;

async function nativeGoogleCredential() {
  const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
  if (!nativeConfigured) {
    GoogleSignin.configure({ webClientId: googleWebClientId() });
    nativeConfigured = true;
  }
  await GoogleSignin.hasPlayServices();
  const res = await GoogleSignin.signIn();
  const idToken = res?.data?.idToken || res?.idToken;
  if (!idToken) throw Object.assign(new Error('Google sign-in cancelled'), { code: 'cancelled' });
  return GoogleAuthProvider.credential(idToken);
}

function deps() {
  const { auth } = getServices();
  const provider = new GoogleAuthProvider();
  return {
    auth,
    restartSync: restartCloudSync,
    clearLocal: () => repo.clearReminders(),
    api: {
      link: (user, cred) => (Platform.OS === 'web' ? linkWithPopup(user, provider) : linkWithCredential(user, cred)),
      signIn: (cred) => signInWithCredential(auth, cred),
      credentialFromError: (e) => GoogleAuthProvider.credentialFromError(e),
      signOut: () => signOut(auth),
      signInAnonymously: () => signInAnonymously(auth),
    },
  };
}

/** Sign in with Google from the Settings card. Returns { uid, email, linked }. */
export async function signInWithGoogle() {
  if (!getServices()) throw new Error('Cloud sync is not configured');
  const cred = Platform.OS === 'web' ? null : await nativeGoogleCredential();
  return upgradeToGoogle(cred, deps());
}

export async function signOutGoogle() {
  if (Platform.OS !== 'web') {
    const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
    await GoogleSignin.signOut().catch(() => {});
  }
  return downgradeToAnonymous(deps());
}

/** The signed-in Google account, or null for anonymous/local-only. */
export function googleAccount() {
  const user = getServices()?.auth.currentUser;
  return user && !user.isAnonymous ? { email: user.email, name: user.displayName, photo: user.photoURL } : null;
}

/** The current Firebase user (anonymous or Google), or null when cloud sync is off. */
export const currentUser = () => getServices()?.auth.currentUser || null;
