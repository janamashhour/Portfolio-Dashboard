// src/pages/Overview.jsx
// The home page of the dashboard: numbers, newest messages, recent activity.
// Every number comes from the database (nothing is typed in by hand).
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, Tags, Mail, Sparkles, ArrowRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { friendlyError, formatDate, timeAgo } from '../lib/helpers';
import { useAuth } from '../context/AuthContext';
import { ErrorBox, PageHeader, Pill, Spinner } from '../components/ui';

export default function Overview() {
  const { admin } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    const count = (q) => q.then((r) => { if (r.error) throw r.error; return r.count || 0; });
    try {
      const [projects, published, drafts, categories, unread, messages, cv, tools] = await Promise.all([
        count(supabase.from('projects').select('project_id', { count: 'exact', head: true })),
        count(supabase.from('projects').select('project_id', { count: 'exact', head: true }).eq('status', 'published')),
        count(supabase.from('projects').select('project_id', { count: 'exact', head: true }).eq('status', 'draft')),
        count(supabase.from('categories').select('category_id', { count: 'exact', head: true })),
        count(supabase.from('contact_messages').select('message_id', { count: 'exact', head: true }).eq('status', 'unread')),
        count(supabase.from('contact_messages').select('message_id', { count: 'exact', head: true })),
        count(supabase.from('cv_entries').select('entry_id', { count: 'exact', head: true })),
        count(supabase.from('tools').select('tool_id', { count: 'exact', head: true })),
      ]);
      const [recent, activity, byCategory] = await Promise.all([
        supabase.from('contact_messages').select('message_id, sender_name, subject, status, created_at').order('created_at', { ascending: false }).limit(5),
        supabase.from('activity_log').select('log_id, entity_type, action, created_at').order('created_at', { ascending: false }).limit(6),
        supabase.from('projects').select('category_id, categories(name, color_hex)'),
      ]);
      [recent, activity, byCategory].forEach((r) => { if (r.error) throw r.error; });

      // count projects per category for the little bar chart
      const groups = {};
      byCategory.data.forEach((p) => {
        const key = p.categories?.name || 'No category';
        groups[key] = groups[key] || { name: key, color: p.categories?.color_hex || '#B9A99A', n: 0 };
        groups[key].n += 1;
      });

      setData({
        projects, published, drafts, categories, unread, messages, cv, tools,
        recent: recent.data, activity: activity.data,
        groups: Object.values(groups).sort((a, b) => b.n - a.n),
      });
    } catch (e) {
      setError(friendlyError(e));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorBox text={error} onRetry={load} />;
  if (!data) return <Spinner />;

  const max = Math.max(1, ...data.groups.map((g) => g.n));
  const first = (admin?.full_name || 'there').split(' ')[0];

  const stats = [
    { icon: FolderKanban, tone: 'red', value: data.projects, label: 'Total Projects', note: `${data.published} published · ${data.drafts} drafts`, to: '/projects' },
    { icon: Tags, tone: 'green', value: data.categories, label: 'Categories', note: `${data.tools} technologies`, to: '/categories' },
    { icon: Mail, tone: 'blue', value: data.messages, label: 'Messages', note: `${data.unread} unread`, to: '/messages' },
    { icon: Sparkles, tone: 'yellow', value: data.cv, label: 'About-me entries', note: 'education, experience, skills', to: '/education' },
  ];

  return (
    <>
      <PageHeader title="Dashboard Overview" subtitle={`Hi ${first}, here is what is happening on your portfolio.`} />

      <section className="stats">
        {stats.map(({ icon: Icon, tone, value, label, note, to }) => (
          <Link key={label} to={to} className="stat-card">
            <span className={`stat-icon tone-${tone}`}><Icon size={20} /></span>
            <strong className="stat-value">{value}</strong>
            <span className="stat-label">{label}</span>
            <span className="stat-note">{note}</span>
          </Link>
        ))}
      </section>

      <section className="grid-2">
        <div className="panel">
          <div className="panel-head">
            <h2>Recent Messages</h2>
            <Link to="/messages" className="link-arrow">View all <ArrowRight size={14} /></Link>
          </div>
          {data.recent.length === 0 ? (
            <p className="muted pad">No messages yet. They appear here when someone writes to you.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Name</th><th>Subject</th><th>Date</th><th>Status</th></tr></thead>
                <tbody>
                  {data.recent.map((m) => (
                    <tr key={m.message_id}>
                      <td><strong>{m.sender_name}</strong></td>
                      <td>{m.subject}</td>
                      <td className="nowrap">{formatDate(m.created_at)}</td>
                      <td><Pill value={m.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="panel-head sub"><h2>Projects by Category</h2></div>
          <div className="bars">
            {data.groups.length === 0 && <p className="muted pad">No projects yet.</p>}
            {data.groups.map((g) => (
              <div className="bar-row" key={g.name}>
                <span className="bar-name">{g.name}</span>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${(g.n / max) * 100}%`, background: g.color }} /></div>
                <b>{g.n}</b>
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel-head"><h2>Recent Activity</h2></div>
          {data.activity.length === 0 ? (
            <p className="muted pad">Nothing yet. Your changes will be listed here.</p>
          ) : (
            <ul className="timeline">
              {data.activity.map((a) => (
                <li key={a.log_id}>
                  <span>{a.action}</span>
                  <small>{timeAgo(a.created_at)}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
