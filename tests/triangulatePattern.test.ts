import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildPatternPieceMeshData,
  build3DSeamLines,
} from '../src/three/triangulatePattern';
import { generateGarmentPreset } from '../src/patterns/garmentPresets';
import { SIZE_PRESETS_BY_GENDER } from '../src/store/useStudioStore';
import type { GarmentPresetId, PatternPiece } from '../src/types/pattern';
import type { AvatarGender } from '../src/types/studio';

function assertFiniteArray(arr: ArrayLike<number>, label: string) {
  for (let i = 0; i < arr.length; i++) {
    assert.ok(Number.isFinite(arr[i]), `${label}[${i}] is not finite: ${arr[i]}`);
  }
}

describe('buildPatternPieceMeshData', () => {
  const presets: GarmentPresetId[] = ['tshirt', 'vest', 'dress', 'skirt'];
  const genders: AvatarGender[] = ['female', 'male'];

  for (const presetId of presets) {
    for (const gender of genders) {
      it(`triangulates all pieces for ${presetId} (${gender} M)`, () => {
        const { pieces, seams } = generateGarmentPreset(
          presetId,
          SIZE_PRESETS_BY_GENDER[gender].M,
          gender
        );

        for (const piece of pieces) {
          const meshData = buildPatternPieceMeshData(piece, 3.0);
          const posAttr = meshData.geometry.getAttribute('position') as THREE.BufferAttribute;
          const uvAttr = meshData.geometry.getAttribute('uv') as THREE.BufferAttribute;
          const normAttr = meshData.geometry.getAttribute('normal') as THREE.BufferAttribute;
          const indexAttr = meshData.geometry.getIndex();

          assert.ok(posAttr && posAttr.count >= 3, `${piece.id} must have >= 3 vertices`);
          assert.ok(uvAttr && uvAttr.count === posAttr.count, `${piece.id} UV count mismatch`);
          assert.ok(normAttr && normAttr.count === posAttr.count, `${piece.id} normal count mismatch`);
          assert.ok(indexAttr && indexAttr.count >= 3 && indexAttr.count % 3 === 0, `${piece.id} invalid index count`);
          assert.equal(meshData.restCoords2D.length, posAttr.count * 2);

          assertFiniteArray(posAttr.array as Float32Array, `${piece.id}.position`);
          assertFiniteArray(uvAttr.array as Float32Array, `${piece.id}.uv`);
          assertFiniteArray(normAttr.array as Float32Array, `${piece.id}.normal`);
          assertFiniteArray(meshData.restCoords2D, `${piece.id}.restCoords2D`);

          const idxArr = indexAttr.array;
          for (let i = 0; i < idxArr.length; i++) {
            assert.ok(
              idxArr[i] >= 0 && idxArr[i] < posAttr.count,
              `${piece.id} triangle index ${idxArr[i]} out of bounds`
            );
          }

          assert.equal(meshData.edgeVertexIndices.length, piece.points.length);
          for (let e = 0; e < meshData.edgeVertexIndices.length; e++) {
            const edgeVerts = meshData.edgeVertexIndices[e];
            assert.ok(edgeVerts.length >= 2, `${piece.id} edge ${e} has < 2 vertices`);
            for (const vi of edgeVerts) {
              assert.ok(vi >= 0 && vi < posAttr.count, `${piece.id} edge vertex ${vi} out of bounds`);
            }
          }
        }

        const seamLines = build3DSeamLines(pieces, seams);
        const linePos = seamLines.geometry.getAttribute('position') as THREE.BufferAttribute;
        assertFiniteArray(linePos.array as Float32Array, `${presetId}.seamLines`);
        seamLines.geometry.dispose();
        (seamLines.material as THREE.Material).dispose();
      });
    }
  }

  it('handles < 3 points gracefully', () => {
    const emptyPiece: PatternPiece = {
      id: 'deg-2',
      name: 'TwoPoints',
      role: 'custom',
      canvasX: 0,
      canvasY: 0,
      points: [
        { id: 'a', x: 0, y: 0 },
        { id: 'b', x: 10, y: 0 },
      ],
      placement3D: { position: [0, 1, 0], rotationY: 0, wrapRadius: 0 },
      strokeColor: '#fff',
      visible3D: true,
    };

    const res = buildPatternPieceMeshData(emptyPiece, 3.0);
    assert.equal(res.restCoords2D.length, 0);
    assert.equal(res.edgeVertexIndices.length, 0);
    assert.equal(res.geometry.getAttribute('position'), undefined);
  });

  it('handles collinear 3 points without NaN or throwing', () => {
    const collinearPiece: PatternPiece = {
      id: 'deg-collinear',
      name: 'Collinear',
      role: 'custom',
      canvasX: 0,
      canvasY: 0,
      points: [
        { id: 'a', x: 0, y: 0 },
        { id: 'b', x: 5, y: 0 },
        { id: 'c', x: 10, y: 0 },
      ],
      placement3D: { position: [0, 1, 0], rotationY: 0, wrapRadius: 0.2 },
      strokeColor: '#fff',
      visible3D: true,
    };

    const res = buildPatternPieceMeshData(collinearPiece, 3.0);
    const pos = res.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (pos) {
      assertFiniteArray(pos.array as Float32Array, 'collinear.position');
    }
    assertFiniteArray(res.restCoords2D, 'collinear.restCoords2D');
  });

  it('handles small piece (1cm x 1cm) smaller than resolutionCm', () => {
    const smallPiece: PatternPiece = {
      id: 'small-1cm',
      name: 'Small',
      role: 'custom',
      canvasX: 0,
      canvasY: 0,
      points: [
        { id: 'a', x: -0.5, y: -0.5 },
        { id: 'b', x: 0.5, y: -0.5 },
        { id: 'c', x: 0.5, y: 0.5 },
        { id: 'd', x: -0.5, y: 0.5 },
      ],
      placement3D: { position: [0, 1, 0], rotationY: 0, wrapRadius: 0 },
      strokeColor: '#fff',
      visible3D: true,
    };

    const res = buildPatternPieceMeshData(smallPiece, 3.0);
    const pos = res.geometry.getAttribute('position') as THREE.BufferAttribute;
    const idx = res.geometry.getIndex();
    assert.ok(pos && pos.count === 4);
    assert.ok(idx && idx.count === 6);
    assertFiniteArray(pos.array as Float32Array, 'small.position');
  });

  it('handles concave L-shaped polygon without NaN', () => {
    const lShape: PatternPiece = {
      id: 'concave-L',
      name: 'L-Shape',
      role: 'custom',
      canvasX: 0,
      canvasY: 0,
      points: [
        { id: 'p0', x: -10, y: -15 },
        { id: 'p1', x: 0, y: -15 },
        { id: 'p2', x: 0, y: 5 },
        { id: 'p3', x: 10, y: 5 },
        { id: 'p4', x: 10, y: 15 },
        { id: 'p5', x: -10, y: 15 },
      ],
      placement3D: { position: [0, 1, 0], rotationY: 0, wrapRadius: 0 },
      strokeColor: '#fff',
      visible3D: true,
    };

    const res = buildPatternPieceMeshData(lShape, 3.0);
    const pos = res.geometry.getAttribute('position') as THREE.BufferAttribute;
    const idx = res.geometry.getIndex();
    assert.ok(pos && pos.count > 6);
    assert.ok(idx && idx.count >= 12);
    assertFiniteArray(pos.array as Float32Array, 'concave.position');
  });
});
