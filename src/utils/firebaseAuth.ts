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

export interface FirebaseRuntimeConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId: string;
  measurementId: string;
}

type AuthFlowContext =
  | 'signin'
  | 'signup'
  | 'reset'
  | 'google'
  | 'apple'
  | 'password-change'
  | 'verify';

// Optional bundled fallback config (AI Studio / local repo).
// Using eager import.meta.glob prevents build failures if firebase-applet-config.json
// is omitted in external GitHub/Cloudflare deployments that provide VITE_FIREBASE_* env vars.
const bundledConfigModules = import.meta.glob<{ default?: Partial<FirebaseRuntimeConfig> }>(
  '../../firebase-applet-config.json',
  { eager: true }
);
const bundledConfig: Partial<FirebaseRuntimeConfig> =
  Object.values(bundledConfigModules)[0]?.default ?? {};

function readEnvValue(key: string): string {
  const env = (import.meta.env ?? {}) as Record<string, string | boolean | undefined>;
  const raw = env[key];
  return typeof raw === 'string' ? raw.trim() : '';
}

function isMissingOrPlaceholder(val: unknown): boolean {
  if (typeof val !== 'string') return true;
  const trimmed = val.trim();
  return (
    !trimmed ||
    trimmed === 'remixed-project-id' ||
    trimmed.startsWith('YOUR_') ||
    trimmed.startsWith('MY_')
  );
}

function resolveConfigField(envKey: string, fallbackValue: unknown): string {
  const fromEnv = readEnvValue(envKey);
  if (!isMissingOrPlaceholder(fromEnv)) return fromEnv;
  if (typeof fallbackValue === 'string' && !isMissingOrPlaceholder(fallbackValue)) {
    return fallbackValue.trim();
  }
  return '';
}

export function getRuntimeFirebaseConfig(): FirebaseRuntimeConfig {
  return {
    apiKey: resolveConfigField('VITE_FIREBASE_API_KEY', bundledConfig.apiKey),
    authDomain: resolveConfigField('VITE_FIREBASE_AUTH_DOMAIN', bundledConfig.authDomain),
    projectId: resolveConfigField('VITE_FIREBASE_PROJECT_ID', bundledConfig.projectId),
    storageBucket: resolveConfigField('VITE_FIREBASE_STORAGE_BUCKET', bundledConfig.storageBucket),
    messagingSenderId: resolveConfigField(
      'VITE_FIREBASE_MESSAGING_SENDER_ID',
      bundledConfig.messagingSenderId
    ),
    appId: resolveConfigField('VITE_FIREBASE_APP_ID', bundledConfig.appId),
    firestoreDatabaseId: resolveConfigField(
      'VITE_FIREBASE_FIRESTORE_DATABASE_ID',
      bundledConfig.firestoreDatabaseId
    ),
    measurementId: resolveConfigField('VITE_FIREBASE_MEASUREMENT_ID', bundledConfig.measurementId),
  };
}

function getMissingFirebaseEnvKeys(cfg: FirebaseRuntimeConfig): string[] {
  const missing: string[] = [];
  if (isMissingOrPlaceholder(cfg.apiKey)) missing.push('VITE_FIREBASE_API_KEY');
  if (isMissingOrPlaceholder(cfg.authDomain)) missing.push('VITE_FIREBASE_AUTH_DOMAIN');
  if (isMissingOrPlaceholder(cfg.projectId)) missing.push('VITE_FIREBASE_PROJECT_ID');
  if (isMissingOrPlaceholder(cfg.appId)) missing.push('VITE_FIREBASE_APP_ID');
  return missing;
}

export function isFirebaseConfigured(): boolean {
  return getMissingFirebaseEnvKeys(getRuntimeFirebaseConfig()).length === 0;
}

export function isGoogleSignInConfigured(): boolean {
  if (!isFirebaseConfigured()) return false;
  return readEnvValue('VITE_ENABLE_GOOGLE_SIGNIN').toLowerCase() !== 'false';
}

export function isAppleSignInConfigured(): boolean {
  if (!isFirebaseConfigured()) return false;
  // Apple Sign-In requires Apple Developer Services ID + private key setup in Firebase Auth.
  // Keep it hidden on static deployments unless explicitly enabled via VITE_ENABLE_APPLE_SIGNIN=true.
  return readEnvValue('VITE_ENABLE_APPLE_SIGNIN').toLowerCase() === 'true';
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let connectionCheckPromise: Promise<void> | null = null;

function getCurrentHostname(): string {
  return typeof window !== 'undefined' && window.location?.hostname
    ? window.location.hostname
    : 'this domain';
}

function logFirebaseConfigFailure(context: string, details: unknown): void {
  console.error(`[Firebase Configuration Error] ${context}:`, details);
}

class FriendlyAuthError extends Error {
  readonly isFriendlyAuthError = true;
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'FriendlyAuthError';
    this.code = code;
  }
}

export function getFirebaseApp(): FirebaseApp {
  if (!cachedApp) {
    const cfg = getRuntimeFirebaseConfig();
    const missingKeys = getMissingFirebaseEnvKeys(cfg);
    if (missingKeys.length > 0) {
      logFirebaseConfigFailure('Missing required Firebase environment variables', {
        missingKeys,
        hasApiKey: Boolean(cfg.apiKey),
        authDomain: cfg.authDomain || null,
        projectId: cfg.projectId || null,
        hasAppId: Boolean(cfg.appId),
      });
      throw new FriendlyAuthError(
        `Firebase configuration is missing (${missingKeys.join(', ')}). Check your Cloudflare Pages environment variables.`
      );
    }

    try {
      const appConfig: Record<string, string> = {
        apiKey: cfg.apiKey,
        authDomain: cfg.authDomain,
        projectId: cfg.projectId,
        appId: cfg.appId,
      };
      if (cfg.storageBucket) appConfig.storageBucket = cfg.storageBucket;
      if (cfg.messagingSenderId) appConfig.messagingSenderId = cfg.messagingSenderId;
      if (cfg.measurementId) appConfig.measurementId = cfg.measurementId;

      cachedApp = getApps().length > 0 ? getApp() : initializeApp(appConfig);
    } catch (err) {
      logFirebaseConfigFailure('Failed to initialize Firebase App', err);
      throw new FriendlyAuthError(
        'Could not initialize Firebase Authentication. Check the browser console for configuration details.'
      );
    }
  }
  return cachedApp;
}

export function getFirebaseAuthInstance(): Auth {
  if (!cachedAuth) {
    try {
      cachedAuth = getAuth(getFirebaseApp());
    } catch (err) {
      if (err instanceof FriendlyAuthError) throw err;
      logFirebaseConfigFailure('Failed to initialize Firebase Auth', err);
      throw new FriendlyAuthError(
        'Could not start Firebase Authentication. Check the browser console for details.'
      );
    }
  }
  return cachedAuth;
}

export function getFirestoreDb(): Firestore {
  if (!cachedDb) {
    const cfg = getRuntimeFirebaseConfig();
    try {
      const app = getFirebaseApp();
      cachedDb = cfg.firestoreDatabaseId
        ? getFirestore(app, cfg.firestoreDatabaseId)
        : getFirestore(app);
    } catch (err) {
      if (err instanceof FriendlyAuthError) throw err;
      logFirebaseConfigFailure('Failed to initialize Cloud Firestore', {
        firestoreDatabaseId: cfg.firestoreDatabaseId || null,
        error: err,
      });
      throw new FriendlyAuthError(
        'Could not connect to Cloud Firestore. Check the browser console for details.'
      );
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

export function currentFirebaseUserHasPasswordProvider(): boolean {
  const user = getFirebaseCurrentUser();
  if (!user) return false;
  return user.providerData.some((p) => p.providerId === 'password');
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

function extractFirebaseAuthCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = String((err as { code?: unknown }).code ?? '').trim();
    if (code) return code;
  }
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const match = msg.match(/\bauth\/[a-z0-9-]+/i);
  return match ? match[0].toLowerCase() : '';
}

function mapFirebaseAuthError(
  err: unknown,
  fallbackMessage: string,
  context?: AuthFlowContext
): Error {
  if (err instanceof FriendlyAuthError) {
    return err;
  }

  const code = extractFirebaseAuthCode(err);
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const hostname = getCurrentHostname();
  const projectId = getRuntimeFirebaseConfig().projectId || 'unknown-project';

  const expectedCredentialCodes = new Set([
    'auth/wrong-password',
    'auth/user-not-found',
    'auth/invalid-credential',
    'auth/invalid-email',
    'auth/missing-email',
    'auth/missing-password',
    'auth/email-already-in-use',
    'auth/weak-password',
    'auth/popup-closed-by-user',
    'auth/cancelled-popup-request',
    'auth/requires-recent-login',
    'auth/account-exists-with-different-credential',
    'auth/expired-action-code',
    'auth/invalid-action-code',
    'auth/user-disabled',
  ]);

  const logDetails = {
    context: context ?? 'auth',
    code: code || 'unknown',
    message: rawMessage,
    hostname,
    projectId,
    error: err,
  };

  if (code && expectedCredentialCodes.has(code)) {
    console.warn('[Firebase Auth]', logDetails);
  } else {
    console.error('[Firebase Auth Error]', logDetails);
  }

  switch (code) {
    case 'auth/wrong-password':
      return new FriendlyAuthError(
        'Incorrect password. Please try again or click "Forgot password?" to reset it.',
        code
      );

    case 'auth/user-not-found':
      return new FriendlyAuthError(
        'No account was found with this email address. Double-check your email or click "Sign up" to create one.',
        code
      );

    case 'auth/invalid-credential':
      return new FriendlyAuthError(
        'Invalid email or password, or no password has been set for this account yet. Check your credentials, click "Forgot password?" to reset, or use "Continue with Google" if you signed up with Google.',
        code
      );

    case 'auth/invalid-email':
      return new FriendlyAuthError(
        'Invalid email address format. Please enter a valid email address (for example, name@example.com).',
        code
      );

    case 'auth/missing-email':
      return new FriendlyAuthError('Please enter your email address.', code);

    case 'auth/missing-password':
      return new FriendlyAuthError('Please enter your password.', code);

    case 'auth/too-many-requests':
      return new FriendlyAuthError(
        'Too many attempts. Sign-in requests are temporarily blocked for this account — wait a few minutes or reset your password.',
        code
      );

    case 'auth/network-request-failed':
      return new FriendlyAuthError(
        'Network error: could not reach the authentication server. Check your internet connection, VPN, or browser blocker and try again.',
        code
      );

    case 'auth/unauthorized-domain':
      return new FriendlyAuthError(
        `Sign-in is not authorized on "${hostname}". Add "${hostname}" under Firebase Console → Authentication → Settings → Authorized domains.`,
        code
      );

    case 'auth/operation-not-allowed':
      if (context === 'google') {
        return new FriendlyAuthError(
          'Google sign-in is disabled in Firebase Authentication. Enable Google under Firebase Console → Authentication → Sign-in method.',
          code
        );
      }
      if (context === 'apple') {
        return new FriendlyAuthError(
          'Apple sign-in is not enabled in Firebase Authentication. Configure your Apple Services ID and enable Apple under Firebase Console → Authentication → Sign-in method.',
          code
        );
      }
      return new FriendlyAuthError(
        'Email/Password sign-in is not enabled in Firebase Authentication. Enable the Email/Password provider under Firebase Console → Authentication → Sign-in method.',
        code
      );

    case 'auth/email-already-in-use':
      return new FriendlyAuthError(
        'An account with this email already exists. Switch to "Sign in" or use "Forgot password?".',
        code
      );

    case 'auth/weak-password':
      return new FriendlyAuthError('Password is too weak. Please choose at least 6 characters.', code);

    case 'auth/user-disabled':
      return new FriendlyAuthError(
        'This account has been disabled. Please contact support for assistance.',
        code
      );

    case 'auth/requires-recent-login':
      return new FriendlyAuthError(
        'For your security, please sign out and sign back in before changing your password.',
        code
      );

    case 'auth/popup-closed-by-user':
      return new FriendlyAuthError(
        'Sign-in popup was closed before completing. Please try again.',
        code
      );

    case 'auth/cancelled-popup-request':
      return new FriendlyAuthError(
        'Another sign-in window was opened. Please retry once.',
        code
      );

    case 'auth/popup-blocked':
      return new FriendlyAuthError(
        'Your browser blocked the sign-in popup window. Please allow pop-ups for this site and try again.',
        code
      );

    case 'auth/account-exists-with-different-credential':
      return new FriendlyAuthError(
        'An account with this email already exists using a different sign-in method (such as Google or Email & Password).',
        code
      );

    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid':
    case 'auth/configuration-not-found':
    case 'auth/app-not-authorized':
    case 'auth/app-deleted':
    case 'auth/invalid-app-credential':
    case 'auth/invalid-tenant-id':
      return new FriendlyAuthError(
        `Firebase Auth configuration error (${code}). Verify your VITE_FIREBASE_* environment variables match your Firebase web app.`,
        code
      );

    case 'auth/unauthorized-continue-uri':
    case 'auth/invalid-continue-uri':
    case 'auth/missing-continue-uri':
      return new FriendlyAuthError(
        `Authentication redirect error (${code}). Ensure "${hostname}" is added to Firebase Authorized domains.`,
        code
      );

    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return new FriendlyAuthError(
        'This verification or password reset link has expired or was already used. Please request a new link.',
        code
      );

    case 'auth/quota-exceeded':
      return new FriendlyAuthError(
        'Authentication request limit reached. Please wait a few minutes and try again.',
        code
      );

    case 'auth/internal-error':
      return new FriendlyAuthError(
        'Firebase Authentication returned an internal error (auth/internal-error). Check the browser console for details and confirm your providers and authorized domains.',
        code
      );

    default:
      if (!code && rawMessage) {
        return new FriendlyAuthError(rawMessage);
      }
      return new FriendlyAuthError(code ? `${fallbackMessage} (${code})` : fallbackMessage, code);
  }
}

export function getFriendlyUserErrorMessage(err: unknown, fallbackMessage: string): string {
  if (
    err instanceof FriendlyAuthError ||
    (err && typeof err === 'object' && 'isFriendlyAuthError' in err)
  ) {
    return err instanceof Error && err.message ? err.message : fallbackMessage;
  }

  // If a raw Firebase Auth error reaches UI handlers without mapFirebaseAuthError, map & log it now.
  const authCode = extractFirebaseAuthCode(err);
  if (authCode) {
    return mapFirebaseAuthError(err, fallbackMessage).message;
  }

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
          return 'Service request limit reached. Please wait a moment and try again.';
        }
        if (/permission|insufficient/i.test(inner)) {
          return 'You do not have permission to complete this action. Make sure you are signed in with an authorized account.';
        }
        if (/offline|unavailable|network|failed to get document/i.test(inner)) {
          return 'Unable to reach Cloud Firestore right now. Please check your internet connection and try again.';
        }
        return inner || fallbackMessage;
      }
    } catch {
      // Non-JSON error text
    }
  }

  if (/permission[_ -]?denied|missing or insufficient permissions/i.test(trimmed)) {
    console.error('[Firebase Permission Error]', err);
    return 'You do not have permission to complete this action. Please make sure you are signed in with an authorized account.';
  }

  if (/quota exceeded|resource-exhausted/i.test(trimmed)) {
    console.error('[Firebase Quota Error]', err);
    return 'Service rate limit reached. Please wait a moment and try again.';
  }

  if (/client is offline|network-request-failed|failed to get document/i.test(trimmed)) {
    console.error('[Firebase Network Error]', err);
    return 'Unable to connect right now. Please check your internet connection and try again.';
  }

  return trimmed;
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
  if (!isFirebaseConfigured()) {
    return false;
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
  if (!isGoogleSignInConfigured()) {
    console.error('[Firebase Auth Error] Google sign-in attempted while disabled or unconfigured.');
    throw new FriendlyAuthError(
      'Google sign-in is disabled for this deployment. Enable Google in Firebase Authentication or check VITE_ENABLE_GOOGLE_SIGNIN.'
    );
  }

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
    throw mapFirebaseAuthError(err, 'Google sign-in failed. Please try again.', 'google');
  }
}

export async function signInWithApplePopup(keepSignedIn = false): Promise<GooglePopupAuthResult> {
  if (!isAppleSignInConfigured()) {
    console.error(
      '[Firebase Auth Error] Apple sign-in requires Apple Developer Services ID configuration and VITE_ENABLE_APPLE_SIGNIN=true.'
    );
    throw new FriendlyAuthError(
      'Apple sign-in is not configured yet for this site. Please sign in with Email/Password or Google.'
    );
  }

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
    throw mapFirebaseAuthError(err, 'Apple ID sign-in failed. Please try again.', 'apple');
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
    throw mapFirebaseAuthError(err, 'Email sign-in failed. Please check your credentials.', 'signin');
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
    } catch (verifyErr) {
      console.error('[Firebase Auth Verification Email Error]', verifyErr);
    }
    return credential.user;
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Could not create account. Please try again.', 'signup');
  }
}

export async function resendVerificationEmailForCurrentUser(): Promise<void> {
  const user = getFirebaseCurrentUser();
  if (!user) {
    throw new FriendlyAuthError(
      'Sign in with your email and password first to resend your verification email.'
    );
  }
  try {
    await sendEmailVerification(user);
  } catch (err) {
    throw mapFirebaseAuthError(
      err,
      'Could not resend verification email. Please try again later.',
      'verify'
    );
  }
}

export async function sendResetPasswordEmail(email: string): Promise<void> {
  const auth = getFirebaseAuthInstance();
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new FriendlyAuthError('Please enter a valid email address.');
  }
  try {
    await sendPasswordResetEmail(auth, cleanEmail);
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Could not send password reset email.', 'reset');
  }
}

export async function changeFirebaseUserPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const auth = getFirebaseAuthInstance();
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new FriendlyAuthError('Please sign in again before changing your password.');
  }
  if (newPassword.length < 6) {
    throw new FriendlyAuthError('New password must be at least 6 characters.');
  }
  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
  try {
    if (hasPasswordProvider) {
      if (!currentPassword) {
        throw new FriendlyAuthError('Please enter your current password.');
      }
      const cred = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, cred);
    }
    await updatePassword(user, newPassword);
  } catch (err) {
    throw mapFirebaseAuthError(err, 'Could not update your password.', 'password-change');
  }
}

export async function signOutFirebaseAuth(): Promise<void> {
  try {
    if (getApps().length === 0) return;
    const auth = getAuth(getApp());
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch (err) {
    console.error('[Firebase Auth Sign-Out Error]', err);
  }
}
