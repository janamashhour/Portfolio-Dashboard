// src/components/ProtectedRoute.jsx
// Wraps every dashboard page. Not logged in -> go to the login page.
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Logo, Spinner } from './ui';

export default function ProtectedRoute({ children }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="splash">
        <Logo />
        <Spinner label="Checking your login…" />
      </div>
    );
  }
  if (status === 'anon') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
