export type AvatarMode = 'parametric' | 'custom';

export type AvatarGender = 'female' | 'male';

export type StudioLightingPreset = 'studio' | 'warm' | 'runway';

export type ViewportCameraPreset = 'perspective' | 'front' | 'back' | 'side';

export type WorkspaceLayoutMode = 'split' | '3d' | '2d';

export interface MannequinMeasurements {
  heightCm: number;
  chestCm: number;
  waistCm: number;
  hipsCm: number;
  shoulderWidthCm: number;
}

export interface CustomModelInfo {
  name: string;
  format: 'glb' | 'obj';
  triangleCount: number;
  objectUrl: string;
}

export interface FabricPreset {
  id: string;
  name: string;
  category: 'Algodón' | 'Seda' | 'Denim' | 'Lino' | 'Punto';
  color: string;
  roughness: number;
  metalness: number;
  weightGsm: number;
  stiffness: number;
  drapeFactor: number;
}

export type PrintPatternId =
  | 'solid'
  | 'stripes'
  | 'plaid'
  | 'polka'
  | 'chevron'
  | 'waves'
  | 'strass';
