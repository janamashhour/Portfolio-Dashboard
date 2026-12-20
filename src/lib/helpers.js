// src/lib/helpers.js
// Small helper functions used on many pages.
import { supabase } from './supabase';

// "Strawberry Car!" -> "strawberry-car"  (used for the web address of a project)
export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Is this a real web address? (empty is allowed, pass required=true to forbid empty)
export function isUrl(value) {
  if (!value) return true;
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value || '');
}

export function isHexColor(value) {
  return /^#[0-9a-fA-F]{6}$/.test(value || '');
}

// 2026-12-20T10:00:00Z -> "Dec 20, 2026"
export function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// "2 hours ago", "3 days ago" ...
export function timeAgo(value) {
  if (!value) return '';
  const seconds = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  const units = [
    ['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60],
  ];
  for (const [name, size] of units) {
    if (seconds >= size) {
      const n = Math.floor(seconds / size);
      return `${n} ${name}${n > 1 ? 's' : ''} ago`;
    }
  }
  return 'just now';
}

// Turn a database error into a sentence a human understands.
export function friendlyError(error) {
  if (!error) return 'Something went wrong. Please try again.';
  const code = error.code;
  const msg = error.message || '';
  if (code === '23505') {
    if (msg.includes('slug')) return 'That web address (slug) is already used. Please choose another one.';
    if (msg.includes('book_id')) return 'That book is already linked to another project.';
    return 'This value already exists. Please choose a different one.';
  }
  if (code === '23503') return 'This item is still used somewhere else, so it cannot be deleted yet.';
  if (code === '23514') return 'One of the values is not allowed. Please check the form.';
  if (code === '42501' || /row-level security/i.test(msg)) return 'You do not have permission to do that.';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Cannot reach Supabase. Check your internet connection.';
  return msg || 'Something went wrong. Please try again.';
}

// Write one line in the "activity_log" table so the dashboard can show
// "Recent activity". It never blocks the real action if it fails.
export async function logActivity(adminId, entityType, entityId, action) {
  try {
    await supabase.from('activity_log').insert({
      admin_id: adminId,
      entity_type: entityType,
      entity_id: entityId || 0,
      action,
    });
  } catch {
    /* the log is a nice-to-have, ignore errors */
  }
}
