'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  Check,
  Compass,
  Copy,
  Database,
  Eye,
  FileCheck,
  Gauge,
  Instagram,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  Phone,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react';
import { GasAppliance, RoomNormCheck, TechnicalParams } from '@/lib/types';
import { calculateTotalConsumption } from '@/lib/gas-calc';
import { useFirebase } from '@/components/FirebaseProvider';
import {
  FIREBASE_PROJECT_ID,
  FIREBASE_DATABASE_ID,
  MAX_CUIT_MATRICULA_LENGTH,
  updateUserProfileMetadata,
} from '@/lib/firebase';
import solucionesBanner from '../public/assets/aistudio/Dise_o_sin_t_tulo_1824e482.jpg';

interface HomeTabProps {
  params: TechnicalParams;
  appliances: GasAppliance[];
  rooms: RoomNormCheck[];
  onNavigateTab: (tabId: string) => void;
  onLoadExample: () => void;
  onOpenResetModal: () => void;
}

interface EnvConfigStatus {
  firebaseConfigured: boolean;
  firebaseProjectId: string | null;
  firebaseDatabaseId: string | null;
  geminiServerConfigured: boolean;
  appUrlConfigured: boolean;
  appUrl: string | null;
}

const ENV_TEMPLATE = `# === 1. GOOGLE FIREBASE (Auth + Cloud Firestore) ===
# Configurado automáticamente mediante firebase-applet-config.json:
NEXT_PUBLIC_FIREBASE_PROJECT_ID="${FIREBASE_PROJECT_ID}"
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN="${FIREBASE_PROJECT_ID}.firebaseapp.com"
NEXT_PUBLIC_FIREBASE_DATABASE_ID="${FIREBASE_DATABASE_ID}"

# === 2. URL PÚBLICA DE LA APP (Para redirects y callbacks) ===
APP_URL="https://[TU_DOMINIO_EN_VERCEL_O_CLOUD_RUN]"

# === 3. IA / GEMINI (Solo en servidor — NUNCA con NEXT_PUBLIC_) ===
GEMINI_API_KEY="AIza[TU_CLAVE_DE_GOOGLE_AI_STUDIO]"`;

const WORKFLOW_MODULES = [
  {
    num: '01.',
    tabId: 'a',
    title: 'Visor de Planos & Detección IA',
    desc: 'Carga de planos PDF/imagen, calibración de escala en metros, medición de cañerías y lectura asistida.',
    icon: Compass,
  },
  {
    num: '02.',
    tabId: 'b',
    title: 'Artefactos, Reservas Futuras y Locales',
    desc: 'Declaración de consumos en kcal/h, picos taponados proyectados y auditoría de ventilación NAG-200.',
    icon: Building2,
  },
  {
    num: '03.',
    tabId: 'c',
    title: 'Cálculo Renouard & Esquema Isométrico',
    desc: 'Dimensionado de cañerías (ΔP ≤ 1.0 mbar, V ≤ 7.0 m/s), acumulación en colectores y editor de nodos.',
    icon: Gauge,
  },
  {
    num: '04.',
    tabId: 'd',
    title: 'Cómputo de Materiales y Presupuesto',
    desc: 'Despiece comercial en Sigas Thermofusión / Acero Epoxi y cálculo de mano de obra regulada.',
    icon: ShoppingCart,
  },
  {
    num: '05.',
    tabId: 'e',
    title: 'Expediente Técnico Formulario 3.4A',
    desc: 'Generación de carpeta A4 imprimible/PDF con matrículas ENARGAS homologadas y fotos de obra.',
    icon: FileCheck,
  },
  {
    num: '06.',
    tabId: 'f',
    title: 'Licencias Comerciales & Firebase',
    desc: 'Activación de suscripción comercial en Cloud Firestore y configuración de clave personal Gemini.',
    icon: ShieldCheck,
  },
];

export default function HomeTab({
  params,
  appliances,
  rooms,
  onNavigateTab,
  onLoadExample,
  onOpenResetModal,
}: HomeTabProps) {
  const consumption = calculateTotalConsumption(appliances, params.calorificValue);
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

  const [envStatus, setEnvStatus] = useState<EnvConfigStatus | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [cuitDraft, setCuitDraft] = useState('');
  const [savingCuit, setSavingCuit] = useState(false);
  const [cuitFeedback, setCuitFeedback] = useState<string | null>(null);
  const [showEnvGuide, setShowEnvGuide] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/config')
      .then((r) => r.json())
      .then((data: EnvConfigStatus) => {
        if (active) setEnvStatus(data);
      })
      .catch(() => {
        // non-blocking
      });
    return () => {
      active = false;
    };
  }, []);

  const displayedCuit = cuitDraft !== '' ? cuitDraft : profile?.cuitOrMatricula || '';

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  const handleSaveCuit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingCuit(true);
    setCuitFeedback(null);
    try {
      const cleanCuit = displayedCuit.trim().slice(0, MAX_CUIT_MATRICULA_LENGTH);
      await updateUserProfileMetadata(
        user.uid,
        profile?.displayName || user.displayName || 'Profesional GasPlan',
        cleanCuit
      );
      setCuitDraft(cleanCuit);
      setCuitFeedback('Matrícula / CUIT guardada en Firebase Firestore.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar el perfil.';
      setCuitFeedback('Error al guardar: ' + msg);
    } finally {
      setSavingCuit(false);
    }
  };

  const handleCopyEnv = async () => {
    try {
      await navigator.clipboard.writeText(ENV_TEMPLATE);
      setCopiedEnv(true);
      setTimeout(() => setCopiedEnv(false), 2000);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-6 text-slate-900"
    >
      {/* 1. Hero Section: Balanced 2-column split */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Column: Engineering Brand & Primary Action */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                <span className="font-semibold text-orange-700">Soluciones de Ingeniería</span>
                <span aria-hidden="true">·</span>
                <span>ENARGAS NAG-200</span>
                <span aria-hidden="true">·</span>
                <span>Sigas Thermofusión NAG-E 210</span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0f2b48] leading-tight text-balance">
                Diseño, Cálculo y Habilitación de Instalaciones de Gas Natural
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                Plataforma técnica para gasistas matriculados e ingenieros: medición sobre planos,
                auditoría de ventilaciones, discretización de conexiones futuras, cálculo hidráulico
                Renouard, cómputo comercial y generación del expediente Formulario 3.4A.
              </p>
            </div>

            {/* Author & Contact Bar */}
            <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-[#0f2b48]">Julio Zambrano</p>
                <p className="text-xs text-slate-600">
                  Ing. Civil y Especialista Ambiental · MP 4097
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700">
                <a
                  href="tel:+5493513255398"
                  className="inline-flex items-center gap-1.5 hover:text-orange-700 transition-colors font-mono tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5 text-slate-500" />
                  3513-255398
                </a>
                <a
                  href="https://instagram.com/julio.a.zambrano"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-orange-700 transition-colors"
                >
                  <Instagram className="w-3.5 h-3.5 text-slate-500" />
                  @julio.a.zambrano
                </a>
              </div>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigateTab('a')}
                className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                <span>Abrir Visor de Planos</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onLoadExample();
                  onNavigateTab('b');
                }}
                className="px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Eye className="w-4 h-4 text-slate-600" />
                <span>Cargar Ejemplo</span>
              </button>

              <button
                type="button"
                onClick={onOpenResetModal}
                className="px-4 py-2.5 bg-white hover:bg-red-50 border border-slate-300 hover:border-red-300 text-slate-700 hover:text-red-700 text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Nuevo Proyecto</span>
              </button>
            </div>
          </div>

          {/* Right Column: Uploaded Soluciones de Ingeniería Visual */}
          <div className="lg:col-span-5 flex items-center justify-center bg-slate-50 border border-slate-200 rounded-xl p-3 overflow-hidden">
            <Image
              src={solucionesBanner}
              alt="Soluciones de Ingeniería - Julio Zambrano, Ing. Civil y Especialista Ambiental MP 4097"
              referrerPolicy="no-referrer"
              priority
              className="w-full h-auto max-h-[320px] object-contain rounded-lg bg-white"
            />
          </div>
        </div>
      </section>

      {/* 2. Full-Width Project Summary Strip (Tabular Numerals) */}
      <section className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Proyecto en Curso</p>
          <p className="text-sm font-bold text-[#0f2b48] mt-1 truncate">
            {params.streetAndNum || 'Sin dirección asignada'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {params.ownerName || 'Comitente pendiente'} · {params.city || 'Argentina'}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Consumo Térmico Total</p>
          <p className="text-xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
            {consumption.totalKcal.toLocaleString()}{' '}
            <span className="text-xs font-semibold text-slate-500">kcal/h</span>
          </p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {consumption.activeCount} activos · {consumption.futureCount} reserva futura
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Caudal Simultáneo (Q)</p>
          <p className="text-xl font-extrabold text-orange-600 font-mono tabular-nums mt-1">
            {consumption.simultaneousM3h.toFixed(3)}{' '}
            <span className="text-xs font-semibold text-slate-500">m³/h</span>
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Regulador {consumption.simultaneousM3h <= 6 ? '6 m³/h' : '10 m³/h'} ·{' '}
            {params.networkPressureMbar} mbar
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Locales Auditados</p>
          <p className="text-xl font-extrabold text-[#0f2b48] font-mono tabular-nums mt-1">
            {rooms.length} <span className="text-xs font-semibold text-slate-500">ambientes</span>
          </p>
          <p className="text-xs text-slate-500 mt-0.5 truncate">{params.pipeMaterialSystem}</p>
        </div>
      </section>

      {/* 3. Main Split: Workflow Directory + Google Firebase Auth & Licenses */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 6 Engineering Modules */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#0f2b48]">
                Módulos de Ingeniería NAG-200
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Seleccioná cualquier etapa para avanzar en el cálculo y documentación del proyecto.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200">
            {WORKFLOW_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <button
                  key={mod.tabId}
                  type="button"
                  onClick={() => onNavigateTab(mod.tabId)}
                  className="w-full text-left px-6 py-4 hover:bg-slate-50 transition-colors flex items-start justify-between gap-4 group cursor-pointer"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <span className="text-xs font-mono font-bold text-orange-600 pt-0.5 tabular-nums shrink-0">
                      {mod.num}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Icon className="w-4 h-4 text-slate-500 group-hover:text-orange-600 transition-colors shrink-0" />
                        <span className="text-sm font-bold text-[#0f2b48] group-hover:text-orange-700 transition-colors">
                          {mod.title}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{mod.desc}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Google Firebase Auth, Cloud Firestore License & Environment Reference */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-base font-bold text-[#0f2b48]">
                  Acceso Profesional &amp; Licencias
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Autenticación con Google y validación remota en Firebase Firestore (
                  <span className="font-mono text-slate-700">{FIREBASE_PROJECT_ID}</span>).
                </p>
              </div>
              <Database className="w-5 h-5 text-slate-400 shrink-0" />
            </div>

            {!authReady ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-orange-600" />
                <span>Conectando con Google Firebase...</span>
              </div>
            ) : user ? (
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-500 font-medium">
                      Sesión Google Firebase Auth
                    </p>
                    {isAdmin && (
                      <span className="text-[11px] font-bold text-orange-700">Administrador</span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-[#0f2b48] truncate">
                    {profile?.displayName || user.displayName || 'Profesional GasPlan'}
                  </p>
                  <p className="text-xs text-slate-600 font-mono truncate">{user.email}</p>
                </div>

                <form onSubmit={handleSaveCuit} className="space-y-2">
                  <label className="text-xs font-semibold text-slate-700 block">
                    CUIT / Matrícula de Gasista (sincronizado en Firestore)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={MAX_CUIT_MATRICULA_LENGTH}
                      value={displayedCuit}
                      onChange={(e) => setCuitDraft(e.target.value)}
                      placeholder="Ej: MP 4097 · CUIT 20-..."
                      className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-900 focus:outline-none focus:border-orange-500"
                    />
                    <button
                      type="submit"
                      disabled={savingCuit}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {savingCuit ? 'Guardando...' : 'Guardar'}
                    </button>
                  </div>
                  {cuitFeedback && (
                    <p className="text-xs text-slate-600 font-medium">{cuitFeedback}</p>
                  )}
                </form>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('f')}
                    className="flex-1 px-4 py-2 bg-[#0f2b48] hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    Administrar Licencia
                  </button>
                  <button
                    type="button"
                    onClick={signOutGoogle}
                    className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Salir
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Ingresá con tu cuenta de Google para vincular tu matrícula profesional, activar tu
                  período de prueba de 15 días y validar licencias comerciales en{' '}
                  <strong>Firebase Firestore</strong>.
                </p>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={signingIn}
                  className="w-full py-2.5 px-4 bg-[#0f2b48] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {signingIn ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  <span>Ingresar con Google (Firebase Auth)</span>
                </button>
              </div>
            )}

            {authError && (
              <p className="text-xs font-medium px-3 py-2 rounded-lg border bg-red-50 border-red-200 text-red-900">
                {authError}
              </p>
            )}

            {/* License Status Summary */}
            <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0f2b48]">
                  {licenseMetrics.licenseActive
                    ? 'Licencia Comercial Activa'
                    : licenseMetrics.isExpired
                    ? 'Período de Evaluación Finalizado'
                    : user
                    ? 'Evaluación Gratuita Activa'
                    : 'Sin Sesión Iniciada'}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {user
                    ? licenseMetrics.licenseActive
                      ? `${licenseMetrics.licenseDaysLeft} días restantes · Cloud Firestore`
                      : `${licenseMetrics.trialDaysLeft} días restantes · Cloud Firestore`
                    : 'Iniciá sesión con Google para sincronizar tu suscripción'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('f')}
                className="text-xs font-bold text-orange-700 hover:text-orange-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ver Licencias
              </button>
            </div>
          </div>

          {/* Firebase & Deployment Environment Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-slate-500" />
                <h3 className="text-sm font-bold text-[#0f2b48]">
                  Configuración Firebase &amp; Entorno
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEnvGuide((prev) => !prev)}
                className="text-xs font-semibold text-orange-700 hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                {showEnvGuide ? 'Ocultar plantilla' : 'Ver plantilla .env'}
              </button>
            </div>

            <div className="divide-y divide-slate-200 text-xs">
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-slate-600 font-medium">1. Proyecto Firebase</span>
                <span className="font-mono font-semibold text-emerald-800">
                  {envStatus?.firebaseProjectId || FIREBASE_PROJECT_ID}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-slate-600 font-medium">2. Cloud Firestore</span>
                <span className="font-mono font-semibold text-slate-800">
                  {firestoreConnected ? 'Conectado' : 'Sin conexión'}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-slate-600 font-medium">3. URL Pública (APP_URL)</span>
                <span className="font-mono font-semibold text-slate-800">
                  {envStatus?.appUrlConfigured ? 'Configurada' : 'Usa origen actual'}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-slate-600 font-medium">4. Gemini IA (Servidor)</span>
                <span className="font-mono font-semibold text-slate-800">
                  {envStatus?.geminiServerConfigured
                    ? 'Disponible'
                    : 'Configurar en Pestaña 6 / .env'}
                </span>
              </div>
            </div>

            {showEnvGuide && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">
                    Firebase se carga desde <span className="font-mono">firebase-applet-config.json</span>; mantené <span className="font-mono">GEMINI_API_KEY</span> solo en servidor.
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyEnv}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-md transition-colors cursor-pointer shrink-0"
                  >
                    {copiedEnv ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="bg-slate-900 text-slate-100 rounded-lg p-3.5 text-[11px] font-mono overflow-x-auto leading-relaxed">
                  {ENV_TEMPLATE}
                </pre>
              </div>
            )}
          </div>
        </div>
      </section>
    </motion.div>
  );
}
