'use client';

import React, { useState, useEffect } from 'react';
import {
  Flame,
  Compass,
  Building2,
  Gauge,
  ShoppingCart,
  FileCheck,
  ShieldCheck,
  HelpCircle,
  BookOpen,
  X,
  Award,
  Download,
  RotateCcw,
  Eye,
  Wind,
  Bot,
  Home as HomeIcon,
} from 'lucide-react';

import Link from 'next/link';

import { TechnicalParams, GasAppliance, RoomNormCheck } from '@/lib/types';
import HomeTab from '@/components/HomeTab';
import BlueprintViewer from '@/components/BlueprintViewer';
import ProjectData from '@/components/ProjectData';
import UnifilarDiagram from '@/components/UnifilarDiagram';
import BudgetTab from '@/components/BudgetTab';
import LoadReport from '@/components/LoadReport';
import LicenseTab from '@/components/LicenseTab';
import PrintHeader from '@/components/PrintHeader';
import HelpModal from '@/components/HelpModal';
import AIConsultant from '@/components/AIConsultant';

const DEFAULT_APPLIANCES: GasAppliance[] = [
  {
    id: 'a1',
    type: 'Cocina Común (4 Hornallas + Horno)',
    brand: 'Patrick',
    model: 'HG-5000',
    approvalCode: 'BV-02-0045 ENARGAS',
    room: 'Cocina - Comedor',
    consumptionKcal: 10000,
    consumptionM3h: 1.075,
    chamberType: 'Sin Salida',
    ventDiameterMm: 0,
  },
  {
    id: 'a2',
    type: 'Calefón Instantáneo 14 L/min',
    brand: 'Orbis',
    model: 'T4U 14L',
    approvalCode: 'BV-01-0012 ENARGAS',
    room: 'Lavadero / Cocina',
    consumptionKcal: 20000,
    consumptionM3h: 2.15,
    chamberType: 'Tiro Natural',
    ventDiameterMm: 100,
  },
  {
    id: 'a3',
    type: 'Calefactor Tiro Balanceado (TB) 3000 kcal',
    brand: 'Eskabe',
    model: 'S21 MX3',
    approvalCode: 'IGA-01-0089 ENARGAS',
    room: 'Estar / Comedor',
    consumptionKcal: 3000,
    consumptionM3h: 0.323,
    chamberType: 'Estanca',
    ventDiameterMm: 80,
  },
];

const DEFAULT_ROOMS: RoomNormCheck[] = [
  {
    id: 'r1',
    name: 'Cocina - Comedor',
    areaM2: 22.0,
    heightM: 2.6,
    volumeM3: 57.2,
    installedKcal: 13000,
    requiredUpperGridCm2: 100,
    requiredLowerGridCm2: 100,
    isAllowed: true,
    notes: 'Cuenta con artefactos tipo A (Cocina) y tipo C (Calefactor TB). Se requieren rejillas de 100 cm².',
  },
  {
    id: 'r2',
    name: 'Lavadero / Cocina',
    areaM2: 8.5,
    heightM: 2.6,
    volumeM3: 22.1,
    installedKcal: 20000,
    requiredUpperGridCm2: 100,
    requiredLowerGridCm2: 100,
    isAllowed: true,
    notes: 'Calefón Tiro Natural instalado con evacuación a los cuatro vientos. Aprobado bajo NAG-200.',
  },
  {
    id: 'r3',
    name: 'Dormitorio Principal',
    areaM2: 14.0,
    heightM: 2.6,
    volumeM3: 36.4,
    installedKcal: 0,
    requiredUpperGridCm2: 0,
    requiredLowerGridCm2: 0,
    isAllowed: true,
    notes: 'Sin artefactos de cámara abierta declarados. Aprobado para dormitorio bajo NAG-200 Cap. 5.',
  },
];

const DEFAULT_PARAMS: TechnicalParams = {
  gasType: 'Gas Natural (9.300 kcal/m³)',
  calorificValue: 9300,
  relativeDensity: 0.65,
  networkPressureMbar: 19,
  pipeMaterialSystem: 'Sigas Thermofusión (NAG-E 210)',
  area: 115,
  V: 220,
  L: 8,
  wl: 15,
  aaW: 1400,
  lavW: 750,
  sumType: 'Baja Presión (19 mbar)',
  epecFeat: 'Factibilidad Solicitada',
  pillarLoc: 'Línea Municipal',
  distPillar: 12,
  soilRes: 50,
  streetAndNum: 'Av. San Martín 1420',
  city: 'Córdoba (Ecogas)',
  propertyAddress: 'Av. San Martín 1420, Córdoba',
  ownerName: 'María Elena Gómez',
  ownerDni: 'CUIT 27-31940281-4',
  installerName: 'Tec. Roberto Micolii',
  installerCat: 'Gasista de 1ª Categoría (Sin límite m³/h)',
  installerMatricula: 'Matrícula N° 1851-G1',
};

const SAMPLE_APPLIANCES: GasAppliance[] = [
  ...DEFAULT_APPLIANCES,
  {
    id: 'a4',
    type: 'Calefactor Tiro Balanceado U (TBU) 2500 kcal',
    brand: 'Eskabe',
    room: 'Dormitorio 1',
    consumptionKcal: 2500,
    consumptionM3h: 0.269,
    chamberType: 'Estanca',
    ventDiameterMm: 80,
  },
];

const SAMPLE_ROOMS: RoomNormCheck[] = [
  ...DEFAULT_ROOMS,
  {
    id: 'r4',
    name: 'Dormitorio 1',
    areaM2: 12.0,
    heightM: 2.6,
    volumeM3: 31.2,
    installedKcal: 2500,
    requiredUpperGridCm2: 0,
    requiredLowerGridCm2: 0,
    isAllowed: true,
    notes: 'Calefactor Cámara Estanca TBU habilitado en dormitorio.',
  },
];

const SAMPLE_PARAMS: TechnicalParams = {
  ...DEFAULT_PARAMS,
  area: 140,
  ownerName: 'Ing. Fernando Carrizo',
  ownerDni: 'CUIT 20-25910281-3',
  streetAndNum: 'Carlos Griguol N° 1851',
  city: 'Colonia Caroya (Ecogas)',
};

const EMPTY_APPLIANCES: GasAppliance[] = [];
const EMPTY_ROOMS: RoomNormCheck[] = [
  {
    id: 'r1',
    name: 'Cocina - Comedor',
    areaM2: 15,
    heightM: 2.6,
    volumeM3: 39,
    installedKcal: 0,
    requiredUpperGridCm2: 100,
    requiredLowerGridCm2: 100,
    isAllowed: true,
    notes: 'Ambiente inicial.',
  },
];

const EMPTY_PARAMS: TechnicalParams = {
  gasType: 'Gas Natural (9.300 kcal/m³)',
  calorificValue: 9300,
  relativeDensity: 0.65,
  networkPressureMbar: 19,
  pipeMaterialSystem: 'Sigas Thermofusión (NAG-E 210)',
  area: 0,
  V: 220,
  L: 6,
  wl: 15,
  aaW: 1400,
  lavW: 750,
  sumType: 'Baja Presión (19 mbar)',
  epecFeat: 'Factibilidad Solicitada',
  pillarLoc: 'Línea Municipal',
  distPillar: 10,
  soilRes: 50,
  streetAndNum: '',
  city: 'Córdoba (Ecogas)',
  propertyAddress: '',
  ownerName: '',
  ownerDni: '',
  installerName: '',
  installerCat: 'Gasista de 1ª Categoría (Sin límite m³/h)',
  installerMatricula: '',
};

export default function Home() {
  const [activeTab, setActiveTab] = useState<string>('inicio');
  const [appliances, setAppliances] = useState<GasAppliance[]>(DEFAULT_APPLIANCES);
  const [rooms, setRooms] = useState<RoomNormCheck[]>(DEFAULT_ROOMS);
  const [params, setParams] = useState<TechnicalParams>(DEFAULT_PARAMS);
  const [mounted, setMounted] = useState<boolean>(false);
  const [resetKey, setResetKey] = useState<number>(0);

  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);
  const [showNormativeModal, setShowNormativeModal] = useState<boolean>(false);
  const [showResetModal, setShowResetModal] = useState<boolean>(false);
  const [activePrintTab, setActivePrintTab] = useState<string | null>(null);

  const handleConfirmReset = () => {
    setAppliances(EMPTY_APPLIANCES);
    setRooms(EMPTY_ROOMS);
    setParams(EMPTY_PARAMS);
    setResetKey((prev) => prev + 1);
    setActiveTab('a');
    try {
      localStorage.setItem('gasplan_appliances', JSON.stringify(EMPTY_APPLIANCES));
      localStorage.setItem('gasplan_rooms', JSON.stringify(EMPTY_ROOMS));
      localStorage.setItem('gasplan_params', JSON.stringify(EMPTY_PARAMS));
      localStorage.removeItem('gasplan_budget_overrides');
    } catch (e) {
      console.error('Error resetting gasplan localStorage:', e);
    }
    setShowResetModal(false);
  };

  const handleLoadExample = () => {
    setAppliances(SAMPLE_APPLIANCES);
    setRooms(SAMPLE_ROOMS);
    setParams(SAMPLE_PARAMS);
    setResetKey((prev) => prev + 1);
    try {
      localStorage.setItem('gasplan_appliances', JSON.stringify(SAMPLE_APPLIANCES));
      localStorage.setItem('gasplan_rooms', JSON.stringify(SAMPLE_ROOMS));
      localStorage.setItem('gasplan_params', JSON.stringify(SAMPLE_PARAMS));
      localStorage.removeItem('gasplan_budget_overrides');
    } catch (e) {
      console.error('Error setting gasplan sample data:', e);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedApps = localStorage.getItem('gasplan_appliances');
        const savedRooms = localStorage.getItem('gasplan_rooms');
        const savedParams = localStorage.getItem('gasplan_params');
        if (savedApps) setAppliances(JSON.parse(savedApps));
        if (savedRooms) setRooms(JSON.parse(savedRooms));
        if (savedParams) setParams(JSON.parse(savedParams));
      } catch (e) {
        console.error('Error reading from gasplan localStorage:', e);
      }
      setMounted(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    try {
      localStorage.setItem('gasplan_appliances', JSON.stringify(appliances));
      localStorage.setItem('gasplan_rooms', JSON.stringify(rooms));
      localStorage.setItem('gasplan_params', JSON.stringify(params));
    } catch (e) {
      console.error('Error saving state to gasplan localStorage:', e);
    }
  }, [appliances, rooms, params, mounted]);

  const handlePrintTab = (tabId: string) => {
    setActivePrintTab(tabId);
    setTimeout(() => {
      window.print();
      setActivePrintTab(null);
    }, 150);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col selection:bg-orange-600 selection:text-white">
      {/* 1. Header */}
      <header className="border-b-2 border-orange-600 bg-slate-100 text-slate-900 sticky top-0 z-40 no-print shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('inicio')}
              className="w-9 h-9 rounded-xl bg-orange-600 flex items-center justify-center text-white shadow-md cursor-pointer hover:bg-orange-700 transition-colors"
              title="Ir a Inicio"
            >
              <Flame className="w-5 h-5 fill-current" />
            </button>
            <div>
              <Link
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  setActiveTab('inicio');
                }}
                className="text-base font-black tracking-tight text-[#0f2b48] whitespace-nowrap shrink-0 block leading-tight"
              >
                GasPlan AR
              </Link>
              <span className="text-[10px] text-orange-800 font-bold block leading-tight whitespace-nowrap">
                NAG-200 &amp; Sigas Thermofusión
              </span>
            </div>
          </div>

          {/* Tab Navigation */}
          <nav className="hidden lg:flex items-center gap-1 bg-slate-200/80 p-1 border border-slate-300 rounded-xl overflow-x-auto">
            {[
              { id: 'inicio', label: 'Inicio', icon: HomeIcon },
              { id: 'a', label: '1 · Planos', icon: Compass },
              { id: 'b', label: '2 · Artefactos', icon: Building2 },
              { id: 'c', label: '3 · Renouard', icon: Gauge },
              { id: 'd', label: '4 · Presupuesto', icon: ShoppingCart },
              { id: 'e', label: '5 · Form. 3.4A', icon: FileCheck },
              { id: 'f', label: '6 · Licencias', icon: ShieldCheck },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-orange-600 text-white shadow-sm'
                      : 'text-slate-800 hover:text-orange-600 hover:bg-slate-300/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Action buttons (AI Consultant & Help) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => {
                const btn = document.querySelector('button[title*="Consultor IA"]') as HTMLButtonElement;
                if (btn) btn.click();
              }}
              className="px-3 py-1.5 bg-[#0f2b48] hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm cursor-pointer border border-blue-400/30"
              title="Abrir Consultor IA Especializado ENARGAS NAG-200"
            >
              <Bot className="w-4 h-4 text-orange-400 shrink-0" />
              <span>Consultor IA</span>
            </button>

            <button
              onClick={() => setShowHelpModal(true)}
              className="px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
              title="Ayuda sobre funcionamiento de la app, manejo de licencias y obtención de tu propia clave API Key de Gemini"
            >
              <HelpCircle className="w-4 h-4 text-amber-200 shrink-0" />
              <span className="hidden xl:inline">Ayuda &amp; API</span>
              <span className="xl:hidden">Ayuda</span>
            </button>

            <button
              onClick={() => setShowNormativeModal(true)}
              className="px-3 py-1.5 bg-white hover:bg-slate-200 border border-orange-600 text-orange-900 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
              title="Marco Normativo ENARGAS NAG-200 / NAG-E 210"
            >
              <BookOpen className="w-4 h-4 text-orange-600 shrink-0" />
              <span>ENARGAS</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Strip */}
        <div className="lg:hidden flex items-center gap-1 overflow-x-auto px-4 py-2 border-t border-slate-300 bg-slate-200">
          {[
            { id: 'inicio', label: 'Inicio' },
            { id: 'a', label: '1. Planos' },
            { id: 'b', label: '2. Artefactos' },
            { id: 'c', label: '3. Renouard' },
            { id: 'd', label: '4. Cómputo' },
            { id: 'e', label: '5. Form 3.4A' },
            { id: 'f', label: '6. Licencias' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1 text-xs font-bold rounded-lg whitespace-nowrap shrink-0 ${
                activeTab === tab.id ? 'bg-orange-600 text-white' : 'bg-white text-slate-800 border border-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {/* 2. Main Workspace */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex-1 space-y-4">
        {/* TAB 0: Inicio */}
        {activeTab === 'inicio' && !activePrintTab && (
          <HomeTab
            params={params}
            appliances={appliances}
            rooms={rooms}
            onNavigateTab={(tabId) => setActiveTab(tabId)}
            onLoadExample={() => {
              handleLoadExample();
              setActiveTab('a');
            }}
            onOpenResetModal={() => setShowResetModal(true)}
          />
        )}

        {/* TAB 1: Visor & IA */}
        <div
          className={`${
            activeTab === 'a' || activePrintTab === 'a' ? 'block' : 'hidden'
          } ${activePrintTab === 'a' ? 'print-page-target' : ''}`}
        >
          <PrintHeader
            title="Pestaña 1 · Visor de Planos de Gas & Detección por IA"
            tabId="a"
            onPrintTab={handlePrintTab}
          >
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowResetModal(true)}
                className="px-3 py-1 bg-red-50 hover:bg-red-100 border border-red-300 text-red-800 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5 text-red-600" />
                Nuevo Proyecto
              </button>

              <button
                onClick={handleLoadExample}
                className="px-3 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-400 text-emerald-900 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shadow-xs"
              >
                <Eye className="w-3.5 h-3.5 text-emerald-700" />
                Ver Ejemplo
              </button>
            </div>
          </PrintHeader>
          <div className="mt-3">
            <BlueprintViewer
              key={resetKey}
              appliances={appliances}
              onUpdateAppliances={setAppliances}
              onAIAnalysisComplete={(results) => {
                if (results.appliances) {
                  setActiveTab('b'); // Switch to Tab 2 to review detected appliances & room ventilation
                }
              }}
            />
          </div>
        </div>

        {/* TAB 2: Artefactos & Locales */}
        <div
          className={`${
            activeTab === 'b' || activePrintTab === 'b' ? 'block' : 'hidden'
          } ${activePrintTab === 'b' ? 'print-page-target' : ''}`}
        >
          <PrintHeader
            title="Pestaña 2 · Declaración de Artefactos y Auditoría de Ventilación NAG-200"
            tabId="b"
            onPrintTab={handlePrintTab}
          />
          <div className="mt-3">
            <ProjectData
              key={resetKey}
              params={params}
              appliances={appliances}
              rooms={rooms}
              onUpdateParams={setParams}
              onUpdateAppliances={setAppliances}
              onUpdateRooms={setRooms}
            />
          </div>
        </div>

        {/* TAB 3: Isométrico & Renouard */}
        <div
          className={`${
            activeTab === 'c' || activePrintTab === 'c' ? 'block' : 'hidden'
          } ${activePrintTab === 'c' ? 'print-page-target' : ''}`}
        >
          <PrintHeader
            title="Pestaña 3 · Dimensionado de Cañerías por Renouard y Esquema Isométrico"
            tabId="c"
            onPrintTab={handlePrintTab}
          />
          <div className="mt-3">
            <UnifilarDiagram key={resetKey} params={params} appliances={appliances} />
          </div>
        </div>

        {/* TAB 4: Presupuesto */}
        <div
          className={`${
            activeTab === 'd' || activePrintTab === 'd' ? 'block' : 'hidden'
          } ${activePrintTab === 'd' ? 'print-page-target' : ''}`}
        >
          <PrintHeader
            title="Pestaña 4 · Cómputo Comercial Sigas Thermofusión y Mano de Obra"
            tabId="d"
            onPrintTab={handlePrintTab}
          />
          <div className="mt-3">
            <BudgetTab key={resetKey} params={params} appliances={appliances} />
          </div>
        </div>

        {/* TAB 5: Formulario 3.4A */}
        <div
          className={`${
            activeTab === 'e' || activePrintTab === 'e' ? 'block' : 'hidden'
          } ${activePrintTab === 'e' ? 'print-page-target' : ''}`}
        >
          <PrintHeader
            title="Pestaña 5 · Expediente Oficial Formulario ENARGAS 3.4A y Certificado"
            tabId="e"
            onPrintTab={handlePrintTab}
          />
          <div className="mt-3">
            <LoadReport key={resetKey} params={params} appliances={appliances} rooms={rooms} />
          </div>
        </div>

        {/* TAB 6: Licencias */}
        <div
          className={`${
            activeTab === 'f' || activePrintTab === 'f' ? 'block' : 'hidden'
          } ${activePrintTab === 'f' ? 'print-page-target' : ''}`}
        >
          <PrintHeader
            title="Pestaña 6 · Gestión de Licencias y Clave Personal API Key de Gemini"
            tabId="f"
            onPrintTab={handlePrintTab}
          />
          <div className="mt-3">
            <LicenseTab key={resetKey} />
          </div>
        </div>
      </main>

      {/* 3. Footer */}
      <footer className="border-t border-slate-300 bg-white py-4 text-xs text-slate-600 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 font-medium">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900">GasPlan AR © {new Date().getFullYear()}</span>
            <span>·</span>
            <span>Reglamentación ENARGAS NAG-200 (2025)</span>
            <span>·</span>
            <span>Sigas Thermofusión (NAG-E 210)</span>
          </div>
          <div>
            <span>Soporte Técnico & Habilitaciones Gasistas Matriculados</span>
          </div>
        </div>
      </footer>

      {/* 4. Help Modal */}
      <HelpModal isOpen={showHelpModal} onClose={() => setShowHelpModal(false)} />

      {/* 5. Normative Modal */}
      {showNormativeModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 rounded-xl p-6 max-w-2xl w-full shadow-2xl max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-extrabold text-[#0f2b48] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-orange-600" />
                Marco Normativo ENARGAS & Distribuidoras (NAG-200 / NAG-E 210)
              </h3>
              <button
                onClick={() => setShowNormativeModal(false)}
                className="p-1 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
              <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-1">
                <strong className="text-orange-900 text-sm block font-black flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-orange-600" /> 1. ENARGAS NAG-200 (Disposiciones para Instalaciones Domiciliarias)
                </strong>
                <ul className="list-disc pl-5 space-y-1 text-slate-700 font-medium">
                  <li>
                    <strong>Pérdida de Carga Admisible (&Delta;P):</strong> Máximo 1.0 mbar (10 mmCA) entre regulador y el artefacto más alejado, mediante la fórmula de Renouard Linear para baja presión (19 mbar).
                  </li>
                  <li>
                    <strong>Velocidad del Gas (V):</strong> Límite máximo de 7.0 m/s para prevenir erosión y ruidos en tuberías.
                  </li>
                  <li>
                    <strong>Ventilación de Locales (Cap. 6):</strong> Superficie mínima de rejillas de 100 cm² (15 x 15 cm) o 4 cm² por cada 1000 kcal/h instaladas.
                  </li>
                  <li>
                    <strong>Prohibiciones Expresas:</strong> Queda estrictamente prohibida la instalación de artefactos de cámara abierta (Tipo A o B) en dormitorios o baños. Sólo se admiten artefactos de cámara estanca (Tiro Balanceado TB / TBU).
                  </li>
                </ul>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-1">
                <strong className="text-blue-900 text-sm block font-black flex items-center gap-1.5">
                  <Wind className="w-4 h-4 text-blue-700" /> 2. NAG-E 210 (Sistemas de Polietileno con Alma de Acero - Sigas Thermofusión)
                </strong>
                <ul className="list-disc pl-5 space-y-1 text-slate-700 font-medium">
                  <li>
                    <strong>Unión por Termofusión:</strong> Fusión molecular continua de polietileno sobre caño de acero sin roscas ni sellantes.
                  </li>
                  <li>
                    <strong>Diámetros Comerciales:</strong> 20mm (13.24mm int), 25mm (18.19mm int), 32mm (24.94mm int), 40mm (33.0mm int), 50mm, 63mm.
                  </li>
                  <li>
                    <strong>Prueba de Hermeticidad:</strong> Ensayo neumático a 100 mbar durante 15 minutos verificado con manómetro de columna de agua.
                  </li>
                </ul>
              </div>
            </div>

            <div className="text-right pt-2 border-t border-slate-200">
              <button
                onClick={() => setShowNormativeModal(false)}
                className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded-lg shadow-sm"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Reset Modal */}
      {showResetModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white border-2 border-red-500 rounded-xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
              <div className="p-2.5 bg-red-100 text-red-700 rounded-full shrink-0">
                <RotateCcw className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#0f2b48]">
                  ¿Iniciar un Nuevo Proyecto de Gas?
                </h3>
                <span className="text-xs text-red-600 font-bold">
                  Borrado de datos y reinicio
                </span>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
              <p>
                Se borrarán los artefactos, planos, mediciones de cañerías y parámetros para comenzar una nueva instalación desde cero.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmReset}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Sí, Reiniciar Proyecto
              </button>
            </div>
          </div>
        </div>
      )}
      <AIConsultant />
    </div>
  );
}
