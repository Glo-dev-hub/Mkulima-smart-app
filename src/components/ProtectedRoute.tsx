import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { MailCheck, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { useToast } from '../context/ToastContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const {
    authReady,
    loading,
    firebaseUser,
    userAccount,
    isAdmin,
    needsOnboarding,
    sendVerificationEmail,
    refreshProfile,
    logout,
  } = useAuth();
  const location = useLocation();
  const { showToast } = useToast();

  if (!authReady || loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 mx-auto rounded-full border-2 border-[#0E3A26] border-t-transparent animate-spin" />
          <p className="mt-3 text-sm text-slate-600">Checking account session...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to={`/auth?mode=login&redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (!firebaseUser.emailVerified) {
    return (
      <div className="mx-auto max-w-lg my-16 px-4">
        <div className="rounded-xl bg-white border border-[#dce4de] p-6 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <MailCheck className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-[#17201b]">Verify Your Email Address</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            We sent a verification link to <strong>{firebaseUser.email}</strong>. Verify your
            email to protect marketplace and consultation records.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={async () => {
                await refreshProfile();
                showToast('info', 'Checked verification status');
              }}
              className="rounded-lg bg-[#0E3A26] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1A6B3C]"
            >
              I Have Verified
            </button>
            <button
              type="button"
              onClick={async () => {
                await sendVerificationEmail();
                showToast('success', 'Verification email sent');
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Resend Email
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (needsOnboarding && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }

  if (userAccount?.status === 'suspended' && !isAdmin) {
    return (
      <div className="mx-auto max-w-lg my-16 px-4">
        <div className="rounded-xl bg-white border border-red-200 p-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-700">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Account Suspended</h2>
          <p className="mt-2 text-sm text-slate-600">
            Your Mkulima Smart account is currently suspended by administration. Contact support if
            you believe this is an error.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const effectiveRole: UserRole = isAdmin ? 'admin' : userAccount?.role || 'farmer';
    if (!allowedRoles.includes(effectiveRole) && !(isAdmin && allowedRoles.includes('admin'))) {
      const target = isAdmin
        ? '/dashboard/admin'
        : effectiveRole === 'buyer'
        ? '/dashboard/buyer'
        : effectiveRole === 'expert'
        ? '/dashboard/expert'
        : '/dashboard/farmer';
      return <Navigate to={target} replace />;
    }
  }

  return <>{children}</>;
};
