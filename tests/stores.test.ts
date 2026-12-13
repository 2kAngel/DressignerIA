import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { usePatternStore } from '../src/store/usePatternStore';
import {
  useStudioStore,
  SIZE_PRESETS_BY_GENDER,
  DEFAULT_MEASUREMENTS,
} from '../src/store/useStudioStore';

describe('usePatternStore', () => {
  beforeEach(() => {
    usePatternStore.getState().loadPreset('tshirt', SIZE_PRESETS_BY_GENDER.female.M, 'female');
  });

  it('loads initial tshirt preset with 4 pieces and 10 seams', () => {
    const state = usePatternStore.getState();
    assert.equal(state.activePreset, 'tshirt');
    assert.equal(state.pieces.length, 4);
    assert.equal(state.seams.length, 10);
    assert.equal(state.isSimulating, false);
  });

  it('enforces minimum 3 points guard when removing points', () => {
    usePatternStore.getState().addCustomPiece();
    const customId = usePatternStore.getState().selectedPieceId!;
    let piece = usePatternStore.getState().pieces.find((p) => p.id === customId)!;
    assert.equal(piece.points.length, 4);

    // Removing 1 point -> 3 points
    usePatternStore.getState().removePoint(customId, piece.points[0].id);
    piece = usePatternStore.getState().pieces.find((p) => p.id === customId)!;
    assert.equal(piece.points.length, 3);

    // Attempting to remove below 3 points -> stays 3
    usePatternStore.getState().removePoint(customId, piece.points[0].id);
    piece = usePatternStore.getState().pieces.find((p) => p.id === customId)!;
    assert.equal(piece.points.length, 3);
  });

  it('adds point on edge and selects it', () => {
    const piece = usePatternStore.getState().pieces[0];
    const initialCount = piece.points.length;

    usePatternStore.getState().addPointOnEdge(piece.id, 0, 1.5, -20);
    const updated = usePatternStore.getState().pieces.find((p) => p.id === piece.id)!;
    assert.equal(updated.points.length, initialCount + 1);
    assert.equal(updated.points[1].x, 1.5);
    assert.equal(updated.points[1].y, -20);
    assert.equal(usePatternStore.getState().selectedPointId, updated.points[1].id);
  });

  it('removing a piece cleans up orphan seams', () => {
    const initialSeams = usePatternStore.getState().seams.length;
    assert.ok(initialSeams > 0);

    usePatternStore.getState().removePiece('piece-sleeve-r');
    const state = usePatternStore.getState();
    assert.equal(state.pieces.find((p) => p.id === 'piece-sleeve-r'), undefined);
    assert.ok(state.seams.length < initialSeams);
    for (const s of state.seams) {
      assert.notEqual(s.pieceAId, 'piece-sleeve-r');
      assert.notEqual(s.pieceBId, 'piece-sleeve-r');
    }
  });

  it('creates seam between two different pieces and ignores same-piece second click', () => {
    const initialSeams = usePatternStore.getState().seams.length;
    usePatternStore.getState().handleEdgeClickForSeam('piece-front', 0);
    assert.deepEqual(usePatternStore.getState().pendingSeamEdge, {
      pieceId: 'piece-front',
      edgeIndex: 0,
    });

    // Same piece -> switches pendingSeamEdge, does not create seam
    usePatternStore.getState().handleEdgeClickForSeam('piece-front', 2);
    assert.deepEqual(usePatternStore.getState().pendingSeamEdge, {
      pieceId: 'piece-front',
      edgeIndex: 2,
    });
    assert.equal(usePatternStore.getState().seams.length, initialSeams);

    // Different piece -> creates seam and clears pendingSeamEdge
    usePatternStore.getState().handleEdgeClickForSeam('piece-back', 4);
    assert.equal(usePatternStore.getState().pendingSeamEdge, null);
    assert.equal(usePatternStore.getState().seams.length, initialSeams + 1);
  });

  it('toggles and resets simulation state', () => {
    const beforeNonce = usePatternStore.getState().simResetNonce;
    usePatternStore.getState().setShowPiecesIn3D(false);
    usePatternStore.getState().toggleSimulation();

    assert.equal(usePatternStore.getState().isSimulating, true);
    assert.equal(usePatternStore.getState().showPiecesIn3D, true);

    usePatternStore.getState().resetSimulation();
    assert.equal(usePatternStore.getState().isSimulating, false);
    assert.equal(usePatternStore.getState().simResetNonce, beforeNonce + 1);
  });
});

describe('useStudioStore', () => {
  beforeEach(() => {
    useStudioStore.getState().setAvatarGender('female');
    useStudioStore.getState().applySizePreset('M');
  });

  it('switches gender and updates measurements to male M', () => {
    useStudioStore.getState().setAvatarGender('male');
    const state = useStudioStore.getState();
    assert.equal(state.avatarGender, 'male');
    assert.equal(state.avatarMode, 'parametric');
    assert.deepEqual(state.measurements, SIZE_PRESETS_BY_GENDER.male.M);
  });

  it('applies size preset and falls back to DEFAULT_MEASUREMENTS for unknown size', () => {
    useStudioStore.getState().applySizePreset('XL');
    assert.deepEqual(useStudioStore.getState().measurements, SIZE_PRESETS_BY_GENDER.female.XL);

    useStudioStore.getState().applySizePreset('UNKNOWN');
    assert.deepEqual(useStudioStore.getState().measurements, DEFAULT_MEASUREMENTS);
  });

  it('updates single measurement and syncs fabric color on fabric switch', () => {
    useStudioStore.getState().updateMeasurement('waistCm', 70);
    assert.equal(useStudioStore.getState().measurements.waistCm, 70);

    useStudioStore.getState().setActiveFabricId('raw-denim');
    assert.equal(useStudioStore.getState().activeFabricId, 'raw-denim');
    assert.equal(useStudioStore.getState().customFabricColor, '#283d5b');
  });
});
