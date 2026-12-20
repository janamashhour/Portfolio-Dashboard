// src/pages/ProjectForm.jsx
// Add a new project (/projects/new) or edit one (/projects/:id).
// Saves to the "projects" table, attaches technologies in "project_tools" and
// uploads the picture to the "project-thumbnails" storage bucket.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { supabase, BUCKET_THUMBNAILS } from '../lib/supabase';
import { friendlyError, isHexColor, isUrl, logActivity, slugify } from '../lib/helpers';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button, ErrorBox, Field, Spinner } from '../components/ui';

// The 14 books on the bookcase in your 3D room
const BOOK_SLOTS = Array.from({ length: 14 }, (_, i) => `book_${String(i + 1).padStart(2, '0')}`);

const EMPTY = {
  title: '', slug: '', category_id: '', status: 'draft', summary: '', description: '',
  thumbnail_url: '', live_url: '', video_url: '', role: '', project_date: '',
  is_featured: false, sort_order: 0, book_id: '', color: '#D9404F',
};

export default function ProjectForm() {
  const { id } = useParams(); // undefined when adding a new project
  const isNew = !id;
  const navigate = useNavigate();
  const { admin } = useAuth();
  const toast = useToast();
  const fileInput = useRef(null);

  const [values, setValues] = useState(EMPTY);
  const [links, setLinks] = useState([]); // [{label, url}]
  const [toolIds, setToolIds] = useState([]); // selected technology ids
  const [categories, setCategories] = useState([]);
  const [tools, setTools] = useState([]);
  const [takenBooks, setTakenBooks] = useState({}); // book_id -> project title
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // ---- load everything the form needs ----
  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      const [c, t, p, one, pt] = await Promise.all([
        supabase.from('categories').select('category_id, name').order('name'),
        supabase.from('tools').select('tool_id, name, type').order('name'),
        supabase.from('projects').select('project_id, title, book_id').not('book_id', 'is', null),
        isNew ? Promise.resolve({ data: null }) : supabase.from('projects').select('*').eq('project_id', id).maybeSingle(),
        isNew ? Promise.resolve({ data: [] }) : supabase.from('project_tools').select('tool_id').eq('project_id', id),
      ]);
      if (!alive) return;
      const failed = c.error || t.error || p.error || one.error || pt.error;
      if (failed) { setLoadError(friendlyError(failed)); setLoading(false); return; }
      if (!isNew && !one.data) { setLoadError('This project does not exist (anymore).'); setLoading(false); return; }

      setCategories(c.data);
      setTools(t.data);
      const taken = {};
      p.data.forEach((x) => { if (isNew || String(x.project_id) !== String(id)) taken[x.book_id] = x.title; });
      setTakenBooks(taken);
      if (one.data) {
        const d = one.data;
        setValues({
          ...EMPTY,
          ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, d[k] ?? EMPTY[k]])),
          category_id: String(d.category_id),
        });
        setLinks(Array.isArray(d.links) ? d.links : []);
        setToolIds(pt.data.map((x) => x.tool_id));
        setSlugTouched(true);
      } else if (c.data[0]) {
        setValues((v) => ({ ...v, category_id: String(c.data[0].category_id) }));
      }
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [id, isNew]);

  const set = (name, value) => {
    setValues((v) => {
      const next = { ...v, [name]: value };
      if (name === 'title' && !slugTouched) next.slug = slugify(value); // auto web address
      return next;
    });
    setErrors((e) => ({ ...e, [name]: '' }));
  };

  // ---- picture upload (Supabase Storage) ----
  async function onPickImage(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please choose an image file (jpg, png, webp).'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('That image is bigger than 5 MB. Please use a smaller one.'); return; }
    setUploading(true);
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `${slugify(values.title) || 'project'}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET_THUMBNAILS).upload(path, file, { cacheControl: '3600', upsert: false });
    setUploading(false);
    if (error) { toast.error(friendlyError(error)); return; }
    const { data } = supabase.storage.from(BUCKET_THUMBNAILS).getPublicUrl(path);
    set('thumbnail_url', data.publicUrl);
    toast.success('Picture uploaded. Remember to save the project.');
  }

  // ---- links list ----
  const setLink = (i, key, value) => setLinks((l) => l.map((x, n) => (n === i ? { ...x, [key]: value } : x)));
  const toggleTool = (tid) => setToolIds((l) => (l.includes(tid) ? l.filter((x) => x !== tid) : [...l, tid]));

  // ---- check the form ----
  function validate() {
    const e = {};
    if (!values.title.trim()) e.title = 'Title is required.';
    if (!values.slug.trim()) e.slug = 'Slug is required.';
    else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(values.slug.trim())) e.slug = 'Use only lowercase letters, numbers and dashes.';
    if (!values.category_id) e.category_id = 'Choose a category.';
    if (!values.summary.trim()) e.summary = 'Write a short summary.';
    else if (values.summary.length > 300) e.summary = 'Keep the summary under 300 characters.';
    if (!values.description.trim()) e.description = 'Description is required.';
    if (!isUrl(values.live_url.trim())) e.live_url = 'Enter a full web address starting with https://';
    if (!isUrl(values.video_url.trim())) e.video_url = 'Enter a full web address starting with https://';
    if (values.thumbnail_url && !isUrl(values.thumbnail_url.trim()) && !values.thumbnail_url.startsWith('/')) e.thumbnail_url = 'Enter a full web address or upload a picture.';
    if (!isHexColor(values.color)) e.color = 'Pick a colour.';
    if (Number.isNaN(Number(values.sort_order))) e.sort_order = 'Enter a number.';
    const badLink = links.find((l) => !l.label.trim() || !l.url.trim() || !isUrl(l.url.trim()));
    if (badLink) e.links = 'Every link needs a name and a full web address (https://...). Remove the empty rows.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  // ---- save ----
  async function onSubmit(ev) {
    ev.preventDefault();
    if (!validate()) { toast.error('Please fix the highlighted fields.'); return; }
    setSaving(true);

    const category = categories.find((c) => String(c.category_id) === String(values.category_id));
    const payload = {
      title: values.title.trim(),
      slug: values.slug.trim(),
      category_id: Number(values.category_id),
      status: values.status,
      summary: values.summary.trim(),
      description: values.description.trim(),
      thumbnail_url: values.thumbnail_url.trim() || null,
      live_url: values.live_url.trim() || null,
      video_url: values.video_url.trim() || null,
      role: values.role.trim() || null,
      project_date: values.project_date || null,
      is_featured: values.is_featured,
      sort_order: Number(values.sort_order) || 0,
      book_id: values.book_id || null,
      color: values.color,
      links: links.map((l) => ({ label: l.label.trim(), url: l.url.trim() })),
      project_type: category?.name || null,
      updated_at: new Date().toISOString(),
    };
    if (isNew) payload.admin_id = admin?.admin_id;

    const saved = isNew
      ? await supabase.from('projects').insert(payload).select('project_id').single()
      : await supabase.from('projects').update(payload).eq('project_id', id).select('project_id').single();
    if (saved.error) { setSaving(false); toast.error(friendlyError(saved.error)); return; }

    // technologies: replace the old list with the selected ones
    const projectId = saved.data.project_id;
    const del = await supabase.from('project_tools').delete().eq('project_id', projectId);
    let toolErr = del.error;
    if (!toolErr && toolIds.length) {
      const ins = await supabase.from('project_tools').insert(toolIds.map((tool_id) => ({ project_id: projectId, tool_id })));
      toolErr = ins.error;
    }
    setSaving(false);
    if (toolErr) { toast.error(`Project saved, but the technologies were not: ${friendlyError(toolErr)}`); return; }

    toast.success(isNew ? 'Project added.' : 'Project saved.');
    logActivity(admin?.admin_id, 'project', projectId, `${isNew ? 'Added' : 'Updated'} project: ${payload.title}`);
    navigate('/projects');
  }

  if (loading) return <Spinner />;
  if (loadError) return <ErrorBox text={loadError} />;

  return (
    <>
      <div className="page-header">
        <div>
          <Link to="/projects" className="back-link"><ArrowLeft size={15} /> Back to projects</Link>
          <h1>{isNew ? 'Add Project' : 'Edit Project'}</h1>
          <p>{isNew ? 'Fill in the details. Fields with * are required.' : values.title}</p>
        </div>
      </div>

      <form className="project-form" onSubmit={onSubmit} noValidate>
        <div className="col-main">
          <div className="panel pad">
            <h2 className="panel-title">The basics</h2>
            <Field label="Title" required error={errors.title}>
              <input className="input" value={values.title} onChange={(e) => set('title', e.target.value)} maxLength={80} placeholder="Strawberry Car" />
            </Field>
            <div className="form-grid">
              <Field label="Slug" required error={errors.slug} hint="Used in the web address. Filled in for you.">
                <input className="input" value={values.slug} onChange={(e) => { setSlugTouched(true); set('slug', e.target.value); }} />
              </Field>
              <Field label="Category" required error={errors.category_id}>
                <select className="input" value={values.category_id} onChange={(e) => set('category_id', e.target.value)}>
                  <option value="" disabled>Choose…</option>
                  {categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.name}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Summary" required error={errors.summary} hint={`${values.summary.length}/300 · one or two sentences`}>
              <textarea className="input" rows={2} value={values.summary} onChange={(e) => set('summary', e.target.value)} />
            </Field>
            <Field label="Description" required error={errors.description} hint="This is the text inside the book on your website.">
              <textarea className="input" rows={6} value={values.description} onChange={(e) => set('description', e.target.value)} />
            </Field>
          </div>

          <div className="panel pad">
            <h2 className="panel-title">Links</h2>
            <div className="form-grid">
              <Field label="Live website" error={errors.live_url}>
                <input className="input" value={values.live_url} onChange={(e) => set('live_url', e.target.value)} placeholder="https://" />
              </Field>
              <Field label="Video / recording" error={errors.video_url}>
                <input className="input" value={values.video_url} onChange={(e) => set('video_url', e.target.value)} placeholder="https://youtu.be/…" />
              </Field>
            </div>
            <span className="field-label">Buttons shown inside the book</span>
            {links.length === 0 && <p className="muted small">No buttons yet.</p>}
            {links.map((l, i) => (
              <div className="link-row" key={i}>
                <input className="input" placeholder="Button name" value={l.label} onChange={(e) => setLink(i, 'label', e.target.value)} />
                <input className="input" placeholder="https://" value={l.url} onChange={(e) => setLink(i, 'url', e.target.value)} />
                <button type="button" className="icon-btn danger" onClick={() => setLinks(links.filter((_, n) => n !== i))} aria-label="Remove link"><Trash2 size={16} /></button>
              </div>
            ))}
            {errors.links && <span className="field-error">{errors.links}</span>}
            <Button type="button" variant="ghost" icon={Plus} onClick={() => setLinks([...links, { label: '', url: '' }])}>Add a button</Button>
          </div>

          <div className="panel pad">
            <h2 className="panel-title">Technologies used</h2>
            {tools.length === 0 ? <p className="muted small">No technologies yet. Add some on the Technologies page.</p> : (
              <div className="chips">
                {tools.map((t) => (
                  <button type="button" key={t.tool_id} className={`chip ${toolIds.includes(t.tool_id) ? 'on' : ''}`} onClick={() => toggleTool(t.tool_id)} aria-pressed={toolIds.includes(t.tool_id)}>
                    {t.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-side">
          <div className="panel pad">
            <h2 className="panel-title">Picture</h2>
            <div className="image-box">
              {values.thumbnail_url ? (
                <>
                  <img src={values.thumbnail_url} alt="Project preview" />
                  <button type="button" className="image-x" onClick={() => set('thumbnail_url', '')} aria-label="Remove picture"><X size={14} /></button>
                </>
              ) : <span className="muted"><ImagePlus size={26} /><br />No picture yet</span>}
            </div>
            <input ref={fileInput} type="file" accept="image/*" hidden onChange={onPickImage} />
            <Button type="button" variant="ghost" icon={ImagePlus} loading={uploading} onClick={() => fileInput.current.click()}>
              {uploading ? 'Uploading…' : 'Upload picture'}
            </Button>
            <Field label="or paste a link" error={errors.thumbnail_url}>
              <input className="input" value={values.thumbnail_url} onChange={(e) => set('thumbnail_url', e.target.value)} placeholder="https://" />
            </Field>
          </div>

          <div className="panel pad">
            <h2 className="panel-title">Publishing</h2>
            <Field label="Status" hint="Only published projects appear on your website.">
              <select className="input" value={values.status} onChange={(e) => set('status', e.target.value)}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </Field>
            <label className="check">
              <input type="checkbox" checked={values.is_featured} onChange={(e) => set('is_featured', e.target.checked)} />
              <span>Featured project</span>
            </label>
            <Field label="Book on the shelf" hint="Which book of the 3D room opens this project.">
              <select className="input" value={values.book_id} onChange={(e) => set('book_id', e.target.value)}>
                <option value="">Not on the shelf</option>
                {BOOK_SLOTS.map((b) => (
                  <option key={b} value={b} disabled={!!takenBooks[b]}>{b}{takenBooks[b] ? ` (used by ${takenBooks[b]})` : ''}</option>
                ))}
              </select>
            </Field>
            <Field label="Book colour" error={errors.color}>
              <div className="color-row">
                <input type="color" className="color-input" value={isHexColor(values.color) ? values.color : '#D9404F'} onChange={(e) => set('color', e.target.value)} />
                <input className="input" value={values.color} onChange={(e) => set('color', e.target.value)} />
              </div>
            </Field>
            <div className="form-grid">
              <Field label="Project date">
                <input className="input" type="date" value={values.project_date} onChange={(e) => set('project_date', e.target.value)} />
              </Field>
              <Field label="Order" error={errors.sort_order}>
                <input className="input" type="number" value={values.sort_order} onChange={(e) => set('sort_order', e.target.value)} />
              </Field>
            </div>
            <Field label="Your role">
              <input className="input" value={values.role} onChange={(e) => set('role', e.target.value)} placeholder="Designer, 3D artist…" />
            </Field>
          </div>

          <div className="form-actions sticky">
            <Link to="/projects" className="btn btn-ghost">Cancel</Link>
            <Button type="submit" loading={saving}>{isNew ? 'Add project' : 'Save changes'}</Button>
          </div>
        </div>
      </form>
    </>
  );
}
