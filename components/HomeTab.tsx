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
  UserPlus,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { GasAppliance, RoomNormCheck, TechnicalParams } from '@/lib/types';
import { calculateTotalConsumption } from '@/lib/gas-calc';
import { getSupabaseBrowserClient } from '@/lib/supabase';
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
  supabaseAuthConfigured: boolean;
  supabaseDbConfigured: boolean;
  supabaseServiceRoleConfigured: boolean;
  geminiServerConfigured: boolean;
  appUrlConfigured: boolean;
  appUrl: string | null;
}

interface LicenseSummary {
  licenseActive: boolean;
  licenseDaysLeft: number;
  trialDaysLeft: number;
  isExpired: boolean;
  databaseConfigured: boolean;
  message: string;
}

const ENV_TEMPLATE = `# === 1. SUPABASE (Obligatorias para Auth, DB y Licencias) ===
NEXT_PUBLIC_SUPABASE_URL="https://[ID_DE_TU_PROYECTO].supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="sb_publishable_[TU_CLAVE_PUBLICA]"

# Opcionales de respaldo solo en servidor (API Routes / Server Actions):
SUPABASE_URL="https://[ID_DE_TU_PROYECTO].supabase.co"
SUPABASE_ANON_KEY="sb_publishable_[TU_CLAVE_PUBLICA]"
# Solo si necesitás tareas administrativas desde backend (NUNCA con NEXT_PUBLIC_):
# SUPABASE_SERVICE_ROLE_KEY="sb_secret_[TU_CLAVE_SECRETA]"

# === 2. URL PÚBLICA DE LA APP (Para redirects y callbacks) ===
APP_URL="https://[TU_DOMINIO_EN_VERCEL_O_CLOUD_RUN]"

# === 3. IA / GEMINI (Solo si la app usa funciones con IA en servidor) ===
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
    title: 'Licencias Comerciales & Configuración',
    desc: 'Activación de suscripción profesional, validación remota en Supabase y configuración de clave Gemini.',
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

  const [envStatus, setEnvStatus] = useState<EnvConfigStatus | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authNotice, setAuthNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [guestIdentifier, setGuestIdentifier] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('gasplan_user_identifier') || '';
    }
    return '';
  });
  const [licenseStatus, setLicenseStatus] = useState<LicenseSummary | null>(null);
  const [checkingLicense, setCheckingLicense] = useState(false);
  const [showEnvGuide, setShowEnvGuide] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);

  const requestLicenseVerification = async (identifier: string): Promise<LicenseSummary | null> => {
    try {
      const res = await fetch('/api/license/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userIdentifier: identifier || 'instalador_default',
          action: 'verify',
        }),
      });
      const data = await res.json();
      if (data.success) {
        return {
          licenseActive: data.licenseActive,
          licenseDaysLeft: data.licenseDaysLeft,
          trialDaysLeft: data.trialDaysLeft,
          isExpired: data.isExpired,
          databaseConfigured: data.databaseConfigured,
          message: data.message,
        };
      }
    } catch {
      // Keep UI responsive without blocking
    }
    return null;
  };

  const fetchLicenseForIdentifier = async (identifier: string) => {
    setCheckingLicense(true);
    try {
      const status = await requestLicenseVerification(identifier);
      if (status) {
        setLicenseStatus(status);
      }
    } finally {
      setCheckingLicense(false);
    }
  };

  useEffect(() => {
    let active = true;

    fetch('/api/auth/config')
      .then((r) => r.json())
      .then((data: EnvConfigStatus) => {
        if (active) setEnvStatus(data);
      })
      .catch(() => {
        // ignore
      });

    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      supabase.auth.getSession().then(async ({ data }) => {
        if (!active) return;
        const currentUser = data.session?.user ?? null;
        setUser(currentUser);
        const identifier = currentUser?.email
          ? currentUser.email
          : localStorage.getItem('gasplan_user_identifier') || 'instalador_default';
        if (currentUser?.email) {
          localStorage.setItem('gasplan_user_identifier', currentUser.email);
        }
        const status = await requestLicenseVerification(identifier);
        if (active && status) setLicenseStatus(status);
      });

      const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
        const currentUser = session?.user ?? null;
        setUser(currentUser);
        if (currentUser?.email) {
          localStorage.setItem('gasplan_user_identifier', currentUser.email);
          const status = await requestLicenseVerification(currentUser.email);
          if (active && status) setLicenseStatus(status);
        }
      });

      return () => {
        active = false;
        sub.subscription.unsubscribe();
      };
    } else {
      const fallbackId =
        typeof window !== 'undefined'
          ? localStorage.getItem('gasplan_user_identifier') || 'instalador_default'
          : 'instalador_default';
      requestLicenseVerification(fallbackId).then((status) => {
        if (active && status) setLicenseStatus(status);
      });
      return () => {
        active = false;
      };
    }
  }, []);

  const handleSupabaseAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setAuthNotice({
        type: 'err',
        text: 'Supabase Auth aún no está configurado en las variables de entorno de este despliegue.',
      });
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail || password.length < 6) {
      setAuthNotice({
        type: 'err',
        text: 'Ingresá un correo válido y una contraseña de al menos 6 caracteres.',
      });
      return;
    }

    setAuthLoading(true);
    setAuthNotice(null);

    try {
      if (authMode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
        setAuthNotice({ type: 'ok', text: 'Sesión iniciada correctamente.' });
        setPassword('');
      } else {
        const redirectTo = envStatus?.appUrl || window.location.origin;
        const { error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: redirectTo },
        });
        if (error) throw error;
        setAuthNotice({
          type: 'ok',
          text: 'Cuenta registrada. Revisá tu casilla de correo para confirmar el acceso.',
        });
        setPassword('');
      }
    } catch (err: any) {
      setAuthNotice({
        type: 'err',
        text: err.message || 'No se pudo completar la autenticación en Supabase.',
      });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setAuthNotice({ type: 'ok', text: 'Sesión cerrada.' });
  };

  const handleGuestVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guestIdentifier.trim();
    if (typeof window !== 'undefined' && trimmed) {
      localStorage.setItem('gasplan_user_identifier', trimmed);
    }
    fetchLicenseForIdentifier(trimmed || 'instalador_default');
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
            {consumption.totalKcal.toLocaleString()} <span className="text-xs font-semibold text-slate-500">kcal/h</span>
          </p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {consumption.activeCount} activos · {consumption.futureCount} reserva futura
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Caudal Simultáneo (Q)</p>
          <p className="text-xl font-extrabold text-orange-600 font-mono tabular-nums mt-1">
            {consumption.simultaneousM3h.toFixed(3)} <span className="text-xs font-semibold text-slate-500">m³/h</span>
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Regulador {consumption.simultaneousM3h <= 6 ? '6 m³/h' : '10 m³/h'} · {params.networkPressureMbar} mbar
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Locales Auditados</p>
          <p className="text-xl font-extrabold text-[#0f2b48] font-mono tabular-nums mt-1">
            {rooms.length} <span className="text-xs font-semibold text-slate-500">ambientes</span>
          </p>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {params.pipeMaterialSystem}
          </p>
        </div>
      </section>

      {/* 3. Main Split: Workflow Directory + Supabase Auth & Licenses */}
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
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {mod.desc}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Supabase Auth, License Status & Deployment Environment Guide */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-base font-bold text-[#0f2b48]">
                  Acceso Profesional & Licencias
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Autenticación de cuenta y validación remota mediante Supabase.
                </p>
              </div>
              <Database className="w-5 h-5 text-slate-400 shrink-0" />
            </div>

            {/* Supabase Auth Active Flow vs Local Fallback */}
            {envStatus?.supabaseAuthConfigured ? (
              user ? (
                <div className="space-y-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-1">
                    <p className="text-xs text-slate-500 font-medium">Cuenta autenticada (Supabase Auth)</p>
                    <p className="text-sm font-bold text-[#0f2b48] truncate">{user.email}</p>
                  </div>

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
                      onClick={handleSignOut}
                      className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Salir
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSupabaseAuth} className="space-y-3">
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('signin');
                        setAuthNotice(null);
                      }}
                      className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        authMode === 'signin'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Iniciar Sesión
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('signup');
                        setAuthNotice(null);
                      }}
                      className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        authMode === 'signup'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Registrarse
                    </button>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Correo electrónico profesional
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="profesional@estudio.com"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Contraseña
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  {authNotice && (
                    <p
                      className={`text-xs font-medium px-3 py-2 rounded-lg border ${
                        authNotice.type === 'ok'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-red-50 border-red-200 text-red-900'
                      }`}
                    >
                      {authNotice.text}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-2.5 px-4 bg-[#0f2b48] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {authLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : authMode === 'signin' ? (
                      <LogIn className="w-4 h-4" />
                    ) : (
                      <UserPlus className="w-4 h-4" />
                    )}
                    <span>
                      {authMode === 'signin' ? 'Ingresar con Supabase Auth' : 'Crear Cuenta Profesional'}
                    </span>
                  </button>
                </form>
              )
            ) : (
              <form onSubmit={handleGuestVerify} className="space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Identificá tu CUIT, matrícula o correo para validar tu período de evaluación o licencia comercial. Al configurar <span className="font-mono text-slate-800">NEXT_PUBLIC_SUPABASE_URL</span> y <span className="font-mono text-slate-800">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> en tu despliegue, se habilita automáticamente el inicio de sesión con contraseña.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={guestIdentifier}
                    onChange={(e) => setGuestIdentifier(e.target.value)}
                    placeholder="CUIT, Matrícula MP o Email"
                    className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-900 focus:outline-none focus:border-orange-500"
                  />
                  <button
                    type="submit"
                    disabled={checkingLicense}
                    className="px-4 py-2 bg-[#0f2b48] hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {checkingLicense ? 'Validando...' : 'Validar'}
                  </button>
                </div>
              </form>
            )}

            {/* License Status Summary */}
            {licenseStatus && (
              <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0f2b48]">
                    {licenseStatus.licenseActive
                      ? 'Licencia Comercial Activa'
                      : licenseStatus.isExpired
                      ? 'Período de Evaluación Finalizado'
                      : 'Evaluación Gratuita Activa'}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {licenseStatus.licenseActive
                      ? `${licenseStatus.licenseDaysLeft} días restantes · ${
                          licenseStatus.databaseConfigured ? 'Supabase DB' : 'Validación servidor'
                        }`
                      : `${licenseStatus.trialDaysLeft} días restantes · ${
                          licenseStatus.databaseConfigured ? 'Supabase DB' : 'Validación servidor'
                        }`}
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
            )}
          </div>

          {/* Deployment Variables Reference Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-slate-500" />
                <h3 className="text-sm font-bold text-[#0f2b48]">
                  Variables de Entorno de Producción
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
                <span className="text-slate-600 font-medium">1. Supabase Auth & DB</span>
                <span className="font-mono font-semibold text-slate-800">
                  {envStatus?.supabaseAuthConfigured || envStatus?.supabaseDbConfigured
                    ? 'Conectado'
                    : 'Pendiente en .env'}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-slate-600 font-medium">2. URL Pública (APP_URL)</span>
                <span className="font-mono font-semibold text-slate-800">
                  {envStatus?.appUrlConfigured ? 'Configurada' : 'Usa origen actual'}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-slate-600 font-medium">3. Gemini IA (Servidor)</span>
                <span className="font-mono font-semibold text-slate-800">
                  {envStatus?.geminiServerConfigured ? 'Disponible' : 'Configurar en Pestaña 6 / .env'}
                </span>
              </div>
            </div>

            {showEnvGuide && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    Copiá esta plantilla en Vercel / Cloud Run (las claves secretas nunca llevan NEXT_PUBLIC_).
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
