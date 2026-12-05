import React, { useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { supabase } from '../utils/supabase.js';

export default function AuthModal({ isOpen, onClose, darkMode, cardSurface, muted }) {
  const [mode, setMode] = useState('signin'); // signin | signup
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  if (!isOpen || !supabase) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      if (mode === 'signup') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password
        });
        if (signUpErr) throw signUpErr;
        if (data?.session) {
          onClose();
        } else {
          setMessage('Account created! Check your email to confirm, then sign in.');
          setMode('signin');
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        });
        if (signInErr) throw signInErr;
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className={`w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl border p-6 space-y-4 shadow-xl ${cardSurface}`}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">
              {mode === 'signin' ? 'Sign in to Bol' : 'Create Bol account'}
            </h2>
            <p className={`text-xs mt-0.5 ${muted}`}>
              Sync your voice notes across phone &amp; laptop
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1 rounded-lg ${muted} cursor-pointer`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className={`block text-xs font-medium mb-1 ${muted}`}>Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none ${
                darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FAF9F6] border-[#E6E4DD]'
              }`}
            />
          </div>

          <div>
            <label className={`block text-xs font-medium mb-1 ${muted}`}>Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none ${
                darkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FAF9F6] border-[#E6E4DD]'
              }`}
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 text-xs text-rose-500">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {message && <p className="text-xs text-emerald-600 dark:text-emerald-400">{message}</p>}

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              darkMode
                ? 'bg-zinc-100 text-zinc-900 hover:bg-white'
                : 'bg-zinc-900 text-white hover:bg-zinc-800'
            }`}
          >
            {loading
              ? 'Please wait…'
              : mode === 'signin'
              ? 'Sign In'
              : 'Create Account'}
          </button>
        </form>

        <div className={`text-center text-xs pt-1 ${muted}`}>
          {mode === 'signin' ? (
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className="hover:underline cursor-pointer"
            >
              New to Bol? Create a free account
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
              }}
              className="hover:underline cursor-pointer"
            >
              Already have an account? Sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
