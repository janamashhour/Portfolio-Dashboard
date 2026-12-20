// src/pages/NotFound.jsx
// The "404 / page not found" screen. It shows when someone types an address
// that does not exist, for example /banana. It works whether you are logged in or not.
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '../components/ui';

export default function NotFound() {
  return (
    <div className="notfound">
      <div className="notfound-card">
        <Logo />
        <p className="notfound-code">404</p>
        <h1>This page isn't on the shelf</h1>
        <p className="muted">
          The address you opened doesn't exist in the admin dashboard. It may have been
          moved, deleted, or typed with a small mistake.
        </p>
        <Link to="/" className="btn btn-primary">
          <ArrowLeft size={18} /> Back to the dashboard
        </Link>
      </div>
    </div>
  );
}
