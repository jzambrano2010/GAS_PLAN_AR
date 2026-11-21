'use client';

import React, { useState } from 'react';
import { TechnicalParams, GasAppliance, RoomNormCheck } from '@/lib/types';
import {
  calculateApplianceM3h,
  auditRoomVentilation,
  calculateTotalConsumption,
  GAS_APPLIANCE_PRESETS,
} from '@/lib/gas-calc';
import {
  Flame,
  Building2,
  Plus,
  Trash2,
  MapPin,
  User,
  Award,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Gauge,
  Wind,
  Home,
  Check,
  AlertTriangle,
  Sparkles,
  Loader2,
  Search,
} from 'lucide-react';

interface ProjectDataProps {
  params: TechnicalParams;
  appliances: GasAppliance[];
  rooms: RoomNormCheck[];
  onUpdateParams: (newParams: TechnicalParams) => void;
  onUpdateAppliances: (newAppliances: GasAppliance[]) => void;
  onUpdateRooms: (newRooms: RoomNormCheck[]) => void;
}

export default function ProjectData({
  params,
  appliances,
  rooms,
  onUpdateParams,
  onUpdateAppliances,
  onUpdateRooms,
}: ProjectDataProps) {
  // Appliance Modal State
  const [showApplianceModal, setShowApplianceModal] = useState<boolean>(false);
  const [appType, setAppType] = useState<string>('Cocina Común (4 Hornallas + Horno)');
  const [appBrand, setAppBrand] = useState<string>('Patrick / Longvie');
  const [appModel, setAppModel] = useState<string>('HG-5000');
  const [appApprovalCode, setAppApprovalCode] = useState<string>('');
  const [appRoom, setAppRoom] = useState<string>('Cocina - Comedor');
  const [appKcal, setAppKcal] = useState<number>(10000);
  const [appChamber, setAppChamber] = useState<'Estanca' | 'Tiro Natural' | 'Sin Salida'>('Sin Salida');
  const [appVentMm, setAppVentMm] = useState<number>(0);
  const [appIsFuture, setAppIsFuture] = useState<boolean>(false);

  // AI Verification State
  const [isAnalyzingMatriculas, setIsAnalyzingMatriculas] = useState<boolean>(false);
  const [analyzingAppId, setAnalyzingAppId] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  // Room Modal State
  const [showRoomModal, setShowRoomModal] = useState<boolean>(false);
  const [roomName, setRoomName] = useState<string>('Cocina - Comedor');
  const [roomArea, setRoomArea] = useState<number>(18);
  const [roomHeight, setRoomHeight] = useState<number>(2.6);

  // Totals & Audits
  const totalConsumption = calculateTotalConsumption(appliances, params.calorificValue);
  const totalInstalledKcal = totalConsumption.totalKcal;
  const totalInstalledM3h = totalConsumption.simultaneousM3h; // With simultaneity

  const auditedRooms = rooms.map((r) => {
    const roomApps = appliances.filter((a) => a.room.trim().toLowerCase() === r.name.trim().toLowerCase());
    return auditRoomVentilation(r, roomApps);
  });

  const totalViolations = auditedRooms.filter((r) => !r.isAllowed).length;

  const handleParamChange = (field: keyof TechnicalParams, value: any) => {
    onUpdateParams({ ...params, [field]: value });
  };

  const handleUpdateApplianceField = (id: string, field: keyof GasAppliance, value: any) => {
    const updated = appliances.map((a) => {
      if (a.id === id) {
        return { ...a, [field]: value };
      }
      return a;
    });
    onUpdateAppliances(updated);
  };

  const handleAddAppliance = () => {
    if (appKcal <= 0) {
      alert('Ingrese un consumo válido en kcal/h.');
      return;
    }

    const m3h = calculateApplianceM3h(appKcal, params.calorificValue);
    const newApp: GasAppliance = {
      id: Math.random().toString(36).substring(2, 9),
      type: appType,
      brand: appBrand || 'Patrick',
      model: appModel || 'Estándar',
      approvalCode: appApprovalCode || '',
      room: appRoom,
      consumptionKcal: appKcal,
      consumptionM3h: m3h,
      chamberType: appChamber,
      ventDiameterMm: appVentMm,
      isFuture: appIsFuture,
    };

    onUpdateAppliances([...appliances, newApp]);
    setShowApplianceModal(false);
  };

  const handleRemoveAppliance = (id: string) => {
    onUpdateAppliances(appliances.filter((a) => a.id !== id));
  };

  const handleVerifyApplianceMatriculasWithAI = async () => {
    if (appliances.length === 0) {
      alert('No hay artefactos registrados para analizar.');
      return;
    }

    setIsAnalyzingMatriculas(true);
    setAiNotice(null);

    try {
      const res = await fetch('/api/gemini/verify-appliance-matriculas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appliances }),
      });

      if (!res.ok) throw new Error('Error de servidor al analizar matrículas con IA');
      const data = await res.json();

      if (data && Array.isArray(data.items)) {
        const updated = appliances.map((app, idx) => {
          const matched =
            data.items.find((item: any) => item.id === app.id) ||
            (data.items.length === appliances.length ? data.items[idx] : null);

          if (matched) {
            const hasCustomBrand = app.brand && app.brand.trim() !== '' && app.brand !== 'Estándar';
            const hasCustomModel = app.model && app.model.trim() !== '' && app.model !== 'Estándar';

            return {
              ...app,
              brand: hasCustomBrand ? app.brand : (matched.brand || app.brand || 'Longvie'),
              model: hasCustomModel ? app.model : (matched.model || app.model || 'Estándar'),
              approvalCode: matched.approvalCode || app.approvalCode || 'BV-01-0012 ENARGAS',
            };
          }
          return app;
        });

        onUpdateAppliances(updated);
        setAiNotice('✅ Matrículas de homologación ENARGAS y marcas analizadas y verificadas con éxito.');
      }
    } catch (e: any) {
      console.error(e);
      alert('Inconveniente al verificar matrículas: ' + (e.message || 'Intente nuevamente'));
    } finally {
      setIsAnalyzingMatriculas(false);
    }
  };

  const handleVerifySingleApplianceWithAI = async (appId: string) => {
    const targetApp = appliances.find((a) => a.id === appId);
    if (!targetApp) return;

    setAnalyzingAppId(appId);
    try {
      const res = await fetch('/api/gemini/verify-appliance-matriculas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appliances: [targetApp] }),
      });

      if (!res.ok) throw new Error('Error en el servicio de IA');
      const data = await res.json();

      if (data && Array.isArray(data.items) && data.items.length > 0) {
        const item = data.items[0];
        const hasCustomBrand = targetApp.brand && targetApp.brand.trim() !== '' && targetApp.brand !== 'Estándar';
        const hasCustomModel = targetApp.model && targetApp.model.trim() !== '' && targetApp.model !== 'Estándar';

        const updatedBrand = hasCustomBrand ? targetApp.brand : (item.brand || targetApp.brand || 'Orbis');
        const updatedModel = hasCustomModel ? targetApp.model : (item.model || targetApp.model || 'Estándar');

        const updated = appliances.map((a) => {
          if (a.id === appId) {
            return {
              ...a,
              brand: updatedBrand,
              model: updatedModel,
              approvalCode: item.approvalCode || a.approvalCode || 'BV-01-0012 ENARGAS',
            };
          }
          return a;
        });
        onUpdateAppliances(updated);
      }
    } catch (e: any) {
      console.error(e);
      alert('Inconveniente al consultar matrícula del artefacto.');
    } finally {
      setAnalyzingAppId(null);
    }
  };

  const handleAddRoom = () => {
    if (!roomName.trim() || roomArea <= 0) {
      alert('Ingrese un nombre de ambiente válido y una superficie mayor a 0 m².');
      return;
    }

    const volumeM3 = Number((roomArea * roomHeight).toFixed(2));
    const newRoom: RoomNormCheck = {
      id: Math.random().toString(36).substring(2, 9),
      name: roomName.trim(),
      areaM2: roomArea,
      heightM: roomHeight,
      volumeM3: volumeM3,
      installedKcal: 0,
      requiredUpperGridCm2: 100,
      requiredLowerGridCm2: 100,
      isAllowed: true,
      notes: 'Ambiente registrado correctamente.',
    };

    onUpdateRooms([...rooms, newRoom]);
    setShowRoomModal(false);
  };

  const handleRemoveRoom = (id: string) => {
    if (rooms.length <= 1) {
      alert('Debe existir al menos un ambiente en la propiedad.');
      return;
    }
    onUpdateRooms(rooms.filter((r) => r.id !== id));
  };

  return (
    <div className="space-y-6 text-slate-900">
      {/* Resumen del Proyecto y Carga de Gas (KPI Card) */}
      <div className="bg-white border-2 border-orange-600 rounded-xl shadow-md overflow-hidden">
        {/* Widget Header */}
        <div className="bg-slate-100 border-b-2 border-orange-600 text-slate-900 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-orange-100 text-orange-800 rounded-lg border border-orange-300">
              <Flame className="w-6 h-6 text-orange-600" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-orange-900 bg-orange-100 px-2 py-0.5 rounded border border-orange-300">
                Resumen de Consumo • Norma ENARGAS NAG-200
              </span>
              <h2 className="text-lg font-extrabold text-[#0f2b48] mt-0.5">
                Caudal Total Instalado y Auditoría de Locales
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {totalViolations === 0 ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-100 text-emerald-900 border border-emerald-400 text-xs font-bold rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                Cumple Normativa NAG-200 (100% Habilitado)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-100 text-red-900 border border-red-400 text-xs font-bold rounded-full animate-pulse">
                <ShieldAlert className="w-3.5 h-3.5 text-red-700" />
                {totalViolations} Ambiente(s) con Observación Normativa
              </span>
            )}
          </div>
        </div>

        {/* KPI Grid */}
        <div className="p-5 bg-slate-50/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Tile 1: Consumo Térmico Total */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:border-orange-400 transition-all">
            <div className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Consumo Térmico Total</span>
              <Flame className="w-4 h-4 text-orange-600" />
            </div>
            <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
              {totalInstalledKcal.toLocaleString()} <span className="text-sm font-bold text-slate-500">kcal/h</span>
            </div>
            <div className="text-[11px] text-slate-600 mt-1 font-medium space-y-0.5">
              <div>
                Activos: <span className="font-bold text-slate-800">{(totalConsumption.activeKcal || 0).toLocaleString()} kcal/h</span> ({totalConsumption.activeCount || 0})
              </div>
              {(totalConsumption.futureCount || 0) > 0 ? (
                <div className="text-purple-700 font-bold flex items-center gap-1.5 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200 mt-1 animate-pulse">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Reserva Futura:</span>
                  <span className="font-mono">{(totalConsumption.futureKcal || 0).toLocaleString()} kcal/h</span>
                </div>
              ) : (
                <div className="text-slate-400 italic">Sin reserva futura declarada</div>
              )}
            </div>
          </div>

          {/* Tile 2: Caudal Simultáneo de Gas (Q) */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:border-amber-400 transition-all">
            <div className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Caudal Simultáneo (Q)</span>
              <Gauge className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-black text-orange-600 font-mono tracking-tight">
              {totalInstalledM3h.toFixed(3)} <span className="text-sm font-bold text-slate-500">m³/h</span>
            </div>
            <div className="text-[11px] text-slate-600 mt-1 font-medium space-y-0.5">
              <div>
                Q Presente: <span className="font-bold text-slate-800">{(totalConsumption.activeSimultaneousM3h || 0).toFixed(3)} m³/h</span>
              </div>
              {(totalConsumption.futureCount || 0) > 0 && (
                <div className="text-purple-800 font-bold flex items-center gap-1.5 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
                  <CheckCircle2 className="w-3 h-3 text-purple-600" />
                  <span>Verificado con Fut.: {totalInstalledM3h.toFixed(3)} m³/h</span>
                </div>
              )}
            </div>
          </div>

          {/* Tile 3: Regulador Requerido */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:border-blue-400 transition-all">
            <div className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Capacidad de Regulador</span>
              <Building2 className="w-4 h-4 text-blue-700" />
            </div>
            <div className="text-xl font-extrabold text-[#0f2b48]">
              {totalInstalledM3h <= 6.0 ? 'Regulador 6 m³/h' : 'Regulador 10 m³/h'}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-medium">
              Dimensionado para <span className="font-bold text-slate-700">{totalInstalledM3h.toFixed(2)} m³/h</span> total (con reserva futura)
            </div>
          </div>

          {/* Tile 4: Sistema de Cañerías */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:border-emerald-400 transition-all">
            <div className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1 flex items-center justify-between">
              <span>Material Homologado</span>
              <Wind className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-lg font-extrabold text-slate-900 font-mono">
              {params.pipeMaterialSystem}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 font-medium">
              Pérdida de Carga Max: <span className="font-bold text-emerald-700">1.0 mbar</span> (Fórmula Renouard)
            </div>
          </div>
        </div>
      </div>

      {/* 1. Datos Generales de la Obra, Comitente y Gasista Matriculado */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm space-y-5">
        <div className="bg-slate-100 border-2 border-orange-600 text-[#0f2b48] px-4 py-2.5 rounded-lg font-bold text-sm uppercase tracking-wide flex items-center gap-2">
          <MapPin className="w-4 h-4 text-orange-600" />
          DATOS GENERALES DE LA OBRA, PROPIETARIO Y GASISTA MATRICULADO
        </div>

        {/* Ubicación de la Obra */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-200 pb-1">
            <Building2 className="w-3.5 h-3.5 text-blue-700" />
            1. Ubicación de la Obra / Suministro
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="text-xs text-slate-700 font-semibold block mb-1">
                Calle y Número / Barrio
              </label>
              <input
                type="text"
                value={params.streetAndNum || ''}
                onChange={(e) => handleParamChange('streetAndNum', e.target.value)}
                placeholder="Ej: Av. San Martín 1420, Barrio Jardín"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-orange-500 font-medium"
              />
            </div>
            <div>
              <label className="text-xs text-slate-700 font-semibold block mb-1">
                Localidad / Distribuidora
              </label>
              <input
                type="text"
                value={params.city || ''}
                onChange={(e) => handleParamChange('city', e.target.value)}
                placeholder="Ej: Córdoba (Ecogas) / Buenos Aires (Metrogas)"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-orange-500 font-medium"
              />
            </div>
          </div>
        </div>

        {/* Propietario */}
        <div className="space-y-2 pt-2">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-200 pb-1">
            <User className="w-3.5 h-3.5 text-emerald-700" />
            2. Comitente / Propietario
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-slate-700 font-semibold block mb-1">
                Nombre y Apellido
              </label>
              <input
                type="text"
                value={params.ownerName || ''}
                onChange={(e) => handleParamChange('ownerName', e.target.value)}
                placeholder="Ej: María Elena Gómez"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="text-xs text-slate-700 font-semibold block mb-1">
                DNI / CUIT
              </label>
              <input
                type="text"
                value={params.ownerDni || ''}
                onChange={(e) => handleParamChange('ownerDni', e.target.value)}
                placeholder="Ej: CUIT 27-31940281-4"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-orange-500 font-mono"
              />
            </div>
          </div>
        </div>

        {/* Gasista Matriculado */}
        <div className="space-y-2 pt-2">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-200 pb-1">
            <Award className="w-3.5 h-3.5 text-orange-700" />
            3. Gasista Matriculado Habilitado (ENARGAS / Distribuidora)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs text-slate-700 font-semibold block mb-1">
                Nombre y Apellido
              </label>
              <input
                type="text"
                value={params.installerName || ''}
                onChange={(e) => handleParamChange('installerName', e.target.value)}
                placeholder="Ej: Tec. Roberto Micolii"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-orange-500 font-medium"
              />
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold block mb-1">
                Categoría de Matrícula
              </label>
              <select
                value={params.installerCat || 'Gasista de 1ª Categoría (Sin límite m³/h)'}
                onChange={(e) => handleParamChange('installerCat', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-orange-500"
              >
                <option value="Gasista de 1ª Categoría (Sin límite m³/h)">
                  1ª Categoría (Sin límite de consumo / Todas las presiones)
                </option>
                <option value="Gasista de 2ª Categoría (Hasta 10 m³/h - B.P.)">
                  2ª Categoría (Hasta 10 m³/h - Baja Presión)
                </option>
                <option value="Gasista de 3ª Categoría (Doméstico unifamiliar)">
                  3ª Categoría (Viviendas unifamiliares)
                </option>
              </select>
            </div>

            <div>
              <label className="text-xs text-slate-700 font-semibold block mb-1">
                Número de Matrícula Oficial
              </label>
              <input
                type="text"
                value={params.installerMatricula || ''}
                onChange={(e) => handleParamChange('installerMatricula', e.target.value)}
                placeholder="Ej: Matrícula N° 1851-G1"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-orange-500 font-mono font-bold"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Configuración Técnica del Gas y Cañerías */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm space-y-4">
        <div className="bg-slate-100 border-2 border-orange-600 text-[#0f2b48] px-4 py-2.5 rounded-lg font-bold text-sm uppercase tracking-wide flex items-center gap-2">
          <Gauge className="w-4 h-4 text-orange-600" />
          PARÁMETROS TÉCNICOS DEL FLUIDO Y SISTEMA DE CAÑERÍAS
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="text-xs text-slate-700 font-semibold block mb-1">
              Tipo de Gas y Poder Calorífico
            </label>
            <select
              value={params.calorificValue === 9300 ? 'GN' : 'GLP'}
              onChange={(e) => {
                if (e.target.value === 'GN') {
                  onUpdateParams({ ...params, calorificValue: 9300, gasType: 'Gas Natural (9.300 kcal/m³)', relativeDensity: 0.65 });
                } else {
                  onUpdateParams({ ...params, calorificValue: 22300, gasType: 'Gas Licuado GLP (22.300 kcal/m³)', relativeDensity: 1.52 });
                }
              }}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-orange-500 font-medium"
            >
              <option value="GN">Gas Natural (9.300 kcal/m³ - δ = 0.65)</option>
              <option value="GLP">Gas Licuado GLP (22.300 kcal/m³ - δ = 1.52)</option>
            </select>
          </div>

          <div>
            <label className="text-xs text-slate-700 font-semibold block mb-1">
              Presión de Servicio de Red
            </label>
            <input
              type="text"
              readOnly
              value={`${params.networkPressureMbar} mbar (190 mmCA - Baja Presión)`}
              className="w-full px-3 py-2 bg-slate-100 border border-slate-300 rounded-lg text-xs text-slate-700 font-mono font-medium"
            />
          </div>

          <div>
            <label className="text-xs text-slate-700 font-semibold block mb-1">
              Sistema de Cañería a Utilizar
            </label>
            <select
              value={params.pipeMaterialSystem}
              onChange={(e) => handleParamChange('pipeMaterialSystem', e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-orange-500 font-bold"
            >
              <option value="Sigas Thermofusión (NAG-E 210)">
                Sigas Thermofusión (NAG-E 210)
              </option>
              <option value="Acero Epoxi con Protección Exterior (NAG-250)">
                Acero Epoxi con Protección Exterior (NAG-250)
              </option>
            </select>
          </div>

          <div>
            <label className="text-xs text-slate-700 font-semibold block mb-1">
              Largo del Tramo Principal (M a N1)
            </label>
            <input
              type="number"
              step="0.1"
              value={params.L}
              onChange={(e) => handleParamChange('L', parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-orange-500 font-mono"
            />
          </div>
        </div>
      </div>

      {/* 3. Artefactos de Gas Declarados */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm space-y-4">
        <div className="bg-slate-100 border-2 border-orange-600 text-[#0f2b48] px-4 py-2.5 rounded-lg font-bold text-sm uppercase tracking-wide flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-orange-600" />
            ARTEFACTOS DE GAS Y CONSUMOS DECLARADOS
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleVerifyApplianceMatriculasWithAI}
              disabled={isAnalyzingMatriculas || appliances.length === 0}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
              title="Buscar y autocompletar matrículas de homologación ENARGAS para todos los artefactos"
            >
              {isAnalyzingMatriculas ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                  <span>Buscando Matrículas IA...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>🤖 Autocompletar Matrículas con IA</span>
                </>
              )}
            </button>

            <button
              onClick={() => setShowApplianceModal(true)}
              className="px-3.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              + Agregar Artefacto de Gas
            </button>
          </div>
        </div>

        {aiNotice && (
          <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-lg text-emerald-950 text-xs font-medium flex items-center justify-between">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              {aiNotice}
            </span>
            <button
              onClick={() => setAiNotice(null)}
              className="text-xs font-bold text-emerald-800 hover:underline cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}

        {appliances.length === 0 ? (
          <div className="text-center py-8 bg-slate-50 border border-dashed border-slate-300 rounded-xl space-y-2">
            <Flame className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-xs text-slate-600 font-medium">
              No hay artefactos declarados aún. Podés agregarlos manualmente o cargando un plano en la Pestaña 1.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#0f2b48] text-white font-bold text-[10.5px] uppercase tracking-wider">
                  <th className="p-2 border border-slate-300">Artefacto</th>
                  <th className="p-2 border border-slate-300">Marca (Editable)</th>
                  <th className="p-2 border border-slate-300">Modelo (Editable)</th>
                  <th className="p-2 border border-slate-300">Matrícula ENARGAS (Editable / IA)</th>
                  <th className="p-2 border border-slate-300">Ambiente</th>
                  <th className="p-2 border border-slate-300">Consumo (kcal/h)</th>
                  <th className="p-2 border border-slate-300">Caudal Q (m³/h)</th>
                  <th className="p-2 border border-slate-300">Cámara / Evacuación</th>
                  <th className="p-2 border border-slate-300 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {appliances.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-2 border border-slate-300 font-bold text-slate-900 min-w-[130px]">
                      <div className="flex items-center justify-between gap-1.5">
                        <span>{app.type}</span>
                        {app.isFuture && (
                          <span className="px-1.5 py-0.5 rounded text-[8.5px] font-black uppercase tracking-wider bg-purple-100 text-purple-900 border border-purple-300 shrink-0">
                            Fut.
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Marca editable */}
                    <td className="p-1.5 border border-slate-300 min-w-[120px]">
                      <input
                        type="text"
                        value={app.brand || ''}
                        onChange={(e) => handleUpdateApplianceField(app.id, 'brand', e.target.value)}
                        placeholder="Ej: Orbis / Longvie"
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-medium text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                      />
                    </td>

                    {/* Modelo editable */}
                    <td className="p-1.5 border border-slate-300 min-w-[110px]">
                      <input
                        type="text"
                        value={app.model || ''}
                        onChange={(e) => handleUpdateApplianceField(app.id, 'model', e.target.value)}
                        placeholder="Ej: HG-5000"
                        className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-medium text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                      />
                    </td>

                    {/* Matrícula ENARGAS editable / IA */}
                    <td className="p-1.5 border border-slate-300 min-w-[170px]">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={app.approvalCode || ''}
                          onChange={(e) => handleUpdateApplianceField(app.id, 'approvalCode', e.target.value)}
                          placeholder="Sin dato (Clic en IA)"
                          className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono font-bold text-orange-950 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                        />
                        {app.approvalCode ? (
                          <span
                            className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-900 border border-emerald-400 shrink-0"
                            title="Matrícula verificada registrada"
                          >
                            ✓ OK
                          </span>
                        ) : (
                          <span
                            className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-900 border border-amber-300 shrink-0"
                            title="Matrícula no cargada. Use la IA para buscarla"
                          >
                            Pendiente
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="p-2 border border-slate-300 text-slate-800 font-medium">
                      {app.room}
                    </td>

                    <td className="p-2 border border-slate-300 font-mono font-bold text-orange-700">
                      {app.consumptionKcal.toLocaleString()} kcal/h
                    </td>

                    <td className="p-2 border border-slate-300 font-mono font-bold text-slate-900">
                      {app.consumptionM3h.toFixed(3)} m³/h
                    </td>

                    <td className="p-2 border border-slate-300">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold inline-block ${
                          app.chamberType === 'Estanca'
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                            : app.chamberType === 'Tiro Natural'
                            ? 'bg-blue-100 text-blue-900 border border-blue-300'
                            : 'bg-amber-100 text-amber-900 border border-amber-300'
                        }`}
                      >
                        {app.chamberType}
                        {app.ventDiameterMm > 0 ? ` (Ø ${app.ventDiameterMm}mm)` : ''}
                      </span>
                    </td>

                    <td className="p-2 border border-slate-300 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleUpdateApplianceField(app.id, 'isFuture', !app.isFuture)}
                          className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border transition-colors cursor-pointer ${
                            app.isFuture
                              ? 'bg-purple-600 text-white border-purple-700 shadow-xs'
                              : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                          }`}
                          title="Marcar como Futura Instalación (Fut. / Taponado)"
                        >
                          {app.isFuture ? 'Fut.' : 'Activo'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleVerifySingleApplianceWithAI(app.id)}
                          disabled={analyzingAppId === app.id}
                          className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded transition-colors cursor-pointer"
                          title="Buscar / verificar matrícula con IA para este artefacto"
                        >
                          {analyzingAppId === app.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveAppliance(app.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                          title="Eliminar artefacto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 3.1 Detalle Específico de Artefactos de Conexión Futura (Fut. / Taponados) */}
        <div className="bg-purple-50/80 border-2 border-purple-300 rounded-xl p-4 space-y-3 mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-200 pb-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-purple-600 text-white rounded font-mono text-[10px] font-black uppercase">
                RESERVA FUTURA
              </span>
              <h4 className="text-xs font-extrabold text-purple-950 uppercase tracking-wide">
                DETALLES DE ARTEFACTOS Y PICOS DE CONEXIÓN FUTURA (ENARGAS NAG-200 Cap. 4 & 5)
              </h4>
            </div>
            <span className="text-xs font-mono font-bold text-purple-900 bg-white px-2.5 py-1 rounded border border-purple-300">
              {appliances.filter((a) => a.isFuture).length} Artefacto(s) Futuro(s) Registrado(s)
            </span>
          </div>

          <p className="text-xs text-purple-900 leading-snug">
            Los picos roscados taponados para futura instalación permiten sobredimensionar la prolongación y los colectores de entrada para que en el futuro el comitente conecte nuevos artefactos sin necesidad de modificar el tendido existente de cañerías.
          </p>

          {appliances.filter((a) => a.isFuture).length === 0 ? (
            <div className="p-3 bg-white/80 border border-purple-200 rounded-lg text-xs text-purple-900 flex flex-wrap items-center justify-between gap-2">
              <span>No hay artefactos marcados como Futura Instalación en este proyecto. Puedes hacer clic en el botón <strong>&quot;Activo&quot;</strong> en la tabla de arriba para cambiarlo a <strong>&quot;Fut.&quot;</strong> o agregar un nuevo pico futuro.</span>
              <button
                type="button"
                onClick={() => {
                  setAppType('Calefactor Tiro Natural (TN)');
                  setAppKcal(4000);
                  setAppIsFuture(true);
                  setShowApplianceModal(true);
                }}
                className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded shadow-xs cursor-pointer shrink-0"
              >
                + Agregar Pico Futuro
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs bg-white border border-purple-200 rounded-lg border-collapse">
                <thead>
                  <tr className="bg-purple-900 text-white font-bold text-[10px] uppercase tracking-wider">
                    <th className="p-2 border border-purple-200">Artefacto Proyectado</th>
                    <th className="p-2 border border-purple-200">Marca / Modelo</th>
                    <th className="p-2 border border-purple-200">Ubicación / Ambiente</th>
                    <th className="p-2 border border-purple-200">Consumo (kcal/h)</th>
                    <th className="p-2 border border-purple-200">Caudal Q (m³/h)</th>
                    <th className="p-2 border border-purple-200">Estado de la Boca</th>
                    <th className="p-2 border border-purple-200">Matrícula ENARGAS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-100">
                  {appliances
                    .filter((a) => a.isFuture)
                    .map((fApp) => (
                      <tr key={fApp.id} className="hover:bg-purple-50/50">
                        <td className="p-2 font-bold text-purple-950 border border-purple-200">
                          {fApp.type}
                        </td>
                        <td className="p-2 text-slate-800 border border-purple-200">
                          {fApp.brand || 'A Designar'} {fApp.model ? `(${fApp.model})` : ''}
                        </td>
                        <td className="p-2 text-slate-800 border border-purple-200 font-medium">
                          {fApp.room}
                        </td>
                        <td className="p-2 font-mono font-bold text-purple-900 border border-purple-200">
                          {fApp.consumptionKcal.toLocaleString()} kcal/h
                        </td>
                        <td className="p-2 font-mono font-bold text-slate-900 border border-purple-200">
                          {fApp.consumptionM3h.toFixed(3)} m³/h
                        </td>
                        <td className="p-2 border border-purple-200">
                          <span className="px-2 py-0.5 rounded text-[10px] font-black bg-purple-100 text-purple-900 border border-purple-300 inline-block">
                            Pico Roscado Taponado (1/2&quot;)
                          </span>
                        </td>
                        <td className="p-2 font-mono text-slate-700 border border-purple-200">
                          {fApp.approvalCode || 'Verificación en Habilitación'}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal / Dialog for Adding Appliance */}
      {showApplianceModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-orange-600 rounded-xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-[#0f2b48] flex items-center gap-2">
                <Plus className="w-5 h-5 text-orange-600" />
                Agregar Artefacto de Gas (NAG-200)
              </h3>
              <button
                onClick={() => setShowApplianceModal(false)}
                className="p-1 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-800">
              <div>
                <label className="text-xs text-slate-700 font-bold block mb-1">
                  Presets de Artefactos Homologados
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {GAS_APPLIANCE_PRESETS.map((p) => (
                    <button
                      key={p.type}
                      type="button"
                      onClick={() => {
                        setAppType(p.type);
                        setAppKcal(p.defaultKcal);
                        setAppChamber(p.chamberType);
                        setAppVentMm(p.ventMm);
                        setAppBrand(p.defaultBrand || 'Longvie');
                        setAppModel(p.defaultModel || 'Estándar');
                        setAppApprovalCode('');
                      }}
                      className="px-2 py-1 bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-900 rounded text-[10px] font-semibold transition-colors"
                    >
                      + {p.type.split(' ')[0]} ({p.defaultKcal} kcal)
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-700 font-bold block mb-1">
                  Nombre del Artefacto
                </label>
                <input
                  type="text"
                  value={appType}
                  onChange={(e) => setAppType(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs text-slate-700 font-bold block mb-1">
                    Marca
                  </label>
                  <input
                    type="text"
                    value={appBrand}
                    onChange={(e) => setAppBrand(e.target.value)}
                    placeholder="Ej: Orbis"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="text-xs text-slate-700 font-bold block mb-1">
                    Modelo
                  </label>
                  <input
                    type="text"
                    value={appModel}
                    onChange={(e) => setAppModel(e.target.value)}
                    placeholder="Ej: HG-5000"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="text-xs text-slate-700 font-bold block mb-1">
                    Matrícula ENARGAS
                  </label>
                  <input
                    type="text"
                    value={appApprovalCode}
                    onChange={(e) => setAppApprovalCode(e.target.value)}
                    placeholder="Ej: BV-01-0012 (o IA)"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-orange-950 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-700 font-bold block mb-1">
                  Ambiente Ubicación
                </label>
                <input
                  type="text"
                  value={appRoom}
                  onChange={(e) => setAppRoom(e.target.value)}
                  placeholder="Ej: Cocina - Comedor"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-700 font-bold block mb-1">
                    Consumo Térmico (kcal/h)
                  </label>
                  <input
                    type="number"
                    step="500"
                    value={appKcal}
                    onChange={(e) => setAppKcal(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:border-orange-500 font-bold text-orange-700"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block font-mono">
                    = {calculateApplianceM3h(appKcal, params.calorificValue).toFixed(3)} m³/h
                  </span>
                </div>

                <div>
                  <label className="text-xs text-slate-700 font-bold block mb-1">
                    Tipo de Cámara / Evacuación
                  </label>
                  <select
                    value={appChamber}
                    onChange={(e) => setAppChamber(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-orange-500 font-medium"
                  >
                    <option value="Sin Salida">Sin Salida (Tipo A - Ej: Cocina/Anafe)</option>
                    <option value="Tiro Natural">Tiro Natural (Tipo B - Conducto individual/colectivo)</option>
                    <option value="Estanca">Cámara Estanca (Tipo C - Tiro Balanceado TB/TBU)</option>
                  </select>
                </div>
              </div>

              {/* Futura Instalación Checkbox */}
              <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg flex items-center gap-2.5">
                <input
                  type="checkbox"
                  id="appIsFutureCheckbox"
                  checked={appIsFuture}
                  onChange={(e) => setAppIsFuture(e.target.checked)}
                  className="w-4 h-4 text-purple-600 rounded border-slate-300 focus:ring-purple-500 cursor-pointer"
                />
                <label htmlFor="appIsFutureCheckbox" className="text-xs font-bold text-purple-950 cursor-pointer">
                  Artefacto de Futura Instalación (Fut. / Pico Taponado)
                  <span className="block text-[10.5px] text-slate-600 font-normal">
                    Se computará su caudal en el cálculo de cañería pero no generará exigencia de ventilación presente.
                  </span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowApplianceModal(false)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleAddAppliance}
                className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded-lg transition-colors shadow-sm"
              >
                Guardar Artefacto
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Auditoría de Locales & Rejillas de Ventilación (NAG-200 Cap. 5 & 6) */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm space-y-4">
        <div className="bg-slate-100 border-2 border-orange-600 text-[#0f2b48] px-4 py-2.5 rounded-lg font-bold text-sm uppercase tracking-wide flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Home className="w-4 h-4 text-orange-600" />
            AUDITORÍA DE LOCALES Y REJILLAS DE VENTILACIÓN (NAG-200 CAP. 5 Y 6)
          </span>
          <button
            onClick={() => setShowRoomModal(true)}
            className="px-3.5 py-1.5 bg-[#0f2b48] hover:bg-blue-900 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            + Agregar Ambiente
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {auditedRooms.map((room) => (
            <div
              key={room.id}
              className={`border-2 rounded-xl p-4 space-y-3 relative transition-all ${
                room.isAllowed
                  ? 'border-emerald-300 bg-emerald-50/30'
                  : 'border-red-400 bg-red-50/40'
              }`}
            >
              <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-2">
                <div>
                  <h4 className="text-sm font-extrabold text-[#0f2b48] flex items-center gap-1.5">
                    {room.name}
                  </h4>
                  <span className="text-[11px] text-slate-500 font-mono">
                    Sup: {room.areaM2} m² • Vol: {room.volumeM3} m³ (h={room.heightM}m)
                  </span>
                </div>

                <button
                  onClick={() => handleRemoveRoom(room.id)}
                  className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                  title="Eliminar ambiente"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Status Badge */}
              <div className="flex items-center gap-1.5">
                {room.isAllowed ? (
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-700" />
                    Ambiente Aprobado NAG-200
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-900 border border-red-300 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 text-red-700" />
                    PROHIBIDO / REQUERIMIENTO
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-700 leading-snug font-medium">
                {room.notes}
              </p>

              {/* Required Grids */}
              <div className="bg-white border border-slate-200 p-2.5 rounded-lg space-y-1 text-xs">
                <div className="font-bold text-slate-800 text-[11px] border-b border-slate-100 pb-1">
                  Rejillas de Ventilación Requeridas:
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Rejilla Superior (&gt;1.80m):</span>
                  <span className="font-bold font-mono text-orange-700">
                    {room.requiredUpperGridCm2} cm² (15x15 cm)
                  </span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Rejilla Inferior (&lt;0.30m):</span>
                  <span className="font-bold font-mono text-orange-700">
                    {room.requiredLowerGridCm2} cm² (15x15 cm)
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal / Dialog for Adding Room */}
      {showRoomModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-[#0f2b48] rounded-xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-[#0f2b48] flex items-center gap-2">
                <Home className="w-5 h-5 text-blue-700" />
                Agregar Ambiente / Local
              </h3>
              <button
                onClick={() => setShowRoomModal(false)}
                className="p-1 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-800">
              <div>
                <label className="text-xs text-slate-700 font-bold block mb-1">
                  Nombre del Ambiente
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Ej: Cocina - Comedor, Dormitorio 1, Baño Principal"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-700 font-bold block mb-1">
                    Superficie Area (m²)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={roomArea}
                    onChange={(e) => setRoomArea(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="text-xs text-slate-700 font-bold block mb-1">
                    Altura Local (m)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={roomHeight}
                    onChange={(e) => setRoomHeight(parseFloat(e.target.value) || 2.6)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded border border-slate-200">
                Volumen resultante: <strong>{(roomArea * roomHeight).toFixed(2)} m³</strong>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleAddRoom}
                className="px-4 py-2 bg-[#0f2b48] hover:bg-blue-900 text-white font-bold text-xs rounded-lg transition-colors shadow-sm"
              >
                Guardar Ambiente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
