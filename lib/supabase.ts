import { createClient, SupabaseClient } from '@supabase/supabase-js';

let browserClient: SupabaseClient | null = null;

function isPlaceholderValue(value?: string): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return (
    trimmed.length === 0 ||
    trimmed.includes('[ID_DE_TU_PROYECTO]') ||
    trimmed.includes('[TU_CLAVE') ||
    trimmed.includes('[TU_DOMINIO') ||
    trimmed.startsWith('MY_')
  );
}

export function isValidSupabaseUrl(url?: string): boolean {
  if (!url || isPlaceholderValue(url)) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    // Block loopback and private IP ranges
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return host.endsWith('.supabase.co') || host.endsWith('.supabase.in');
  } catch {
    return false;
  }
}

export function isSupabaseBrowserConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return isValidSupabaseUrl(url) && !isPlaceholderValue(anonKey);
}

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === 'undefined') return null;
  if (!isSupabaseBrowserConfigured()) return null;

  if (!browserClient) {
    browserClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim(),
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      }
    );
  }
  return browserClient;
}

export function getSupabaseServerConfig(): {
  url: string | null;
  key: string | null;
  hasServiceRole: boolean;
  isConfigured: boolean;
} {
  const rawUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const validUrl = isValidSupabaseUrl(rawUrl) ? rawUrl!.trim().replace(/\/+$/, '') : null;
  const validServiceKey = !isPlaceholderValue(serviceKey) ? serviceKey!.trim() : null;
  const validAnonKey = !isPlaceholderValue(anonKey) ? anonKey!.trim() : null;

  const key = validServiceKey || validAnonKey;

  return {
    url: validUrl,
    key,
    hasServiceRole: Boolean(validServiceKey),
    isConfigured: Boolean(validUrl && key),
  };
}
