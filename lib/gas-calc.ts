import {
  TechnicalParams,
  GasAppliance,
  GasPipeSection,
  RoomNormCheck,
  MaterialItem,
  LaborItem,
} from './types';

// Constants for Gas Natural / GLP
export const GN_PCS_KCAL_M3 = 9300;
export const GN_DENSITY = 0.65;
export const GLP_PCS_KCAL_M3 = 22380;
export const GLP_DENSITY = 1.52;

// Presets for appliances
export const GAS_APPLIANCE_PRESETS = [
  { type: 'Cocina Común (4 Hornallas + Horno)', defaultKcal: 10000, chamberType: 'Sin Salida' as const, ventMm: 0, defaultBrand: 'Longvie', defaultModel: '18501X' },
  { type: 'Calefón Instantáneo 14 L/min', defaultKcal: 20000, chamberType: 'Tiro Natural' as const, ventMm: 100, defaultBrand: 'Orbis', defaultModel: '315KBO' },
  { type: 'Termotanque Rápida Recuperación', defaultKcal: 8000, chamberType: 'Tiro Natural' as const, ventMm: 100, defaultBrand: 'Rheem', defaultModel: 'AP120L' },
  { type: 'Calefactor Tiro Balanceado (TB)', defaultKcal: 3000, chamberType: 'Estanca' as const, ventMm: 80, defaultBrand: 'Eskabe', defaultModel: 'S21 MX3' },
  { type: 'Calefactor Tiro Natural (TN)', defaultKcal: 4000, chamberType: 'Tiro Natural' as const, ventMm: 75, defaultBrand: 'Coppens', defaultModel: 'C4000' },
  { type: 'Caldera Dual Calefacción/Agua', defaultKcal: 32000, chamberType: 'Estanca' as const, ventMm: 125, defaultBrand: 'Peisa', defaultModel: 'Duo 32' },
  { type: 'Anafe 4 Hornallas', defaultKcal: 6000, chamberType: 'Sin Salida' as const, ventMm: 0, defaultBrand: 'Domec', defaultModel: 'AX4' },
  { type: 'Horno de Empotrar a Gas', defaultKcal: 4000, chamberType: 'Tiro Natural' as const, ventMm: 100, defaultBrand: 'Patrick', defaultModel: 'HG-5000' },
];

// Sigas Thermofusión (NAG-E 210) Pipe Diameter Table: [nominal_mm, outer_mm, inner_mm]
export const SIGAS_DIAMETERS: { nominal: number; outer: number; inner: number; label: string }[] = [
  { nominal: 20, outer: 20, inner: 13.24, label: 'Sigas 20 mm (1/2")' },
  { nominal: 25, outer: 25, inner: 18.19, label: 'Sigas 25 mm (3/4")' },
  { nominal: 32, outer: 32, inner: 24.94, label: 'Sigas 32 mm (1")' },
  { nominal: 40, outer: 40, inner: 33.0, label: 'Sigas 40 mm (1 1/4")' },
  { nominal: 50, outer: 50, inner: 42.8, label: 'Sigas 50 mm (1 1/2")' },
  { nominal: 63, outer: 63, inner: 54.84, label: 'Sigas 63 mm (2")' },
];

export function calculateApplianceM3h(kcalH: number, pcsKcalM3: number = GN_PCS_KCAL_M3): number {
  if (kcalH <= 0) return 0;
  return Number((kcalH / (pcsKcalM3 || 9300)).toFixed(3));
}

export function calculateTotalConsumption(appliances: GasAppliance[], pcsKcalM3: number = GN_PCS_KCAL_M3) {
  const totalKcal = appliances.reduce((sum, a) => sum + (a.consumptionKcal || a.consumptionKcalH || 0), 0);
  const m3hIndividual = appliances.map((a) => a.consumptionM3h || calculateApplianceM3h(a.consumptionKcal || 0, pcsKcalM3));

  // Active vs Future Breakdown
  const activeAppliances = appliances.filter((a) => !a.isFuture);
  const futureAppliances = appliances.filter((a) => a.isFuture);

  const activeKcal = activeAppliances.reduce((sum, a) => sum + (a.consumptionKcal || a.consumptionKcalH || 0), 0);
  const futureKcal = futureAppliances.reduce((sum, a) => sum + (a.consumptionKcal || a.consumptionKcalH || 0), 0);

  const activeM3hIndividual = activeAppliances.map((a) => a.consumptionM3h || calculateApplianceM3h(a.consumptionKcal || 0, pcsKcalM3));

  // Domestic simultaneity helper: Q_si = A + B + (C + D + ...)/2
  function calcSimultaneous(list: number[]) {
    if (list.length === 0) return 0;
    if (list.length <= 2) return list.reduce((sum, v) => sum + v, 0);
    const sorted = [...list].sort((a, b) => b - a);
    const A = sorted[0] || 0;
    const B = sorted[1] || 0;
    const restSum = sorted.slice(2).reduce((sum, v) => sum + v, 0);
    return A + B + restSum / 2;
  }

  const simultaneousM3h = calcSimultaneous(m3hIndividual);
  const activeSimultaneousM3h = calcSimultaneous(activeM3hIndividual);

  return {
    totalKcal,
    totalM3h: Number(m3hIndividual.reduce((sum, v) => sum + v, 0).toFixed(3)),
    simultaneousM3h: Number(simultaneousM3h.toFixed(3)),
    activeKcal,
    futureKcal,
    activeM3h: Number(activeM3hIndividual.reduce((sum, v) => sum + v, 0).toFixed(3)),
    activeSimultaneousM3h: Number(activeSimultaneousM3h.toFixed(3)),
    activeCount: activeAppliances.length,
    futureCount: futureAppliances.length,
  };
}

export function auditRoomVentilation(room: RoomNormCheck, roomAppliances: GasAppliance[]): RoomNormCheck {
  const roomName = room.name || room.roomName || 'Ambiente';
  const lowerName = roomName.toLowerCase();
  const volumeM3 = room.volumeM3 || (room.areaM2 ? room.areaM2 * 2.6 : 30);

  const activeApps = roomAppliances.filter((a) => !a.isFuture);
  const futureApps = roomAppliances.filter((a) => a.isFuture);

  const totalKcal = roomAppliances.reduce((sum, a) => sum + (a.consumptionKcal || 0), 0);
  const activeKcal = activeApps.reduce((sum, a) => sum + (a.consumptionKcal || 0), 0);
  const futureKcal = futureApps.reduce((sum, a) => sum + (a.consumptionKcal || 0), 0);

  // Active chamber checks
  const hasActiveSinSalida = activeApps.some((a) => a.chamberType === 'Sin Salida' || a.type === 'Tipo A');
  const hasActiveTiroNatural = activeApps.some((a) => a.chamberType === 'Tiro Natural' || a.type === 'Tipo B');

  // Future chamber checks
  const hasFutureSinSalida = futureApps.some((a) => a.chamberType === 'Sin Salida' || a.type === 'Tipo A');
  const hasFutureTiroNatural = futureApps.some((a) => a.chamberType === 'Tiro Natural' || a.type === 'Tipo B');

  let isAllowed = true;
  let notes = 'Ambiente conforme a las normas ENARGAS NAG-200.';
  let reqUpperGrid = 100;
  let reqLowerGrid = 100;

  // Grid calculation: 4 cm² per kW (860 kcal/h) for open chamber appliances, min 100 cm²
  const powerKw = totalKcal / 860;
  const gridCalc = Math.max(100, Math.ceil(powerKw * 4));

  if (lowerName.includes('dormitorio') || lowerName.includes('baño')) {
    if (hasActiveSinSalida || hasActiveTiroNatural) {
      isAllowed = false;
      notes = 'PROHIBICIÓN EXPRESA (NAG-200 5.9.2): En dormitorios y baños sólo se permiten calefactores de cámara estanca (Tiro Balanceado TB/TBU).';
    } else if (hasFutureSinSalida || hasFutureTiroNatural) {
      isAllowed = false;
      notes = 'OBSERVACIÓN FUTURA: El pico taponado proyectado para futura instalación debe ser de cámara estanca (TB/TBU). No se admiten Tipo A/B en este ambiente.';
    } else {
      reqUpperGrid = 0;
      reqLowerGrid = 0;
      notes = futureApps.length > 0
        ? `Ambiente de descanso con pico taponado proyectado (Futura Instalación). Aprobado con artefactos estanca.`
        : 'Ambiente de descanso con artefacto estanca o sin consumo directo. Aprobado.';
    }
  } else if (lowerName.includes('pasillo') || lowerName.includes('paso')) {
    if (hasActiveSinSalida) {
      isAllowed = false;
      notes = 'PROHIBICIÓN: No se admiten artefactos sin conducto (Tipo A) en pasillos de acceso a dormitorios.';
    } else {
      reqUpperGrid = gridCalc;
      reqLowerGrid = gridCalc;
      if (futureApps.length > 0) {
        notes = `Pasillo de paso: Rejillas dimensión ${gridCalc} cm² contemplan la reserva para futura instalación (${futureKcal.toLocaleString()} kcal/h).`;
      }
    }
  } else if (lowerName.includes('cocina')) {
    reqUpperGrid = gridCalc;
    reqLowerGrid = gridCalc;
    if (futureApps.length > 0) {
      notes = `Cocina habitada: Se requieren rejillas permanentes de ${gridCalc} cm² (${activeKcal.toLocaleString()} kcal/h activos + ${futureKcal.toLocaleString()} kcal/h futura reserva).`;
    } else {
      notes = `Cocina habitada: Se requieren rejillas de ventilación permanente de ${gridCalc} cm² a <=40cm del cielorraso e inferior a 30-50cm del piso.`;
    }
  } else {
    if (hasActiveSinSalida || hasActiveTiroNatural || hasFutureSinSalida || hasFutureTiroNatural) {
      reqUpperGrid = gridCalc;
      reqLowerGrid = gridCalc;
      if (futureApps.length > 0) {
        notes = `Ambiente con consumo: Rejillas calculadas en ${gridCalc} cm² acumulando instalaciones presentes y futuras.`;
      }
    } else {
      reqUpperGrid = 0;
      reqLowerGrid = 0;
    }
  }

  return {
    ...room,
    installedKcal: totalKcal,
    requiredUpperGridCm2: reqUpperGrid,
    requiredLowerGridCm2: reqLowerGrid,
    isAllowed,
    notes,
  };
}

// All standard commercial pipe diameters for Gas (Sigas Thermofusión & Acero Epoxi)
export const ALL_PIPE_DIAMETER_OPTIONS: { label: string; innerMm: number; outerMm: number; system: string }[] = [
  // Sigas Thermofusión
  { label: 'Sigas 20 mm (1/2")', innerMm: 13.24, outerMm: 20, system: 'Sigas' },
  { label: 'Sigas 25 mm (3/4")', innerMm: 18.19, outerMm: 25, system: 'Sigas' },
  { label: 'Sigas 32 mm (1")', innerMm: 24.94, outerMm: 32, system: 'Sigas' },
  { label: 'Sigas 40 mm (1 1/4")', innerMm: 33.00, outerMm: 40, system: 'Sigas' },
  { label: 'Sigas 50 mm (1 1/2")', innerMm: 42.80, outerMm: 50, system: 'Sigas' },
  { label: 'Sigas 63 mm (2")', innerMm: 54.84, outerMm: 63, system: 'Sigas' },
  // Acero Epoxi
  { label: 'Epoxi 1/2" (15 mm)', innerMm: 15.00, outerMm: 21.3, system: 'Epoxi' },
  { label: 'Epoxi 3/4" (20 mm)', innerMm: 20.00, outerMm: 26.9, system: 'Epoxi' },
  { label: 'Epoxi 1" (25 mm)', innerMm: 25.00, outerMm: 33.7, system: 'Epoxi' },
  { label: 'Epoxi 1 1/4" (32 mm)', innerMm: 32.00, outerMm: 42.4, system: 'Epoxi' },
  { label: 'Epoxi 1 1/2" (40 mm)', innerMm: 40.00, outerMm: 48.3, system: 'Epoxi' },
  { label: 'Epoxi 2" (50 mm)', innerMm: 50.00, outerMm: 60.3, system: 'Epoxi' },
];

export function calculateRenouardPipeSections(
  appliances: GasAppliance[],
  params: TechnicalParams,
  customDiametersMap?: Record<string, { nominalDiameter: string; innerDiameterMm: number }>,
  customSectionsInput?: GasPipeSection[]
): GasPipeSection[] {
  let customDiameters = customDiametersMap;
  if (!customDiameters && typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('gasplan_custom_diameters');
      if (saved) customDiameters = JSON.parse(saved);
    } catch {
      // ignore
    }
  }

  let userSections = customSectionsInput;
  if (!userSections && typeof window !== 'undefined') {
    try {
      const savedSecs = localStorage.getItem('gasplan_custom_pipe_sections');
      if (savedSecs) userSections = JSON.parse(savedSecs);
    } catch {
      // ignore
    }
  }

  // Include ALL appliances (including isFuture: true) for pipe sizing
  const totalFlowM3h = calculateTotalConsumption(appliances, params.calorificValue).simultaneousM3h || 3.5;
  const isSigas = params.pipeMaterialSystem?.toLowerCase().includes('sigas') ?? true;
  const density = params.relativeDensity || GN_DENSITY;

  // Use user/AI custom sections if provided
  let sectionsToCompute = userSections;

  if (!sectionsToCompute || sectionsToCompute.length === 0) {
    // Default domestic pipe section tree
    sectionsToCompute = [
      {
        fromNode: 'M (Medidor)',
        toNode: '4',
        applianceName: 'Alimentador Principal',
        realLength: params.L || 26.7,
        equivalentLength: 38.32,
        flowRateM3h: totalFlowM3h,
        nominalDiameter: 'Sigas 40 mm (1 1/4")',
        innerDiameterMm: 33.0,
        calculatedDiameterMm: 32.5,
        deltaP: 0.12,
        accumulatedDeltaP: 0.12,
        velocity: 3.2,
        material: params.pipeMaterialSystem || 'Sigas Thermofusión',
      },
      {
        fromNode: '4',
        toNode: '3',
        applianceName: 'Troncal Distribución',
        realLength: 26.7,
        equivalentLength: 38.32,
        flowRateM3h: Number((totalFlowM3h * 0.85).toFixed(3)),
        nominalDiameter: 'Sigas 40 mm (1 1/4")',
        innerDiameterMm: 33.0,
        calculatedDiameterMm: 29.8,
        deltaP: 0.10,
        accumulatedDeltaP: 0.22,
        velocity: 2.8,
        material: params.pipeMaterialSystem || 'Sigas Thermofusión',
      },
      {
        fromNode: '3',
        toNode: '1',
        applianceName: 'Troncal Secundario',
        realLength: 26.7,
        equivalentLength: 38.32,
        flowRateM3h: Number((totalFlowM3h * 0.70).toFixed(3)),
        nominalDiameter: 'Sigas 40 mm (1 1/4")',
        innerDiameterMm: 33.0,
        calculatedDiameterMm: 26.5,
        deltaP: 0.08,
        accumulatedDeltaP: 0.30,
        velocity: 2.3,
        material: params.pipeMaterialSystem || 'Sigas Thermofusión',
      },
      {
        fromNode: '1',
        toNode: '2',
        applianceName: 'Derivación Colectora',
        realLength: 26.7,
        equivalentLength: 38.32,
        flowRateM3h: Number((totalFlowM3h * 0.65).toFixed(3)),
        nominalDiameter: 'Sigas 40 mm (1 1/4")',
        innerDiameterMm: 33.0,
        calculatedDiameterMm: 25.1,
        deltaP: 0.07,
        accumulatedDeltaP: 0.37,
        velocity: 2.1,
        material: params.pipeMaterialSystem || 'Sigas Thermofusión',
      },
      {
        fromNode: '2',
        toNode: 'C',
        applianceName: 'Caldera / Calefón',
        realLength: 25.7,
        equivalentLength: 37.62,
        flowRateM3h: 3.45,
        nominalDiameter: 'Sigas 32 mm (1")',
        innerDiameterMm: 24.94,
        calculatedDiameterMm: 21.2,
        deltaP: 0.15,
        accumulatedDeltaP: 0.52,
        velocity: 2.8,
        material: params.pipeMaterialSystem || 'Sigas Thermofusión',
      },
      {
        fromNode: '2',
        toNode: 'B',
        applianceName: 'Termotanque',
        realLength: 26.7,
        equivalentLength: 38.32,
        flowRateM3h: 2.26,
        nominalDiameter: 'Sigas 32 mm (1")',
        innerDiameterMm: 24.94,
        calculatedDiameterMm: 18.5,
        deltaP: 0.09,
        accumulatedDeltaP: 0.46,
        velocity: 1.9,
        material: params.pipeMaterialSystem || 'Sigas Thermofusión',
      },
      {
        fromNode: '1',
        toNode: 'A',
        applianceName: 'Horno / Anafe',
        realLength: 25.0,
        equivalentLength: 36.62,
        flowRateM3h: 0.43,
        nominalDiameter: 'Sigas 20 mm (1/2")',
        innerDiameterMm: 13.24,
        calculatedDiameterMm: 10.1,
        deltaP: 0.04,
        accumulatedDeltaP: 0.34,
        velocity: 1.2,
        material: params.pipeMaterialSystem || 'Sigas Thermofusión',
      },
      {
        fromNode: '3',
        toNode: 'D',
        applianceName: 'Cocina Común',
        realLength: 15.0,
        equivalentLength: 26.10,
        flowRateM3h: 1.18,
        nominalDiameter: 'Sigas 25 mm (3/4")',
        innerDiameterMm: 18.19,
        calculatedDiameterMm: 13.8,
        deltaP: 0.06,
        accumulatedDeltaP: 0.36,
        velocity: 1.8,
        material: params.pipeMaterialSystem || 'Sigas Thermofusión',
      },
      {
        fromNode: '4',
        toNode: '5',
        applianceName: 'Ramal Calefactores',
        realLength: 9.10,
        equivalentLength: 18.80,
        flowRateM3h: 1.07,
        nominalDiameter: 'Sigas 25 mm (3/4")',
        innerDiameterMm: 18.19,
        calculatedDiameterMm: 13.1,
        deltaP: 0.04,
        accumulatedDeltaP: 0.16,
        velocity: 1.6,
        material: params.pipeMaterialSystem || 'Sigas Thermofusión',
      },
      {
        fromNode: '5',
        toNode: 'E',
        applianceName: 'Calefactor TB',
        realLength: 8.75,
        equivalentLength: 17.45,
        flowRateM3h: 0.64,
        nominalDiameter: 'Sigas 20 mm (1/2")',
        innerDiameterMm: 13.24,
        calculatedDiameterMm: 10.9,
        deltaP: 0.05,
        accumulatedDeltaP: 0.21,
        velocity: 1.7,
        material: params.pipeMaterialSystem || 'Sigas Thermofusión',
      },
      {
        fromNode: '5',
        toNode: 'F',
        applianceName: 'Calefactor TN [Fut.]',
        realLength: 9.10,
        equivalentLength: 18.80,
        flowRateM3h: 0.43,
        nominalDiameter: 'Sigas 20 mm (1/2")',
        innerDiameterMm: 13.24,
        calculatedDiameterMm: 9.8,
        deltaP: 0.03,
        accumulatedDeltaP: 0.19,
        velocity: 1.2,
        material: params.pipeMaterialSystem || 'Sigas Thermofusión',
      },
    ];
  }

  // Calculate local deltaP for each section first
  const rawCalculated = sectionsToCompute.map((sec) => {
    const fromStr = (sec.fromNode || 'M').trim();
    const toStr = (sec.toNode || 'N1').trim();
    const sectionKey = `${fromStr}->${toStr}`;

    const q = Math.max(0.01, sec.flowRateM3h || 0.5);
    const realL = Math.max(0.1, sec.realLength || 5.0);
    const Le = Math.max(realL, sec.equivalentLength || realL + 2.5);

    // Renouard diameter calc (calculated theoretical minimum in mm)
    const dCalc = Math.pow((23200 * density * Le * Math.pow(q, 1.82)) / 1.0, 0.2075);

    // Default auto-selected nominal diameter
    let nominalStr = isSigas ? 'Sigas 20 mm (1/2")' : 'Epoxi 1/2" (15 mm)';
    let dInt = isSigas ? 13.24 : 15.0;

    if (isSigas) {
      if (dCalc > 24.94) {
        nominalStr = 'Sigas 40 mm (1 1/4")';
        dInt = 33.0;
      } else if (dCalc > 18.19) {
        nominalStr = 'Sigas 32 mm (1")';
        dInt = 24.94;
      } else if (dCalc > 13.24) {
        nominalStr = 'Sigas 25 mm (3/4")';
        dInt = 18.19;
      }
    } else {
      if (dCalc > 25) {
        nominalStr = 'Epoxi 1 1/4" (32 mm)';
        dInt = 32.0;
      } else if (dCalc > 20) {
        nominalStr = 'Epoxi 1" (25 mm)';
        dInt = 25.0;
      } else if (dCalc > 15) {
        nominalStr = 'Epoxi 3/4" (20 mm)';
        dInt = 20.0;
      }
    }

    // Apply custom user-selected adopted diameter if available
    if (sec.nominalDiameter && sec.innerDiameterMm) {
      nominalStr = sec.nominalDiameter;
      dInt = sec.innerDiameterMm;
    }
    if (customDiameters && customDiameters[sectionKey]) {
      nominalStr = customDiameters[sectionKey].nominalDiameter;
      dInt = customDiameters[sectionKey].innerDiameterMm;
    }

    const deltaP = (23200 * density * Le * Math.pow(q, 1.82)) / Math.pow(dInt, 4.82);
    const velocity = (358.36 * q) / (Math.pow(dInt, 2) * 1.032);

    const isColectorDefault =
      sec.isColector !== undefined
        ? sec.isColector
        : Boolean(
            sec.applianceName?.toLowerCase().includes('troncal') ||
            sec.applianceName?.toLowerCase().includes('alimentador') ||
            sec.applianceName?.toLowerCase().includes('colector') ||
            sec.applianceName?.toLowerCase().includes('ramal') ||
            sec.applianceName?.toLowerCase().includes('distrib') ||
            !['a', 'b', 'c', 'd', 'e', 'f'].includes(toStr.toLowerCase())
          );

    return {
      fromNode: fromStr,
      toNode: toStr,
      applianceName: sec.applianceName || 'Tramo de Cañería',
      realLength: Number(realL.toFixed(2)),
      equivalentLength: Number(Le.toFixed(2)),
      nominalDiameter: nominalStr,
      calculatedDiameterMm: Number(dCalc.toFixed(2)),
      innerDiameterMm: dInt,
      flowRateM3h: Number(q.toFixed(3)),
      deltaP: Number(deltaP.toFixed(3)),
      accumulatedDeltaP: 0,
      velocity: Number(velocity.toFixed(2)),
      material: sec.material || params.pipeMaterialSystem || (isSigas ? 'Sigas Thermofusión' : 'Acero Epoxi'),
      isColector: isColectorDefault,
      isFuture: Boolean(
        sec.applianceName?.toLowerCase().includes('fut') || 
        sec.applianceName?.toLowerCase().includes('tapon') ||
        sec.toNode.toLowerCase().includes('fut') ||
        sec.isFuture ||
        appliances.some(a => 
          a.isFuture && 
          (
            (sec.applianceName && a.type.toLowerCase().includes(sec.applianceName.toLowerCase())) ||
            (sec.applianceName && sec.applianceName.toLowerCase().includes(a.type.toLowerCase())) ||
            (sec.applianceName && a.room && sec.applianceName.toLowerCase().includes(a.room.toLowerCase()))
          )
        )
      ),
      skipAccumulation: sec.skipAccumulation !== undefined ? sec.skipAccumulation : !isColectorDefault,
    };
  });

  // Calculate accumulated DeltaP along tree path from supply Medidor (M) to each section
  const parentSectionMap: Record<string, typeof rawCalculated[0]> = {};
  rawCalculated.forEach((sec) => {
    parentSectionMap[sec.toNode] = sec;
  });

  return rawCalculated.map((sec) => {
    let accumulated = sec.deltaP;
    
    // If skipAccumulation is true, we only show the local deltaP as accumulated (terminal behavior)
    if (!sec.skipAccumulation) {
      let currFrom = sec.fromNode;
      const maxDepth = 15;
      let depth = 0;

      while (currFrom && !currFrom.toLowerCase().includes('m') && depth < maxDepth) {
        const parentSec = parentSectionMap[currFrom];
        if (parentSec) {
          // We only add parent's deltaP if the parent doesn't skip accumulation
          accumulated += parentSec.deltaP;
          currFrom = parentSec.fromNode;
        } else {
          break;
        }
        depth++;
      }
    }

    return {
      ...sec,
      accumulatedDeltaP: Number(accumulated.toFixed(3)),
    };
  });
}

export function generateGasMaterialsList(
  params: TechnicalParams,
  appliances: GasAppliance[]
): MaterialItem[] {
  const pipeSections = calculateRenouardPipeSections(appliances, params);
  const isSigas = params.pipeMaterialSystem?.toLowerCase().includes('sigas') ?? true;

  const materials: MaterialItem[] = [
    {
      item: isSigas ? 'Caño Sigas Thermofusión 20mm (1/2")' : 'Caño Acero Epoxi 20mm (1/2")',
      desc: 'Caño de gas homologado tira de 4m',
      norm: isSigas ? 'NAG-E 210' : 'NAG-250',
      commUnit: 'Tira 4m',
      commQty: 3,
      unitPrice: isSigas ? 18500 : 22000,
    },
    {
      item: isSigas ? 'Caño Sigas Thermofusión 25mm (3/4")' : 'Caño Acero Epoxi 25mm (3/4")',
      desc: 'Caño principal de distribución tira de 4m',
      norm: isSigas ? 'NAG-E 210' : 'NAG-250',
      commUnit: 'Tira 4m',
      commQty: 2,
      unitPrice: isSigas ? 24500 : 28000,
    },
    {
      item: isSigas ? 'Caño Sigas Thermofusión 32mm (1")' : 'Caño Acero Epoxi 32mm (1")',
      desc: 'Caño de acometida prolongación',
      norm: isSigas ? 'NAG-E 210' : 'NAG-250',
      commUnit: 'Tira 4m',
      commQty: 1,
      unitPrice: isSigas ? 34000 : 41000,
    },
    {
      item: isSigas ? 'Codo 90° Sigas Thermofusión 20mm' : 'Codo 90° Acero Epoxi 20mm',
      desc: 'Accesorios para curvas de cañería',
      norm: isSigas ? 'NAG-E 210' : 'NAG-250',
      commUnit: 'Unidad',
      commQty: 6,
      unitPrice: 4200,
    },
    {
      item: isSigas ? 'Codo 90° Sigas Thermofusión 25mm' : 'Codo 90° Acero Epoxi 25mm',
      desc: 'Accesorios para giros en troncal',
      norm: isSigas ? 'NAG-E 210' : 'NAG-250',
      commUnit: 'Unidad',
      commQty: 4,
      unitPrice: 5800,
    },
    {
      item: isSigas ? 'Te Sigas Thermofusión 25mm' : 'Te Acero Epoxi 25mm',
      desc: 'Accesorios para derivaciones de nodos',
      norm: isSigas ? 'NAG-E 210' : 'NAG-250',
      commUnit: 'Unidad',
      commQty: 3,
      unitPrice: 6800,
    },
    {
      item: 'Llave de Paso Esférica de Gas 20mm (1/2")',
      desc: 'Llave de paso homologada 1/4 de vuelta para artefacto',
      norm: 'NAG-212 / NAG-213',
      commUnit: 'Unidad',
      commQty: Math.max(2, appliances.length),
      unitPrice: 16500,
    },
    {
      item: 'Llave de Paso Esférica de Gas 25mm (3/4")',
      desc: 'Llave de paso homologada para colector',
      norm: 'NAG-212 / NAG-213',
      commUnit: 'Unidad',
      commQty: 1,
      unitPrice: 21000,
    },
    {
      item: 'Rejilla de Ventilación Homologada 15x15 cm (100 cm²)',
      desc: 'Rejillas superiores/inferiores de aluminio blanco',
      norm: 'NAG-215',
      commUnit: 'Par',
      commQty: 2,
      unitPrice: 7800,
    },
    {
      item: 'Nicho Regulador Completo con Regulador 6 m³/h',
      desc: 'Gabinete mampostreado en LM con regulador y flexible de cobre',
      norm: 'NAG-235 / NAG-237',
      commUnit: 'Kit completo',
      commQty: 1,
      unitPrice: 85000,
    },
  ];

  return materials;
}

export function generateGasLaborList(
  params: TechnicalParams,
  appliances: GasAppliance[]
): LaborItem[] {
  const totalBocas = Math.max(1, appliances.length);

  return [
    {
      tarea: 'Proyecto, plano conforme a obra y trámite de factibilidad Formulario 3.4A ante Distribuidora',
      unidad: 'Expediente',
      qty: 1,
      unitPrice: 280000,
    },
    {
      tarea: 'Zanjeado, tendido y amurado de cañerías por termofusión Sigas / Epoxi',
      unidad: 'Metro lineal',
      qty: Math.max(12, Math.ceil(params.L || 12)),
      unitPrice: 14500,
    },
    {
      tarea: 'Montaje de nicho de regulación en Línea Municipal y conexión de medidor',
      unidad: 'Nicho',
      qty: 1,
      unitPrice: 95000,
    },
    {
      tarea: 'Instalación y conexionado de artefactos (Cocina, Calefón, Calefactores)',
      unidad: 'Artefacto',
      qty: totalBocas,
      unitPrice: 38000,
    },
    {
      tarea: 'Colocación de rejillas de ventilación permanente de 100 cm²',
      unidad: 'Par',
      qty: Math.max(2, totalBocas),
      unitPrice: 18500,
    },
    {
      tarea: 'Prueba neumática de hermeticidad a 100 mbar por 15 min con columna de agua',
      unidad: 'Ensayo',
      qty: 1,
      unitPrice: 85000,
    },
  ];
}
