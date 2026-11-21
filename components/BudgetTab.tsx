'use client';

import React, { useState, useEffect } from 'react';
import { TechnicalParams, GasAppliance } from '@/lib/types';
import {
  generateGasMaterialsList,
  generateGasLaborList,
  calculateTotalConsumption,
} from '@/lib/gas-calc';
import {
  ShoppingCart,
  Search,
  Calculator,
  ShieldCheck,
  Download,
  FileUp,
  RefreshCw,
  RotateCcw,
  Flame,
  Info,
} from 'lucide-react';

interface BudgetTabProps {
  params: TechnicalParams;
  appliances: GasAppliance[];
}

export default function BudgetTab({ params, appliances }: BudgetTabProps) {
  // Custom overrides for prices and quantities
  const [customMaterialPrices, setCustomMaterialPrices] = useState<Record<string, number>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const saved = localStorage.getItem('gasplan_budget_overrides');
      if (saved) return JSON.parse(saved).customMaterialPrices || {};
    } catch {
      // ignore
    }
    return {};
  });

  const [customMaterialQtys, setCustomMaterialQtys] = useState<Record<string, number>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const saved = localStorage.getItem('gasplan_budget_overrides');
      if (saved) return JSON.parse(saved).customMaterialQtys || {};
    } catch {
      // ignore
    }
    return {};
  });

  const [customLaborPrices, setCustomLaborPrices] = useState<Record<string, number>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const saved = localStorage.getItem('gasplan_budget_overrides');
      if (saved) return JSON.parse(saved).customLaborPrices || {};
    } catch {
      // ignore
    }
    return {};
  });

  const [customLaborQtys, setCustomLaborQtys] = useState<Record<string, number>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const saved = localStorage.getItem('gasplan_budget_overrides');
      if (saved) return JSON.parse(saved).customLaborQtys || {};
    } catch {
      // ignore
    }
    return {};
  });

  // Factor de Mano de Obra (UOCRA = 1.0, Contratista = 2.1, MO Propia = 0.8)
  const [laborFactorMode, setLaborFactorMode] = useState<'uocra' | 'contratista' | 'propia' | 'custom'>(() => {
    if (typeof window === 'undefined') return 'uocra';
    try {
      const saved = localStorage.getItem('gasplan_labor_factor_mode');
      if (saved) return (saved as any) || 'uocra';
    } catch {
      // ignore
    }
    return 'uocra';
  });

  const [customLaborFactor, setCustomLaborFactor] = useState<number>(() => {
    if (typeof window === 'undefined') return 1.0;
    try {
      const saved = localStorage.getItem('gasplan_custom_labor_factor');
      if (saved) return parseFloat(saved) || 1.0;
    } catch {
      // ignore
    }
    return 1.0;
  });

  const [isSearchingPrices, setIsSearchingPrices] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Save overrides and factor to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        'gasplan_budget_overrides',
        JSON.stringify({
          customMaterialPrices,
          customMaterialQtys,
          customLaborPrices,
          customLaborQtys,
        })
      );
      localStorage.setItem('gasplan_labor_factor_mode', laborFactorMode);
      localStorage.setItem('gasplan_custom_labor_factor', customLaborFactor.toString());
    } catch (e) {
      console.error('Error saving gas budget overrides:', e);
    }
  }, [customMaterialPrices, customMaterialQtys, customLaborPrices, customLaborQtys, laborFactorMode, customLaborFactor]);

  // Dynamically generated base items based on current params & appliances
  const baseMaterials = generateGasMaterialsList(params, appliances);
  const materials = baseMaterials.map((m) => ({
    ...m,
    commQty: customMaterialQtys[m.item] !== undefined ? customMaterialQtys[m.item] : m.commQty,
    unitPrice: customMaterialPrices[m.item] !== undefined ? customMaterialPrices[m.item] : m.unitPrice,
  }));

  const baseLabor = generateGasLaborList(params, appliances);
  const labor = baseLabor.map((l) => ({
    ...l,
    qty: customLaborQtys[l.tarea] !== undefined ? customLaborQtys[l.tarea] : l.qty,
    unitPrice: customLaborPrices[l.tarea] !== undefined ? customLaborPrices[l.tarea] : l.unitPrice,
  }));

  // Force re-calculation with default baseline quantities
  const handleRecalculateDefault = () => {
    setCustomMaterialPrices({});
    setCustomMaterialQtys({});
    setCustomLaborPrices({});
    setCustomLaborQtys({});
    try {
      localStorage.removeItem('gasplan_budget_overrides');
    } catch (e) {
      console.error('Error clearing gas budget overrides:', e);
    }
    setStatusMsg({ text: 'Cómputo de gas recalculado con los valores y artefactos actuales del proyecto.', type: 'success' });
  };

  // Reset to zero
  const handleResetToZero = () => {
    const zeroMatQtys: Record<string, number> = {};
    baseMaterials.forEach((m) => {
      zeroMatQtys[m.item] = 0;
    });
    const zeroLabQtys: Record<string, number> = {};
    baseLabor.forEach((l) => {
      zeroLabQtys[l.tarea] = 0;
    });
    setCustomMaterialQtys(zeroMatQtys);
    setCustomLaborQtys(zeroLabQtys);
    setStatusMsg({ text: 'Cómputo y presupuesto de gas fijados a $0 correctamente.', type: 'success' });
  };

  const handleMaterialQtyChange = (itemKey: string, val: number) => {
    setCustomMaterialQtys((prev) => ({ ...prev, [itemKey]: Math.max(0, val) }));
  };

  const handleMaterialPriceChange = (itemKey: string, val: number) => {
    setCustomMaterialPrices((prev) => ({ ...prev, [itemKey]: Math.max(0, val) }));
  };

  const handleLaborQtyChange = (tareaKey: string, val: number) => {
    setCustomLaborQtys((prev) => ({ ...prev, [tareaKey]: Math.max(0, val) }));
  };

  const handleLaborPriceChange = (tareaKey: string, val: number) => {
    setCustomLaborPrices((prev) => ({ ...prev, [tareaKey]: Math.max(0, val) }));
  };

  // Web Price Search via Gemini API
  const fetchWebPrices = async () => {
    let customApiKey =
      typeof window !== 'undefined'
        ? localStorage.getItem('electroplan_custom_api_key') || localStorage.getItem('gasplan_custom_api_key')
        : null;

    if (!customApiKey) {
      const userKey = prompt(
        '🔑 Clave API Key Personal Requerida:\n\n' +
        'Ingresá tu clave API Key de Google Gemini para buscar precios de materiales de gas en tiempo real.\n\n' +
        'Podés obtener tu clave gratuita en: https://aistudio.google.com/app/apikey'
      );
      if (!userKey || !userKey.trim()) {
        setStatusMsg({
          text: 'Búsqueda cancelada. Se requiere tu clave API Key de Gemini para buscar precios.',
          type: 'error',
        });
        return;
      }
      customApiKey = userKey.trim();
      if (typeof window !== 'undefined') {
        localStorage.setItem('gasplan_custom_api_key', customApiKey);
      }
    }

    setIsSearchingPrices(true);
    setStatusMsg(null);
    try {
      const response = await fetch('/api/gemini/search-prices', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': customApiKey,
        },
      });
      const data = await response.json();

      if (data) {
        const updatedPrices: Record<string, number> = {};
        if (data.pipe20mm && baseMaterials[0]) updatedPrices[baseMaterials[0].item] = data.pipe20mm;
        if (data.pipe25mm && baseMaterials[1]) updatedPrices[baseMaterials[1].item] = data.pipe25mm;
        if (data.pipe32mm && baseMaterials[2]) updatedPrices[baseMaterials[2].item] = data.pipe32mm;
        if (data.elbow20mm && baseMaterials[3]) updatedPrices[baseMaterials[3].item] = data.elbow20mm;
        if (data.elbow25mm && baseMaterials[4]) updatedPrices[baseMaterials[4].item] = data.elbow25mm;
        if (data.tee25mm && baseMaterials[5]) updatedPrices[baseMaterials[5].item] = data.tee25mm;
        if (data.valve20mm && baseMaterials[8]) updatedPrices[baseMaterials[8].item] = data.valve20mm;
        if (data.valve25mm && baseMaterials[9]) updatedPrices[baseMaterials[9].item] = data.valve25mm;
        if (data.grid100cm2 && baseMaterials[11]) updatedPrices[baseMaterials[11].item] = data.grid100cm2;
        if (data.regulatorKit && baseMaterials[12]) updatedPrices[baseMaterials[12].item] = data.regulatorKit;

        setCustomMaterialPrices((prev) => ({ ...prev, ...updatedPrices }));
        setStatusMsg({ text: '¡Precios de materiales de gas actualizados desde Mercado Libre Argentina!', type: 'success' });
      }
    } catch (err: any) {
      console.error('Error fetching web prices:', err);
      setStatusMsg({ text: 'No se pudieron obtener precios web. Conservando valores locales editables.', type: 'error' });
    } finally {
      setIsSearchingPrices(false);
    }
  };

  // Export JSON Feature
  const handleDownloadJSON = () => {
    const totalMat = materials.reduce((sum, m) => sum + m.commQty * m.unitPrice, 0);
    const totalLab = labor.reduce((sum, l) => sum + l.qty * l.unitPrice, 0);
    const gTotal = totalMat + totalLab;

    const exportData = {
      appName: 'GasPlan AR',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      params,
      appliances,
      materials,
      labor,
      totals: {
        materials: totalMat,
        labor: totalLab,
        grandTotal: gTotal,
      },
    };

    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportData, null, 2));
    const downloadAnchor = document.createElement('a');
    const fileName = `Proyecto_Gas_${(params.ownerName || 'Vivienda').replace(
      /\s+/g,
      '_'
    )}_${new Date().toISOString().slice(0, 10)}.json`;
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', fileName);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setStatusMsg({ text: 'Copia de respaldo JSON del proyecto de gas descargada correctamente.', type: 'success' });
  };

  // Calculations
  const getLaborFactor = (): number => {
    if (laborFactorMode === 'uocra') return 1.0;
    if (laborFactorMode === 'contratista') return 2.1;
    if (laborFactorMode === 'propia') return 0.8;
    return customLaborFactor;
  };

  const laborFactor = getLaborFactor();
  const totalMaterials = materials.reduce((sum, m) => sum + m.commQty * m.unitPrice, 0);
  const baseTotalLabor = labor.reduce((sum, l) => sum + l.qty * l.unitPrice, 0);
  const totalLabor = baseTotalLabor * laborFactor;
  const grandTotal = totalMaterials + totalLabor;

  return (
    <div className="space-y-6 text-slate-900">
      {statusMsg && (
        <div
          className={`p-3 rounded-lg border text-xs font-bold flex items-center justify-between ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-red-50 border-red-300 text-red-900'
          }`}
        >
          <span>{statusMsg.text}</span>
          <button
            onClick={() => setStatusMsg(null)}
            className="text-xs underline ml-2 opacity-80 hover:opacity-100"
          >
            Cerrar
          </button>
        </div>
      )}

      {grandTotal === 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-xs text-orange-950 font-medium flex items-center gap-2.5">
          <Info className="w-4 h-4 text-orange-700 shrink-0" />
          <span>
            <strong>Proyecto en Blanco ($0):</strong> Cómputo de gas en cero. Declará artefactos en la <strong>Pestaña 2</strong> o analizá el plano en la <strong>Pestaña 1</strong> para generar el cómpuo de caños Sigas, accesorios y mano de obra.
          </span>
        </div>
      )}

      {/* Header Control Card */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-black text-[#0f2b48] flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-orange-600" />
              Cómputo de Cañerías, Accesorios Sigas / Epoxi y Baremo de Mano de Obra
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Norma ENARGAS NAG-E 210 (Sigas Thermofusión) y NAG-250 (Acero Epoxi) · Precios editables en ARS
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleResetToZero}
              title="Fijar cantidades a 0"
              className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-800 font-semibold text-xs rounded-lg border border-red-300 flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <RotateCcw className="w-3.5 h-3.5 text-red-700" />
              Poner a $0
            </button>

            <button
              onClick={handleRecalculateDefault}
              title="Restablecer cómputo base"
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-lg border border-slate-300 flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-orange-600" />
              Recalcular Cómputo Base
            </button>

            <button
              onClick={handleDownloadJSON}
              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs rounded-lg shadow-sm flex items-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              Descargar JSON
            </button>

            <button
              onClick={fetchWebPrices}
              disabled={isSearchingPrices}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-lg border border-slate-300 flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              <Search className="w-4 h-4 text-orange-600" />
              {isSearchingPrices ? 'Buscando Precios...' : 'Buscar Precios Web (IA)'}
            </button>
          </div>
        </div>
      </div>

      {/* Materials Table Section */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-orange-600" />
            A) Materiales Homologados para Gas (Caños, Accesorios & Nicho)
          </h3>
          <span className="text-xs font-mono font-bold text-orange-800">
            Subtotal Materiales: $ {totalMaterials.toLocaleString('es-AR')}.-
          </span>
        </div>

        <div className="overflow-x-auto border border-slate-300 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#0f2b48] text-white font-bold text-[11px] uppercase tracking-wider">
                <th className="p-2.5">Material / Norma</th>
                <th className="p-2.5">Aplicación / Especificación</th>
                <th className="p-2.5">Unidad</th>
                <th className="p-2.5">Cantidad</th>
                <th className="p-2.5">Precio Unit. ($ ARS)</th>
                <th className="p-2.5 text-right">Subtotal ($ ARS)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {materials.map((mat, idx) => {
                const sub = mat.commQty * mat.unitPrice;
                return (
                  <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                    <td className="p-2.5 font-bold text-slate-900">
                      {mat.item}
                      <span className="block text-[10px] text-slate-500 font-normal">
                        Norma: {mat.norm}
                      </span>
                    </td>
                    <td className="p-2.5 text-slate-800">{mat.desc}</td>
                    <td className="p-2.5 text-slate-600 font-medium">{mat.commUnit}</td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        min="0"
                        value={mat.commQty}
                        onChange={(e) =>
                          handleMaterialQtyChange(mat.item, parseInt(e.target.value) || 0)
                        }
                        className="w-20 px-2 py-1 bg-white border border-slate-300 rounded text-slate-900 font-mono text-xs focus:outline-none focus:border-orange-500"
                      />
                    </td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        min="0"
                        value={mat.unitPrice}
                        onChange={(e) =>
                          handleMaterialPriceChange(mat.item, parseFloat(e.target.value) || 0)
                        }
                        className="w-28 px-2 py-1 bg-white border border-slate-300 rounded text-slate-900 font-mono text-xs focus:outline-none focus:border-orange-500"
                      />
                    </td>
                    <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                      $ {sub.toLocaleString('es-AR')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Labor Table Section */}
      <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between border-b border-slate-200 pb-3 gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calculator className="w-4 h-4 text-emerald-700" />
              B) Baremo Mano de Obra Gasista Matriculado (Tramitación & Montaje)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Base Baremo: <span className="font-mono font-semibold">$ {baseTotalLabor.toLocaleString('es-AR')}</span> &times; Factor de Uso: <span className="font-mono font-bold text-emerald-700">{laborFactor}</span>
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 px-3 py-1.5 rounded-lg shadow-2xs">
            Subtotal Mano de Obra: $ {totalLabor.toLocaleString('es-AR')}.-
          </span>
        </div>

        {/* Labor Factor Selector Card */}
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-orange-600" />
              Factor de Uso de Mano de Obra para Subtotal:
            </span>
            <span className="text-[11px] text-slate-600">
              Aplica un coeficiente multiplicador sobre el baremo base de mano de obra
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {/* Option 1: UOCRA */}
            <button
              type="button"
              onClick={() => setLaborFactorMode('uocra')}
              className={`p-3 rounded-lg border text-left transition-all flex flex-col justify-between ${
                laborFactorMode === 'uocra'
                  ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                  : 'bg-white text-slate-800 border-slate-300 hover:border-emerald-400'
              }`}
            >
              <div className="font-bold text-xs">👷‍♂️ Según UOCRA</div>
              <div className="text-[11px] opacity-90 mt-1">Factor: <strong>1.0</strong> (Baremo Estándar)</div>
            </button>

            {/* Option 2: Contratista */}
            <button
              type="button"
              onClick={() => setLaborFactorMode('contratista')}
              className={`p-3 rounded-lg border text-left transition-all flex flex-col justify-between ${
                laborFactorMode === 'contratista'
                  ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                  : 'bg-white text-slate-800 border-slate-300 hover:border-emerald-400'
              }`}
            >
              <div className="font-bold text-xs">🏢 Según Contratista</div>
              <div className="text-[11px] opacity-90 mt-1">Factor: <strong>2.1</strong> (Empresa / Subcontrato)</div>
            </button>

            {/* Option 3: MO Propia */}
            <button
              type="button"
              onClick={() => setLaborFactorMode('propia')}
              className={`p-3 rounded-lg border text-left transition-all flex flex-col justify-between ${
                laborFactorMode === 'propia'
                  ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                  : 'bg-white text-slate-800 border-slate-300 hover:border-emerald-400'
              }`}
            >
              <div className="font-bold text-xs">🛠️ Según MO Propia</div>
              <div className="text-[11px] opacity-90 mt-1">Factor: <strong>0.8</strong> (Personal Directo)</div>
            </button>

            {/* Option 4: Custom */}
            <div
              className={`p-2.5 rounded-lg border transition-all flex flex-col justify-center ${
                laborFactorMode === 'custom'
                  ? 'bg-emerald-50 border-emerald-500'
                  : 'bg-white border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <button
                  type="button"
                  onClick={() => setLaborFactorMode('custom')}
                  className="font-bold text-xs text-slate-800 underline"
                >
                  ✏️ Personalizado
                </button>
                <span className="text-[10px] text-slate-500">Factor libre</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-600">x</span>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="10"
                  value={customLaborFactor}
                  onChange={(e) => {
                    setLaborFactorMode('custom');
                    setCustomLaborFactor(parseFloat(e.target.value) || 1.0);
                  }}
                  className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-slate-900 font-mono text-xs font-bold focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>
          </div>

          {/* Baremo Explanation Box */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-950 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <strong>¿Qué es un BAREMO en ingeniería y construcción?</strong>
              <p className="leading-relaxed text-[11px] text-amber-900">
                Un <strong>Baremo</strong> es un catálogo o tabla unificada de costos unitarios y rendimientos de tiempo fijados para cada tarea técnica o trámite (ej. colocación de metro lineal de caño, montaje de llave de paso, tramitación de proyecto ante distribuidora). El factor seleccionado (<strong>UOCRA = 1.0</strong>, <strong>Contratista = 2.1</strong>, <strong>MO Propia = 0.8</strong>) ajusta de manera proporcional el subtotal del baremo según la estructura laboral empleada.
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-300 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#0f2b48] text-white font-bold text-[11px] uppercase tracking-wider">
                <th className="p-2.5">Tarea / Servicio Matriculado</th>
                <th className="p-2.5">Unidad</th>
                <th className="p-2.5">Cantidad</th>
                <th className="p-2.5">Precio Base ($ ARS)</th>
                <th className="p-2.5 text-right">Subtotal Tarea ($ ARS)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {labor.map((lab, idx) => {
                const subBase = lab.qty * lab.unitPrice;
                const subFactor = subBase * laborFactor;
                return (
                  <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                    <td className="p-2.5 font-bold text-slate-900">{lab.tarea}</td>
                    <td className="p-2.5 text-slate-600">{lab.unidad}</td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        min="0"
                        value={lab.qty}
                        onChange={(e) => handleLaborQtyChange(lab.tarea, parseInt(e.target.value) || 0)}
                        className="w-20 px-2 py-1 bg-white border border-slate-300 rounded text-slate-900 font-mono text-xs focus:outline-none focus:border-orange-500"
                      />
                    </td>
                    <td className="p-2.5">
                      <input
                        type="number"
                        min="0"
                        value={lab.unitPrice}
                        onChange={(e) =>
                          handleLaborPriceChange(lab.tarea, parseFloat(e.target.value) || 0)
                        }
                        className="w-28 px-2 py-1 bg-white border border-slate-300 rounded text-slate-900 font-mono text-xs focus:outline-none focus:border-orange-500"
                      />
                    </td>
                    <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                      $ {subFactor.toLocaleString('es-AR')}
                      {laborFactor !== 1 && (
                        <span className="block text-[10px] text-slate-500 font-normal">
                          (Base: $ {subBase.toLocaleString('es-AR')})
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

      {/* Total Summary Card */}
      <div className="bg-orange-50/80 border-2 border-orange-500/40 rounded-xl p-6 shadow-sm text-right space-y-1">
        <span className="text-xs text-orange-900 uppercase tracking-widest font-extrabold block">
          PRESUPUESTO GENERAL ESTIMADO DE LA INSTALACIÓN DE GAS
        </span>
        <div className="text-3xl font-black text-orange-950 font-mono">
          $ {grandTotal.toLocaleString('es-AR')}.- ARS
        </div>
        <p className="text-xs text-slate-700 font-medium">
          Incluye provisión de cañerías/accesorios Sigas Thermofusión, nicho regulador, rejillas y honorarios del Gasista Matriculado.
        </p>
      </div>
    </div>
  );
}
