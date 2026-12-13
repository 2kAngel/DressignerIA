import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateGarmentPreset } from '../src/patterns/garmentPresets';
import { SIZE_PRESETS_BY_GENDER } from '../src/store/useStudioStore';
import type { GarmentPresetId } from '../src/types/pattern';
import type { AvatarGender } from '../src/types/studio';

const PRESETS: GarmentPresetId[] = ['tshirt', 'vest', 'dress', 'skirt', 'halter-strass'];
const GENDERS: AvatarGender[] = ['female', 'male'];
const SIZES = ['XS', 'S', 'M', 'L', 'XL'] as const;

describe('generateGarmentPreset', () => {
  for (const presetId of PRESETS) {
    for (const gender of GENDERS) {
      for (const size of SIZES) {
        it(`produces valid geometry & seams for ${presetId} / ${gender} / ${size}`, () => {
          const measurements = SIZE_PRESETS_BY_GENDER[gender][size];
          const data = generateGarmentPreset(presetId, measurements, gender);

          assert.ok(data.pieces.length >= 2, `Expected >= 2 pieces, got ${data.pieces.length}`);

          const pieceMap = new Map(data.pieces.map((p) => [p.id, p]));
          assert.equal(pieceMap.size, data.pieces.length, 'Piece IDs must be unique');

          for (const piece of data.pieces) {
            assert.ok(
              piece.points.length >= 3,
              `Piece ${piece.id} has < 3 points (${piece.points.length})`
            );
            assert.ok(Number.isFinite(piece.canvasX), `Piece ${piece.id} canvasX not finite`);
            assert.ok(Number.isFinite(piece.canvasY), `Piece ${piece.id} canvasY not finite`);

            for (const pt of piece.points) {
              assert.ok(Number.isFinite(pt.x), `Point ${pt.id} x not finite`);
              assert.ok(Number.isFinite(pt.y), `Point ${pt.id} y not finite`);
              if (pt.curveOffset) {
                assert.ok(Number.isFinite(pt.curveOffset.dx), `Point ${pt.id} dx not finite`);
                assert.ok(Number.isFinite(pt.curveOffset.dy), `Point ${pt.id} dy not finite`);
              }
            }

            const [px, py, pz] = piece.placement3D.position;
            assert.ok(
              Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz),
              `Piece ${piece.id} placement3D.position has non-finite value`
            );
            assert.ok(Number.isFinite(piece.placement3D.rotationY));
            assert.ok(Number.isFinite(piece.placement3D.wrapRadius));
          }

          for (const seam of data.seams) {
            const pA = pieceMap.get(seam.pieceAId);
            const pB = pieceMap.get(seam.pieceBId);
            assert.ok(
              pA,
              `Seam ${seam.id} (${seam.label}) references missing pieceAId "${seam.pieceAId}"`
            );
            assert.ok(
              pB,
              `Seam ${seam.id} (${seam.label}) references missing pieceBId "${seam.pieceBId}"`
            );
            assert.ok(
              seam.edgeAIndex >= 0 && seam.edgeAIndex < pA.points.length,
              `Seam ${seam.id} edgeAIndex ${seam.edgeAIndex} out of bounds [0, ${pA.points.length - 1}]`
            );
            assert.ok(
              seam.edgeBIndex >= 0 && seam.edgeBIndex < pB.points.length,
              `Seam ${seam.id} edgeBIndex ${seam.edgeBIndex} out of bounds [0, ${pB.points.length - 1}]`
            );
          }
        });
      }
    }
  }
});
