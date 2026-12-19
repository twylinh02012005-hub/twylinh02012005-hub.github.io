export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Bounds3 {
  min: Vec3;
  max: Vec3;
}

export interface ShipModelMeta {
  name: string;
  url: string;
  triangles: number;
  vertices: number;
  bounds: Bounds3;
}

export interface PointCloudData {
  positions: Float32Array;
  colors: Float32Array | null;
  count: number;
  bounds: Bounds3;
}

export interface HydrostaticsResult {
  draft: number;
  volume: number;
  displacement: number;
  waterplaneArea: number;
  tpc: number;
  lcb: number;
  kb: number;
  bmt: number;
  bml: number;
  gm: number;
}

export interface HydrostaticRow {
  draft: number;
  volume: number;
  displacement: number;
  waterplaneArea: number;
  kb: number;
  bmt: number;
  bml: number;
  kmt: number;
  kml: number;
  lcb: number;
  lcf: number;
  tpc: number;
  mtc: number;
  cb: number;
  cwp: number;
}

export interface KnPoint {
  angle: number;
  kn: number;
  gz: number;
}

export interface OpsResult {
  displacement: number;
  volume: number;
  draftMid: number;
  draftStern: number;
  draftBow: number;
  trimByStern: number;
  tanTrim: number;
  heelDeg: number;
  tanHeel: number;
  kg: number;
  kgCorr: number;
  fsc: number;
  gm: number;
  kmt: number;
  lcgFromAP: number;
  lcfFromAP: number;
  cargoWeight: number;
  cargoTeu: number;
  ballastWeight: number;
  rollPeriod: number;
}

export interface ImoCriterion {
  id: string;
  label: string;
  value: number;
  required: number;
  unit: string;
  pass: boolean;
}

export interface WeatherResult {
  lw1: number;
  lw2: number;
  phi0: number;
  phi1: number;
  areaA: number;
  areaB: number;
  pass: boolean;
}
