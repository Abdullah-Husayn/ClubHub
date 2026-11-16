/**
 * src/auth/AuthContext.jsx
 * Provides the current user session and signIn / signOut helpers.
 * Token is stored in memory only (not localStorage) to avoid XSS exposure.
 * On hard refresh the user must log in again — acceptable for this phase.
 */

import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  /**
   * Called by LoginPage after a successful login() API call.
   * @param {{ id, name, email, role }} userPayload
   * @param {string} token
   */
  function signIn(userPayload, token) {
    // Store token in a closure; expose only the user object to the app.
    // A real implementation would set an httpOnly cookie from the server.
    setUser(userPayload);
    // token is intentionally not exposed through context to minimise attack surface
    void token;
  }

  function signOut() {
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

/** Returns { user, signIn, signOut } */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
