'use client';

import React, { useState } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Sparkles,
  CreditCard,
  Database,
  LogIn,
  LogOut,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useFirebase } from '@/components/FirebaseProvider';
import {
  FIREBASE_PROJECT_ID,
  FIREBASE_DATABASE_ID,
  MAX_CUIT_MATRICULA_LENGTH,
  MAX_LICENSE_CODE_LENGTH,
  generateFirestoreLicenseCode,
  redeemFirestoreLicenseCode,
  updateUserProfileMetadata,
} from '@/lib/firebase';

export default function LicenseTab() {
  const {
    user,
    profile,
    licenseMetrics,
    isAdmin,
    authReady,
    firestoreConnected,
    authError,
    signInWithGoogle,
    signOutGoogle,
  } = useFirebase();

  const [cuitDraft, setCuitDraft] = useState<string>('');
  const [savingProfile, setSavingProfile] = useState<boolean>(false);
  const [remoteMessage, setRemoteMessage] = useState<string | null>(null);
  const [isRedeeming, setIsRedeeming] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  const [inputCode, setInputCode] = useState<string>('');
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);

  // Gemini API Key state
  const [apiKeyInput, setApiKeyInput] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('gasplan_custom_api_key') || '';
    }
    return '';
  });
  const [apiKeySaved, setApiKeySaved] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return !!localStorage.getItem('gasplan_custom_api_key');
    }
    return false;
  });
  const [isTestingKey, setIsTestingKey] = useState<boolean>(false);
  const [keyMessage, setKeyMessage] = useState<string | null>(null);

  const displayedCuit = cuitDraft !== '' ? cuitDraft : profile?.cuitOrMatricula || '';

  const saveCuitToFirestore = async () => {
    if (!user) {
      setRemoteMessage('Iniciá sesión con Google primero para guardar tu CUIT / Matrícula.');
      return;
    }
    setSavingProfile(true);
    setRemoteMessage(null);
    try {
      const clean = displayedCuit.trim().slice(0, MAX_CUIT_MATRICULA_LENGTH);
      await updateUserProfileMetadata(
        user.uid,
        profile?.displayName || user.displayName || 'Profesional GasPlan',
        clean
      );
      setCuitDraft(clean);
      if (typeof window !== 'undefined' && clean) {
        localStorage.setItem('gasplan_user_identifier', clean);
      }
      setRemoteMessage('Perfil y Matrícula actualizados en Firebase Firestore.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar el perfil.';
      setRemoteMessage('Error al guardar en Firestore: ' + msg);
    } finally {
      setSavingProfile(false);
    }
  };

  const applyLicense = async () => {
    if (!user) {
      setRemoteMessage('Debés iniciar sesión con Google antes de activar un código de licencia.');
      return;
    }
    const trimmed = inputCode.trim().toUpperCase();
    if (!trimmed) {
      setRemoteMessage('Ingresá el código de licencia comercial (Ej: LIC-PRO-XXXXXX-2026).');
      return;
    }
    setIsRedeeming(true);
    setRemoteMessage(null);
    try {
      const result = await redeemFirestoreLicenseCode(user.uid, trimmed);
      setRemoteMessage(result.message);
      if (result.ok) {
        setInputCode('');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo activar la licencia.';
      setRemoteMessage('Error al activar licencia en Firestore: ' + msg);
    } finally {
      setIsRedeeming(false);
    }
  };

  const handleGenerateAdminCode = async () => {
    if (!user || !isAdmin) {
      setRemoteMessage('Solo cuentas con rol Administrador verificado pueden emitir códigos.');
      return;
    }
    setIsGenerating(true);
    setRemoteMessage(null);
    try {
      const code = await generateFirestoreLicenseCode(user.uid);
      setGeneratedCode(code);
      setRemoteMessage(
        `Código ${code} registrado en Firebase Firestore (disponible para un único uso por 60 días).`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo emitir el código.';
      setRemoteMessage('Error al emitir código en Firestore: ' + msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const saveApiKey = () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setKeyMessage('Ingresá una clave API Key válida (ej: AIzaSy...).');
      return;
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('gasplan_custom_api_key', trimmed);
    }
    setApiKeySaved(true);
    setKeyMessage('Clave API Key guardada exitosamente en el navegador.');
  };

  const clearApiKey = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('gasplan_custom_api_key');
    }
    setApiKeyInput('');
    setApiKeySaved(false);
    setKeyMessage(
      'Clave personal eliminada. Se utilizará la clave del servidor si está disponible.'
    );
  };

  const testApiKey = async () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed && !apiKeySaved) {
      setKeyMessage('Ingresá o guardá primero tu clave API Key para realizar la prueba.');
      return;
    }

    setIsTestingKey(true);
    setKeyMessage(null);

    try {
      const customApiKey =
        trimmed ||
        (typeof window !== 'undefined' ? localStorage.getItem('gasplan_custom_api_key') : '');
      const response = await fetch('/api/gemini/verify-key', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': customApiKey || '',
        },
        body: JSON.stringify({ apiKey: customApiKey }),
      });

      const data = await response.json();
      if (data.success) {
        setKeyMessage(data.message);
      } else {
        setKeyMessage('Error: ' + (data.error || 'Clave inválida.'));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error de red.';
      setKeyMessage('Error al conectar con el servidor: ' + msg);
    } finally {
      setIsTestingKey(false);
    }
  };

  return (
    <div className="space-y-6 text-slate-900">
      {/* License Status Overview Card */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-purple-900 uppercase tracking-wider">
                Estado de Suscripción
              </span>
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-800">
                <Database className="w-3.5 h-3.5" />
                Firebase Firestore ({FIREBASE_PROJECT_ID}) ·{' '}
                {firestoreConnected ? 'Conectado' : 'Sin conexión'}
              </span>
            </div>
            <h2 className="text-xl font-bold text-[#0f2b48] mt-2 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-purple-800" />
              {!user
                ? 'Iniciá Sesión con Google para Validar tu Licencia'
                : licenseMetrics.licenseActive
                ? 'Licencia Comercial Habilitada (60 Días)'
                : licenseMetrics.isExpired
                ? 'Período Gratuito Expirado'
                : 'Período de Evaluación Gratuito (15 Días)'}
            </h2>
            <p className="text-xs text-slate-600 mt-1">{licenseMetrics.message}</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-slate-50 border border-slate-300 rounded-lg p-3 text-right font-mono tabular-nums">
              <span className="text-xs text-slate-500 block font-medium">
                Días restantes de validez
              </span>
              <span
                className={`text-2xl font-black ${
                  licenseMetrics.isExpired ? 'text-red-600' : 'text-emerald-800'
                }`}
              >
                {user
                  ? licenseMetrics.licenseActive
                    ? `${licenseMetrics.licenseDaysLeft} días`
                    : `${licenseMetrics.trialDaysLeft} días`
                  : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Google Firebase Auth Bar & Profile CUIT */}
        <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg space-y-3 text-xs">
          {!authReady ? (
            <div className="flex items-center gap-2 text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin text-orange-600" />
              <span>Verificando sesión en Google Firebase...</span>
            </div>
          ) : user ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold text-slate-500 block">
                    Cuenta Autenticada (Firebase Auth · Google)
                  </span>
                  <span className="text-sm font-bold text-[#0f2b48]">
                    {profile?.displayName || user.displayName} ·{' '}
                    <span className="font-mono text-xs text-slate-600">{user.email}</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={signOutGoogle}
                  className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-bold text-xs rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Cerrar Sesión
                </button>
              </div>

              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[260px]">
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    CUIT / Matrícula ENARGAS del Profesional
                  </label>
                  <input
                    type="text"
                    maxLength={MAX_CUIT_MATRICULA_LENGTH}
                    value={displayedCuit}
                    onChange={(e) => setCuitDraft(e.target.value)}
                    placeholder="Ej: MP 4097 · CUIT 20-28491023-4"
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-900 focus:outline-none focus:border-purple-600 font-bold"
                  />
                </div>
                <button
                  type="button"
                  onClick={saveCuitToFirestore}
                  disabled={savingProfile}
                  className="px-4 py-1.5 bg-[#0f2b48] hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {savingProfile ? 'Guardando...' : 'Guardar en Firestore'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-slate-700 font-medium">
                Iniciá sesión con tu cuenta de Google para vincular tu licencia a{' '}
                <strong>Firebase Firestore ({FIREBASE_PROJECT_ID})</strong>.
              </p>
              <button
                type="button"
                onClick={signInWithGoogle}
                className="px-4 py-2 bg-[#0f2b48] hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Ingresar con Google
              </button>
            </div>
          )}

          {(remoteMessage || authError) && (
            <div className="w-full text-xs font-semibold text-slate-800 bg-white p-2.5 rounded border border-slate-300">
              {remoteMessage || authError}
            </div>
          )}
        </div>
      </div>

      {/* Firebase Connection Info Card */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm space-y-3">
        <h3 className="text-sm font-extrabold text-[#0f2b48] flex items-center gap-2 border-b border-slate-200 pb-2">
          <Database className="w-4 h-4 text-orange-600" />
          Conexión Activa con Google Firebase (Auth + Cloud Firestore)
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          Esta aplicación está vinculada directamente a tu proyecto de <strong>Google Firebase</strong>{' '}
          mediante <span className="font-mono">firebase-applet-config.json</span> con reglas de seguridad
          desplegadas en <span className="font-mono">firestore.rules</span>:
        </p>
        <div className="bg-slate-900 text-slate-100 font-mono text-xs p-3.5 rounded-lg space-y-1 overflow-x-auto">
          <div className="text-slate-400"># === 1. GOOGLE FIREBASE (Auth + Firestore) ===</div>
          <div>
            <span className="text-amber-400">NEXT_PUBLIC_FIREBASE_PROJECT_ID</span>=&quot;
            {FIREBASE_PROJECT_ID}&quot;
          </div>
          <div>
            <span className="text-amber-400">NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN</span>=&quot;
            {FIREBASE_PROJECT_ID}.firebaseapp.com&quot;
          </div>
          <div>
            <span className="text-amber-400">NEXT_PUBLIC_FIREBASE_DATABASE_ID</span>=&quot;
            {FIREBASE_DATABASE_ID}&quot;
          </div>
          <div className="text-slate-400 pt-1"># === 2. URL PÚBLICA Y 3. IA / GEMINI ===</div>
          <div>
            <span className="text-amber-400">APP_URL</span>=&quot;https://[TU_DOMINIO_EN_VERCEL_O_CLOUD_RUN]&quot;
          </div>
          <div>
            <span className="text-amber-400">GEMINI_API_KEY</span>=&quot;AIza[TU_CLAVE_DE_GOOGLE_AI_STUDIO]&quot;
          </div>
        </div>
      </div>

      {/* Gemini API Key Setup Card */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h3 className="text-base font-extrabold text-[#0f2b48] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-700" />
            Clave API Key Personal de Google Gemini
          </h3>
          <span className="text-xs font-bold text-slate-700">
            {apiKeySaved ? 'Clave Personal Configurada' : 'Usa clave del servidor o ingresá la tuya'}
          </span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Podés utilizar tu <strong>propia clave API Key personal de Google Gemini</strong> para
          análisis de planos por visión de IA y consultas técnicas. Se guarda de forma privada en tu
          navegador.
        </p>

        <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div>
            <label className="text-xs text-slate-800 font-bold block mb-1">
              Clave API Key de Google Gemini (Google AI Studio)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="Pegá tu API Key de Gemini aquí (Ej: AIzaSy...)"
                className="flex-1 min-w-[260px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:border-blue-600 font-medium"
              />

              <button
                type="button"
                onClick={saveApiKey}
                className="px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white font-bold text-xs rounded-lg transition-colors shadow-sm cursor-pointer"
              >
                Guardar API Key
              </button>

              <button
                type="button"
                onClick={testApiKey}
                disabled={isTestingKey}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-lg border border-slate-300 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isTestingKey ? 'Probando...' : 'Probar Conexión'}
              </button>

              {apiKeySaved && (
                <button
                  type="button"
                  onClick={clearApiKey}
                  className="px-3 py-2 bg-red-100 hover:bg-red-200 text-red-900 font-bold text-xs rounded-lg border border-red-300 transition-colors cursor-pointer"
                >
                  Eliminar
                </button>
              )}
            </div>
          </div>

          {keyMessage && (
            <div className="p-2.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-800">
              {keyMessage}
            </div>
          )}
        </div>
      </div>

      {/* Commercial Activation & Admin Code Generation (Role-Enforced by Firestore Rules) */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm space-y-4">
        {/* Commercial Activation for Professionals */}
        <div className="bg-slate-50 p-5 rounded-xl border border-slate-300 space-y-3">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-emerald-800" />
            Activar Licencia Comercial (60 Días - $ 20.000.- ARS)
          </h4>
          <div className="text-xs text-slate-700 leading-relaxed space-y-1">
            <p>
              Para renovar o ampliar la licencia comercial por 60 días, aboná mediante transferencia
              electrónica y canjeá tu código único emitido en Firebase Firestore:
            </p>
            <p className="bg-white p-2.5 rounded border border-slate-300 text-slate-900 font-medium">
              Titular: <strong>Jimena Zambrano</strong> | Alias MP: <strong>jime.z.mp</strong> |
              WhatsApp Soporte: <strong>+54 9 3525 50-9715</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <input
              type="text"
              maxLength={MAX_LICENSE_CODE_LENGTH}
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="Ingresá el código de licencia provisto (Ej: LIC-PRO-XXXXXX-2026)"
              className="flex-1 min-w-[240px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:border-purple-600"
            />
            <button
              type="button"
              onClick={applyLicense}
              disabled={isRedeeming || !user}
              className="px-5 py-2 bg-purple-800 hover:bg-purple-900 disabled:opacity-50 text-white font-semibold text-xs rounded-lg transition-colors shadow-sm cursor-pointer"
            >
              {isRedeeming ? 'Activando...' : 'Aplicar Licencia'}
            </button>
          </div>
        </div>

        {/* Verified Admin Panel (Visible only to authenticated Admin account) */}
        {isAdmin && (
          <div className="bg-amber-50/60 p-5 rounded-xl border border-amber-300 space-y-3">
            <h4 className="text-xs font-bold text-amber-950 uppercase tracking-wide flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-amber-700" />
              Panel de Administrador (Firebase Firestore)
            </h4>
            <p className="text-xs text-slate-700">
              Generá y registrá un nuevo código comercial de 60 días en la colección{' '}
              <span className="font-mono font-semibold">/licenseCodes</span> para entregar al
              instalador. Cada código es de un solo uso atómico.
            </p>
            <button
              type="button"
              onClick={handleGenerateAdminCode}
              disabled={isGenerating}
              className="px-4 py-2 bg-purple-800 hover:bg-purple-900 disabled:opacity-50 text-white font-semibold text-xs rounded-lg transition-colors shadow-sm cursor-pointer"
            >
              {isGenerating ? 'Registrando en Firestore...' : 'Generar Código Licencia Paga (60 Días)'}
            </button>

            {generatedCode && (
              <div className="mt-2 p-2.5 bg-white border border-purple-300 rounded-lg text-xs font-mono text-purple-900 font-bold select-all">
                Código registrado en Firestore: <strong>{generatedCode}</strong>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
