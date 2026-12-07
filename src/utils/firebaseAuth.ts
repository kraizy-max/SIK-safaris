import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  OAuthProvider,
  User,
  getAuth,
  signInWithPopup,
  signOut,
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
}

export async function signInWithGooglePopup(): Promise<GooglePopupAuthResult> {
  const auth = getFirebaseAuthInstance();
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
    };
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Google sign-in popup was closed before completing.');
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('Your browser blocked the Google sign-in popup. Allow popups for this site and try again.');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error('This app domain is not yet authorized in Firebase Authentication settings.');
    }
    throw new Error(
      err instanceof Error ? err.message : 'Google sign-in failed. Please try again.'
    );
  }
}

export async function signInWithApplePopup(): Promise<GooglePopupAuthResult> {
  const auth = getFirebaseAuthInstance();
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
    };
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Apple sign-in was cancelled before completing.');
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('Your browser blocked the Apple sign-in popup. Allow popups for this site and try again.');
    }
    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'Sign in with Apple is not enabled yet in Firebase Console (Authentication → Sign-in method → Apple).'
      );
    }
    if (code === 'auth/account-exists-with-different-credential') {
      throw new Error(
        'An account with this email already exists using another sign-in method (such as Google or email/password).'
      );
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error('This app domain is not yet authorized in Firebase Authentication settings.');
    }
    throw new Error(
      err instanceof Error ? err.message : 'Apple ID sign-in failed. Please try again.'
    );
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
