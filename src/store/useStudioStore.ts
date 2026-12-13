import { create } from 'zustand';
import type {
  AvatarGender,
  AvatarMode,
  CustomModelInfo,
  FabricPreset,
  MannequinMeasurements,
  PrintPatternId,
  StudioLightingPreset,
  ViewportCameraPreset,
  WorkspaceLayoutMode,
} from '../types/studio';

export const SIZE_PRESETS_BY_GENDER: Record<AvatarGender, Record<string, MannequinMeasurements>> = {
  female: {
    XS: { heightCm: 164, chestCm: 82, waistCm: 62, hipsCm: 88, shoulderWidthCm: 37 },
    S: { heightCm: 168, chestCm: 86, waistCm: 65, hipsCm: 92, shoulderWidthCm: 38.5 },
    M: { heightCm: 172, chestCm: 90, waistCm: 68, hipsCm: 96, shoulderWidthCm: 40 },
    L: { heightCm: 175, chestCm: 98, waistCm: 76, hipsCm: 104, shoulderWidthCm: 42 },
    XL: { heightCm: 178, chestCm: 106, waistCm: 84, hipsCm: 112, shoulderWidthCm: 44 },
  },
  male: {
    XS: { heightCm: 170, chestCm: 88, waistCm: 72, hipsCm: 88, shoulderWidthCm: 42 },
    S: { heightCm: 174, chestCm: 94, waistCm: 77, hipsCm: 92, shoulderWidthCm: 44 },
    M: { heightCm: 178, chestCm: 100, waistCm: 83, hipsCm: 97, shoulderWidthCm: 46 },
    L: { heightCm: 182, chestCm: 108, waistCm: 91, hipsCm: 103, shoulderWidthCm: 48.5 },
    XL: { heightCm: 186, chestCm: 116, waistCm: 99, hipsCm: 110, shoulderWidthCm: 51 },
  },
};

export const DEFAULT_MEASUREMENTS: MannequinMeasurements = {
  ...SIZE_PRESETS_BY_GENDER.female.M,
};

export interface RealModelProfile {
  id: string;
  label: string;
  gender: AvatarGender;
  measurements: MannequinMeasurements;
  skinColor: string;
}

/** Public agency-listed runway model profiles (height, bust, waist, hips in cm) */
export const REAL_MODEL_PROFILES: RealModelProfile[] = [
  {
    id: 'bella-h',
    label: 'Bella H. (175)',
    gender: 'female',
    measurements: { heightCm: 175, chestCm: 86, waistCm: 61, hipsCm: 86, shoulderWidthCm: 39 },
    skinColor: '#d8b298',
  },
  {
    id: 'gigi-h',
    label: 'Gigi H. (180)',
    gender: 'female',
    measurements: { heightCm: 180, chestCm: 86, waistCm: 60, hipsCm: 89, shoulderWidthCm: 40 },
    skinColor: '#e6c3aa',
  },
  {
    id: 'kendall-j',
    label: 'Kendall J. (180)',
    gender: 'female',
    measurements: { heightCm: 180, chestCm: 85, waistCm: 61, hipsCm: 89, shoulderWidthCm: 39.5 },
    skinColor: '#cfa588',
  },
];

export const INITIAL_FABRIC_PRESETS: FabricPreset[] = [
  {
    id: 'cotton-poplin',
    name: 'Popelín de Algodón',
    category: 'Algodón',
    color: '#f3efe6',
    roughness: 0.78,
    metalness: 0.02,
    weightGsm: 130,
    stiffness: 0.62,
    drapeFactor: 0.55,
  },
  {
    id: 'raw-denim',
    name: 'Denim Índigo 12oz',
    category: 'Denim',
    color: '#283d5b',
    roughness: 0.88,
    metalness: 0.04,
    weightGsm: 400,
    stiffness: 0.9,
    drapeFactor: 0.25,
  },
  {
    id: 'mulberry-silk',
    name: 'Seda Satén',
    category: 'Seda',
    color: '#c9a68b',
    roughness: 0.24,
    metalness: 0.12,
    weightGsm: 85,
    stiffness: 0.22,
    drapeFactor: 0.92,
  },
  {
    id: 'natural-linen',
    name: 'Lino Natural',
    category: 'Lino',
    color: '#d8ccb8',
    roughness: 0.86,
    metalness: 0.01,
    weightGsm: 185,
    stiffness: 0.68,
    drapeFactor: 0.48,
  },
  {
    id: 'jersey-knit',
    name: 'Punto Jersey',
    category: 'Punto',
    color: '#202226',
    roughness: 0.82,
    metalness: 0.02,
    weightGsm: 210,
    stiffness: 0.35,
    drapeFactor: 0.78,
  },
];

interface StudioState {
  layoutMode: WorkspaceLayoutMode;
  avatarMode: AvatarMode;
  avatarGender: AvatarGender;
  measurements: MannequinMeasurements;
  customModel: CustomModelInfo | null;
  lightingPreset: StudioLightingPreset;
  cameraPreset: ViewportCameraPreset;
  cameraRequestNonce: number;
  showGrid: boolean;
  showWireframe: boolean;
  showMeasurementRings: boolean;
  mannequinColor: string;
  activeFabricId: string;
  fabricPresets: FabricPreset[];
  customFabricColor: string;
  printPattern: PrintPatternId;
  secondaryPrintColor: string;
  printScale: number;
  weaveIntensity: number;
  exportGlbNonce: number;

  setLayoutMode: (mode: WorkspaceLayoutMode) => void;
  setAvatarMode: (mode: AvatarMode) => void;
  setAvatarGender: (gender: AvatarGender) => void;
  updateMeasurement: (key: keyof MannequinMeasurements, value: number) => void;
  applySizePreset: (sizeKey: string) => void;
  resetMeasurements: () => void;
  setCustomModel: (model: CustomModelInfo | null) => void;
  setLightingPreset: (preset: StudioLightingPreset) => void;
  requestCameraPreset: (preset: ViewportCameraPreset) => void;
  toggleGrid: () => void;
  toggleWireframe: () => void;
  toggleMeasurementRings: () => void;
  setMannequinColor: (color: string) => void;
  setActiveFabricId: (id: string) => void;
  setCustomFabricColor: (color: string) => void;
  setPrintPattern: (pattern: PrintPatternId) => void;
  setSecondaryPrintColor: (color: string) => void;
  setPrintScale: (scale: number) => void;
  setWeaveIntensity: (intensity: number) => void;
  requestExportGlb: () => void;
}

export const useStudioStore = create<StudioState>((set) => ({
  layoutMode: 'split',
  avatarMode: 'parametric',
  avatarGender: 'female',
  measurements: { ...DEFAULT_MEASUREMENTS },
  customModel: null,
  lightingPreset: 'studio',
  cameraPreset: 'perspective',
  cameraRequestNonce: 0,
  showGrid: true,
  showWireframe: false,
  showMeasurementRings: true,
  mannequinColor: '#d9d4cc',
  activeFabricId: INITIAL_FABRIC_PRESETS[0].id,
  fabricPresets: INITIAL_FABRIC_PRESETS,
  customFabricColor: INITIAL_FABRIC_PRESETS[0].color,
  printPattern: 'solid',
  secondaryPrintColor: '#38bdf8',
  printScale: 2.5,
  weaveIntensity: 1.0,
  exportGlbNonce: 0,

  setLayoutMode: (layoutMode) => set({ layoutMode }),
  setAvatarMode: (avatarMode) => set({ avatarMode }),
  setAvatarGender: (avatarGender) =>
    set({
      avatarGender,
      avatarMode: 'parametric',
      measurements: { ...SIZE_PRESETS_BY_GENDER[avatarGender].M },
    }),
  updateMeasurement: (key, value) =>
    set((state) => ({
      measurements: {
        ...state.measurements,
        [key]: value,
      },
    })),
  applySizePreset: (sizeKey) =>
    set((state) => ({
      avatarMode: 'parametric',
      measurements: { ...(SIZE_PRESETS_BY_GENDER[state.avatarGender][sizeKey] ?? DEFAULT_MEASUREMENTS) },
    })),
  resetMeasurements: () =>
    set((state) => ({
      measurements: { ...SIZE_PRESETS_BY_GENDER[state.avatarGender].M },
    })),
  setCustomModel: (customModel) =>
    set((state) => {
      if (
        state.customModel?.objectUrl &&
        state.customModel.objectUrl.startsWith('blob:') &&
        state.customModel.objectUrl !== customModel?.objectUrl
      ) {
        URL.revokeObjectURL(state.customModel.objectUrl);
      }
      return {
        customModel,
        avatarMode: customModel ? 'custom' : 'parametric',
      };
    }),
  setLightingPreset: (lightingPreset) => set({ lightingPreset }),
  requestCameraPreset: (cameraPreset) =>
    set((state) => ({
      cameraPreset,
      cameraRequestNonce: state.cameraRequestNonce + 1,
    })),
  toggleGrid: () => set((state) => ({ showGrid: !state.showGrid })),
  toggleWireframe: () => set((state) => ({ showWireframe: !state.showWireframe })),
  toggleMeasurementRings: () =>
    set((state) => ({ showMeasurementRings: !state.showMeasurementRings })),
  setMannequinColor: (mannequinColor) => set({ mannequinColor }),
  setActiveFabricId: (activeFabricId) =>
    set((state) => {
      const found = state.fabricPresets.find((f) => f.id === activeFabricId);
      return {
        activeFabricId,
        customFabricColor: found ? found.color : state.customFabricColor,
      };
    }),
  setCustomFabricColor: (customFabricColor) => set({ customFabricColor }),
  setPrintPattern: (printPattern) => set({ printPattern }),
  setSecondaryPrintColor: (secondaryPrintColor) => set({ secondaryPrintColor }),
  setPrintScale: (printScale) => set({ printScale }),
  setWeaveIntensity: (weaveIntensity) => set({ weaveIntensity }),
  requestExportGlb: () =>
    set((state) => ({ exportGlbNonce: state.exportGlbNonce + 1 })),
}));
