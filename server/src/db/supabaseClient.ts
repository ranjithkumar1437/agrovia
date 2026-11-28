import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types.js';

let supabaseInstance: SupabaseClient<Database> | null = null;

/**
 * Server-side Supabase client using the service_role key.
 * Has full access to all tables, bypasses RLS.
 * NEVER expose the service_role key to the client.
 */
export function getSupabaseAdmin(): SupabaseClient<Database> {
  if (supabaseInstance) return supabaseInstance;

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. ' +
      'Set these in .env to enable Supabase database features.'
    );
  }

  supabaseInstance = createClient<Database>(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return supabaseInstance;
}

/**
 * Create a Supabase client scoped to a specific user's JWT.
 * Uses the anon key + user's JWT for RLS-protected queries.
 */
export function getSupabaseForUser(userJwt: string): SupabaseClient<Database> {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_ANON_KEY.'
    );
  }

  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${userJwt}`,
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Check if Supabase is configured (URL and at least one key set).
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && (
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
  ));
}
