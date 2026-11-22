import { NextRequest, NextResponse } from 'next/server';
import firebaseConfig from '../../../../firebase-applet-config.json';

// Lightweight server-side fallback store for guest sessions prior to Google Sign-In
const serverRegistrationStore: Record<
  string,
  { trialStartDate: string; activeLicenseCode?: string; licenseDaysLeft?: number }
> = {};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawIdentifier =
      typeof body.userIdentifier === 'string' ? body.userIdentifier : 'default_user';
    const rawLicenseCode = typeof body.licenseCode === 'string' ? body.licenseCode : undefined;

    const cleanIdentifier = rawIdentifier.trim().toLowerCase().slice(0, 120) || 'default_user';
    const now = new Date();

    if (!serverRegistrationStore[cleanIdentifier]) {
      serverRegistrationStore[cleanIdentifier] = {
        trialStartDate: now.toISOString(),
      };
    }

    const trialStartDate = new Date(serverRegistrationStore[cleanIdentifier].trialStartDate);
    let activeLicenseCode =
      serverRegistrationStore[cleanIdentifier].activeLicenseCode ||
      rawLicenseCode?.trim().slice(0, 64) ||
      undefined;

    let licenseActive = false;
    let licenseDaysLeft = 0;

    if (activeLicenseCode && /^LIC-PRO-[A-Z0-9-]{4,32}$/i.test(activeLicenseCode)) {
      licenseActive = true;
      licenseDaysLeft = 60;
      serverRegistrationStore[cleanIdentifier].activeLicenseCode = activeLicenseCode;
    } else {
      activeLicenseCode = undefined;
    }

    const diffMs = now.getTime() - trialStartDate.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const trialDaysMax = 15;
    const trialDaysLeft = Math.max(0, trialDaysMax - diffDays);
    const isExpired = !licenseActive && trialDaysLeft <= 0;
    const firebaseConfigured = Boolean(
      firebaseConfig?.projectId && firebaseConfig.projectId !== 'remixed-project-id'
    );

    return NextResponse.json({
      success: true,
      userIdentifier: cleanIdentifier,
      trialStartDate: trialStartDate.toISOString(),
      licenseActive,
      licenseDaysLeft: licenseActive ? licenseDaysLeft : 0,
      trialDaysLeft,
      isExpired,
      databaseConfigured: firebaseConfigured,
      message: licenseActive
        ? 'Licencia Comercial verificada. Iniciá sesión con Google para guardarla permanentemente en Firebase Firestore.'
        : isExpired
        ? 'El período gratuito de 15 días finalizó.'
        : `Período de evaluación activo (${trialDaysLeft} días). Iniciá sesión con Google para sincronizar con Firebase Firestore.`,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Error al validar la licencia con el servidor.';
    console.error('Error verifying license:', err);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
