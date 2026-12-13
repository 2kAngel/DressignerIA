import type { AvatarGender, MannequinMeasurements } from '../types/studio';

function circumferenceToSemiAxes(
  circumferenceCm: number,
  aspectRatio: number
): { rx: number; rz: number } {
  const targetCircumferenceM = circumferenceCm / 100;
  const a = aspectRatio;
  const b = 1;
  const h = Math.pow(a - b, 2) / Math.pow(a + b, 2);
  const unitPerimeter =
    Math.PI * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
  const scale = targetCircumferenceM / unitPerimeter;
  return {
    rx: a * scale,
    rz: b * scale,
  };
}

interface TorsoSlice {
  y: number;
  rx: number;
  rz: number;
  zOffset: number;
  frontFactor: number;
  backFactor: number;
}

interface Capsule {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  r: number;
}

export interface MannequinCollider {
  resolveParticleCollision: (
    pos: Float32Array,
    prevPos: Float32Array,
    idx3: number,
    clothMargin: number
  ) => void;
}

function pushOutCapsule(
  pos: Float32Array,
  idx3: number,
  cap: Capsule,
  margin: number
) {
  const px = pos[idx3];
  const py = pos[idx3 + 1];
  const pz = pos[idx3 + 2];

  const abx = cap.bx - cap.ax;
  const aby = cap.by - cap.ay;
  const abz = cap.bz - cap.az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  if (abLenSq < 1e-8) return;

  let t =
    ((px - cap.ax) * abx + (py - cap.ay) * aby + (pz - cap.az) * abz) /
    abLenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  const cx = cap.ax + abx * t;
  const cy = cap.ay + aby * t;
  const cz = cap.az + abz * t;

  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  const distSq = dx * dx + dy * dy + dz * dz;
  const minR = cap.r + margin;

  if (distSq < minR * minR) {
    const dist = Math.sqrt(distSq);
    if (dist > 1e-6) {
      const inv = minR / dist;
      pos[idx3] = cx + dx * inv;
      pos[idx3 + 1] = cy + dy * inv;
      pos[idx3 + 2] = cz + dz * inv;
    } else {
      pos[idx3 + 2] = cz + minR;
    }
  }
}

export function createMannequinCollider(
  measurements: MannequinMeasurements,
  gender: AvatarGender
): MannequinCollider {
  const isMale = gender === 'male';
  const hScale = measurements.heightCm / 172;
  const shoulderHalf = (measurements.shoulderWidthCm / 100) * 0.5;

  const chest = circumferenceToSemiAxes(measurements.chestCm, isMale ? 1.42 : 1.3);
  const waist = circumferenceToSemiAxes(measurements.waistCm, isMale ? 1.38 : 1.34);
  const hips = circumferenceToSemiAxes(measurements.hipsCm, isMale ? 1.36 : 1.32);

  const yPelvisEnd = 0.74 * hScale;
  const yPelvisBottom = 0.78 * hScale;
  const yHips = 0.91 * hScale;
  const yWaist = 1.07 * hScale;
  const yRibs = 1.18 * hScale;
  const yChest = 1.26 * hScale;
  const yArmpit = 1.33 * hScale;
  const yShoulder = 1.42 * hScale;
  const yNeckBase = 1.47 * hScale;
  const yNeckTop = 1.54 * hScale;

  const chestZOffset = isMale ? 0.01 : 0.028;
  const chestFrontFactor = isMale ? 1.06 : 1.26;
  const chestBackFactor = isMale ? 0.9 : 0.72;
  const waistFrontFactor = isMale ? 1.02 : 0.98;
  const waistBackFactor = isMale ? 0.9 : 0.88;
  const hipsFrontFactor = isMale ? 0.94 : 0.84;
  const hipsBackFactor = isMale ? 1.02 : 1.16;

  const neckRadiusRx = isMale ? 0.068 : 0.058;
  const neckRadiusRz = isMale ? 0.064 : 0.054;

  const slices: TorsoSlice[] = [
    { y: yPelvisEnd, rx: hips.rx * 0.36, rz: hips.rz * 0.42, zOffset: -0.002, frontFactor: hipsFrontFactor, backFactor: hipsBackFactor },
    { y: yPelvisBottom, rx: hips.rx * 0.78, rz: hips.rz * 0.74, zOffset: -0.004, frontFactor: hipsFrontFactor, backFactor: hipsBackFactor },
    { y: (yPelvisBottom + yHips) * 0.5, rx: hips.rx * 0.96, rz: hips.rz * 0.94, zOffset: -0.008, frontFactor: hipsFrontFactor, backFactor: hipsBackFactor },
    { y: yHips, rx: hips.rx, rz: hips.rz, zOffset: -0.01, frontFactor: hipsFrontFactor, backFactor: hipsBackFactor },
    { y: (yHips + yWaist) * 0.5, rx: (hips.rx + waist.rx) * 0.49, rz: (hips.rz + waist.rz) * 0.49, zOffset: -0.002, frontFactor: (hipsFrontFactor + waistFrontFactor) * 0.5, backFactor: (hipsBackFactor + waistBackFactor) * 0.5 },
    { y: yWaist, rx: waist.rx, rz: waist.rz, zOffset: 0.006, frontFactor: waistFrontFactor, backFactor: waistBackFactor },
    { y: yRibs, rx: (waist.rx + chest.rx) * 0.49, rz: (waist.rz + chest.rz) * 0.5, zOffset: chestZOffset * 0.65, frontFactor: (waistFrontFactor + chestFrontFactor) * 0.5, backFactor: (waistBackFactor + chestBackFactor) * 0.5 },
    { y: yChest, rx: chest.rx, rz: chest.rz, zOffset: chestZOffset, frontFactor: chestFrontFactor, backFactor: chestBackFactor },
    {
      y: yArmpit,
      rx: Math.max(chest.rx * 0.98, shoulderHalf * (isMale ? 0.88 : 0.82)),
      rz: chest.rz * (isMale ? 0.9 : 0.82),
      zOffset: 0.008,
      frontFactor: 1.02,
      backFactor: 0.78,
    },
    { y: yShoulder, rx: shoulderHalf * (isMale ? 0.96 : 0.9), rz: chest.rz * 0.64, zOffset: -0.004, frontFactor: 0.96, backFactor: 0.84 },
    { y: yNeckBase, rx: neckRadiusRx, rz: neckRadiusRz, zOffset: -0.004, frontFactor: 0.98, backFactor: 0.96 },
    { y: yNeckTop, rx: neckRadiusRx * 0.86, rz: neckRadiusRz * 0.86, zOffset: -0.002, frontFactor: 0.98, backFactor: 0.96 },
  ];

  // Head sphere collider (prevents necklines/halter collars from slipping over the head)
  const headRadius = isMale ? 0.095 : 0.088;
  const headCenterY = yNeckTop + 0.095 * hScale;

  // Arm capsules (match visual shoulder cap & deltoid radius to prevent shoulder clipping)
  const armLength = 0.58 * hScale;
  const armR = isMale ? 0.056 : 0.047;
  const armCapsules: Capsule[] = [-1, 1].map((side) => {
    const xSh = side * shoulderHalf * 0.94;
    const ySh = yShoulder - 0.025 * hScale;
    const xEnd = xSh + side * 0.085;
    const yEnd = ySh - armLength;
    return {
      ax: xSh,
      ay: ySh,
      az: -0.004,
      bx: xEnd,
      by: yEnd,
      bz: -0.004,
      r: armR,
    };
  });

  // Leg capsules (match visual thigh radius so skirt hems never clip into thighs)
  const legTopY = yPelvisBottom + 0.02 * hScale;
  const thighR = Math.min(hips.rx * 0.46, isMale ? 0.09 : 0.092);
  const legSpread = hips.rx * 0.47;
  const legCapsules: Capsule[] = [-1, 1].map((side) => ({
    ax: side * legSpread,
    ay: legTopY,
    az: -0.004,
    bx: side * legSpread * 0.92,
    by: 0.04,
    bz: -0.004,
    r: thighR * 0.98,
  }));

  const capsules = [...armCapsules, ...legCapsules];

  return {
    resolveParticleCollision(
      pos: Float32Array,
      prevPos: Float32Array,
      idx3: number,
      clothMargin: number
    ) {
      let collided = false;

      // Floor plane
      if (pos[idx3 + 1] < 0.018) {
        pos[idx3 + 1] = 0.018;
        collided = true;
      }

      const py = pos[idx3 + 1];

      // Torso elliptical loft collision
      if (py >= yPelvisEnd && py <= yNeckTop) {
        let sIdx = 0;
        for (let i = 0; i < slices.length - 1; i++) {
          if (py >= slices[i].y && py <= slices[i + 1].y) {
            sIdx = i;
            break;
          }
        }
        const s0 = slices[sIdx];
        const s1 = slices[sIdx + 1];
        const t = Math.max(0, Math.min(1, (py - s0.y) / Math.max(1e-5, s1.y - s0.y)));
        const rx = s0.rx + (s1.rx - s0.rx) * t + clothMargin;
        const rzBase = s0.rz + (s1.rz - s0.rz) * t;
        const zOff = s0.zOffset + (s1.zOffset - s0.zOffset) * t;

        const px = pos[idx3];
        const pzRel = pos[idx3 + 2] - zOff;
        const fFactor = s0.frontFactor + (s1.frontFactor - s0.frontFactor) * t;
        const bFactor = s0.backFactor + (s1.backFactor - s0.backFactor) * t;
        const zFactor = pzRel < 0 ? bFactor : fFactor;
        const rz = rzBase * zFactor + clothMargin;

        const normSq = (px * px) / (rx * rx) + (pzRel * pzRel) / (rz * rz);
        if (normSq < 1.0) {
          collided = true;
          const norm = Math.sqrt(normSq);
          const dySlice = Math.max(1e-5, s1.y - s0.y);
          const slopeX = (s1.rx - s0.rx) / dySlice;
          const slopeZ = ((s1.rz - s0.rz) * zFactor) / dySlice;
          if (norm > 1e-5) {
            const scale = 1.0 / norm;
            const outX = px * scale;
            const outZ = pzRel * scale;
            const penetration = (1.0 - norm) * Math.min(rx, rz);
            // If torso widens below py (negative slope), push slightly upward as well as outward
            const avgSlope = (slopeX + slopeZ) * 0.5;
            if (avgSlope < -0.02) {
              pos[idx3 + 1] += penetration * Math.min(0.65, -avgSlope);
            }
            pos[idx3] = outX;
            pos[idx3 + 2] = zOff + outZ;
          } else {
            pos[idx3 + 2] = zOff + rz;
          }
        }
      }

      // Head sphere collision
      {
        const hx = pos[idx3];
        const hy = pos[idx3 + 1] - headCenterY;
        const hz = pos[idx3 + 2] - 0.005;
        const minHeadR = headRadius + clothMargin;
        const dSq = hx * hx + hy * hy + hz * hz;
        if (dSq < minHeadR * minHeadR) {
          collided = true;
          const d = Math.sqrt(dSq);
          if (d > 1e-5) {
            const s = minHeadR / d;
            pos[idx3] = hx * s;
            pos[idx3 + 1] = headCenterY + hy * s;
            pos[idx3 + 2] = 0.005 + hz * s;
          }
        }
      }

      // Arms & legs capsules
      for (let c = 0; c < capsules.length; c++) {
        const beforeX = pos[idx3];
        const beforeY = pos[idx3 + 1];
        const beforeZ = pos[idx3 + 2];
        pushOutCapsule(pos, idx3, capsules[c], clothMargin);
        if (
          pos[idx3] !== beforeX ||
          pos[idx3 + 1] !== beforeY ||
          pos[idx3 + 2] !== beforeZ
        ) {
          collided = true;
        }
      }

      // Apply cloth-on-mannequin surface friction so garments rest naturally on shoulders/hips
      if (collided) {
        const friction = 0.55;
        prevPos[idx3] = pos[idx3] - (pos[idx3] - prevPos[idx3]) * (1 - friction);
        prevPos[idx3 + 1] = pos[idx3 + 1] - (pos[idx3 + 1] - prevPos[idx3 + 1]) * (1 - friction);
        prevPos[idx3 + 2] = pos[idx3 + 2] - (pos[idx3 + 2] - prevPos[idx3 + 2]) * (1 - friction);
      }
    },
  };
}
