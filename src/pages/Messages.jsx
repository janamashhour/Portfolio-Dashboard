// src/pages/Messages.jsx
// The inbox: messages sent from the contact page of your website
// (table: contact_messages). Visitors can only ADD messages. Only you can read them.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, Mail, MailOpen, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatDate, friendlyError, logActivity, timeAgo } from '../lib/helpers';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button, ConfirmDialog, EmptyState, ErrorBox, PageHeader, Pill, SearchBox, Spinner } from '../components/ui';

export default function Messages() {
  const { admin } = useAuth();
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    const { data, error: err } = await supabase.from('contact_messages').select('*').order('created_at', { ascending: false });
    if (err) setError(friendlyError(err)); else setRows(data);
  }, []);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => {
    if (!rows) return [];
    const text = query.trim().toLowerCase();
    return rows.filter((m) =>
      (filter === 'all' ? m.status !== 'archived' : m.status === filter) &&
      (!text || [m.sender_name, m.sender_email, m.subject, m.body].some((x) => (x || '').toLowerCase().includes(text))));
  }, [rows, filter, query]);

  const open = rows?.find((m) => m.message_id === openId);

  async function setStatus(message, status) {
    const patch = { status, read_at: status === 'unread' ? null : message.read_at || new Date().toISOString() };
    const { error: err } = await supabase.from('contact_messages').update(patch).eq('message_id', message.message_id);
    if (err) { toast.error(friendlyError(err)); return; }
    setRows((list) => list.map((m) => (m.message_id === message.message_id ? { ...m, ...patch } : m)));
    if (status === 'archived') { toast.success('Message archived.'); setOpenId(null); }
  }

  // opening a message marks it as read
  function openMessage(m) {
    setOpenId(m.message_id);
    if (m.status === 'unread') setStatus(m, 'read');
  }

  async function doDelete() {
    setBusy(true);
    const { error: err } = await supabase.from('contact_messages').delete().eq('message_id', deleting.message_id);
    setBusy(false);
    if (err) { toast.error(friendlyError(err)); return; }
    toast.success('Message deleted.');
    logActivity(admin?.admin_id, 'message', deleting.message_id, `Deleted message from ${deleting.sender_name}`);
    setRows((list) => list.filter((m) => m.message_id !== deleting.message_id));
    if (openId === deleting.message_id) setOpenId(null);
    setDeleting(null);
  }

  return (
    <>
      <PageHeader title="Messages" subtitle="Messages from the contact page of your website.">
        <SearchBox value={query} onChange={setQuery} />
      </PageHeader>

      <div className="tabs" role="tablist">
        {[['all', 'Inbox'], ['unread', 'Unread'], ['read', 'Read'], ['archived', 'Archived']].map(([key, label]) => (
          <button key={key} role="tab" aria-selected={filter === key} className={`tab ${filter === key ? 'on' : ''}`} onClick={() => setFilter(key)}>
            {label}
            {rows && <b>{rows.filter((m) => (key === 'all' ? m.status !== 'archived' : m.status === key)).length}</b>}
          </button>
        ))}
      </div>

      {error ? <ErrorBox text={error} onRetry={load} /> : !rows ? <Spinner /> : (
        <div className={`inbox ${open ? 'has-open' : ''}`}>
          <div className="panel inbox-list">
            {shown.length === 0 ? (
              <EmptyState title="No messages here" text={rows.length === 0 ? 'When someone writes to you from the website, it appears here.' : 'Try another tab or search.'} />
            ) : shown.map((m) => (
              <button key={m.message_id} className={`msg-row ${m.status} ${openId === m.message_id ? 'sel' : ''}`} onClick={() => openMessage(m)}>
                <span className="msg-dot" />
                <span className="msg-main">
                  <strong>{m.sender_name}</strong>
                  <span className="msg-subject">{m.subject}</span>
                  <small>{(m.body || '').slice(0, 70)}</small>
                </span>
                <small className="msg-time">{timeAgo(m.created_at)}</small>
              </button>
            ))}
          </div>

          <div className="panel inbox-detail">
            {!open ? (
              <EmptyState title="Select a message" text="Click a message on the left to read it." />
            ) : (
              <div className="msg-detail">
                <div className="msg-top">
                  <div>
                    <h2>{open.subject}</h2>
                    <p className="muted">
                      From <strong>{open.sender_name}</strong> · <a href={`mailto:${open.sender_email}`}>{open.sender_email}</a>
                    </p>
                    <p className="muted small">{formatDate(open.created_at)} · <Pill value={open.status} /></p>
                  </div>
                </div>
                <p className="msg-body">{open.body}</p>
                <div className="form-actions left">
                  <a className="btn btn-primary" href={`mailto:${open.sender_email}?subject=Re: ${encodeURIComponent(open.subject)}`}><Mail size={16} /> Reply</a>
                  {open.status === 'unread'
                    ? <Button variant="ghost" icon={MailOpen} onClick={() => setStatus(open, 'read')}>Mark as read</Button>
                    : <Button variant="ghost" icon={Mail} onClick={() => setStatus(open, 'unread')}>Mark as unread</Button>}
                  {open.status !== 'archived' && <Button variant="ghost" icon={Archive} onClick={() => setStatus(open, 'archived')}>Archive</Button>}
                  <Button variant="danger" icon={Trash2} onClick={() => setDeleting(open)}>Delete</Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete this message?" text={`The message from ${deleting.sender_name} will be deleted for good.`}
          loading={busy} onConfirm={doDelete} onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
