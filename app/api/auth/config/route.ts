import { NextResponse } from 'next/server';
import firebaseConfig from '../../../../firebase-applet-config.json';

function isConfiguredValue(val?: string): boolean {
  if (!val) return false;
  const t = val.trim();
  return (
    t.length > 0 &&
    !t.includes('[TU_') &&
    !t.includes('[ID_DE_TU_PROYECTO]') &&
    !t.startsWith('MY_') &&
    t !== 'remixed-project-id'
  );
}

export async function GET() {
  const projectId = firebaseConfig?.projectId || '';
  const databaseId = firebaseConfig?.firestoreDatabaseId || '';
  const firebaseConfigured =
    isConfiguredValue(projectId) &&
    isConfiguredValue(firebaseConfig?.apiKey) &&
    isConfiguredValue(databaseId);

  const geminiConfigured = isConfiguredValue(process.env.GEMINI_API_KEY);
  const appUrlRaw = process.env.APP_URL;

  let safeAppUrl: string | null = null;
  if (isConfiguredValue(appUrlRaw)) {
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
    firebaseConfigured,
    firebaseProjectId: firebaseConfigured ? projectId : null,
    firebaseDatabaseId: firebaseConfigured ? databaseId : null,
    geminiServerConfigured: geminiConfigured,
    appUrlConfigured: Boolean(safeAppUrl),
    appUrl: safeAppUrl,
  });
}
