import * as THREE from 'three';
import type { AvatarGender, MannequinMeasurements } from '../types/studio';

/**
 * Computes ellipse semi-axes (rx, rz) in meters from a target circumference (in cm)
 * and a width-to-depth aspect ratio (rx / rz).
 * Uses Ramanujan's ellipse perimeter approximation.
 */
function circumferenceToSemiAxes(circumferenceCm: number, aspectRatio: number): { rx: number; rz: number } {
  const targetCircumferenceM = circumferenceCm / 100;
  // For unit rz = 1, rx = aspectRatio:
  const a = aspectRatio;
  const b = 1;
  const h = Math.pow(a - b, 2) / Math.pow(a + b, 2);
  const unitPerimeter = Math.PI * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
  const scale = targetCircumferenceM / unitPerimeter;
  return {
    rx: a * scale,
    rz: b * scale,
  };
}

interface LoftSlice {
  y: number;
  rx: number;
  rz: number;
  zOffset?: number;
  frontFactor?: number;
  backFactor?: number;
}

function buildLoftedGeometry(slices: LoftSlice[], radialSegments = 48): THREE.BufferGeometry {
  const ringCount = slices.length;
  const stride = radialSegments + 1;
  const positions = new Float32Array(ringCount * stride * 3);
  const uvs = new Float32Array(ringCount * stride * 2);
  const indices: number[] = [];

  for (let i = 0; i < ringCount; i++) {
    const slice = slices[i];
    const v = i / (ringCount - 1);
    const zOff = slice.zOffset ?? 0;
    const fFactor = slice.frontFactor ?? 1.04;
    const bFactor = slice.backFactor ?? 0.92;

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      // Anatomical front/back asymmetry (bust projects forward, spine stays flat; glutes project back)
      const zScale = sin < 0 ? bFactor : fFactor;
      const x = slice.rx * cos;
      const z = slice.rz * sin * zScale + zOff;

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = slice.y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);

      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

interface LimbSlice {
  t: number; // 0 = top, 1 = bottom
  rx: number;
  rz: number;
  xOffset?: number;
  zOffset?: number;
}

/**
 * Builds a smooth sculpted limb (leg or arm) along local Y from yStart down to yEnd.
 */
function buildSculptedLimbGeometry(
  yStart: number,
  yEnd: number,
  slices: LimbSlice[],
  radialSegments = 24
): THREE.BufferGeometry {
  const ringCount = slices.length;
  const stride = radialSegments + 1;
  const positions = new Float32Array(ringCount * stride * 3);
  const uvs = new Float32Array(ringCount * stride * 2);
  const indices: number[] = [];

  for (let i = 0; i < ringCount; i++) {
    const s = slices[i];
    const y = yStart + (yEnd - yStart) * s.t;
    const xOff = s.xOffset ?? 0;
    const zOff = s.zOffset ?? 0;

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const x = s.rx * Math.cos(theta) + xOff;
      const z = s.rz * Math.sin(theta) + zOff;

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = s.t;
    }
  }

  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);

      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createMeasurementRing(
  rx: number,
  rz: number,
  y: number,
  zOffset: number,
  frontFactor: number,
  backFactor: number,
  color: number
): THREE.LineLoop {
  const points: THREE.Vector3[] = [];
  const segments = 64;
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const sin = Math.sin(theta);
    const zScale = sin < 0 ? backFactor : frontFactor;
    points.push(
      new THREE.Vector3(
        rx * 1.015 * Math.cos(theta),
        y,
        rz * 1.015 * sin * zScale + zOffset
      )
    );
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.85,
  });
  return new THREE.LineLoop(geometry, material);
}

export interface ParametricMannequinOptions {
  gender: AvatarGender;
  measurements: MannequinMeasurements;
  color: string;
  wireframe: boolean;
  showMeasurementRings: boolean;
}

/**
 * Creates a parametric 3D fashion mannequin in meters (1 unit = 1m),
 * standing on y = 0.
 */
export function createParametricMannequin({
  gender,
  measurements,
  color,
  wireframe,
  showMeasurementRings,
}: ParametricMannequinOptions): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ParametricMannequin';

  const isMale = gender === 'male';
  const hScale = measurements.heightCm / 172;
  const shoulderHalf = (measurements.shoulderWidthCm / 100) * 0.5;

  const chest = circumferenceToSemiAxes(measurements.chestCm, isMale ? 1.42 : 1.3);
  const waist = circumferenceToSemiAxes(measurements.waistCm, isMale ? 1.38 : 1.34);
  const hips = circumferenceToSemiAxes(measurements.hipsCm, isMale ? 1.36 : 1.32);

  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: 0.62,
    metalness: 0.04,
    wireframe,
  });

  // Key vertical landmarks (in meters, scaled by height)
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

  // Torso loft from pelvis taper to top of neck (anatomical spine alignment + forward bust + glute curve)
  const torsoSlices: LoftSlice[] = [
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

  const torsoGeo = buildLoftedGeometry(torsoSlices, 52);
  const torsoMesh = new THREE.Mesh(torsoGeo, material);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoMesh.name = 'MannequinTorso';
  group.add(torsoMesh);

  // Sculpted Head & Jawline
  const headCenterY = yNeckTop + 0.095 * hScale;
  const headGeo = new THREE.SphereGeometry(isMale ? 0.098 : 0.091, 32, 24);
  headGeo.scale(isMale ? 0.86 : 0.81, 1.18, 0.94);
  const headMesh = new THREE.Mesh(headGeo, material);
  headMesh.position.set(0, headCenterY, 0.006);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  group.add(headMesh);

  // Subtle chin/jaw contour
  const jawGeo = new THREE.SphereGeometry(isMale ? 0.062 : 0.055, 20, 16);
  jawGeo.scale(0.82, 1.05, 0.92);
  const jawMesh = new THREE.Mesh(jawGeo, material);
  jawMesh.position.set(0, headCenterY - 0.048 * hScale, 0.022);
  jawMesh.castShadow = true;
  group.add(jawMesh);

  // Sculpted Arms (deltoid -> bicep -> elbow -> forearm -> wrist -> hand)
  const armLength = 0.58 * hScale;
  const armTopR = isMale ? 0.052 : 0.043;
  const armGeo = buildSculptedLimbGeometry(
    0,
    -armLength,
    [
      { t: 0.0, rx: armTopR * 1.02, rz: armTopR * 1.02 },
      { t: 0.14, rx: armTopR * 0.96, rz: armTopR * 0.98 },
      { t: 0.42, rx: armTopR * 0.84, rz: armTopR * 0.84 }, // elbow
      { t: 0.62, rx: armTopR * 0.88, rz: armTopR * 0.82 }, // upper forearm
      { t: 0.85, rx: armTopR * 0.58, rz: armTopR * 0.52 }, // wrist
      { t: 0.94, rx: armTopR * 0.72, rz: armTopR * 0.36, zOffset: 0.004 }, // palm
      { t: 1.0, rx: armTopR * 0.48, rz: armTopR * 0.24, zOffset: 0.006 }, // fingertips
    ],
    20
  );
  const shoulderCapGeo = new THREE.SphereGeometry(armTopR * 1.05, 20, 16);

  [-1, 1].forEach((side) => {
    const xShoulder = side * shoulderHalf * 0.94;
    const ySh = yShoulder - 0.025 * hScale;
    const cap = new THREE.Mesh(shoulderCapGeo, material);
    cap.position.set(xShoulder, ySh, -0.004);
    cap.castShadow = true;
    group.add(cap);

    const arm = new THREE.Mesh(armGeo, material);
    arm.position.set(xShoulder, ySh, -0.004);
    arm.rotation.z = side * 0.14;
    arm.castShadow = true;
    arm.receiveShadow = true;
    group.add(arm);
  });

  // Sculpted Legs (hip joint -> thigh -> knee -> calf -> ankle -> foot)
  const legTopY = yPelvisBottom + 0.02 * hScale;
  const thighRadius = Math.min(hips.rx * 0.42, isMale ? 0.086 : 0.088);
  const legSpread = hips.rx * 0.42;
  const legGeo = buildSculptedLimbGeometry(
    legTopY,
    0.015,
    [
      { t: 0.0, rx: thighRadius * 1.0, rz: thighRadius * 1.04 },
      { t: 0.22, rx: thighRadius * 0.9, rz: thighRadius * 0.94 }, // mid-thigh
      { t: 0.46, rx: thighRadius * 0.62, rz: thighRadius * 0.64, zOffset: 0.004 }, // knee
      { t: 0.65, rx: thighRadius * 0.68, rz: thighRadius * 0.72, zOffset: -0.008 }, // calf muscle
      { t: 0.92, rx: thighRadius * 0.4, rz: thighRadius * 0.42, zOffset: -0.002 }, // ankle
      { t: 0.97, rx: thighRadius * 0.44, rz: thighRadius * 0.75, zOffset: 0.028 }, // instep
      { t: 1.0, rx: thighRadius * 0.46, rz: thighRadius * 0.86, zOffset: 0.042 }, // foot sole
    ],
    24
  );
  const hipJointGeo = new THREE.SphereGeometry(thighRadius * 1.02, 24, 18);

  [-1, 1].forEach((side) => {
    const hipJoint = new THREE.Mesh(hipJointGeo, material);
    hipJoint.position.set(side * legSpread, legTopY, -0.004);
    hipJoint.castShadow = true;
    hipJoint.receiveShadow = true;
    group.add(hipJoint);

    const leg = new THREE.Mesh(legGeo, material);
    leg.position.set(side * legSpread, 0, -0.004);
    leg.castShadow = true;
    leg.receiveShadow = true;
    group.add(leg);
  });

  // Atelier base plate
  const baseGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.014, 48);
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.4,
    metalness: 0.65,
  });
  const basePlate = new THREE.Mesh(baseGeo, baseMat);
  basePlate.position.set(0, 0.007, 0);
  basePlate.receiveShadow = true;
  group.add(basePlate);

  // Measurement guide rings
  if (showMeasurementRings) {
    group.add(createMeasurementRing(chest.rx, chest.rz, yChest, chestZOffset, chestFrontFactor, chestBackFactor, 0x38bdf8));
    group.add(createMeasurementRing(waist.rx, waist.rz, yWaist, 0.006, waistFrontFactor, waistBackFactor, 0xf59e0b));
    group.add(createMeasurementRing(hips.rx, hips.rz, yHips, -0.01, hipsFrontFactor, hipsBackFactor, 0xa855f7));
  }

  return group;
}
