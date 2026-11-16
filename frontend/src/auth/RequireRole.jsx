/**
 * src/auth/RequireRole.jsx
 * Wraps a route and redirects to /login if the user is not authenticated
 * or does not have the required role.
 */

import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

/**
 * @param {{ role: string, children: React.ReactNode }} props
 */
export default function RequireRole({ role, children }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user.role !== role) {
    // Wrong role — redirect to that user's own dashboard
    return <Navigate to={`/${user.role}`} replace />;
  }

  return children;
}
