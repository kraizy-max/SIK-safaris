import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { isOwnerEmail } from '../src/data/safariData.ts';

const dynamicCoOwnerEmails = new Set<string>();

export function setDynamicCoOwnerEmails(emails: string[] = []): void {
  dynamicCoOwnerEmails.clear();
  for (const email of emails) {
    const clean = String(email || '').trim().toLowerCase();
    if (clean) dynamicCoOwnerEmails.add(clean);
  }
}

export function isAuthorizedOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return isOwnerEmail(clean) || dynamicCoOwnerEmails.has(clean);
}

let cachedFallbackSecret: string | null = null;

function resolveFallbackSessionSecret(): string {
  if (cachedFallbackSecret) return cachedFallbackSecret;
  const dataDir = path.resolve(process.cwd(), 'data');
  const secretPath = path.resolve(dataDir, '.session-secret');
  try {
    const existing = fs.readFileSync(secretPath, 'utf8').trim();
    if (existing.length >= 32) {
      cachedFallbackSecret = existing;
      return cachedFallbackSecret;
    }
  } catch {
    // Not created yet
  }
  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(secretPath, generated, { mode: 0o600 });
  } catch {
    // Ignore write failure in read-only env
  }
  cachedFallbackSecret = generated;
  return cachedFallbackSecret;
}

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret || resolveFallbackSessionSecret();
}


export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function verifyPlainSecret(input: string, envSecret: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(envSecret, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateResetCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashResetCode(code: string): string {
  return crypto.createHash('sha256').update(code.trim()).digest('hex');
}

export function verifyResetCode(code: string, expectedHex: string): boolean {
  const actualBuf = Buffer.from(hashResetCode(code), 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function hashEmailVerificationCode(email: string, code: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCode = code.trim();
  const salt = crypto.randomBytes(16).toString('hex');
  const digest = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${salt}:${normalizedEmail}:${normalizedCode}`)
    .digest('hex');
  return `${salt}:${digest}`;
}

export function verifyEmailVerificationCode(
  email: string,
  code: string,
  storedHash: string
): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCode = code.trim();
  const actualBuf = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${salt}:${normalizedEmail}:${normalizedCode}`)
    .digest();
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export const SESSION_COOKIE_NAME = 'sik_session';

export interface SessionPayload {
  email: string;
  role: 'owner' | 'organizer' | 'client';
  exp: number;
}

export function createSessionToken(
  email: string,
  role: 'owner' | 'organizer' | 'client',
  keepSignedIn = false
): string {
  const ttlMs = keepSignedIn ? 30 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
  const payload: SessionPayload = {
    email: email.trim().toLowerCase(),
    role,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || forwardedProto.split(',')[0]?.trim() === 'https';
}

export function setSessionCookie(
  req: Request,
  res: Response,
  token: string,
  keepSignedIn = false
): void {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
  ];
  if (keepSignedIn) {
    parts.push(`Max-Age=${30 * 24 * 60 * 60}`);
  }
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function extractCookieValue(req: Request, name: string): string | null {
  const rawCookie = req.headers.cookie;
  if (!rawCookie) return null;
  const pairs = rawCookie.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      const val = pair.slice(idx + 1).trim();
      try {
        return decodeURIComponent(val) || null;
      } catch {
        return val || null;
      }
    }
  }
  return null;
}

function isSafeCookieMutationRequest(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  if (req.headers['x-requested-with'] === 'SIKSafarisApp') {
    return true;
  }
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0]?.trim();
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

export function verifySessionToken(token?: string | null): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as Partial<SessionPayload>;
    if (
      !parsed.email ||
      (parsed.role !== 'owner' && parsed.role !== 'organizer' && parsed.role !== 'client') ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    if (parsed.role === 'owner' && !isAuthorizedOwnerEmail(parsed.email)) {
      return null;
    }
    return {
      email: parsed.email.toLowerCase(),
      role: parsed.role,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  user?: SessionPayload;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

export function extractRequestSession(req: Request): SessionPayload | null {
  const bearer = extractBearerToken(req);
  if (bearer) {
    return verifySessionToken(bearer);
  }
  const cookieToken = extractCookieValue(req, SESSION_COOKIE_NAME);
  if (!cookieToken) return null;
  if (!isSafeCookieMutationRequest(req)) return null;
  return verifySessionToken(cookieToken);
}

export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const session = extractRequestSession(req);
  if (session) {
    req.user = session;
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const session = extractRequestSession(req);
  if (!session) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = session;
  next();
}

export function requireOwner(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const session = extractRequestSession(req);
  if (!session || session.role !== 'owner' || !isAuthorizedOwnerEmail(session.email)) {
    res.status(403).json({ error: 'Owner authorization required.' });
    return;
  }
  req.user = session;
  next();
}

const TICKET_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function randomCodeChunk(len: number): string {
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += TICKET_CODE_ALPHABET[crypto.randomInt(0, TICKET_CODE_ALPHABET.length)];
  }
  return out;
}

export function generateTicketCode(prefix = 'SIK'): string {
  const cleanPrefix = (prefix || 'SIK')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
  const safePrefix = cleanPrefix.length >= 2 ? cleanPrefix : 'SIK';
  return `${safePrefix}-${randomCodeChunk(4)}-${randomCodeChunk(4)}`;
}

export function generateTicketQrToken(): string {
  return `SIK1.${crypto.randomBytes(16).toString('base64url')}`;
}

export function generateScannerDeviceCode(): string {
  return `DEV-${randomCodeChunk(4)}`;
}

export function generateScannerPairingKey(): string {
  return `${randomCodeChunk(4)}-${randomCodeChunk(4)}-${randomCodeChunk(4)}`;
}

export interface ScannerSessionPayload {
  deviceId: string;
  deviceName: string;
  role: 'scanner';
  exp: number;
}

export function createScannerToken(deviceId: string, deviceName: string): string {
  const payload: ScannerSessionPayload = {
    deviceId,
    deviceName,
    role: 'scanner',
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`scanner:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyScannerToken(token?: string | null): ScannerSessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`scanner:${encoded}`)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as Partial<ScannerSessionPayload>;
    if (
      parsed.role !== 'scanner' ||
      !parsed.deviceId ||
      !parsed.deviceName ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return {
      deviceId: parsed.deviceId,
      deviceName: parsed.deviceName,
      role: 'scanner',
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export interface CheckoutTokenPayload {
  bookingId: string;
  reference: string;
  email: string;
  exp: number;
}

export function createCheckoutToken(bookingId: string, reference: string, email: string): string {
  const payload: CheckoutTokenPayload = {
    bookingId,
    reference,
    email: email.trim().toLowerCase(),
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`checkout:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyCheckoutToken(token?: string | null): CheckoutTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`checkout:${encoded}`)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as Partial<CheckoutTokenPayload>;
    if (
      !parsed.bookingId ||
      !parsed.reference ||
      !parsed.email ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return {
      bookingId: parsed.bookingId,
      reference: parsed.reference,
      email: parsed.email,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}
