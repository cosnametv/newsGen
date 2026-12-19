import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, LogIn, Wand2 } from 'lucide-react';
import { GenZTVLogo } from './GenZTVLogo';
import { SITE } from '../config/site';
import {
  loginAdmin,
  requestPasswordReset,
  resetPasswordWithCode,
} from '../utils/adminAuth';
import { generateStrongPassword } from '../utils/strongPassword';

interface AdminLoginProps {
  onSuccess: () => void;
  onCancel: () => void;
}

type LoginView = 'login' | 'forgot' | 'reset';

export const AdminLogin: React.FC<AdminLoginProps> = ({
  onSuccess,
  onCancel,
}) => {
  const [view, setView] = useState<LoginView>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNextPassword, setShowNextPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const goView = (next: LoginView) => {
    setView(next);
    setError('');
    setNotice('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const result = await loginAdmin(email.trim(), password);
      if (result.ok === false) {
        setError(result.error);
        return;
      }
      onSuccess();
    } finally {
      setLoading(false);
    }
  };

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const result = await requestPasswordReset(email.trim());
      if (result.ok === false) {
        setError(result.error);
        return;
      }
      setNotice(result.message);
      setView('reset');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (nextPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const result = await resetPasswordWithCode(
        email.trim(),
        code.trim(),
        nextPassword
      );
      if (result.ok === false) {
        setError(result.error);
        return;
      }
      setPassword('');
      setCode('');
      setNextPassword('');
      setConfirmPassword('');
      setNotice('Password updated. Sign in with your new password.');
      setView('login');
    } finally {
      setLoading(false);
    }
  };

  const suggestStrongPassword = () => {
    const suggested = generateStrongPassword();
    setNextPassword(suggested);
    setConfirmPassword(suggested);
    setShowNextPassword(true);
    setError('');
    setNotice(
      'Suggested once in this window. Copy it now. We do not save recommendations.'
    );
  };

  return (
    <div className="studio-root min-h-[calc(100dvh-5rem)] flex items-center justify-center py-8 px-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="w-full max-w-md">
        <div className="text-center mb-8 space-y-3">
          <div className="inline-flex justify-center">
            <GenZTVLogo size="lg" showBackgroundBox={true} />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-neutral-900">
              Publishing Studio
            </h1>
            <p className="text-sm text-neutral-500 mt-1">
              {view === 'login'
                ? `Sign in with your staff email to manage stories on ${SITE.name}`
                : 'Reset your staff password with a 6-digit email code.'}
            </p>
          </div>
        </div>

        {view === 'login' ? (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm"
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-500">
              <Lock className="w-3.5 h-3.5 text-red-600" />
              Staff login
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-email"
                className="block text-xs font-bold text-neutral-700"
              >
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-base sm:text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                placeholder="admin@genztv.news"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-xs font-bold text-neutral-700"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-neutral-300 text-base sm:text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                  placeholder="Enter password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-neutral-400 hover:text-neutral-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => goView('forgot')}
                  className="text-[11px] font-bold text-red-600 hover:text-red-700"
                >
                  Forgot password?
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2"
              >
                {error}
              </p>
            )}
            {notice && (
              <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
            >
              <LogIn className="w-4 h-4" />
              {loading ? 'Signing in...' : 'Sign in'}
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="w-full text-xs font-bold text-neutral-500 hover:text-neutral-800 transition-colors"
            >
              Back to site
            </button>
          </form>
        ) : view === 'forgot' ? (
          <form
            onSubmit={handleSendCode}
            className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm"
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-500">
              <KeyRound className="w-3.5 h-3.5 text-red-600" />
              Forgot password
            </div>
            <p className="text-xs text-neutral-500 leading-relaxed">
              Enter the staff email on your admin or editor account. We only send
              a code if that address is registered.
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="reset-email"
                className="block text-xs font-bold text-neutral-700"
              >
                Staff email
              </label>
              <input
                id="reset-email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-base sm:text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                placeholder="admin@genztv.news"
              />
            </div>
            {error && (
              <p
                role="alert"
                className="text-xs font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2"
              >
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
            >
              {loading ? 'Sending...' : 'Send 6-digit code'}
            </button>
            <button
              type="button"
              onClick={() => goView('login')}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-bold text-neutral-500 hover:text-neutral-800 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to sign in
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleResetPassword}
            className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm"
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-500">
              <KeyRound className="w-3.5 h-3.5 text-red-600" />
              New password
            </div>
            {notice && (
              <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
                {notice}
              </p>
            )}
            <div className="space-y-1.5">
              <label
                htmlFor="reset-code"
                className="block text-xs font-bold text-neutral-700"
              >
                6-digit code
              </label>
              <input
                id="reset-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
                required
                minLength={6}
                maxLength={6}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-base sm:text-sm text-neutral-900 tracking-[0.4em] text-center font-extrabold focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                placeholder="000000"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="reset-password"
                className="block text-xs font-bold text-neutral-700"
              >
                New password
              </label>
              <div className="relative">
                <input
                  id="reset-password"
                  type={showNextPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={nextPassword}
                  onChange={(e) => setNextPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-neutral-300 text-base sm:text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                  placeholder="At least 8 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowNextPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-neutral-400 hover:text-neutral-700"
                  aria-label={
                    showNextPassword ? 'Hide password' : 'Show password'
                  }
                >
                  {showNextPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="reset-password-confirm"
                className="block text-xs font-bold text-neutral-700"
              >
                Confirm password
              </label>
              <input
                id="reset-password-confirm"
                type={showNextPassword ? 'text' : 'password'}
                autoComplete="new-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-base sm:text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                placeholder="Repeat new password"
              />
            </div>
            {nextPassword.length > 0 && nextPassword.length < 8 && (
              <p className="text-[11px] font-semibold text-red-600">
                {8 - nextPassword.length} more character
                {8 - nextPassword.length === 1 ? '' : 's'} needed.
              </p>
            )}
            <button
              type="button"
              onClick={suggestStrongPassword}
              disabled={loading}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-red-700 disabled:opacity-50"
            >
              <Wand2 className="w-3.5 h-3.5" />
              Suggest a strong password
            </button>
            {error && (
              <p
                role="alert"
                className="text-xs font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2"
              >
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
            >
              {loading ? 'Saving...' : 'Update password'}
            </button>
            <button
              type="button"
              onClick={() => goView('forgot')}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-bold text-neutral-500 hover:text-neutral-800 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Resend code
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
