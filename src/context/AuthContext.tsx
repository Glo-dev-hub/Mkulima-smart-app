import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase/config';
import {
  createUserAccount,
  deleteUserFirestoreRecords,
  getBuyerProfile,
  getExpertProfile,
  getFarmerProfile,
  getUserAccount,
} from '../services/firestoreService';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  BuyerProfile,
  ExpertProfile,
  FarmerProfile,
  UserAccount,
} from '../types';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  userAccount: UserAccount | null;
  farmerProfile: FarmerProfile | null;
  buyerProfile: BuyerProfile | null;
  expertProfile: ExpertProfile | null;
  isAdmin: boolean;
  isVerifiedExpert: boolean;
  needsOnboarding: boolean;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, fullName: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [farmerProfile, setFarmerProfile] = useState<FarmerProfile | null>(null);
  const [buyerProfile, setBuyerProfile] = useState<BuyerProfile | null>(null);
  const [expertProfile, setExpertProfile] = useState<ExpertProfile | null>(null);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadUserRecords = useCallback(async (fbUser: FirebaseUser | null) => {
    if (!fbUser) {
      setUserAccount(null);
      setFarmerProfile(null);
      setBuyerProfile(null);
      setExpertProfile(null);
      setHasAdminDoc(false);
      return;
    }

    try {
      const [account, adminSnap] = await Promise.all([
        getUserAccount(fbUser.uid).catch(() => null),
        getDoc(doc(db, 'admins', fbUser.uid)).catch(() => null),
      ]);

      const isBootstrapAdmin =
        fbUser.emailVerified && fbUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
      setHasAdminDoc(Boolean(adminSnap?.exists()) || Boolean(isBootstrapAdmin));

      if (!account && isBootstrapAdmin) {
        // Automatically provision initial Admin profile record on first verified login
        await createUserAccount(fbUser.uid, {
          fullName: fbUser.displayName || 'Mkulima Smart Admin',
          email: fbUser.email || BOOTSTRAP_ADMIN_EMAIL,
          phone: '+254700000000',
          role: 'admin',
          county: 'Nairobi',
          subCounty: 'Headquarters',
          photoUrl: fbUser.photoURL || '',
          profileCompleted: true,
        }).catch(() => {});
        const created = await getUserAccount(fbUser.uid).catch(() => null);
        setUserAccount(created);
      } else {
        setUserAccount(account);
      }

      const activeRole = account?.role;
      if (activeRole === 'farmer') {
        const fp = await getFarmerProfile(fbUser.uid).catch(() => null);
        setFarmerProfile(fp);
        setBuyerProfile(null);
        setExpertProfile(null);
      } else if (activeRole === 'buyer') {
        const bp = await getBuyerProfile(fbUser.uid).catch(() => null);
        setBuyerProfile(bp);
        setFarmerProfile(null);
        setExpertProfile(null);
      } else if (activeRole === 'expert') {
        const ep = await getExpertProfile(fbUser.uid).catch(() => null);
        setExpertProfile(ep);
        setFarmerProfile(null);
        setBuyerProfile(null);
      } else {
        setFarmerProfile(null);
        setBuyerProfile(null);
        setExpertProfile(null);
      }
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setLoading(true);
      setFirebaseUser(fbUser);
      await loadUserRecords(fbUser);
      setAuthReady(true);
      setLoading(false);
    });
    return unsub;
  }, [loadUserRecords]);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload().catch(() => {});
      setFirebaseUser(auth.currentUser);
      await loadUserRecords(auth.currentUser);
    }
  }, [loadUserRecords]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerWithEmail = useCallback(async (email: string, password: string, fullName: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: fullName.trim() });
    await sendEmailVerification(cred.user).catch(() => {});
  }, []);

  const sendVerificationEmail = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const deleteAccount = useCallback(async () => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const role = userAccount?.role || 'farmer';
    await deleteUserFirestoreRecords(uid, role);
    await deleteUser(auth.currentUser);
  }, [userAccount?.role]);

  const isAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    (hasAdminDoc ||
      userAccount?.role === 'admin' ||
      firebaseUser?.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase());

  const isVerifiedExpert =
    Boolean(firebaseUser?.emailVerified) &&
    userAccount?.role === 'expert' &&
    Boolean(expertProfile?.verified);

  const needsOnboarding = Boolean(firebaseUser && !loading && !userAccount && !isAdmin);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        userAccount,
        farmerProfile,
        buyerProfile,
        expertProfile,
        isAdmin,
        isVerifiedExpert,
        needsOnboarding,
        loading,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        sendVerificationEmail,
        resetPassword,
        logout,
        deleteAccount,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
