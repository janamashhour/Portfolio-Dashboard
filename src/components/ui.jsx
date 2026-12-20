// src/components/ui.jsx
// Small building blocks used on every page: logo, buttons, modal, confirm box,
// loading spinner, empty state, status pills ...
import { useEffect, useRef } from 'react';
import { Loader2, X, Inbox } from 'lucide-react';

// The little strawberry + name (same idea as the website)
export function Logo({ compact = false }) {
  return (
    <div className="logo">
      <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
        <path d="M20 37C10 33 5 24 6 16c1-5 6-8 14-8s13 3 14 8c1 8-4 17-14 21z" fill="#D9404F" />
        <path d="M20 9c-3-4-7-4-9-2 3 0 5 1 6 3-3-1-6 0-8 2 4 0 7 1 11 3 4-2 7-3 11-3-2-2-5-3-8-2 1-2 3-3 6-3-2-2-6-2-9 2z" fill="#4E9A4B" />
        <g fill="#FFF6E6" opacity=".85">
          <circle cx="14" cy="20" r="1.1" /><circle cx="22" cy="19" r="1.1" /><circle cx="27" cy="24" r="1.1" />
          <circle cx="17" cy="27" r="1.1" /><circle cx="23" cy="30" r="1.1" />
        </g>
      </svg>
      {!compact && (
        <div className="logo-text">
          <span className="logo-name">The Little Library</span>
          <span className="logo-sub">Admin</span>
        </div>
      )}
    </div>
  );
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="state-box" role="status">
      <Loader2 className="spin" size={26} />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="state-box">
      <Inbox size={30} />
      <strong>{title}</strong>
      {text && <span>{text}</span>}
      {action}
    </div>
  );
}

export function ErrorBox({ text, onRetry }) {
  return (
    <div className="state-box error">
      <strong>Could not load the data</strong>
      <span>{text}</span>
      {onRetry && (
        <button className="btn btn-ghost" onClick={onRetry}>Try again</button>
      )}
    </div>
  );
}

// A button that shows a spinner and is disabled while something is saving
export function Button({ loading, children, variant = 'primary', icon: Icon, ...rest }) {
  return (
    <button className={`btn btn-${variant}`} disabled={loading || rest.disabled} {...rest}>
      {loading ? <Loader2 className="spin" size={16} /> : Icon ? <Icon size={16} /> : null}
      {children}
    </button>
  );
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="page-actions">{children}</div>
    </div>
  );
}

// published / draft / archived / read / unread ... all get a coloured pill
export function Pill({ value }) {
  return <span className={`pill pill-${String(value).toLowerCase()}`}>{value}</span>;
}

// Pop-up window. Closes with the X, the Escape key or by clicking outside.
export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    ref.current?.querySelector('input, textarea, select')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

// "Are you sure you want to delete ...?"  (required before every delete)
export function ConfirmDialog({ title, text, confirmLabel = 'Delete', loading, onConfirm, onCancel }) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p className="confirm-text">{text}</p>
      <div className="form-actions">
        <Button variant="ghost" onClick={onCancel} disabled={loading}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}

// ---------- Form fields: label + input + error message ----------
export function Field({ label, error, hint, required, children }) {
  return (
    <label className={`field ${error ? 'has-error' : ''}`}>
      <span className="field-label">
        {label}
        {required && <em> *</em>}
      </span>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}

export function SearchBox({ value, onChange, placeholder = 'Search…' }) {
  return (
    <input
      className="input search-input"
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
    />
  );
}
