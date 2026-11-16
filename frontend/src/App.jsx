import { Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import RequireRole from './auth/RequireRole';

// Role-specific dashboards (stubs — each owner fills these in)
function MemberDashboard() {
  return <h1>Member Dashboard</h1>;
}
function CoachDashboard() {
  return <h1>Coach Dashboard</h1>;
}
function AdminDashboard() {
  return <h1>Admin Dashboard</h1>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />

      <Route
        path="/member/*"
        element={
          <RequireRole role="member">
            <MemberDashboard />
          </RequireRole>
        }
      />
      <Route
        path="/coach/*"
        element={
          <RequireRole role="coach">
            <CoachDashboard />
          </RequireRole>
        }
      />
      <Route
        path="/admin/*"
        element={
          <RequireRole role="admin">
            <AdminDashboard />
          </RequireRole>
        }
      />

      {/* Default: send to login */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
