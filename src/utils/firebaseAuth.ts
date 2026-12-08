import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  EmailAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  User,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import { Firestore, doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let connectionCheckPromise: Promise<void> | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  return cachedApp;
}

export function getFirebaseAuthInstance(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(getFirebaseApp());
  }
  return cachedAuth;
}

export function getFirestoreDb(): Firestore {
  if (!cachedDb) {
    const app = getFirebaseApp();
    cachedDb = firebaseConfig.firestoreDatabaseId
      ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
      : getFirestore(app);
  }
  return cachedDb;
}

export function getFirebaseCurrentUser(): User | null {
  try {
    return getFirebaseAuthInstance().currentUser;
  } catch {
    return null;
  }
}

export function subscribeFirebaseAuthState(callback: (user: User | null) => void): () => void {
  const auth = getFirebaseAuthInstance();
  return onAuthStateChanged(auth, callback);
}

export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  try {
    const user = getFirebaseCurrentUser();
    if (!user) return null;
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function reloadCurrentFirebaseUser(): Promise<User | null> {
  const user = getFirebaseCurrentUser();
  if (!user) return null;
  await user.reload();
  return getFirebaseCurrentUser();
}

export async function setFirebaseAuthPersistence(keepSignedIn = false): Promise<void> {
  const auth = getFirebaseAuthInstance();
  try {
    await setPersistence(auth, keepSignedIn ? browserLocalPersistence : browserSessionPersistence);
  } catch {
    // Fallback if browser storage restricts persistence mode
  }
}

function mapFirebaseAuthError(err: unknown, fallbackMessage: string): Error {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
  switch (code) {
    case 'auth/invalid-email':
      return new Error('Please enter a valid email address.');
    case 'auth/user-disabled':
      return new Error('This account has been disabled in Firebase Authentication.');
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return new Error('Invalid email or password. Please check your credentials or reset your password.');
    case 'auth/email-already-in-use':
      return new Error('An account with this email already exists. Please sign in instead.');
    case 'auth/weak-password':
      return new Error('Password must be at least 6 characters.');
    case 'auth/too-many-requests':
      return new Error('Too many attempts. Please wait a few minutes and try again.');
    case 'auth/operation-not-allowed':
      return new Error(
        'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method → Email/Password).'
      );
    case 'auth/requires-recent-login':
      return new Error('Please sign out and sign back in recently before changing your password.');
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return new Error('Sign-in popup was closed before completing.');
    case 'auth/popup-blocked':
      return new Error('Your browser blocked the sign-in popup. Allow popups for this site and try again.');
    case 'auth/unauthorized-domain':
      return new Error('This domain is not authorized in Firebase Authentication settings.');
    case 'auth/account-exists-with-different-credential':
      return new Error(
        'An account with this email already exists using another sign-in method (such as Google or Email/Password).'
      );
    default:
      return new Error(err instanceof Error ? err.message : fallbackMessage);
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const auth = getFirebaseAuthInstance();
  const currentUser = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  if (connectionCheckPromise) {
    await connectionCheckPromise;
    return true;
  }
  const db = getFirestoreDb();
  let ok = true;
  connectionCheckPromise = (async () => {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
    } catch (error) {
      ok = false;
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.error('Please check your Firebase configuration (Firestore client is offline).');
      }
    }
  })();
  await connectionCheckPromise;
  return ok;
}

// Kick off initial Firestore connectivity verification on module boot
void testConnection();

export interface GooglePopupAuthResult {
  idToken: string;
  uid: string;
  name: string;
  email: string;
  photoUrl: string;
  emailVerified: boolean;
}

export async function signInWithGooglePopup(keepSignedIn = false): Promise<GooglePopupAuthResult> {
  const auth = getFirebaseAuthInstance();
  await setFirebaseAuthPersistence(keepSignedIn);
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const credential = await signInWithPopup(auth, provider);
    const idToken = await credential.user.getIdToken();
    return {
      idToken,
      uid: credential.user.uid,
      name: credential.user.displayName?.trim() ?? '',
      email: credential.user.email?.trim().toLowerCase() ?? '',
      photoUrl: credential.user.photoURL?.trim() ?? '',
      emailVerified: Boolean(credential.user.emailVerified),
    };
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Google sign-in failed. Please try again.');
  }
}

export async function signInWithApplePopup(keepSignedIn = false): Promise<GooglePopupAuthResult> {
  const auth = getFirebaseAuthInstance();
  await setFirebaseAuthPersistence(keepSignedIn);
  const provider = new OAuthProvider('apple.com');
  provider.addScope('email');
  provider.addScope('name');

  try {
    const credential = await signInWithPopup(auth, provider);
    const idToken = await credential.user.getIdToken();
    return {
      idToken,
      uid: credential.user.uid,
      name: credential.user.displayName?.trim() ?? '',
      email: credential.user.email?.trim().toLowerCase() ?? '',
      photoUrl: credential.user.photoURL?.trim() ?? '',
      emailVerified: Boolean(credential.user.emailVerified),
    };
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Apple ID sign-in failed. Please try again.');
  }
}

export async function signInWithEmailPassword(
  email: string,
  password: string,
  keepSignedIn = false
): Promise<User> {
  const auth = getFirebaseAuthInstance();
  await setFirebaseAuthPersistence(keepSignedIn);
  try {
    const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    try {
      await credential.user.reload();
    } catch {
      // Proceed with initial credential user if reload fails transiently
    }
    return getFirebaseCurrentUser() ?? credential.user;
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Email sign-in failed. Please check your credentials.');
  }
}

export async function signUpWithEmailPassword(
  email: string,
  password: string,
  displayName?: string
): Promise<User> {
  const auth = getFirebaseAuthInstance();
  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      email.trim().toLowerCase(),
      password
    );
    if (displayName?.trim()) {
      try {
        await updateProfile(credential.user, { displayName: displayName.trim() });
      } catch {
        // Non-fatal profile display name failure
      }
    }
    try {
      await sendEmailVerification(credential.user);
    } catch {
      // Verification email send may rate limit if retried rapidly
    }
    return credential.user;
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Could not create account. Please try again.');
  }
}

export async function resendVerificationEmailForCurrentUser(): Promise<void> {
  const user = getFirebaseCurrentUser();
  if (!user) {
    throw new Error('Sign in with your email and password first to resend your verification email.');
  }
  try {
    await sendEmailVerification(user);
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Could not resend verification email. Please try again later.');
  }
}

export async function sendResetPasswordEmail(email: string): Promise<void> {
  const auth = getFirebaseAuthInstance();
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  try {
    await sendPasswordResetEmail(auth, cleanEmail);
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Could not send password reset email.');
  }
}

export async function changeFirebaseUserPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const auth = getFirebaseAuthInstance();
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Please sign in again before changing your password.');
  }
  if (newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
  try {
    if (hasPasswordProvider) {
      if (!currentPassword) {
        throw new Error('Please enter your current password.');
      }
      const cred = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, cred);
    }
    await updatePassword(user, newPassword);
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Could not update your password.');
  }
}

export async function signOutFirebaseAuth(): Promise<void> {
  try {
    if (getApps().length === 0) return;
    const auth = getAuth(getApp());
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch {
    // Ignore Firebase sign-out errors
  }
}
