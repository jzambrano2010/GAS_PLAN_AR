import React, { useState, useEffect, useRef } from 'react';
import { TechnicalParams, GasAppliance, GasPipeSection } from '@/lib/types';
import {
  calculateRenouardPipeSections,
  SIGAS_DIAMETERS,
  ALL_PIPE_DIAMETER_OPTIONS,
  calculateTotalConsumption,
} from '@/lib/gas-calc';
import {
  Flame,
  Gauge,
  Printer,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  GitCommit,
  Calculator,
  Compass,
  Layers,
  ArrowRight,
  RotateCcw,
  Edit3,
} from 'lucide-react';

interface UnifilarDiagramProps {
  params: TechnicalParams;
  appliances: GasAppliance[];
  pipeSections?: GasPipeSection[];
}

export default function UnifilarDiagram({
  params,
  appliances,
  pipeSections,
}: UnifilarDiagramProps) {
  const [viewMode, setViewMode] = useState<'table' | 'isometric'>('table');

  // Custom adopted diameter overrides state
  const [customDiameters, setCustomDiameters] = useState<
    Record<string, { nominalDiameter: string; innerDiameterMm: number }>
  >(() => {
    if (typeof window === 'undefined') return {};
    try {
      const saved = localStorage.getItem('gasplan_custom_diameters');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {};
  });

  // Save overrides to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('gasplan_custom_diameters', JSON.stringify(customDiameters));
    } catch (e) {
      console.error('Error saving custom diameters:', e);
    }
  }, [customDiameters]);

  const handleDiameterChange = (sectionKey: string, selectedLabel: string) => {
    const opt = ALL_PIPE_DIAMETER_OPTIONS.find((o) => o.label === selectedLabel);
    if (!opt) return;

    setCustomDiameters((prev) => ({
      ...prev,
      [sectionKey]: { nominalDiameter: opt.label, innerDiameterMm: opt.innerMm },
    }));
  };

  // Custom Pipe Sections State
  const [customSections, setCustomSections] = useState<GasPipeSection[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem('gasplan_custom_pipe_sections');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  // Save custom sections to localStorage
  useEffect(() => {
    try {
      if (customSections && customSections.length > 0) {
        localStorage.setItem('gasplan_custom_pipe_sections', JSON.stringify(customSections));
      } else {
        localStorage.removeItem('gasplan_custom_pipe_sections');
      }
    } catch (e) {
      console.error('Error saving custom pipe sections:', e);
    }
  }, [customSections]);

  const handleUpdateSectionField = (index: number, field: keyof GasPipeSection, value: any) => {
    const current = computedSections.map((s) => ({ ...s }));
    if (current[index]) {
      current[index] = { ...current[index], [field]: value };
      setCustomSections(current);
    }
  };

  const handleAddSection = () => {
    const newSec: GasPipeSection = {
      fromNode: 'G',
      toNode: '6',
      applianceName: 'Tramo Adicional',
      realLength: 10.0,
      equivalentLength: 12.5,
      flowRateM3h: 0.5,
      nominalDiameter: 'Sigas 20 mm (1/2")',
      calculatedDiameterMm: 12.0,
      innerDiameterMm: 13.24,
      deltaP: 0.05,
      accumulatedDeltaP: 0.05,
      velocity: 1.5,
      material: params.pipeMaterialSystem || 'Sigas Thermofusión',
      isFuture: false,
    };
    setCustomSections([...computedSections, newSec]);
  };

  const handleRemoveSection = (index: number) => {
    const current = computedSections.filter((_, idx) => idx !== index);
    setCustomSections(current);
  };

  const handleResetSections = () => {
    setCustomSections([]);
    setCustomDiameters({});
    setNodePositions({});
    try {
      localStorage.removeItem('gasplan_custom_pipe_sections');
      localStorage.removeItem('gasplan_custom_diameters');
      localStorage.removeItem('gasplan_node_positions');
    } catch (e) {
      console.error('Error resetting sections:', e);
    }
  };

  // Interactive node positions state (X, Y in SVG viewport: 960x520)
  const [nodePositions, setNodePositions] = useState<Record<string, { x: number; y: number }>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const saved = localStorage.getItem('gasplan_node_positions');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {};
  });

  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Save node positions to localStorage
  useEffect(() => {
    try {
      if (Object.keys(nodePositions).length > 0) {
        localStorage.setItem('gasplan_node_positions', JSON.stringify(nodePositions));
      } else {
        localStorage.removeItem('gasplan_node_positions');
      }
    } catch (e) {
      console.error('Error saving node positions:', e);
    }
  }, [nodePositions]);

  const handleResetNodePositions = () => {
    setNodePositions({});
    try {
      localStorage.removeItem('gasplan_node_positions');
    } catch (e) {
      console.error('Error resetting node positions:', e);
    }
  };

  const handleNodeMouseDown = (nodeName: string, currentX: number, currentY: number, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * 960;
    const svgY = ((e.clientY - rect.top) / rect.height) * 520;
    setDragOffset({ x: svgX - currentX, y: svgY - currentY });
    setDraggingNodeId(nodeName);
  };

  const handleSvgMouseMove = (e: React.MouseEvent) => {
    if (!draggingNodeId || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * 960;
    const svgY = ((e.clientY - rect.top) / rect.height) * 520;
    const newX = Math.round(Math.max(40, Math.min(920, svgX - dragOffset.x)));
    const newY = Math.round(Math.max(30, Math.min(490, svgY - dragOffset.y)));

    setNodePositions((prev) => ({
      ...prev,
      [draggingNodeId]: { x: newX, y: newY },
    }));
  };

  const handleSvgMouseUp = () => {
    if (draggingNodeId) {
      setDraggingNodeId(null);
    }
  };

  // Helper to determine if a section corresponds to a future installation
  const checkIsSectionFuture = (sec?: GasPipeSection) => {
    if (!sec) return false;
    return Boolean(sec.isFuture);
  };

  // Compute Renouard sections based on appliances, params, custom adopted diameters and custom sections
  const computedSections = calculateRenouardPipeSections(
    appliances,
    params,
    customDiameters,
    customSections.length > 0 ? customSections : undefined
  );

  // Overall calculations
  const totalConsumption = calculateTotalConsumption(appliances, params.calorificValue);
  const maxDeltaP = computedSections.reduce(
    (max, s) => Math.max(max, s.accumulatedDeltaP),
    0
  );
  const maxVelocity = computedSections.reduce(
    (max, s) => Math.max(max, s.velocity),
    0
  );
  const isCompliant = maxDeltaP <= 1.0 && maxVelocity <= 7.0;

  return (
    <div className="space-y-6 text-slate-900">
      {/* 1. Header Summary Card */}
      <div className="bg-slate-100 border-2 border-orange-600 rounded-xl p-5 shadow-sm text-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 bg-orange-100 text-orange-900 border border-orange-300 rounded font-mono text-[10px] font-bold uppercase">
                ENARGAS NAG-200 / NAG-E 210
              </span>
              <span className="px-2.5 py-0.5 bg-blue-100 text-blue-900 border border-blue-300 rounded font-mono text-[10px] font-bold uppercase">
                Fórmula de Renouard Linear
              </span>
            </div>
            <h2 className="text-xl font-extrabold tracking-wide uppercase flex items-center gap-2 text-[#0f2b48] mt-1">
              <Flame className="w-5 h-5 text-orange-600" />
              DIMENSIONADO DE CAÑERÍAS Y ESQUEMA ISOMÉTRICO DE GAS
            </h2>
            <p className="text-xs text-slate-700 mt-0.5">
              Cálculo de diámetros nominales, longitudes equivalentes, pérdida de carga (&Delta;P &le; 1.0 mbar) y velocidad (V &le; 7.0 m/s) para {params.pipeMaterialSystem}.
            </p>
          </div>

          {/* KPI Widget */}
          <div className="flex items-center gap-3 bg-white border border-orange-600 rounded-lg p-2.5 text-xs font-mono shadow-xs">
            <div>
              <span className="text-slate-500 block font-sans font-semibold">Q Total (Simult.)</span>
              <div className="flex items-baseline gap-1">
                <span className="text-base font-bold text-slate-900">
                  {totalConsumption.simultaneousM3h.toFixed(3)}
                </span>
                <span className="text-[10px] text-slate-500 font-sans">m³/h</span>
              </div>
              {totalConsumption.futureCount > 0 && (
                <div className="text-[9px] text-purple-700 font-bold font-sans mt-0.5 border-t border-purple-100 pt-0.5">
                  Incl. {totalConsumption.activeSimultaneousM3h.toFixed(2)} act. + Fut.
                </div>
              )}
            </div>
            <div className="w-px h-10 bg-slate-300" />
            <div>
              <span className="text-slate-500 block font-sans font-semibold">Max &Delta;P Acum.</span>
              <span
                className={`text-base font-bold ${
                  maxDeltaP <= 1.0 ? 'text-emerald-700' : 'text-red-700 font-extrabold animate-pulse'
                }`}
              >
                {maxDeltaP.toFixed(3)} mbar
              </span>
              <div className="text-[9px] text-slate-400 font-sans mt-0.5">
                Límite 1.0 mbar
              </div>
            </div>
            <div className="w-px h-10 bg-slate-300" />
            <div>
              <span className="text-slate-500 block font-sans font-semibold">Max Velocidad</span>
              <span
                className={`text-base font-bold ${
                  maxVelocity <= 7.0 ? 'text-emerald-700' : 'text-red-700 font-extrabold'
                }`}
              >
                {maxVelocity.toFixed(2)} m/s
              </span>
              <div className="text-[9px] text-slate-400 font-sans mt-0.5">
                Límite 7.0 m/s
              </div>
            </div>
          </div>
        </div>

        {/* View Toggle Bar */}
        <div className="mt-4 pt-3 border-t border-slate-300 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 bg-slate-200 p-1 rounded-lg border border-slate-300">
            <button
              onClick={() => setViewMode('table')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-md transition-all flex items-center gap-2 ${
                viewMode === 'table'
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-300/80'
              }`}
            >
              <Calculator className="w-3.5 h-3.5 text-amber-300" />
              1. Tabla de Cálculo Renouard
            </button>

            <button
              onClick={() => setViewMode('isometric')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-md transition-all flex items-center gap-2 ${
                viewMode === 'isometric'
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-300/80'
              }`}
            >
              <GitCommit className="w-3.5 h-3.5 text-amber-300" />
              2. Esquema Isométrico de Nodos y Cañerías
            </button>
          </div>

          <div className="flex items-center gap-3">
            {isCompliant ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-100 text-emerald-900 border border-emerald-400 text-xs font-bold rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                Cumple Renouard (&Delta;P &le; 1.0 mbar)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-100 text-red-900 border border-red-400 text-xs font-bold rounded-full animate-pulse">
                <AlertTriangle className="w-3.5 h-3.5 text-red-700" />
                Excede Límite de Presión o Velocidad
              </span>
            )}

            <button
              onClick={() => window.print()}
              className="px-3.5 py-1.5 text-xs font-bold bg-[#0f2b48] hover:bg-slate-800 text-white rounded-lg flex items-center gap-1.5 transition-colors shadow-sm no-print"
            >
              <Printer className="w-3.5 h-3.5 text-amber-400" />
              Imprimir Tabla (Ctrl+P)
            </button>
          </div>
        </div>
      </div>

      {/* 2. Formulación Renouard Callout Card */}
      <div className="bg-amber-50/80 border-2 border-amber-300 rounded-xl p-4 text-xs text-amber-950 space-y-2">
        <h4 className="font-extrabold text-amber-900 flex items-center gap-2 text-xs uppercase tracking-wide">
          <Calculator className="w-4 h-4 text-amber-700" />
          Ecuaciones Oficiales para Baja Presión (ENARGAS NAG-200 / NAG-E 210)
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 font-mono text-[11px]">
          <div className="bg-white/80 p-3 rounded-lg border border-amber-200">
            <span className="font-bold text-slate-800 block mb-1">Ecuación de Pérdida de Carga (Renouard Linear):</span>
            <div className="text-orange-900 font-extrabold text-xs font-mono">
              &Delta;P = (23200 &middot; &delta; &middot; L_e &middot; Q^1.82) / (d^4.82)
            </div>
            <p className="text-[10px] text-slate-600 font-sans mt-1">
              Donde &delta; = 0.65 (densidad relativa GN), L_e = Longitud equivalente con accesorios (m), Q = Caudal (m³/h), d = Diámetro interior (mm).
            </p>
          </div>

          <div className="bg-white/80 p-3 rounded-lg border border-amber-200">
            <span className="font-bold text-slate-800 block mb-1">Criterio de Velocidad Máxima Admisible:</span>
            <div className="text-orange-900 font-extrabold text-xs font-mono">
              V = (358.36 &middot; Q) / (d² &middot; P_a) &le; 7.0 m/s
            </div>
            <p className="text-[10px] text-slate-600 font-sans mt-1">
              Para evitar ruidos y erosión interna en cañerías por choque fluido-pared.
            </p>
          </div>
        </div>
      </div>

      {/* 3. Table or Isometric View */}
      {viewMode === 'table' ? (
        <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm space-y-4">
          <div className="bg-slate-100 border-2 border-orange-600 text-[#0f2b48] px-4 py-2.5 rounded-lg font-bold text-sm uppercase tracking-wide flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-orange-600" />
              TABLA DE CÁLCULO DE CAÑERÍAS DE GAS (PLANILLA RENOUARD ENARGAS)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddSection}
                className="px-2.5 py-1 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded flex items-center gap-1 transition-colors shadow-2xs cursor-pointer"
              >
                + Agregar Tramo
              </button>
              {(Object.keys(customDiameters).length > 0 || customSections.length > 0) && (
                <button
                  type="button"
                  onClick={handleResetSections}
                  title="Restablecer tramos y diámetros por defecto"
                  className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-400 font-bold text-xs rounded flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                  Restablecer Tramos
                </button>
              )}
              <span className="text-xs font-mono font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-300">
                {params.pipeMaterialSystem}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-300 border-collapse">
              <thead>
                <tr className="bg-[#0f2b48] text-white font-bold text-[10.5px] uppercase tracking-wider">
                  <th className="p-2.5 border border-slate-300">Tramo (Desde - Hasta) ✏️</th>
                  <th className="p-2.5 border border-slate-300">Artefactos / Destino</th>
                  <th className="p-2.5 border border-slate-300">Tipo / Acumulación &Delta;P ✏️</th>
                  <th className="p-2.5 border border-slate-300">Caudal Q (m³/h) ✏️</th>
                  <th className="p-2.5 border border-slate-300">Long. Real L (m) ✏️</th>
                  <th className="p-2.5 border border-slate-300">Long. Eq. Le (m)</th>
                  <th className="p-2.5 border border-slate-300">d Calc (mm)</th>
                  <th className="p-2.5 border border-slate-300 bg-orange-950 text-amber-200">
                    Ø Adoptado (Editable ✏️)
                  </th>
                  <th className="p-2.5 border border-slate-300">d Int (mm)</th>
                  <th className="p-2.5 border border-slate-300">&Delta;P Tramo (mbar)</th>
                  <th className="p-2.5 border border-slate-300 bg-orange-100 text-orange-950">&Delta;P Acum. (mbar)</th>
                  <th className="p-2.5 border border-slate-300">Velocidad V (m/s)</th>
                  <th className="p-2.5 border border-slate-300 bg-purple-900 text-white">Estado Habilitación</th>
                  <th className="p-2.5 border border-slate-300 text-center">Estado NAG-200</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {computedSections.map((sec, idx) => {
                  const secKey = `${sec.fromNode}->${sec.toNode}`;
                  const isCustom = Boolean(customDiameters[secKey]);
                  const isRowCompliant = sec.accumulatedDeltaP <= 1.0 && sec.velocity <= 7.0;

                  return (
                    <tr
                      key={idx}
                      className={
                        !isRowCompliant
                          ? 'bg-red-50/90 hover:bg-red-100/90'
                          : idx % 2 === 0
                          ? 'bg-white'
                          : 'bg-slate-50/80'
                      }
                    >
                      {/* Nodos Desde - Hasta editables */}
                      <td className="p-1.5 border border-slate-300 min-w-[130px]">
                        <div className="flex items-center gap-1 font-mono font-bold">
                          <input
                            type="text"
                            value={sec.fromNode}
                            onChange={(e) => handleUpdateSectionField(idx, 'fromNode', e.target.value)}
                            className="w-12 px-1 py-0.5 bg-white border border-slate-300 rounded text-xs font-mono font-extrabold text-center text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                          />
                          <ArrowRight className="w-3 h-3 text-orange-600 shrink-0" />
                          <input
                            type="text"
                            value={sec.toNode}
                            onChange={(e) => handleUpdateSectionField(idx, 'toNode', e.target.value)}
                            className="w-12 px-1 py-0.5 bg-white border border-slate-300 rounded text-xs font-mono font-extrabold text-center text-slate-900 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                          />
                        </div>
                      </td>

                      {/* Destino editable */}
                      <td className="p-1.5 border border-slate-300 min-w-[130px]">
                        <input
                          type="text"
                          value={sec.applianceName || ''}
                          onChange={(e) => handleUpdateSectionField(idx, 'applianceName', e.target.value)}
                          className="w-full px-1.5 py-0.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-900 focus:outline-none focus:border-orange-500"
                        />
                      </td>

                      {/* Selector Tipo de Tramo: Troncal / Colector vs Derivación */}
                      <td className="p-1.5 border border-slate-300 min-w-[145px]">
                        <div className="space-y-1">
                          <select
                            value={sec.isColector !== false ? 'colector' : 'derivacion'}
                            onChange={(e) => handleUpdateSectionField(idx, 'isColector', e.target.value === 'colector')}
                            className={`w-full px-1.5 py-1 rounded text-[10px] font-extrabold border transition-colors cursor-pointer ${
                              sec.isColector !== false
                                ? 'bg-blue-50 text-blue-950 border-blue-300'
                                : 'bg-purple-50 text-purple-950 border-purple-300'
                            }`}
                          >
                            <option value="colector">⚡ Troncal / Colector</option>
                            <option value="derivacion">📍 Derivación</option>
                          </select>
                          
                          <label className="flex items-center gap-1.5 cursor-pointer hover:bg-slate-100 p-0.5 rounded">
                            <input
                              type="checkbox"
                              checked={!sec.skipAccumulation}
                              onChange={(e) => handleUpdateSectionField(idx, 'skipAccumulation', !e.target.checked)}
                              className="accent-orange-600 w-3 h-3"
                            />
                            <span className={`text-[9px] font-bold ${!sec.skipAccumulation ? 'text-orange-700' : 'text-slate-400'}`}>
                              Acumular &Delta;P
                            </span>
                          </label>
                        </div>
                      </td>

                      {/* Caudal Q editable */}
                      <td className="p-1.5 border border-slate-300 font-mono font-bold">
                        <div className="flex flex-col gap-0.5">
                          <input
                            type="number"
                            step="0.01"
                            value={sec.flowRateM3h}
                            onChange={(e) => handleUpdateSectionField(idx, 'flowRateM3h', parseFloat(e.target.value) || 0)}
                            className="w-20 px-1.5 py-0.5 bg-white border border-slate-300 rounded text-xs font-mono font-bold text-orange-950 focus:outline-none focus:border-orange-500"
                          />
                          {sec.isFuture && (
                            <span className="text-[8px] font-black bg-purple-100 text-purple-900 border border-purple-300 px-1 rounded self-start">
                              Q RESERVA FUT.
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Longitud Real editable */}
                      <td className="p-1.5 border border-slate-300 font-mono">
                        <input
                          type="number"
                          step="0.1"
                          value={sec.realLength}
                          onChange={(e) => handleUpdateSectionField(idx, 'realLength', parseFloat(e.target.value) || 0)}
                          className="w-16 px-1.5 py-0.5 bg-white border border-slate-300 rounded text-xs font-mono font-medium text-slate-900 focus:outline-none focus:border-orange-500"
                        />
                      </td>
                      <td className="p-2.5 border border-slate-300 font-mono text-slate-700">
                        {sec.equivalentLength.toFixed(2)} m
                      </td>
                      <td className="p-2.5 border border-slate-300 font-mono text-slate-600">
                        {sec.calculatedDiameterMm.toFixed(2)} mm
                      </td>
                      <td className="p-2 border border-slate-300 font-mono font-bold">
                        <select
                          value={sec.nominalDiameter}
                          onChange={(e) => handleDiameterChange(secKey, e.target.value)}
                          className={`w-full px-2 py-1.5 rounded font-mono text-xs font-extrabold border transition-all focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer ${
                            isCustom
                              ? 'bg-amber-100 text-amber-950 border-amber-500 shadow-xs'
                              : 'bg-white text-slate-900 border-slate-300 hover:border-orange-400'
                          }`}
                        >
                          {ALL_PIPE_DIAMETER_OPTIONS.map((opt) => (
                            <option key={opt.label} value={opt.label}>
                              {opt.label} (int: {opt.innerMm}mm)
                            </option>
                          ))}
                        </select>
                        {isCustom && (
                          <span className="block text-[9px] text-amber-800 font-sans font-bold mt-0.5">
                            (Manual Editado)
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 border border-slate-300 font-mono font-bold text-slate-800">
                        {sec.innerDiameterMm.toFixed(2)} mm
                      </td>
                      <td className="p-2.5 border border-slate-300 font-mono text-slate-800">
                        {sec.deltaP.toFixed(3)}
                      </td>
                      <td
                        className={`p-2 border border-slate-300 font-mono font-black ${
                          sec.accumulatedDeltaP <= 1.0 ? 'text-emerald-800 bg-emerald-50/40' : 'text-red-700 bg-red-100'
                        }`}
                      >
                        <div className="text-xs">{sec.accumulatedDeltaP.toFixed(3)} mbar</div>
                        <span className="block text-[8.5px] font-sans font-semibold text-slate-600">
                          {sec.isColector !== false
                            ? `(Ruta: M→${sec.toNode})`
                            : `(Extremo: ${sec.toNode})`}
                        </span>
                        {sec.isFuture && (
                          <span className="block text-[8px] font-black text-purple-700 uppercase mt-0.5">
                            [Incl. Reserva Fut.]
                          </span>
                        )}
                      </td>
                      <td
                        className={`p-2.5 border border-slate-300 font-mono font-bold ${
                          sec.velocity <= 7.0 ? 'text-slate-800' : 'text-red-700 bg-red-100 font-black'
                        }`}
                      >
                        {sec.velocity.toFixed(2)} m/s
                      </td>
                      <td className="p-2 border border-slate-300 text-center">
                        <button
                          type="button"
                          onClick={() => handleUpdateSectionField(idx, 'isFuture', !sec.isFuture)}
                          className={`px-2 py-1 rounded text-[10px] font-black uppercase transition-all cursor-pointer border ${
                            sec.isFuture
                              ? 'bg-purple-600 text-white border-purple-700 shadow-sm'
                              : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                          }`}
                          title="Alternar entre tramo Habilitado Actual o Reserva Futura Taponada"
                        >
                          {sec.isFuture ? '🔌 FUTURO' : '✅ ACTIVO'}
                        </button>
                      </td>
                      <td className="p-2.5 border border-slate-300 text-center font-bold">
                        {isRowCompliant ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-400">
                            <CheckCircle2 className="w-3 h-3 text-emerald-700 shrink-0" /> CUMPLE
                          </span>
                        ) : (
                          <span
                            title={`Excede límites: ${
                              sec.accumulatedDeltaP > 1.0 ? 'ΔP > 1.0 mbar ' : ''
                            }${sec.velocity > 7.0 ? 'Velocidad > 7.0 m/s' : ''}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-black bg-red-600 text-white border border-red-700 shadow-xs animate-pulse"
                          >
                            <AlertTriangle className="w-3 h-3 text-amber-300 shrink-0" /> REVISAR Ø
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* ISOMETRIC SCHEMATIC VIEW (INTERACTIVE DRAGGABLE NODE GRAPH) */
        <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm space-y-4 select-none">
          <div className="bg-slate-100 border-2 border-orange-600 text-[#0f2b48] px-4 py-2.5 rounded-lg font-bold text-sm uppercase tracking-wide flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <GitCommit className="w-4 h-4 text-orange-600" />
              ESQUEMA ISOMÉTRICO TRIDIMENSIONAL DE CAÑERÍAS (EDITOR DE NODOS Y POSICIONAMIENTO INTERACTIVO)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddSection}
                className="px-2.5 py-1 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded flex items-center gap-1 transition-colors shadow-2xs cursor-pointer no-print"
              >
                + Agregar Nodo/Tramo
              </button>
              {Object.keys(nodePositions).length > 0 && (
                <button
                  type="button"
                  onClick={handleResetNodePositions}
                  className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-400 text-xs font-bold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                  Restablecer Posición de Nodos
                </button>
              )}
              <span className="text-xs font-mono bg-orange-100 text-orange-900 px-2.5 py-1 rounded border border-orange-300 font-bold">
                {computedSections.length} Tramos Sincronizados
              </span>
            </div>
          </div>

          <div className="bg-purple-100 border-l-8 border-purple-600 rounded-xl p-5 flex items-start gap-4 shadow-md animate-in fade-in duration-700">
            <div className="p-3 bg-purple-600 text-white rounded-lg shadow-lg shrink-0">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-base font-black text-purple-900 uppercase tracking-tight flex items-center gap-2">
                REGLA INTERNA: VERIFICACIÓN INTEGRAL DE RESERVA FUTURA
              </h4>
              <p className="text-[12px] text-purple-900 leading-relaxed font-bold">
                Adoptado como norma permanente: Todos los artefactos de conexión futura (picos taponados) deben ser verificados y discretizados visualmente en TODOS los campos de la app:
              </p>
              <ul className="text-[11.5px] text-purple-800 list-disc list-inside font-medium space-y-0.5">
                <li><strong>Esquema Isométrico:</strong> Trazo en púrpura punteado y badge &quot;FUT. TAPÓN&quot; en nodos finales.</li>
                <li><strong>Planilla Renouard:</strong> Badge &quot;Q RESERVA FUT.&quot; y selector de estado manual en cada tramo.</li>
                <li><strong>Resumen de Consumo:</strong> Desglose obligatorio de Kcal/h activos vs. reserva futura en KPIs.</li>
                <li><strong>Ventilación:</strong> La reserva futura suma carga térmica para el dimensionado de rejillas permanentes.</li>
              </ul>
            </div>
          </div>

          <div className="bg-slate-100 border border-slate-300 rounded-lg p-2.5 text-xs text-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 font-semibold text-[11px]">
              <span className="flex items-center gap-1.5">
                <span className="w-3.5 h-1 bg-orange-600 rounded-full inline-block"></span>
                <span>Cañería Activa Habilitada</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3.5 h-1 bg-purple-600 rounded-full inline-block border-b border-dashed border-white"></span>
                <span className="text-purple-900 font-bold">Cañería & Pico Taponado (Futura Instalación)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3.5 h-1 bg-amber-500 rounded-full inline-block"></span>
                <span>Diámetro Adoptado Manual</span>
              </span>
            </div>
            <span className="text-[11px] font-mono font-bold text-slate-700">
              {draggingNodeId ? `Arrastrando Nodo ${draggingNodeId}...` : 'Haga clic y arrastre para desplazar'}
            </span>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 overflow-x-auto space-y-4">
            {(() => {
              // Dynamically compute node coordinates for isometric schematic
              const nodeCoords: Record<string, { x: number; y: number; label: string; isRoot?: boolean; isLeaf?: boolean }> = {};

              const allFromNodes = new Set(computedSections.map((s) => s.fromNode.trim()));
              const allToNodes = new Set(computedSections.map((s) => s.toNode.trim()));

              let rootNodeName =
                computedSections.find((s) => s.fromNode.toLowerCase().includes('m'))?.fromNode.trim() ||
                Array.from(allFromNodes).find((n) => !allToNodes.has(n)) ||
                computedSections[0]?.fromNode.trim() ||
                'M';

              const childrenMap: Record<string, Array<{ child: string; sec: GasPipeSection }>> = {};
              computedSections.forEach((sec) => {
                const from = sec.fromNode.trim();
                const to = sec.toNode.trim();
                if (!childrenMap[from]) childrenMap[from] = [];
                childrenMap[from].push({ child: to, sec });
              });

              const visited = new Set<string>();
              const levelNodes: Record<number, string[]> = {};

              function assignLevels(node: string, level: number) {
                if (visited.has(node)) return;
                visited.add(node);
                if (!levelNodes[level]) levelNodes[level] = [];
                levelNodes[level].push(node);

                const children = childrenMap[node] || [];
                children.forEach(({ child }) => assignLevels(child, level + 1));
              }

              assignLevels(rootNodeName, 0);

              allFromNodes.forEach((n) => {
                if (!visited.has(n)) assignLevels(n, 0);
              });
              allToNodes.forEach((n) => {
                if (!visited.has(n)) assignLevels(n, 1);
              });

              const maxLevel = Math.max(...Object.keys(levelNodes).map(Number), 1);
              const xSpacing = Math.min(220, Math.max(150, 750 / (maxLevel + 1)));

              Object.entries(levelNodes).forEach(([lvlStr, nodes]) => {
                const lvl = Number(lvlStr);
                const count = nodes.length;
                const defaultX = 80 + lvl * xSpacing;

                nodes.forEach((n, idx) => {
                  const ySpacing = 440 / (count + 1);
                  const defaultY = 40 + (idx + 1) * ySpacing;
                  const isRoot = n.toLowerCase().includes('m') || n === rootNodeName;
                  const isLeaf = !childrenMap[n] || childrenMap[n].length === 0;

                  // Use user dragged position if stored, otherwise default position
                  const savedPos = nodePositions[n];
                  const x = savedPos ? savedPos.x : defaultX;
                  const y = savedPos ? savedPos.y : defaultY;

                  nodeCoords[n] = { x, y, label: n, isRoot, isLeaf };
                });
              });

              return (
                <svg
                  ref={svgRef}
                  viewBox="0 0 960 520"
                  onMouseMove={handleSvgMouseMove}
                  onMouseUp={handleSvgMouseUp}
                  onMouseLeave={handleSvgMouseUp}
                  className="w-full h-auto min-w-[850px] font-sans select-none border border-slate-300 rounded-lg shadow-inner bg-white"
                  style={{ maxHeight: '550px', cursor: draggingNodeId ? 'grabbing' : 'default' }}
                >
                  <rect width="100%" height="100%" fill="#ffffff" rx="8" />

                  {/* Grid in Background */}
                  <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#f1f5f9" strokeWidth="1" />
                  </pattern>
                  <rect width="100%" height="100%" fill="url(#grid)" />

                  {/* Dynamic Pipe Connector Lines */}
                  {computedSections.map((sec, idx) => {
                    const fromStr = sec.fromNode.trim();
                    const toStr = sec.toNode.trim();
                    const from = nodeCoords[fromStr] || { x: 80, y: 260 };
                    const to = nodeCoords[toStr] || { x: 280, y: 260 };

                    const midX = (from.x + to.x) / 2;
                    const midY = (from.y + to.y) / 2;
                    const secKey = `${fromStr}->${toStr}`;
                    const isCustom = Boolean(customDiameters[secKey]);
                    const isFuture = checkIsSectionFuture(sec);

                    const strokeW = Math.max(3.5, Math.min(8, sec.innerDiameterMm / 4));

                    return (
                      <g key={`sec-line-${idx}`}>
                        <line
                          x1={from.x}
                          y1={from.y}
                          x2={to.x}
                          y2={to.y}
                          stroke={isFuture ? '#9333ea' : isCustom ? '#d97706' : '#ea580c'}
                          strokeWidth={isFuture ? Math.max(4, strokeW) : strokeW}
                          strokeDasharray={isFuture ? '8 4' : undefined}
                          strokeLinecap="round"
                        />

                        {/* Label Badge on Line */}
                        <rect
                          x={midX - 62}
                          y={midY - 12}
                          width="124"
                          height="21"
                          rx="4"
                          fill={isFuture ? '#faf5ff' : '#ffffff'}
                          stroke={isFuture ? '#a855f7' : isCustom ? '#d97706' : '#0f2b48'}
                          strokeWidth="1.2"
                          opacity="0.95"
                        />
                        <text
                          x={midX}
                          y={midY + 2}
                          fill={isFuture ? '#6b21a8' : '#0f2b48'}
                          fontSize="8.5"
                          fontWeight="extrabold"
                          textAnchor="middle"
                          className="font-mono"
                        >
                          {fromStr}-{toStr}: Ø {sec.nominalDiameter.split(' ')[1] || sec.nominalDiameter} {isFuture ? '[FUT.]' : ''}
                        </text>
                      </g>
                    );
                  })}

                  {/* Render Draggable Nodes */}
                  {Object.entries(nodeCoords).map(([nodeName, pos]) => {
                    const isDragging = draggingNodeId === nodeName;

                    if (pos.isRoot) {
                      return (
                        <g
                          key={`node-${nodeName}`}
                          transform={`translate(${pos.x}, ${pos.y})`}
                          onMouseDown={(e) => handleNodeMouseDown(nodeName, pos.x, pos.y, e)}
                          className="cursor-grab active:cursor-grabbing transition-transform hover:scale-105"
                        >
                          <rect
                            x="-42"
                            y="-30"
                            width="84"
                            height="60"
                            rx="8"
                            fill="#fef3c7"
                            stroke={isDragging ? '#f59e0b' : '#d97706'}
                            strokeWidth={isDragging ? '3' : '2'}
                            className="shadow-sm"
                          />
                          <text x="0" y="-10" fill="#92400e" fontSize="11" fontWeight="extrabold" textAnchor="middle">
                            NODO {nodeName}
                          </text>
                          <text x="0" y="5" fill="#78350f" fontSize="8.5" fontWeight="bold" textAnchor="middle">
                            Medidor / Nicho
                          </text>
                          <text x="0" y="18" fill="#d97706" fontSize="8" className="font-mono" textAnchor="middle">
                            {totalConsumption.simultaneousM3h.toFixed(2)} m³/h
                          </text>
                        </g>
                      );
                    }

                    if (pos.isLeaf) {
                      const matchingSec = computedSections.find((s) => s.toNode.trim() === nodeName);
                      const isFuture = checkIsSectionFuture(matchingSec);

                      return (
                        <g
                          key={`node-${nodeName}`}
                          transform={`translate(${pos.x}, ${pos.y})`}
                          onMouseDown={(e) => handleNodeMouseDown(nodeName, pos.x, pos.y, e)}
                          className="cursor-grab active:cursor-grabbing transition-transform hover:scale-105"
                        >
                          <rect
                            x="0"
                            y="-25"
                            width="180"
                            height="52"
                            rx="6"
                            fill={isFuture ? '#faf5ff' : '#ffffff'}
                            stroke={isDragging ? '#2563eb' : isFuture ? '#9333ea' : '#ea580c'}
                            strokeWidth={isDragging ? '3' : '2'}
                            strokeDasharray={isFuture ? '6 3' : undefined}
                          />
                          <text x="10" y="-8" fill={isFuture ? '#581c87' : '#0f172a'} fontSize="10" fontWeight="extrabold">
                            Nodo {nodeName} • {matchingSec?.applianceName || 'Boca'}
                          </text>
                          <text x="10" y="9" fill={isFuture ? '#7e22ce' : '#c2410c'} fontSize="8.5" fontWeight="bold" className="font-mono">
                            Q={matchingSec?.flowRateM3h.toFixed(3) || '0.5'}m³/h • Ø{matchingSec?.nominalDiameter.split(' ')[1] || matchingSec?.nominalDiameter}
                          </text>
                          {isFuture && (
                            <g transform="translate(112, -22)">
                              <rect x="0" y="0" width="62" height="15" rx="3" fill="#9333ea" stroke="#6b21a8" strokeWidth="1" />
                              <text x="31" y="11" fill="#ffffff" fontSize="7.5" fontWeight="black" textAnchor="middle">
                                FUT. TAPON
                              </text>
                            </g>
                          )}
                        </g>
                      );
                    }

                    // Intermediate / Junction Node
                    const leadingSec = computedSections.find((s) => s.toNode.trim() === nodeName);
                    const isNodeFuture = checkIsSectionFuture(leadingSec);

                    return (
                      <g
                        key={`node-${nodeName}`}
                        transform={`translate(${pos.x}, ${pos.y})`}
                        onMouseDown={(e) => handleNodeMouseDown(nodeName, pos.x, pos.y, e)}
                        className="cursor-grab active:cursor-grabbing transition-transform hover:scale-110"
                      >
                        <circle
                          cx="0"
                          cy="0"
                          r="15"
                          fill={isDragging ? '#2563eb' : isNodeFuture ? '#9333ea' : '#ea580c'}
                          stroke={isNodeFuture ? '#6b21a8' : '#0f2b48'}
                          strokeWidth="2.5"
                          strokeDasharray={isNodeFuture ? "3 2" : undefined}
                        />
                        <text x="0" y="4" fill="#ffffff" fontSize="9.5" fontWeight="extrabold" textAnchor="middle">
                          {nodeName}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              );
            })()}

            {/* Synchronized Summary Table below SVG */}
            <div className="border border-slate-200 rounded-lg p-3 bg-white space-y-2">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                Sincronización de Nodos y Diámetros Adoptados por Tramo:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                {computedSections.map((sec, idx) => {
                  const secKey = `${sec.fromNode}->${sec.toNode}`;
                  const isCustom = Boolean(customDiameters[secKey]);
                  const isFuture = checkIsSectionFuture(sec);

                  return (
                    <div
                      key={idx}
                      className={`p-2 rounded border text-xs ${
                        isFuture
                          ? 'bg-purple-50 border-purple-300 text-purple-950 font-semibold'
                          : isCustom
                          ? 'bg-amber-50 border-amber-300 text-amber-950 font-semibold'
                          : 'bg-slate-50 border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="font-bold flex items-center justify-between">
                        <span>Tramo {sec.fromNode} &rarr; {sec.toNode}</span>
                        {isFuture ? (
                          <span className="text-[9px] bg-purple-600 text-white px-1.5 py-0.5 rounded font-black">🔌 Fut. Taponado</span>
                        ) : isCustom ? (
                          <span className="text-[10px] bg-amber-200 text-amber-900 px-1 rounded">Manual</span>
                        ) : null}
                      </div>
                      <div className="text-[10.5px] font-semibold text-slate-700 truncate">
                        {sec.applianceName}
                      </div>
                      <div className="font-mono text-[11px] font-bold text-orange-700 mt-0.5">
                        Ø {sec.nominalDiameter}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        Q: {sec.flowRateM3h.toFixed(3)} m³/h • L: {sec.realLength}m • &Delta;P: {sec.deltaP.toFixed(3)}mbar
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
