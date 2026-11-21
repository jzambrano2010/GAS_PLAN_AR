import { NextResponse } from 'next/server';
import { getSupabaseServerConfig, isValidSupabaseUrl } from '@/lib/supabase';

function isConfiguredSecret(val?: string): boolean {
  if (!val) return false;
  const t = val.trim();
  return (
    t.length > 0 &&
    !t.includes('[TU_') &&
    !t.includes('[ID_DE_TU_PROYECTO]') &&
    !t.startsWith('MY_')
  );
}

export async function GET() {
  const serverSupa = getSupabaseServerConfig();
  const publicSupaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicSupaKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const appUrlRaw = process.env.APP_URL;

  const supabasePublicConfigured =
    isValidSupabaseUrl(publicSupaUrl) && isConfiguredSecret(publicSupaKey);
  const geminiConfigured = isConfiguredSecret(process.env.GEMINI_API_KEY);

  let safeAppUrl: string | null = null;
  if (isConfiguredSecret(appUrlRaw)) {
    try {
      const parsed = new URL(appUrlRaw!.trim());
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        safeAppUrl = parsed.origin;
      }
    } catch {
      safeAppUrl = null;
    }
  }

  return NextResponse.json({
    supabaseAuthConfigured: supabasePublicConfigured,
    supabaseDbConfigured: serverSupa.isConfigured,
    supabaseServiceRoleConfigured: serverSupa.hasServiceRole,
    geminiServerConfigured: geminiConfigured,
    appUrlConfigured: Boolean(safeAppUrl),
    appUrl: safeAppUrl,
  });
}
