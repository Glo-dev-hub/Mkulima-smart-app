import { auth } from './config';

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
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

export function formatFriendlyError(error: unknown): string {
  if (error instanceof Error) {
    const msg = error.message;
    if (msg.startsWith('{') && msg.includes('operationType')) {
      try {
        const parsed = JSON.parse(msg) as FirestoreErrorInfo;
        if (parsed.error.includes('Missing or insufficient permissions')) {
          return 'You do not have permission for this action. Verify your email and role permissions.';
        }
        if (parsed.error.includes('Quota exceeded')) {
          return 'Daily Firestore quota exceeded. Quota resets at midnight Pacific time.';
        }
        return parsed.error;
      } catch {
        return msg;
      }
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'An account with this email already exists. Please sign in instead.';
    }
    if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
      return 'Invalid email or password. Please check your credentials and try again.';
    }
    if (msg.includes('auth/user-not-found')) {
      return 'No account found with that email address.';
    }
    if (msg.includes('auth/weak-password')) {
      return 'Password should be at least 6 characters long.';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'Google sign-in popup was closed before completing authentication.';
    }
    if (msg.includes('auth/operation-not-allowed')) {
      return 'Email/Password sign-in is not yet enabled in the Firebase Console for this project. Use Google Sign-In or enable Email/Password under Authentication > Sign-in method.';
    }
    if (msg.includes('auth/requires-recent-login')) {
      return 'Please sign out and sign back in recently before deleting your account.';
    }
    return msg;
  }
  return 'An unexpected error occurred. Please try again.';
}
