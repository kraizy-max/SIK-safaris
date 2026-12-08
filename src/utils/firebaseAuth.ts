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

function isMissingOrPlaceholder(val: unknown): boolean {
  if (typeof val !== 'string') return true;
  const trimmed = val.trim();
  return !trimmed || trimmed === 'remixed-project-id' || trimmed.startsWith('YOUR_');
}

function logFirebaseConfigFailure(context: string, details: unknown): void {
  console.error(`[Firebase Configuration Error] ${context}:`, details);
}

export function getFirebaseApp(): FirebaseApp {
  if (!cachedApp) {
    if (
      !firebaseConfig ||
      isMissingOrPlaceholder(firebaseConfig.apiKey) ||
      isMissingOrPlaceholder(firebaseConfig.projectId) ||
      isMissingOrPlaceholder(firebaseConfig.appId)
    ) {
      logFirebaseConfigFailure('Invalid or incomplete firebase-applet-config.json', {
        hasApiKey: Boolean(firebaseConfig?.apiKey),
        projectId: firebaseConfig?.projectId ?? null,
        hasAppId: Boolean(firebaseConfig?.appId),
      });
      throw new Error('Account and cloud services are temporarily unavailable. Please try again later.');
    }
    try {
      cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    } catch (err) {
      logFirebaseConfigFailure('Failed to initialize Firebase App', err);
      throw new Error('Account and cloud services are temporarily unavailable. Please try again later.');
    }
  }
  return cachedApp;
}

export function getFirebaseAuthInstance(): Auth {
  if (!cachedAuth) {
    try {
      cachedAuth = getAuth(getFirebaseApp());
    } catch (err) {
      logFirebaseConfigFailure('Failed to initialize Firebase Auth', err);
      throw new Error('Sign-in service is temporarily unavailable. Please try again later.');
    }
  }
  return cachedAuth;
}

export function getFirestoreDb(): Firestore {
  if (!cachedDb) {
    try {
      const app = getFirebaseApp();
      cachedDb = firebaseConfig.firestoreDatabaseId
        ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
        : getFirestore(app);
    } catch (err) {
      logFirebaseConfigFailure('Failed to initialize Cloud Firestore', {
        firestoreDatabaseId: firebaseConfig?.firestoreDatabaseId ?? null,
        error: err,
      });
      throw new Error('Data sync service is temporarily unavailable. Please try again later.');
    }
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

const TECHNICAL_FIREBASE_PATTERN =
  /firebase|firestore|auth\/|firestore\/|firebaseConfig|firestoreDatabaseId|api[_ -]?key|permission[_ -]?denied|missing or insufficient permissions|quota exceeded|resource-exhausted|client is offline|unauthorized-domain|operation-not-allowed|configuration-not-found|app-not-authorized|invalid-app-credential|invalid-tenant-id|internal-error/i;

export function getFriendlyUserErrorMessage(err: unknown, fallbackMessage: string): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const trimmed = raw.trim();
  if (!trimmed) return fallbackMessage;

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: unknown;
        operationType?: unknown;
        path?: unknown;
      };
      if (parsed && typeof parsed === 'object' && 'error' in parsed) {
        console.error('[Firebase Operation Technical Details]', parsed);
        const inner = typeof parsed.error === 'string' ? parsed.error : '';
        if (/quota|resource-exhausted|cooldown/i.test(inner)) {
          return 'Our service is temporarily busy. Please wait a moment and try again.';
        }
        if (/permission|insufficient/i.test(inner)) {
          return 'You do not have permission to complete this action. Please make sure you are signed in with an authorized account.';
        }
        if (/offline|unavailable|network|failed to get document/i.test(inner)) {
          return 'Unable to connect right now. Please check your internet connection and try again.';
        }
        if (/config|api.?key|project|database|not-found/i.test(inner)) {
          return 'This service is temporarily unavailable. Please try again later or contact support.';
        }
        return fallbackMessage;
      }
    } catch {
      // Non-JSON error text
    }
  }

  if (TECHNICAL_FIREBASE_PATTERN.test(trimmed)) {
    console.error('[Firebase Technical Error]', err);
    if (/quota|resource-exhausted|cooldown|too-many-requests/i.test(trimmed)) {
      return 'Our service is temporarily busy. Please wait a moment and try again.';
    }
    if (/permission|insufficient/i.test(trimmed)) {
      return 'You do not have permission to complete this action. Please make sure you are signed in with an authorized account.';
    }
    if (/offline|network|unavailable|failed to get document/i.test(trimmed)) {
      return 'Unable to connect right now. Please check your internet connection and try again.';
    }
    if (/operation-not-allowed|unauthorized-domain|configuration|api.?key|app-not-authorized|firebase console|firebase authentication/i.test(trimmed)) {
      return 'This feature is temporarily unavailable right now. Please try another option or contact support.';
    }
    return fallbackMessage;
  }

  return trimmed;
}

function mapFirebaseAuthError(err: unknown, fallbackMessage: string): Error {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');

  switch (code) {
    case 'auth/invalid-email':
      return new Error('Please enter a valid email address.');
    case 'auth/user-disabled':
      console.warn('[Firebase Auth] Disabled account attempted sign-in:', { code });
      return new Error('This account has been disabled. Please contact support for assistance.');
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return new Error('Invalid email or password. Please check your details or reset your password.');
    case 'auth/email-already-in-use':
      return new Error('An account with this email already exists. Please sign in instead.');
    case 'auth/weak-password':
      return new Error('Password must be at least 6 characters.');
    case 'auth/too-many-requests':
      return new Error('Too many attempts. Please wait a few minutes and try again.');
    case 'auth/operation-not-allowed':
      console.warn(
        '[Firebase Auth Warning] Email/Password or selected sign-in provider is not enabled in Firebase Console (Authentication → Sign-in method). Falling back or advising setup:',
        { code, message: rawMessage, error: err }
      );
      return new Error(
        'Email & Password sign-in is not enabled yet in your Firebase Console. Please enable Email/Password under Authentication → Sign-in method in your Firebase project.'
      );
    case 'auth/requires-recent-login':
      return new Error('For your security, please sign out and sign back in before changing your password.');
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return new Error('Sign-in was cancelled before completing. Please try again.');
    case 'auth/popup-blocked':
      return new Error('Your browser blocked the sign-in window. Please allow pop-ups for this site and try again.');
    case 'auth/unauthorized-domain':
      console.error(
        '[Firebase Configuration Error] Current domain is not authorized in Firebase Authentication settings:',
        {
          code,
          origin: typeof window !== 'undefined' ? window.location.origin : 'unknown',
          message: rawMessage,
          error: err,
        }
      );
      return new Error(
        'Sign-in is not available from this web address right now. Please contact support for assistance.'
      );
    case 'auth/configuration-not-found':
    case 'auth/invalid-api-key':
    case 'auth/app-not-authorized':
    case 'auth/app-deleted':
    case 'auth/invalid-app-credential':
    case 'auth/invalid-tenant-id':
    case 'auth/unauthorized-continue-uri':
    case 'auth/invalid-continue-uri':
    case 'auth/missing-continue-uri':
    case 'auth/missing-android-pkg-name':
    case 'auth/missing-ios-bundle-id':
    case 'auth/rejected-credential':
      console.error('[Firebase Configuration Error] Firebase Auth setup failure:', {
        code,
        message: rawMessage,
        error: err,
      });
      return new Error(
        'Sign-in is temporarily unavailable due to a service setup issue. Please try again later or contact support.'
      );
    case 'auth/network-request-failed':
      console.warn('[Firebase Auth] Network failure:', { code, message: rawMessage });
      return new Error('Unable to connect right now. Please check your internet connection and try again.');
    case 'auth/internal-error':
    case 'auth/quota-exceeded':
      console.error('[Firebase Auth Service Error]:', { code, message: rawMessage, error: err });
      return new Error('Sign-in service is temporarily busy. Please try again in a few minutes.');
    case 'auth/account-exists-with-different-credential':
      return new Error(
        'An account with this email already exists using a different sign-in method (such as Google or Email & Password).'
      );
    default:
      if (!code && rawMessage && !TECHNICAL_FIREBASE_PATTERN.test(rawMessage)) {
        return new Error(rawMessage);
      }
      console.error('[Firebase Auth Technical Error]:', {
        code: code || 'unknown',
        message: rawMessage,
        error: err,
      });
      return new Error(fallbackMessage);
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
        console.error(
          '[Firebase Configuration Error] Please check your Firebase configuration (Firestore client is offline):',
          error
        );
      } else {
        console.error('[Firebase Connection Check Error]:', error);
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
