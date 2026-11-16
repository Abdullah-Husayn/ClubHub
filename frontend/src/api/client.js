/**
 * src/api/client.js
 * Central API client for all backend calls.
 * Base URL is read from the Vite env variable VITE_API_BASE_URL.
 * Never hardcode credentials or tokens here.
 */

const USE_MOCK = true; // flip to false when the backend is live

// ---------------------------------------------------------------------------
// Mock data (development only — do not use in production)
// ---------------------------------------------------------------------------
import { mockUsers } from './mockData';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

async function request(method, path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = new Error(data.message ?? 'Request failed');
    err.code = data.code ?? 'UNKNOWN_ERROR';
    throw err;
  }
  return data;
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

/**
 * Login with email and password.
 * Returns { user: { id, name, email, role }, token }
 */
export async function login(email, password) {
  if (USE_MOCK) {
    // Simulate network latency
    await new Promise((r) => setTimeout(r, 600));

    const user = mockUsers.find(
      (u) => u.email === email && u.password === password
    );
    if (!user) {
      const err = new Error('Invalid email or password.');
      err.code = 'INVALID_CREDENTIALS';
      throw err;
    }
    // Never return the password to the caller
    const { password: _pw, ...safeUser } = user;
    return { user: safeUser, token: 'mock-token' };
  }

  return request('POST', '/auth/login', { email, password });
}
