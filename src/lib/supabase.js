// src/lib/supabase.js
// ---------------------------------------------------------------------------
// THE CONNECTION TO SUPABASE (the same project as your portfolio website:
// "Jana's Library").
//
// URL + PUBLISHABLE key are safe to keep in the browser: they only allow what
// the Row Level Security (RLS) rules in Supabase allow. In this project:
//   - visitors can only READ published content
//   - only a logged-in user who is listed in the "admins" table can add,
//     edit or delete anything
// The secret "service_role" key must NEVER be put in this app, and it isn't.
// ---------------------------------------------------------------------------
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://bbuuqzkeaqlsjzpnxcco.supabase.co';
const SUPABASE_KEY = 'sb_publishable_o_puyvNINFAFJpYqb2pBQA_hgFEjK72';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true, // keeps you logged in after a page refresh
    autoRefreshToken: true, // renews the login quietly in the background
  },
});

// Name of the storage "folders" (buckets) that already exist in your project
export const BUCKET_THUMBNAILS = 'project-thumbnails';
export const BUCKET_SITE = 'site-assets';
