import { createRemoteJWKSet, jwtVerify } from 'jose';
import { HttpError } from './http.js';
import type { ApiRequest } from './http.js';
import type { OwnerRole } from './supabaseAdmin.js';

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

const DEFAULT_PROJECT_ID = 'mkulima-smart-3a960';
const DEFAULT_DATABASE_ID = 'ai-studio-18a44f99-5caf-4758-98bd-e36579235e70';
const BOOTSTRAP_ADMIN_EMAIL = 'glorybosire34@gmail.com';

export interface VerifiedCallerContext {
  uid: string;
  email: string;
  emailVerified: boolean;
  idToken: string;
  hasUserProfile: boolean;
  userRole: OwnerRole | null;
  accountStatus: 'active' | 'suspended' | null;
  isAdmin: boolean;
  isVerifiedExpert: boolean;
}

export function getFirebaseServerConfig(): { projectId: string; databaseId: string } {
  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    DEFAULT_PROJECT_ID
  ).trim();
  const databaseId = (
    process.env.FIREBASE_FIRESTORE_DATABASE_ID ||
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    DEFAULT_DATABASE_ID
  ).trim();
  return { projectId, databaseId };
}

type FirestoreValue =
  | { stringValue: string }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

function decodeFirestoreValue(val: FirestoreValue): unknown {
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((v) => decodeFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

export async function fetchFirestoreDocument(
  documentPath: string,
  idToken: string,
  options?: { suppressPermissionDenied?: boolean }
): Promise<Record<string, unknown> | null> {
  const { projectId, databaseId } = getFirebaseServerConfig();
  const cleanPath = documentPath.replace(/^\/+/, '');
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/${cleanPath}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (response.status === 404) {
    return null;
  }
  if (response.status === 403) {
    if (options?.suppressPermissionDenied) {
      return null;
    }
    throw new HttpError(403, 'Permission denied while reading Firestore authorization record.');
  }
  if (!response.ok) {
    throw new HttpError(502, `Failed to verify Firestore record (HTTP ${response.status}).`);
  }

  const json = (await response.json()) as { fields?: Record<string, FirestoreValue> };
  const parsed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(json.fields || {})) {
    parsed[key] = decodeFirestoreValue(value);
  }
  return parsed;
}

function extractBearerToken(req: ApiRequest): string {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') {
    throw new HttpError(401, 'Missing Authorization Bearer token.');
  }
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    throw new HttpError(401, 'Malformed Authorization header.');
  }
  return match[1].trim();
}

export async function verifyCallerContext(req: ApiRequest): Promise<VerifiedCallerContext> {
  const idToken = extractBearerToken(req);
  const { projectId } = getFirebaseServerConfig();

  let payload: Record<string, unknown>;
  try {
    const verified = await jwtVerify(idToken, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });
    payload = verified.payload as Record<string, unknown>;
  } catch {
    throw new HttpError(401, 'Invalid or expired Firebase authentication token.');
  }

  const uid = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const emailVerified = payload.email_verified === true;

  if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
    throw new HttpError(401, 'Token is missing a valid user ID.');
  }
  if (!emailVerified) {
    throw new HttpError(403, 'Verify your email address before uploading or accessing media.');
  }

  const [userDoc, adminDoc, expertDoc] = await Promise.all([
    fetchFirestoreDocument(`users/${uid}`, idToken),
    fetchFirestoreDocument(`admins/${uid}`, idToken, { suppressPermissionDenied: true }),
    fetchFirestoreDocument(`expertProfiles/${uid}`, idToken, { suppressPermissionDenied: true }),
  ]);

  const rawStatus = userDoc?.status;
  const accountStatus: 'active' | 'suspended' | null =
    rawStatus === 'suspended' ? 'suspended' : rawStatus === 'active' ? 'active' : null;

  if (accountStatus === 'suspended') {
    throw new HttpError(403, 'Suspended accounts cannot upload or manage media.');
  }

  const isAdmin = email === BOOTSTRAP_ADMIN_EMAIL || Boolean(adminDoc);
  const isVerifiedExpert = Boolean(expertDoc && expertDoc.verified === true);

  const rawRole = userDoc?.role;
  let userRole: OwnerRole | null = null;
  if (isAdmin) {
    userRole = 'admin';
  } else if (rawRole === 'farmer' || rawRole === 'buyer' || rawRole === 'expert' || rawRole === 'admin') {
    userRole = rawRole;
  }

  return {
    uid,
    email,
    emailVerified,
    idToken,
    hasUserProfile: Boolean(userDoc),
    userRole,
    accountStatus,
    isAdmin,
    isVerifiedExpert,
  };
}
