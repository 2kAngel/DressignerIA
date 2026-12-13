import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { XPBDClothSimulation } from '../src/physics/xpbdCloth';
import { createMannequinCollider } from '../src/physics/mannequinCollider';
import { generateGarmentPreset } from '../src/patterns/garmentPresets';
import {
  INITIAL_FABRIC_PRESETS,
  SIZE_PRESETS_BY_GENDER,
} from '../src/store/useStudioStore';
import type { GarmentPresetId } from '../src/types/pattern';

const PRESETS: GarmentPresetId[] = ['tshirt', 'vest', 'dress', 'skirt', 'halter-strass'];

function avgSeamDistance(sim: XPBDClothSimulation): number {
  const constraints = (sim as unknown as { seamConstraints: Array<{ a: number; b: number }> })
    .seamConstraints;
  if (!constraints || constraints.length === 0) return 0;
  let sum = 0;
  for (const c of constraints) {
    const ia = c.a * 3;
    const ib = c.b * 3;
    sum += Math.hypot(
      sim.pos[ia] - sim.pos[ib],
      sim.pos[ia + 1] - sim.pos[ib + 1],
      sim.pos[ia + 2] - sim.pos[ib + 2]
    );
  }
  return sum / constraints.length;
}

describe('XPBDClothSimulation + createMannequinCollider', () => {
  const measurements = SIZE_PRESETS_BY_GENDER.female.M;
  const collider = createMannequinCollider(measurements, 'female');

  for (const presetId of PRESETS) {
    for (const fabric of INITIAL_FABRIC_PRESETS) {
      it(`simulates 100 steps stably for ${presetId} + ${fabric.id}`, () => {
        const { pieces, seams } = generateGarmentPreset(presetId, measurements, 'female');
        const sim = new XPBDClothSimulation(pieces, seams, 4.0, fabric);

        assert.ok(sim.vertexCount > 0, 'Simulation must have vertices');
        const initialSeamDist = avgSeamDistance(sim);
        assert.ok(initialSeamDist > 0, 'Expected non-zero initial seam distance');

        for (let step = 0; step < 100; step++) {
          sim.step(1 / 60, collider);
        }

        for (let i = 0; i < sim.vertexCount; i++) {
          const x = sim.pos[i * 3];
          const y = sim.pos[i * 3 + 1];
          const z = sim.pos[i * 3 + 2];

          assert.ok(
            Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z),
            `Non-finite particle at index ${i}: (${x}, ${y}, ${z})`
          );
          assert.ok(y >= 0.015, `Particle ${i} fell below floor: y=${y}`);
          assert.ok(
            Math.abs(x) < 5 && Math.abs(y) < 5 && Math.abs(z) < 5,
            `Particle ${i} exploded out of bounds: (${x}, ${y}, ${z})`
          );
        }

        const finalSeamDist = avgSeamDistance(sim);
        assert.ok(
          finalSeamDist < initialSeamDist,
          `Seam distance did not converge: initial=${initialSeamDist.toFixed(4)}, final=${finalSeamDist.toFixed(4)}`
        );

        for (const sp of sim.simPieces) {
          sp.geometry.dispose();
        }
      });
    }
  }

  it('handles empty pieces list safely', () => {
    const sim = new XPBDClothSimulation([], [], 3.0, INITIAL_FABRIC_PRESETS[0]);
    assert.equal(sim.vertexCount, 0);
    sim.step(1 / 60, collider);
    sim.step(1 / 60, null);
  });
});
