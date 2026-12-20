// src/pages/Settings.jsx
// Your public profile (table: profile) + changing your own password.
// The About page and Contact page of the website read from the profile.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { friendlyError, isEmail, isUrl, logActivity } from '../lib/helpers';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button, ErrorBox, Field, PageHeader, Spinner } from '../components/ui';

const FIELDS = [
  { name: 'full_name', label: 'Full name', required: true },
  { name: 'headline', label: 'Headline', placeholder: 'Digital Designer' },
  { name: 'email', label: 'Contact email', type: 'email' },
  { name: 'location', label: 'Location', placeholder: 'Cairo, Egypt' },
  { name: 'behance_url', label: 'Behance', url: true },
  { name: 'linkedin_url', label: 'LinkedIn', url: true },
  { name: 'instagram_url', label: 'Instagram', url: true },
  { name: 'tiktok_url', label: 'TikTok', url: true },
  { name: 'youtube_url', label: 'YouTube', url: true },
  { name: 'facebook_url', label: 'Facebook', url: true },
  { name: 'resume_url', label: 'CV (PDF link)', url: true },
  { name: 'portrait_url', label: 'Portrait picture link', url: true },
];

export default function Settings() {
  const { admin, user } = useAuth();
  const toast = useToast();
  const [values, setValues] = useState(null);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // password form
  const [pw, setPw] = useState({ next: '', again: '' });
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    supabase.from('profile').select('*').eq('profile_id', 1).maybeSingle().then(({ data, error: err }) => {
      if (err) { setError(friendlyError(err)); return; }
      const start = {};
      [...FIELDS, { name: 'bio' }].forEach((f) => { start[f.name] = data?.[f.name] ?? ''; });
      setValues(start);
    });
  }, []);

  const set = (name, v) => { setValues((x) => ({ ...x, [name]: v })); setErrors((e) => ({ ...e, [name]: '' })); };

  async function saveProfile(e) {
    e.preventDefault();
    const found = {};
    FIELDS.forEach((f) => {
      const v = values[f.name].trim();
      if (f.required && !v) found[f.name] = `${f.label} is required.`;
      else if (f.type === 'email' && v && !isEmail(v)) found[f.name] = 'That does not look like an email address.';
      else if (f.url && !isUrl(v)) found[f.name] = 'Enter a full web address starting with https://';
    });
    if (values.bio.length > 1200) found.bio = 'Keep the bio under 1200 characters.';
    setErrors(found);
    if (Object.keys(found).length) { toast.error('Please fix the highlighted fields.'); return; }

    setSaving(true);
    const payload = { profile_id: 1 };
    [...FIELDS, { name: 'bio' }].forEach((f) => { payload[f.name] = values[f.name].trim() || null; });
    const { error: err } = await supabase.from('profile').upsert(payload, { onConflict: 'profile_id' });
    setSaving(false);
    if (err) { toast.error(friendlyError(err)); return; }
    toast.success('Profile saved. It is now live on your website.');
    logActivity(admin?.admin_id, 'profile', 1, 'Updated profile');
  }

  async function changePassword(e) {
    e.preventDefault();
    setPwError('');
    if (pw.next.length < 8) { setPwError('The new password needs at least 8 characters.'); return; }
    if (pw.next !== pw.again) { setPwError('The two passwords are not the same.'); return; }
    setPwSaving(true);
    const { error: err } = await supabase.auth.updateUser({ password: pw.next });
    setPwSaving(false);
    if (err) { setPwError(err.message); return; }
    setPw({ next: '', again: '' });
    toast.success('Password changed.');
  }

  if (error) return <ErrorBox text={error} />;
  if (!values) return <Spinner />;

  return (
    <>
      <PageHeader title="Settings" subtitle="Your profile and your account." />

      <form className="panel pad" onSubmit={saveProfile} noValidate>
        <h2 className="panel-title">Public profile</h2>
        <div className="form-grid">
          {FIELDS.map((f) => (
            <Field key={f.name} label={f.label} required={f.required} error={errors[f.name]}>
              <input className="input" value={values[f.name]} placeholder={f.placeholder || (f.url ? 'https://' : '')} onChange={(e) => set(f.name, e.target.value)} />
            </Field>
          ))}
        </div>
        <Field label="About me (bio)" error={errors.bio} hint={`${values.bio.length}/1200 · shown in the About book on your website`}>
          <textarea className="input" rows={5} value={values.bio} onChange={(e) => set('bio', e.target.value)} />
        </Field>
        <div className="form-actions"><Button type="submit" loading={saving}>Save profile</Button></div>
      </form>

      <form className="panel pad" onSubmit={changePassword} noValidate>
        <h2 className="panel-title">Account</h2>
        <p className="muted">Logged in as <strong>{user?.email}</strong></p>
        {pwError && <div className="alert" role="alert">{pwError}</div>}
        <div className="form-grid">
          <Field label="New password"><input className="input" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
          <Field label="Repeat new password"><input className="input" type="password" autoComplete="new-password" value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} /></Field>
        </div>
        <div className="form-actions"><Button type="submit" loading={pwSaving}>Change password</Button></div>
      </form>
    </>
  );
}
