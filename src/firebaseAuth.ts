import { getAuth, signInAnonymously, signOut, type User } from 'firebase/auth';
import { app } from './firebase';

export const auth = getAuth(app);

/**
 * Silently establishes an anonymous Firebase Auth session in the background
 * after the local admin password has been verified.
 */
export async function ensureAnonymousAdminAuth(forceRefresh = false): Promise<User> {
  if (auth.currentUser && !forceRefresh) {
    try {
      await auth.currentUser.getIdToken();
      return auth.currentUser;
    } catch {
      // Fall through to re-establish anonymous session
    }
  }
  const credential = await signInAnonymously(auth);
  await credential.user.getIdToken(true);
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
