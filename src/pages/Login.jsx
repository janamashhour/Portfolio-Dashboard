// src/pages/Login.jsx
// The admin login page (email + password). There is NO sign-up here on purpose:
// admin accounts are created inside the Supabase dashboard.
import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, Logo } from '../components/ui';
import { isEmail } from '../lib/helpers';

export default function Login() {
  const { status, signIn, notice, setNotice } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  // Already logged in? Go straight to the dashboard (or the page you wanted).
  if (status === 'authed') return <Navigate to={location.state?.from || '/'} replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setFormError('');
    setNotice('');
    // check the fields before asking Supabase
    const next = {};
    if (!email.trim()) next.email = 'Enter your email.';
    else if (!isEmail(email.trim())) next.email = 'That does not look like an email address.';
    if (!password) next.password = 'Enter your password.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    const message = await signIn(email.trim(), password);
    setLoading(false);
    if (message) setFormError(message); // success is handled by the redirect above
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <Logo />
        <h1>Welcome back</h1>
        <p className="login-sub">Log in to manage your portfolio.</p>

        {(formError || notice) && (
          <div className="alert" role="alert">{formError || notice}</div>
        )}

        <form onSubmit={onSubmit} noValidate>
          <label className={`field ${errors.email ? 'has-error' : ''}`}>
            <span className="field-label">Email</span>
            <div className="input-icon">
              <Mail size={17} />
              <input
                className="input" type="email" autoComplete="username" value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
              />
            </div>
            {errors.email && <span className="field-error">{errors.email}</span>}
          </label>

          <label className={`field ${errors.password ? 'has-error' : ''}`}>
            <span className="field-label">Password</span>
            <div className="input-icon">
              <Lock size={17} />
              <input
                className="input" type={show ? 'text' : 'password'} autoComplete="current-password"
                value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password"
              />
              <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {errors.password && <span className="field-error">{errors.password}</span>}
          </label>

          <Button type="submit" loading={loading}>Log in</Button>
        </form>
        <p className="login-foot">Admin accounts are created in Supabase. There is no public sign-up.</p>
      </div>
    </div>
  );
}
