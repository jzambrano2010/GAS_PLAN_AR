export interface FloorData {
  id: string;
  name: string;
  techo?: number;
  pared?: number;
  tomas?: number;
  aa?: number;
  lav?: number;
  cocinas?: number;
  calefones?: number;
  termotanques?: number;
  calderas?: number;
  calefactoresTB?: number;
  calefactoresTN?: number;
  calefactoresInfra?: number;
  anafes?: number;
  hornos?: number;
  otros?: number;
  otrosW?: number;
  modPuntos?: number;
  modTomas?: number;
  tapas?: number;
  cajasOct?: number;
  measuredAreaM2?: number;
  estimatedConduitMeters?: number;
  nota?: string;
}

export interface GasAppliance {
  id: string;
  type: string; // e.g. "Cocina Común (4 Hornallas + Horno)", "Tipo A", "Tipo B", "Tipo C"
  brand?: string;
  model?: string; // e.g. "HG-5000", "T4U 14L", "Euro2000 3000"
  approvalCode?: string; // Matrícula ENARGAS / IGA / Bureau Veritas (e.g. "BV-01-0012", "BV-02-0045")
  room: string;
  consumptionKcal: number;
  consumptionM3h: number;
  chamberType: 'Estanca' | 'Tiro Natural' | 'Sin Salida' | string;
  ventDiameterMm: number;
  isFuture?: boolean; // Futura instalación (Fut. / Taponado)

  // Compatibility aliases
  name?: string;
  category?: string;
  consumptionKcalH?: number;
  consumptionM3H?: number;
  roomName?: string;
  roomVolumeM3?: number;
  ventilationRequiredCm2?: number;
  ductDiameterMm?: number;
  isInstalled?: boolean;
}

export interface GasNode {
  id: string;
  name: string;
  type: 'supply' | 'junction' | 'appliance';
  x?: number;
  y?: number;
  floorIndex?: number;
  applianceId?: string;
}

export interface PipeFittingItem {
  type: string;
  qty: number;
  equivM: number;
}

export interface GasPipeSection {
  fromNode: string;
  toNode: string;
  applianceName?: string;
  realLength: number;
  equivalentLength: number;
  nominalDiameter: string;
  calculatedDiameterMm: number;
  innerDiameterMm: number;
  flowRateM3h: number;
  deltaP: number;
  accumulatedDeltaP: number;
  velocity: number;
  material: string;
  isColector?: boolean;
  isFuture?: boolean;
  skipAccumulation?: boolean;

  // Compatibility aliases
  id?: string;
  startNode?: string;
  endNode?: string;
  description?: string;
  pressureType?: string;
  realLengthM?: number;
  fittingsEquivM?: number;
  totalEquivLengthM?: number;
  flowKcalH?: number;
  flowM3H?: number;
  adoptedNominalMm?: number;
  adoptedInnerDiameterMm?: number;
  realDeltaPMbar?: number;
  velocityMs?: number;
  isCompliant?: boolean;
  fittings?: PipeFittingItem[];
}

export interface RoomNormCheck {
  id: string;
  name: string;
  areaM2: number;
  heightM: number;
  volumeM3: number;
  installedKcal: number;
  requiredUpperGridCm2: number;
  requiredLowerGridCm2: number;
  isAllowed: boolean;
  notes: string;

  // Compatibility aliases
  roomName?: string;
  appliances?: GasAppliance[];
  status?: 'APROBADO' | 'OBSERVADO' | 'PROHIBIDO';
  upperGridCm2?: number;
  lowerGridCm2?: number;
  issues?: string[];
  recommendations?: string[];
  clauseNAG?: string;
}

export interface TechnicalParams {
  gasType?: string;
  calorificValue: number;
  relativeDensity?: number;
  networkPressureMbar: number;
  pipeMaterialSystem: string;
  area: number;
  V?: number;
  L: number;
  wl?: number;
  aaW?: number;
  lavW?: number;
  sumType?: string;
  epecFeat?: string;
  pillarLoc?: string;
  distPillar?: number;
  soilRes?: number;
  streetAndNum?: string;
  city?: string;
  propertyAddress?: string;
  ownerName?: string;
  ownerDni?: string;
  installerName?: string;
  installerCat?: string;
  installerMatricula?: string;
  pcsKcalM3?: number;
  density?: number;
  pressureMbar?: number;
  maxDeltaPMbar?: number;
  pipeSystem?: string;
  distribuidora?: string;
  specialEquipments?: any[];
}

export interface ComponentMarker {
  id: string;
  x: number;
  y: number;
  type: 'cocina' | 'calefon' | 'calefactor' | 'nicho' | 'nodo' | 'techo' | 'pared' | 'tomas' | 'aa' | 'lav' | 'tablero' | 'jabalina' | string;
  label: string;
  floorIndex: number;
  applianceCategory?: string;
}

export interface CalibrationData {
  pointA: { x: number; y: number } | null;
  pointB: { x: number; y: number } | null;
  realDistanceMeters: number;
  pixelsPerMeter: number;
  isCalibrated: boolean;
}

export interface MeasurementLine {
  id: string;
  points: { x: number; y: number }[];
  distanceMeters: number;
  color: string;
  label: string;
}

export interface MeasurementPolygon {
  id: string;
  points: { x: number; y: number }[];
  areaM2: number;
  color: string;
  label: string;
}

export interface MaterialItem {
  item: string;
  desc: string;
  norm: string;
  commUnit: string;
  commQty: number;
  unitPrice: number;
}

export interface LaborItem {
  tarea: string;
  unidad: string;
  qty: number;
  unitPrice: number;
}

export interface GasHomologatedMaterial {
  id: string;
  materialName: string;
  approvalCode: string;
  brand: string;
  norm: string;
  status: 'PENDIENTE' | 'VERIFICADO' | 'REVISAR';
  verifiedAt?: string;
  verificationNotes?: string;
}
