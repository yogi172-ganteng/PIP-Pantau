import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const anonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'placeholder-anon-key';

export const isSupabaseConfigured = Boolean(
  import.meta.env.VITE_SUPABASE_URL &&
    (import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY),
);

const projectRef = url.match(/^https:\/\/([^.]+)\.supabase\.co/i)?.[1];
export const SUPABASE_AUTH_USERS_URL = projectRef
  ? `https://supabase.com/dashboard/project/${projectRef}/auth/providers`
  : 'https://supabase.com/dashboard';

export const supabase = createClient(url, anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleDataError(error: unknown, operationType: string, path: string | null): never {
  const detail =
    error instanceof Error ? error.message : typeof error === 'string' ? error : JSON.stringify(error);
  console.error('Supabase Error:', JSON.stringify({ detail, operationType, path }));
  throw new Error(detail);
}
