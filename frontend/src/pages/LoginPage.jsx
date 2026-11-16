/**
 * src/pages/LoginPage.jsx
 * Shared auth screen (FE-1 + FE-2).  Abdullah owns improvements to this file;
 * Omar owns the member-facing flows that follow login.
 *
 * What this component does:
 *  - Collects email + password
 *  - Validates email format before submitting
 *  - Calls login() from src/api/client.js
 *  - On success calls signIn() from AuthContext and redirects by role
 *  - Maps API error codes to user-friendly messages
 *  - Show/hide password toggle (accessible)
 *  - Loading / disabled state while request is in flight
 */

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { login } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import styles from './LoginPage.module.css';

// ---------------------------------------------------------------------------
// Error code → user-friendly message map
// Keep in sync with backend error codes (BE-1).
// ---------------------------------------------------------------------------
const ERROR_MESSAGES = {
  INVALID_CREDENTIALS: 'Incorrect email or password. Please try again.',
  ACCOUNT_DISABLED: 'Your account has been disabled. Contact an administrator.',
  TOO_MANY_ATTEMPTS:
    'Too many failed attempts. Please wait a few minutes and try again.',
};

function errorMessage(code) {
  return ERROR_MESSAGES[code] ?? 'Something went wrong. Please try again.';
}

// Simple email pattern — catches obvious mistakes without being overly strict.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function LoginPage() {
  const navigate = useNavigate();
  const { signIn } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  // Validate email on blur so the user gets feedback without being interrupted
  // mid-typing, and re-validate on change once an error is showing.
  function handleEmailChange(e) {
    setEmail(e.target.value);
    if (emailError) {
      validateEmail(e.target.value);
    }
  }

  function validateEmail(value = email) {
    if (!EMAIL_PATTERN.test(value.trim())) {
      setEmailError('Enter a valid email address.');
      return false;
    }
    setEmailError('');
    return true;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');

    // Client-side validation — do not send the request if email is invalid.
    if (!validateEmail()) return;

    setLoading(true);
    try {
      const { user, token } = await login(email.trim(), password);
      signIn(user, token);

      // Role-based redirect — IDs are never shown to the user (see AGENTS.md rule 5).
      const destinations = {
        member: '/member',
        coach: '/coach',
        admin: '/admin',
      };
      navigate(destinations[user.role] ?? '/', { replace: true });
    } catch (err) {
      setServerError(errorMessage(err.code));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <main className={styles.card}>
        {/* ---- Header ---- */}
        <div className={styles.header}>
          <span className={styles.logo} aria-hidden="true">🏟️</span>
          <h1 className={styles.title}>ClubHub</h1>
          <p className={styles.subtitle}>Sign in to your account</p>
        </div>

        {/* ---- Form ---- */}
        <form onSubmit={handleSubmit} noValidate className={styles.form}>
          {/* Email field */}
          <div className={styles.field}>
            <label htmlFor="email" className={styles.label}>
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={handleEmailChange}
              onBlur={() => validateEmail()}
              className={`${styles.input} ${emailError ? styles.inputError : ''}`}
              aria-describedby={emailError ? 'email-error' : undefined}
              aria-invalid={!!emailError}
              disabled={loading}
              placeholder="you@example.com"
            />
            {emailError && (
              <span id="email-error" className={styles.fieldError} role="alert">
                {emailError}
              </span>
            )}
          </div>

          {/* Password field */}
          <div className={styles.field}>
            <label htmlFor="password" className={styles.label}>
              Password
            </label>
            <div className={styles.passwordWrapper}>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={styles.input}
                disabled={loading}
                placeholder="••••••••"
              />
              <button
                type="button"
                className={styles.togglePassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
                tabIndex={0}
              >
                {showPassword ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          {/* Server-side error */}
          {serverError && (
            <p className={styles.serverError} role="alert">
              {serverError}
            </p>
          )}

          {/* Submit */}
          <button
            type="submit"
            className={styles.submitButton}
            disabled={loading}
            aria-busy={loading}
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        {/* ---- Footer link ---- */}
        <p className={styles.footer}>
          Don&apos;t have an account?{' '}
          <Link to="/signup" className={styles.link}>
            Create one
          </Link>
        </p>
      </main>
    </div>
  );
}
