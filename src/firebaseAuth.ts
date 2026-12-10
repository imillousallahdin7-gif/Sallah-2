import { getAuth, signInAnonymously, signOut, type User } from 'firebase/auth';
import { app } from './firebase';

export const auth = getAuth(app);

/**
 * Silently establishes an anonymous Firebase Auth session in the background
 * after the local admin password has been verified.
 */
export async function ensureAnonymousAdminAuth(): Promise<User> {
  if (auth.currentUser) {
    return auth.currentUser;
  }
  const credential = await signInAnonymously(auth);
  return credential.user;
}

export async function signOutAdminAuth(): Promise<void> {
  try {
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch {
    // Ignore background sign-out failures
  }
}
