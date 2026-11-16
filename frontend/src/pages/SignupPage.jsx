/**
 * src/pages/SignupPage.jsx
 * Stub — owned jointly by FE-1 (Omar) and FE-2 (Abdullah) for the auth screens.
 * Full implementation is FE-1's responsibility per WORK_MAP.md.
 */

import { Link } from 'react-router-dom';

export default function SignupPage() {
  return (
    <main style={{ padding: '2rem', textAlign: 'center' }}>
      <h1>Sign Up</h1>
      <p>
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </main>
  );
}
