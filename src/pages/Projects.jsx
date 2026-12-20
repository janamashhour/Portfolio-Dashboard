// src/pages/Projects.jsx
// The list of all projects (with search + filters, edit and delete).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatDate, friendlyError, logActivity } from '../lib/helpers';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog, EmptyState, ErrorBox, PageHeader, Pill, SearchBox, Spinner } from '../components/ui';

export default function Projects() {
  const { admin } = useAuth();
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    const [p, c] = await Promise.all([
      supabase.from('projects')
        .select('project_id, title, slug, status, is_featured, thumbnail_url, updated_at, book_id, category_id, categories(name, color_hex)')
        .order('sort_order').order('project_id'),
      supabase.from('categories').select('category_id, name').order('name'),
    ]);
    if (p.error || c.error) setError(friendlyError(p.error || c.error));
    else { setRows(p.data); setCategories(c.data); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => {
    if (!rows) return [];
    const text = query.trim().toLowerCase();
    return rows.filter((r) =>
      (status === 'all' || r.status === status) &&
      (category === 'all' || String(r.category_id) === category) &&
      (!text || r.title.toLowerCase().includes(text) || r.slug.includes(text)));
  }, [rows, query, status, category]);

  async function doDelete() {
    setBusy(true);
    const id = deleting.project_id;
    // remove the things that belong to the project first, then the project itself
    const steps = [
      supabase.from('project_tools').delete().eq('project_id', id),
      supabase.from('project_images').delete().eq('project_id', id),
      supabase.from('case_study_sections').delete().eq('project_id', id),
    ];
    const results = await Promise.all(steps);
    const failed = results.find((r) => r.error);
    const last = failed || (await supabase.from('projects').delete().eq('project_id', id));
    setBusy(false);
    if (last.error) { toast.error(friendlyError(last.error)); return; }
    toast.success('Project deleted.');
    logActivity(admin?.admin_id, 'project', id, `Deleted project: ${deleting.title}`);
    setDeleting(null);
    load();
  }

  return (
    <>
      <PageHeader title="Projects" subtitle="Everything shown on the shelf of your website.">
        <SearchBox value={query} onChange={setQuery} placeholder="Search projects…" />
        <Link to="/projects/new" className="btn btn-primary"><Plus size={16} /> Add project</Link>
      </PageHeader>

      <div className="filters">
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option value="all">All categories</option>
          {categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
        </select>
        {rows && <span className="muted">{shown.length} of {rows.length} projects</span>}
      </div>

      <div className="panel">
        {error ? <ErrorBox text={error} onRetry={load} />
          : !rows ? <Spinner />
          : shown.length === 0 ? (
            <EmptyState
              title={rows.length === 0 ? 'No projects yet' : 'No project matches'}
              text={rows.length === 0 ? 'Add your first project to show it on your website.' : 'Change the search or the filters.'}
              action={rows.length === 0 && <Link to="/projects/new" className="btn btn-primary"><Plus size={16} /> Add project</Link>}
            />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Project</th><th>Category</th><th>Status</th><th>Book</th><th>Updated</th><th className="actions-col">Actions</th></tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.project_id}>
                      <td data-label="Project">
                        <div className="proj-cell">
                          {r.thumbnail_url
                            ? <img className="thumb" src={r.thumbnail_url} alt="" loading="lazy" />
                            : <span className="thumb empty">{r.title.slice(0, 1)}</span>}
                          <div>
                            <strong>{r.title}{r.is_featured && <Star className="star" size={14} />}</strong>
                            <small>{r.slug}</small>
                          </div>
                        </div>
                      </td>
                      <td data-label="Category">
                        {r.categories ? <span className="swatch-name"><i style={{ background: r.categories.color_hex }} />{r.categories.name}</span> : <span className="muted">-</span>}
                      </td>
                      <td data-label="Status"><Pill value={r.status} /></td>
                      <td data-label="Book">{r.book_id ? <code>{r.book_id}</code> : <span className="muted">-</span>}</td>
                      <td data-label="Updated" className="nowrap">{formatDate(r.updated_at)}</td>
                      <td className="actions-col">
                        <Link to={`/projects/${r.project_id}`} className="icon-btn" aria-label="Edit project"><Pencil size={16} /></Link>
                        <button className="icon-btn danger" onClick={() => setDeleting(r)} aria-label="Delete project"><Trash2 size={16} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>

      {deleting && (
        <ConfirmDialog
          title="Delete this project?"
          text={`"${deleting.title}" will be removed from your database for good. If it is linked to a book on the shelf, the website will show the built-in text for that book again.`}
          loading={busy} onConfirm={doDelete} onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
