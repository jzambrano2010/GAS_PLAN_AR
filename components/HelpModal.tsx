'use client';

import React from 'react';
import { X, Flame, Key, ShieldCheck, Compass, FileText, Wrench, Calculator, ExternalLink } from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function HelpModal({ isOpen, onClose }: HelpModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-600 to-amber-600 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Flame className="w-6 h-6 text-amber-200 animate-pulse" />
            <h2 className="text-lg font-bold">Guía de Uso & Ayuda - GasPlan AR</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/20 transition-colors text-white"
            title="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 space-y-6 overflow-y-auto text-sm text-slate-700 dark:text-slate-300">
          {/* Section 1: Functionality */}
          <section className="space-y-2">
            <div className="flex items-center space-x-2 text-orange-600 dark:text-orange-400 font-semibold text-base border-b border-slate-200 dark:border-slate-800 pb-1">
              <Compass className="w-5 h-5" />
              <span>1. Funcionamiento de la Aplicación</span>
            </div>
            <p className="leading-relaxed">
              <strong>GasPlan AR</strong> es la plataforma profesional para diseño, dimensionado y normado de instalaciones domiciliarias de Gas Natural en Argentina, adaptada a las normas <strong>NAG-200 (ENARGAS 2025)</strong>, <strong>NAG-E 210 (Sigas Thermofusión)</strong> y <strong>NAG-250 (Acero Epoxi)</strong>.
            </p>
            <ul className="list-disc list-inside space-y-1 pl-2 text-slate-600 dark:text-slate-400">
              <li><strong>Pestaña 1 (Visor de Planos & IA):</strong> Carga planos (PDF, PNG, JPG), calibra escalas reales, mide distancias/superficies y detecta con visión de IA artefactos, tramos y accesorios de armado.</li>
              <li><strong>Pestaña 2 (Artefactos & Locales):</strong> Declara artefactos por ambiente, calcula volumen m³ y audita ventilaciones (rejillas 100 cm² o 4 cm²/kcal/h) y prohibiciones (ej: cámara abierta en dormitorios).</li>
              <li><strong>Pestaña 3 (Isométrico & Cálculo):</strong> Aplica la <strong>Fórmula de Renouard</strong> (&Delta;P &le; 1.0 mbar, V &le; 7 m/s) para calcular longitud equivalente y seleccionar diámetros comerciales (20mm a 63mm).</li>
              <li><strong>Pestaña 4 (Cómputo & Presupuesto):</strong> Listado automatizado de tiras de caños, codos, Te laterales, Te de frente, llaves de paso, válvulas, mano de obra y exportación PDF.</li>
              <li><strong>Pestaña 5 (Informe Oficial Form. 3.4A):</strong> Expediente técnico completo e imprimible conforme a Distribuidoras (Ecogas, Metrogas, Camuzzi, Naturgy).</li>
            </ul>
          </section>

          {/* Section 2: License Management */}
          <section className="space-y-2">
            <div className="flex items-center space-x-2 text-orange-600 dark:text-orange-400 font-semibold text-base border-b border-slate-200 dark:border-slate-800 pb-1">
              <ShieldCheck className="w-5 h-5" />
              <span>2. Manejo de Licencias Profesionales</span>
            </div>
            <p className="leading-relaxed">
              La aplicación gestiona licencias vinculadas a la matrícula profesional habilitada (Gasista Matriculado de 1ª, 2ª o 3ª Categoría / Ingeniero). Puedes verificar el estado de tu suscripción o ingresar una nueva clave de licencia en la <strong>Pestaña 6 (Licencias & Clave API)</strong>.
            </p>
          </section>

          {/* Section 3: API Key */}
          <section className="space-y-2">
            <div className="flex items-center space-x-2 text-orange-600 dark:text-orange-400 font-semibold text-base border-b border-slate-200 dark:border-slate-800 pb-1">
              <Key className="w-5 h-5" />
              <span>3. Obtención e Inserción de Tu Clave API de Google Gemini</span>
            </div>
            <p className="leading-relaxed">
              Para aprovechar los análisis por visión de IA en la Pestaña 1 y la estimación de costos web en tiempo real, requieres tu propia clave API de Google Gemini (gratuita):
            </p>
            <ol className="list-decimal list-inside space-y-1.5 pl-2 text-slate-600 dark:text-slate-400">
              <li>
                Ingresá a{' '}
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-orange-600 hover:underline font-semibold inline-flex items-center gap-1"
                >
                  Google AI Studio <ExternalLink className="w-3.5 h-3.5" />
                </a>{' '}
                e iniciá sesión con tu cuenta de Google.
              </li>
              <li>Hacé clic en <strong>&quot;Create API Key&quot;</strong> y copiá el texto alfanumérico generado.</li>
              <li>Navegá a la <strong>Pestaña 6 (Licencias y Clave API)</strong> en esta app, pegá la clave en la casilla <strong>&quot;Clave API Personal Gemini&quot;</strong> y presioná <strong>&quot;Guardar y Probar Clave&quot;</strong>.</li>
            </ol>
          </section>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 dark:bg-slate-800/80 p-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-gradient-to-r from-orange-600 to-amber-600 text-white rounded-lg font-medium hover:from-orange-700 hover:to-amber-700 transition-all shadow-sm"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
