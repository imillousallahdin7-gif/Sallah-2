import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { app } from './firebase';

export const ADMIN_EMAIL = 'abdllahibhir2019@gmail.com';

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
