import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, KeyRound, Mail, Sprout } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatFriendlyError } from '../firebase/errors';

export const AuthPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
  const redirectParam = searchParams.get('redirect');

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const {
    firebaseUser,
    userAccount,
    isAdmin,
    needsOnboarding,
    signInWithGoogle,
    loginWithEmail,
    registerWithEmail,
    resetPassword,
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!firebaseUser) return;
    if (needsOnboarding) {
      navigate('/onboarding', { replace: true });
      return;
    }
    if (redirectParam && redirectParam.startsWith('/')) {
      navigate(redirectParam, { replace: true });
      return;
    }
    if (isAdmin) {
      navigate('/dashboard/admin', { replace: true });
    } else if (userAccount?.role === 'buyer') {
      navigate('/dashboard/buyer', { replace: true });
    } else if (userAccount?.role === 'expert') {
      navigate('/dashboard/expert', { replace: true });
    } else if (userAccount?.role === 'farmer') {
      navigate('/dashboard/farmer', { replace: true });
    }
  }, [firebaseUser, userAccount, isAdmin, needsOnboarding, navigate, redirectParam]);

  const handleGoogle = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
      showToast('success', 'Signed in with Google');
    } catch (err) {
      setErrorMsg(formatFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim()) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'reset') {
        await resetPassword(email);
        showToast('success', 'Password reset email sent', 'Check your inbox for reset instructions.');
        setMode('login');
      } else if (mode === 'register') {
        if (fullName.trim().length < 2) {
          setErrorMsg('Please enter your full name.');
          setSubmitting(false);
          return;
        }
        if (password.length < 6) {
          setErrorMsg('Password must be at least 6 characters.');
          setSubmitting(false);
          return;
        }
        await registerWithEmail(email, password, fullName);
        showToast(
          'success',
          'Account created',
          'A verification email has been sent. Please verify your email before completing onboarding.'
        );
      } else {
        await loginWithEmail(email, password);
        showToast('success', 'Welcome back to Mkulima Smart');
      }
    } catch (err) {
      setErrorMsg(formatFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="rounded-xl bg-white border border-[#dce4de] p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-2 text-[#0E3A26] mb-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0E3A26] text-[#84CC16]">
            <Sprout className="w-5 h-5" />
          </span>
          <span className="font-display text-xl uppercase tracking-wide">Mkulima Smart</span>
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#17201b]">
          {mode === 'register'
            ? 'Create Your Account'
            : mode === 'reset'
            ? 'Reset Password'
            : 'Sign In to Your Account'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          {mode === 'register'
            ? 'Join as a Farmer, Buyer, or Agricultural Expert.'
            : mode === 'reset'
            ? 'Enter your email address to receive a password reset link.'
            : 'Access your produce listings, enquiries, and expert consultations.'}
        </p>

        {mode !== 'reset' && (
          <div className="mt-6">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleGoogle()}
              className="w-full flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors disabled:opacity-60"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-slate-200" />
              <span>or with email</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 leading-relaxed"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Mary Wambui"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
              />
            </div>
          </div>

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1A6B3C] transition-colors disabled:opacity-60"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'register'
              ? 'Create Account'
              : mode === 'reset'
              ? 'Send Reset Link'
              : 'Sign In'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          {mode === 'login' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setMode('register');
                }}
                className="font-semibold text-[#0E3A26] hover:underline"
              >
                Need an account? Register
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setMode('reset');
                }}
                className="text-slate-500 hover:underline"
              >
                Forgot password?
              </button>
            </>
          )}
          {mode === 'register' && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setMode('login');
              }}
              className="font-semibold text-[#0E3A26] hover:underline"
            >
              Already registered? Sign in
            </button>
          )}
          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setMode('login');
              }}
              className="font-semibold text-[#0E3A26] hover:underline"
            >
              Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
