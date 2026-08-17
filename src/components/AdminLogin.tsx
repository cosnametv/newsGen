import React, { useState } from 'react';
import { Lock, LogIn, Eye, EyeOff } from 'lucide-react';
import { GenZTVLogo } from './GenZTVLogo';
import { SITE } from '../config/site';
import { loginAdmin } from '../utils/adminAuth';
import { AdminButton } from './AdminButton';

interface AdminLoginProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({
  onSuccess,
  onCancel,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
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

  return (
    <div className="min-h-[70vh] flex items-center justify-center py-10 px-4">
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
              Sign in with your staff email to manage stories on {SITE.name}
            </p>
          </div>
        </div>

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
              autoComplete="username"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-neutral-300 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                placeholder="Enter password"
              />
              <AdminButton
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
              </AdminButton>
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

          <AdminButton
            type="submit"
            busy={loading}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-bold transition-colors"
          >
            <LogIn className="w-4 h-4" />
            {loading ? 'Signing in...' : 'Sign in'}
          </AdminButton>

          <AdminButton
            type="button"
            onClick={onCancel}
            className="w-full text-xs font-bold text-neutral-500 hover:text-neutral-800 transition-colors"
          >
            Back to site
          </AdminButton>
        </form>
      </div>
    </div>
  );
};
