// src/context/AuthContext.jsx
// ---------------------------------------------------------------------------
// LOGIN STATE FOR THE WHOLE APP
//
// - Uses Supabase Auth (email + password).
// - Supabase saves the session in the browser, so refreshing the page keeps you
//   logged in.
// - After logging in we also check that the user is listed in the "admins"
//   table. A normal Supabase user who is not an admin is signed out again.
// ---------------------------------------------------------------------------
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [status, setStatus] = useState('loading'); // 'loading' | 'authed' | 'anon'
  const [user, setUser] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [notice, setNotice] = useState(''); // message shown on the login page

  // Look up the admin row for a logged-in user.
  const checkAdmin = useCallback(async (sessionUser) => {
    if (!sessionUser) {
      setUser(null);
      setAdmin(null);
      setStatus('anon');
      return;
    }
    const { data, error } = await supabase
      .from('admins')
      .select('admin_id, full_name, role')
      .eq('admin_id', sessionUser.id)
      .maybeSingle();

    if (error || !data) {
      // Logged in to Supabase but not an admin of this portfolio
      await supabase.auth.signOut();
      setNotice('This account is not allowed to use the dashboard.');
      setUser(null);
      setAdmin(null);
      setStatus('anon');
      return;
    }
    setUser(sessionUser);
    setAdmin(data);
    setStatus('authed');
  }, []);

  useEffect(() => {
    // 1) Is there a saved session? (this is what keeps you logged in on refresh)
    supabase.auth.getSession().then(({ data }) => checkAdmin(data.session?.user ?? null));

    // 2) React to login / logout / expired session
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setAdmin(null);
        setStatus('anon');
      }
      // Wait one tick: Supabase warns against calling it inside this callback
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        setTimeout(() => checkAdmin(session?.user ?? null), 0);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, [checkAdmin]);

  const signIn = useCallback(async (email, password) => {
    setNotice('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      // Turn Supabase's technical messages into friendly ones
      if (/invalid login credentials/i.test(error.message)) return 'Wrong email or password.';
      if (/email not confirmed/i.test(error.message)) return 'This email has not been confirmed yet.';
      if (/rate limit|too many/i.test(error.message)) return 'Too many attempts. Please wait a minute and try again.';
      if (/failed to fetch|network/i.test(error.message)) return 'Cannot reach Supabase. Check your internet connection.';
      return error.message;
    }
    return null;
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo(
    () => ({ status, user, admin, notice, setNotice, signIn, signOut }),
    [status, user, admin, notice, signIn, signOut]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
