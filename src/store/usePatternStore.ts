import { create } from 'zustand';
import type {
  GarmentPresetId,
  PatternPiece,
  PatternToolMode,
  SeamLink,
} from '../types/pattern';
import { generateGarmentPreset } from '../patterns/garmentPresets';
import { SIZE_PRESETS_BY_GENDER } from './useStudioStore';
import type { AvatarGender, MannequinMeasurements } from '../types/studio';

const initialData = generateGarmentPreset(
  'tshirt',
  SIZE_PRESETS_BY_GENDER.female.M,
  'female'
);

interface PatternState {
  activePreset: GarmentPresetId;
  pieces: PatternPiece[];
  seams: SeamLink[];
  selectedPieceId: string | null;
  selectedPointId: string | null;
  toolMode: PatternToolMode;
  pendingSeamEdge: { pieceId: string; edgeIndex: number } | null;
  showPiecesIn3D: boolean;
  meshResolutionCm: number;
  isSimulating: boolean;
  simResetNonce: number;

  loadPreset: (
    presetId: GarmentPresetId,
    measurements: MannequinMeasurements,
    gender: AvatarGender
  ) => void;
  setToolMode: (mode: PatternToolMode) => void;
  setSelectedPieceId: (id: string | null) => void;
  setSelectedPointId: (id: string | null) => void;
  setShowPiecesIn3D: (show: boolean) => void;
  setMeshResolutionCm: (cm: number) => void;
  movePiece2D: (pieceId: string, canvasX: number, canvasY: number) => void;
  movePoint: (pieceId: string, pointId: string, x: number, y: number) => void;
  addPointOnEdge: (pieceId: string, edgeIndex: number, x: number, y: number) => void;
  removePoint: (pieceId: string, pointId: string) => void;
  addCustomPiece: () => void;
  removePiece: (pieceId: string) => void;
  togglePieceVisible3D: (pieceId: string) => void;
  updatePiecePlacement3D: (
    pieceId: string,
    partial: Partial<PatternPiece['placement3D']>
  ) => void;
  handleEdgeClickForSeam: (pieceId: string, edgeIndex: number) => void;
  removeSeam: (seamId: string) => void;
  toggleSimulation: () => void;
  resetSimulation: () => void;
}

let uidCounter = 1;
const nextUid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${uidCounter++}`;

export const usePatternStore = create<PatternState>((set) => ({
  activePreset: 'tshirt',
  pieces: initialData.pieces,
  seams: initialData.seams,
  selectedPieceId: initialData.pieces[0]?.id ?? null,
  selectedPointId: null,
  toolMode: 'select',
  pendingSeamEdge: null,
  showPiecesIn3D: true,
  meshResolutionCm: 3.0,
  isSimulating: false,
  simResetNonce: 0,

  loadPreset: (presetId, measurements, gender) => {
    const data = generateGarmentPreset(presetId, measurements, gender);
    set((state) => ({
      activePreset: presetId,
      pieces: data.pieces,
      seams: data.seams,
      selectedPieceId: data.pieces[0]?.id ?? null,
      selectedPointId: null,
      pendingSeamEdge: null,
      isSimulating: false,
      simResetNonce: state.simResetNonce + 1,
    }));
  },

  setToolMode: (toolMode) =>
    set({
      toolMode,
      pendingSeamEdge: null,
    }),

  setSelectedPieceId: (selectedPieceId) =>
    set({
      selectedPieceId,
      selectedPointId: null,
    }),

  setSelectedPointId: (selectedPointId) => set({ selectedPointId }),

  setShowPiecesIn3D: (showPiecesIn3D) => set({ showPiecesIn3D }),

  setMeshResolutionCm: (meshResolutionCm) => set({ meshResolutionCm }),

  movePiece2D: (pieceId, canvasX, canvasY) =>
    set((state) => ({
      pieces: state.pieces.map((p) =>
        p.id === pieceId ? { ...p, canvasX, canvasY } : p
      ),
    })),

  movePoint: (pieceId, pointId, x, y) =>
    set((state) => ({
      pieces: state.pieces.map((p) =>
        p.id === pieceId
          ? {
              ...p,
              points: p.points.map((pt) =>
                pt.id === pointId ? { ...pt, x, y } : pt
              ),
            }
          : p
      ),
    })),

  addPointOnEdge: (pieceId, edgeIndex, x, y) =>
    set((state) => {
      const newPtId = nextUid('pt');
      return {
        pieces: state.pieces.map((p) => {
          if (p.id !== pieceId) return p;
          const nextPts = [...p.points];
          nextPts.splice(edgeIndex + 1, 0, { id: newPtId, x, y });
          return { ...p, points: nextPts };
        }),
        selectedPieceId: pieceId,
        selectedPointId: newPtId,
      };
    }),

  removePoint: (pieceId, pointId) =>
    set((state) => ({
      pieces: state.pieces.map((p) => {
        if (p.id !== pieceId || p.points.length <= 3) return p;
        return {
          ...p,
          points: p.points.filter((pt) => pt.id !== pointId),
        };
      }),
      selectedPointId: state.selectedPointId === pointId ? null : state.selectedPointId,
    })),

  addCustomPiece: () =>
    set((state) => {
      const id = nextUid('piece');
      const newPiece: PatternPiece = {
        id,
        name: `Pieza ${state.pieces.length + 1}`,
        role: 'custom',
        canvasX: 0,
        canvasY: 0,
        points: [
          { id: nextUid('pt'), x: -12, y: -15 },
          { id: nextUid('pt'), x: 12, y: -15 },
          { id: nextUid('pt'), x: 12, y: 15 },
          { id: nextUid('pt'), x: -12, y: 15 },
        ],
        placement3D: {
          position: [0, 1.15, 0.28],
          rotationY: 0,
          wrapRadius: 0.2,
        },
        strokeColor: '#34d399',
        visible3D: true,
      };
      return {
        pieces: [...state.pieces, newPiece],
        selectedPieceId: id,
        selectedPointId: null,
      };
    }),

  removePiece: (pieceId) =>
    set((state) => ({
      pieces: state.pieces.filter((p) => p.id !== pieceId),
      seams: state.seams.filter(
        (s) => s.pieceAId !== pieceId && s.pieceBId !== pieceId
      ),
      selectedPieceId:
        state.selectedPieceId === pieceId ? null : state.selectedPieceId,
    })),

  togglePieceVisible3D: (pieceId) =>
    set((state) => ({
      pieces: state.pieces.map((p) =>
        p.id === pieceId ? { ...p, visible3D: !p.visible3D } : p
      ),
    })),

  updatePiecePlacement3D: (pieceId, partial) =>
    set((state) => ({
      pieces: state.pieces.map((p) =>
        p.id === pieceId
          ? { ...p, placement3D: { ...p.placement3D, ...partial } }
          : p
      ),
    })),

  handleEdgeClickForSeam: (pieceId, edgeIndex) =>
    set((state) => {
      if (!state.pendingSeamEdge) {
        return { pendingSeamEdge: { pieceId, edgeIndex } };
      }
      if (state.pendingSeamEdge.pieceId === pieceId) {
        // Clicking same piece cancels or switches start edge
        return { pendingSeamEdge: { pieceId, edgeIndex } };
      }
      const pieceA = state.pieces.find((p) => p.id === state.pendingSeamEdge!.pieceId);
      const pieceB = state.pieces.find((p) => p.id === pieceId);
      const newSeam: SeamLink = {
        id: nextUid('seam'),
        pieceAId: state.pendingSeamEdge.pieceId,
        edgeAIndex: state.pendingSeamEdge.edgeIndex,
        pieceBId: pieceId,
        edgeBIndex: edgeIndex,
        label: `${pieceA?.name ?? 'A'} ↔ ${pieceB?.name ?? 'B'}`,
      };
      return {
        seams: [...state.seams, newSeam],
        pendingSeamEdge: null,
      };
    }),

  removeSeam: (seamId) =>
    set((state) => ({
      seams: state.seams.filter((s) => s.id !== seamId),
    })),

  toggleSimulation: () =>
    set((state) => ({
      isSimulating: !state.isSimulating,
      showPiecesIn3D: true,
    })),

  resetSimulation: () =>
    set((state) => ({
      isSimulating: false,
      simResetNonce: state.simResetNonce + 1,
    })),
}));
