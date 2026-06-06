import { supabase } from './client';

/**
 * Ensure there is a Supabase auth session and return the user id.
 *
 * Phase 0 is single-user/personal, so we use anonymous sign-in: it yields a
 * stable `auth.uid()` for RLS without building a login UI. Enable "Anonymous
 * sign-ins" in the Supabase dashboard (Authentication → Providers).
 */
export async function ensureSession(): Promise<string> {
  const { data: existing } = await supabase.auth.getSession();
  if (existing.session?.user) return existing.session.user.id;

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  if (!data.user) throw new Error('Anonymous sign-in returned no user.');
  return data.user.id;
}
