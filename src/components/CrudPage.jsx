// src/components/CrudPage.jsx
// ---------------------------------------------------------------------------
// ONE reusable page that does the full CRUD cycle for a simple table:
//   C = Create (Add button + form)      R = Read (the table)
//   U = Update (Edit button + form)     D = Delete (with a confirm box)
//
// Categories, Technologies, Education, Experience, Skills and Achievements all
// use it. Each page only describes WHICH table and WHICH fields (see /pages).
// Everything is saved straight to Supabase.
// ---------------------------------------------------------------------------
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { friendlyError, isHexColor, isUrl, logActivity, slugify } from '../lib/helpers';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button, ConfirmDialog, EmptyState, ErrorBox, Field, Modal, PageHeader, SearchBox, Spinner } from './ui';

// Check one field. Returns an error sentence or '' when the value is fine.
function checkField(field, value, values) {
  const text = typeof value === 'string' ? value.trim() : value;
  if (field.required && (text === '' || text === null || text === undefined)) return `${field.label} is required.`;
  if (text === '' || text === null || text === undefined) return '';
  if (field.type === 'url' && !isUrl(text)) return 'Enter a full web address starting with https://';
  if (field.type === 'color' && !isHexColor(text)) return 'Pick a colour.';
  if (field.maxLength && String(text).length > field.maxLength) return `Keep it under ${field.maxLength} characters.`;
  if (field.type === 'number' && Number.isNaN(Number(text))) return 'Enter a number.';
  if (field.validate) return field.validate(text, values) || '';
  return '';
}

export default function CrudPage({
  title, subtitle, singular, table, idCol, select = '*', orderBy, filter, columns,
  fields, defaults, canDelete, activityType, searchKeys = [],
}) {
  const { admin } = useAuth();
  const toast = useToast();

  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null); // null | {} (new) | row
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  // ---------- READ ----------
  // (filter / orderBy are small objects: we compare them as text so the page does
  //  not reload again and again just because the object was re-created)
  const filterKey = JSON.stringify(filter || {});
  const orderKey = JSON.stringify(orderBy || []);
  const load = useCallback(async () => {
    setError('');
    let q = supabase.from(table).select(select);
    const f = JSON.parse(filterKey);
    if (Object.keys(f).length) q = q.match(f);
    JSON.parse(orderKey).forEach((o) => { q = q.order(o.col, { ascending: o.asc !== false }); });
    const { data, error: err } = await q;
    if (err) setError(friendlyError(err));
    else setRows(data);
  }, [table, select, filterKey, orderKey]);

  useEffect(() => { setRows(null); load(); }, [load]);

  const shown = useMemo(() => {
    if (!rows) return [];
    const text = query.trim().toLowerCase();
    if (!text) return rows;
    return rows.filter((r) => searchKeys.some((k) => String(r[k] ?? '').toLowerCase().includes(text)));
  }, [rows, query, searchKeys]);

  // ---------- DELETE ----------
  function askDelete(row) {
    const blocked = canDelete ? canDelete(row) : '';
    if (blocked) toast.error(blocked);
    else setDeleting(row);
  }

  async function doDelete() {
    setBusy(true);
    const { error: err } = await supabase.from(table).delete().eq(idCol, deleting[idCol]);
    setBusy(false);
    if (err) {
      toast.error(friendlyError(err));
    } else {
      toast.success(`${singular} deleted.`);
      logActivity(admin?.admin_id, activityType || table, deleting[idCol], `Deleted ${singular.toLowerCase()}: ${deleting.name || deleting.title}`);
      setDeleting(null);
      load();
    }
  }

  return (
    <>
      <PageHeader title={title} subtitle={subtitle}>
        <SearchBox value={query} onChange={setQuery} />
        <Button icon={Plus} onClick={() => setEditing({})}>Add {singular.toLowerCase()}</Button>
      </PageHeader>

      <div className="panel">
        {error ? (
          <ErrorBox text={error} onRetry={load} />
        ) : !rows ? (
          <Spinner />
        ) : shown.length === 0 ? (
          <EmptyState
            title={rows.length === 0 ? `No ${title.toLowerCase()} yet` : 'Nothing matches your search'}
            text={rows.length === 0 ? `Add your first ${singular.toLowerCase()} and it will show up here.` : 'Try a different word.'}
            action={rows.length === 0 && <Button icon={Plus} onClick={() => setEditing({})}>Add {singular.toLowerCase()}</Button>}
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {columns.map((c) => <th key={c.label}>{c.label}</th>)}
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr key={row[idCol]}>
                    {columns.map((c) => <td key={c.label} data-label={c.label}>{c.render(row)}</td>)}
                    <td className="actions-col">
                      <button className="icon-btn" onClick={() => setEditing(row)} aria-label={`Edit ${singular}`}><Pencil size={16} /></button>
                      <button className="icon-btn danger" onClick={() => askDelete(row)} aria-label={`Delete ${singular}`}><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <EditForm
          singular={singular} table={table} idCol={idCol} fields={fields} defaults={defaults}
          row={editing} activityType={activityType || table}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={`Delete this ${singular.toLowerCase()}?`}
          text={`"${deleting.name || deleting.title}" will be removed from your database and from your website. This cannot be undone.`}
          loading={busy} onConfirm={doDelete} onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}

// ---------- CREATE / UPDATE form (a pop-up) ----------
function EditForm({ singular, table, idCol, fields, defaults, row, activityType, onClose, onSaved }) {
  const { admin } = useAuth();
  const toast = useToast();
  const isNew = row[idCol] === undefined;
  const [values, setValues] = useState(() => {
    const start = { ...(defaults || {}) };
    fields.forEach((f) => { start[f.name] = row[f.name] ?? start[f.name] ?? ''; });
    return start;
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (name, value) => {
    setValues((v) => {
      const next = { ...v, [name]: value };
      // while typing the name of something new, fill the slug automatically
      if (isNew && name === 'name' && 'slug' in v && (!v.slug || v.slug === slugify(v.name))) next.slug = slugify(value);
      return next;
    });
    setErrors((e) => ({ ...e, [name]: '' }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    const found = {};
    fields.forEach((f) => {
      const msg = checkField(f, values[f.name], values);
      if (msg) found[f.name] = msg;
    });
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error('Please fix the highlighted fields.');
      return;
    }

    // Empty optional fields are saved as "nothing" (null), numbers as numbers
    const payload = {};
    fields.forEach((f) => {
      let v = typeof values[f.name] === 'string' ? values[f.name].trim() : values[f.name];
      if (v === '') v = f.type === 'number' ? 0 : f.nullable === false ? '' : null;
      if (f.type === 'number' && v !== null) v = Number(v);
      payload[f.name] = v;
    });
    Object.assign(payload, defaults?.__fixed || {});

    setSaving(true);
    const result = isNew
      ? await supabase.from(table).insert(payload).select().single()
      : await supabase.from(table).update(payload).eq(idCol, row[idCol]).select().single();
    setSaving(false);

    if (result.error) {
      toast.error(friendlyError(result.error));
      return;
    }
    const label = payload.name || payload.title;
    toast.success(`${singular} ${isNew ? 'added' : 'saved'}.`);
    logActivity(admin?.admin_id, activityType, result.data[idCol], `${isNew ? 'Added' : 'Updated'} ${singular.toLowerCase()}: ${label}`);
    onSaved();
  }

  return (
    <Modal title={`${isNew ? 'Add' : 'Edit'} ${singular.toLowerCase()}`} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate>
        <div className="form-grid">
          {fields.map((f) => (
            <div key={f.name} className={f.full || f.type === 'textarea' ? 'span-2' : ''}>
              <Field label={f.label} required={f.required} error={errors[f.name]} hint={f.hint}>
                {f.type === 'textarea' ? (
                  <textarea className="input" rows={4} value={values[f.name]} onChange={(e) => set(f.name, e.target.value)} />
                ) : f.type === 'select' ? (
                  <select className="input" value={values[f.name]} onChange={(e) => set(f.name, e.target.value)}>
                    {!f.required && <option value="">None</option>}
                    {f.options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
                  </select>
                ) : f.type === 'color' ? (
                  <div className="color-row">
                    <input type="color" className="color-input" value={isHexColor(values[f.name]) ? values[f.name] : '#D9404F'} onChange={(e) => set(f.name, e.target.value)} />
                    <input className="input" value={values[f.name]} onChange={(e) => set(f.name, e.target.value)} placeholder="#D9404F" />
                  </div>
                ) : (
                  <input
                    className="input"
                    type={f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : 'text'}
                    value={values[f.name] ?? ''} placeholder={f.placeholder}
                    onChange={(e) => set(f.name, e.target.value)}
                  />
                )}
              </Field>
            </div>
          ))}
        </div>
        <div className="form-actions">
          <Button variant="ghost" type="button" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" loading={saving}>{isNew ? `Add ${singular.toLowerCase()}` : 'Save changes'}</Button>
        </div>
      </form>
    </Modal>
  );
}
