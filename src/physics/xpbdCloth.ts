import * as THREE from 'three';
import type { PatternPiece, SeamLink } from '../types/pattern';
import type { FabricPreset } from '../types/studio';
import { buildPatternPieceMeshData } from '../three/triangulatePattern';
import type { MannequinCollider } from './mannequinCollider';

export interface SimPieceRuntime {
  pieceId: string;
  geometry: THREE.BufferGeometry;
  vertexOffset: number;
  vertexCount: number;
}

interface DistanceConstraint {
  a: number;
  b: number;
  restLen: number;
  compliance: number;
}

export class XPBDClothSimulation {
  readonly pos: Float32Array;
  readonly prevPos: Float32Array;
  readonly invMass: Float32Array;
  readonly vertexCount: number;
  readonly simPieces: SimPieceRuntime[];

  private stretchConstraints: DistanceConstraint[] = [];
  private bendConstraints: DistanceConstraint[] = [];
  private seamConstraints: DistanceConstraint[] = [];
  private sewingHoldVertices: { index: number; x: number; y: number; z: number }[] = [];
  private stepCounter = 0;

  constructor(
    pieces: PatternPiece[],
    seams: SeamLink[],
    resolutionCm: number,
    fabric: FabricPreset
  ) {
    const visiblePieces = pieces.filter((p) => p.visible3D);
    const pieceRuntimeMap = new Map<
      string,
      {
        offset: number;
        count: number;
        edgeVertexIndices: number[][];
        restCoords2D: Float32Array;
      }
    >();

    const allWorldPositions: number[] = [];
    const allInvMasses: number[] = [];
    const simPieces: SimPieceRuntime[] = [];

    const edgeSet = new Map<string, [number, number, number]>();
    const edgeToOpp = new Map<string, number[]>();

    // Mass per vertex from fabric weight (g/m^2)
    const vertexMass = Math.max(0.002, (fabric.weightGsm / 1000) * 0.0025);
    const invM = 1 / vertexMass;

    // Compliance from fabric stiffness & drape
    const stretchCompliance = Math.max(1e-7, (1 - fabric.stiffness) * 2.5e-5);
    const bendCompliance = Math.max(5e-5, fabric.drapeFactor * 0.015);

    const rotYQuat = new THREE.Quaternion();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const vTmp = new THREE.Vector3();

    for (const piece of visiblePieces) {
      const meshData = buildPatternPieceMeshData(piece, resolutionCm);
      const posAttr = meshData.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
      const indexAttr = meshData.geometry.getIndex();
      if (!posAttr || !indexAttr) continue;

      const offset = allWorldPositions.length / 3;
      const count = posAttr.count;

      rotYQuat.setFromAxisAngle(yAxis, piece.placement3D.rotationY);
      const [pxOff, pyOff, pzOff] = piece.placement3D.position;

      for (let i = 0; i < count; i++) {
        vTmp.set(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
        vTmp.applyQuaternion(rotYQuat);
        vTmp.x += pxOff;
        vTmp.y += pyOff;
        vTmp.z += pzOff;

        allWorldPositions.push(vTmp.x, vTmp.y, vTmp.z);
        allInvMasses.push(invM);

        // Update geometry attribute directly to world coordinates so mesh sits at origin (0,0,0)
        posAttr.setXYZ(i, vTmp.x, vTmp.y, vTmp.z);
      }
      posAttr.needsUpdate = true;
      meshData.geometry.computeVertexNormals();

      simPieces.push({
        pieceId: piece.id,
        geometry: meshData.geometry,
        vertexOffset: offset,
        vertexCount: count,
      });

      pieceRuntimeMap.set(piece.id, {
        offset,
        count,
        edgeVertexIndices: meshData.edgeVertexIndices,
        restCoords2D: meshData.restCoords2D,
      });

      // Hold back-of-neck halter collar during initial sewing frames so front straps wrap around neck
      if (piece.id === 'piece-halter-collar') {
        for (let i = 0; i < count; i++) {
          const gi = offset + i;
          this.sewingHoldVertices.push({
            index: gi,
            x: allWorldPositions[gi * 3],
            y: allWorldPositions[gi * 3 + 1],
            z: allWorldPositions[gi * 3 + 2],
          });
        }
      }

      // Extract stretch & opposite-vertex bending constraints from 2D rest coordinates
      const tris = indexAttr.array;
      const rest2D = meshData.restCoords2D;
      const dist2D = (ia: number, ib: number) =>
        Math.hypot(
          rest2D[ia * 2] - rest2D[ib * 2],
          rest2D[ia * 2 + 1] - rest2D[ib * 2 + 1]
        );

      for (let t = 0; t < tris.length; t += 3) {
        const a = tris[t];
        const b = tris[t + 1];
        const c = tris[t + 2];

        const pairs: [number, number, number][] = [
          [a, b, c],
          [b, c, a],
          [c, a, b],
        ];

        for (const [u, v, opp] of pairs) {
          const minIdx = Math.min(u, v);
          const maxIdx = Math.max(u, v);
          const key = `${piece.id}:${minIdx}-${maxIdx}`;
          if (!edgeSet.has(key)) {
            edgeSet.set(key, [offset + minIdx, offset + maxIdx, dist2D(u, v)]);
          }
          const oppList = edgeToOpp.get(key);
          if (oppList) {
            oppList.push(opp);
          } else {
            edgeToOpp.set(key, [opp]);
          }
        }
      }

      for (const [u, v, restLen] of edgeSet.values()) {
        if (restLen > 1e-5) {
          this.stretchConstraints.push({
            a: u,
            b: v,
            restLen,
            compliance: stretchCompliance,
          });
        }
      }
      edgeSet.clear();

      for (const opps of edgeToOpp.values()) {
        if (opps.length === 2) {
          const [o1, o2] = opps;
          const restLen = dist2D(o1, o2);
          if (restLen > 1e-5) {
            this.bendConstraints.push({
              a: offset + o1,
              b: offset + o2,
              restLen,
              compliance: bendCompliance,
            });
          }
        }
      }
      edgeToOpp.clear();
    }

    this.vertexCount = allWorldPositions.length / 3;
    this.pos = new Float32Array(allWorldPositions);
    this.prevPos = new Float32Array(allWorldPositions);
    this.invMass = new Float32Array(allInvMasses);
    this.simPieces = simPieces;

    // Build sewing seam constraints with automatic orientation matching
    for (const seam of seams) {
      const rtA = pieceRuntimeMap.get(seam.pieceAId);
      const rtB = pieceRuntimeMap.get(seam.pieceBId);
      if (!rtA || !rtB) continue;

      const vertsA = rtA.edgeVertexIndices[seam.edgeAIndex % rtA.edgeVertexIndices.length];
      const vertsB = rtB.edgeVertexIndices[seam.edgeBIndex % rtB.edgeVertexIndices.length];
      if (!vertsA || !vertsB || vertsA.length < 2 || vertsB.length < 2) continue;

      const worldDist = (va: number, vb: number) => {
        const ia = (rtA.offset + va) * 3;
        const ib = (rtB.offset + vb) * 3;
        return Math.hypot(
          this.pos[ia] - this.pos[ib],
          this.pos[ia + 1] - this.pos[ib + 1],
          this.pos[ia + 2] - this.pos[ib + 2]
        );
      };

      const dForward =
        worldDist(vertsA[0], vertsB[0]) +
        worldDist(vertsA[vertsA.length - 1], vertsB[vertsB.length - 1]);
      const dReverse =
        worldDist(vertsA[0], vertsB[vertsB.length - 1]) +
        worldDist(vertsA[vertsA.length - 1], vertsB[0]);

      const reverseB = dReverse < dForward;
      const sampleCount = Math.max(vertsA.length, vertsB.length);

      for (let s = 0; s < sampleCount; s++) {
        const t = sampleCount === 1 ? 0 : s / (sampleCount - 1);
        const idxA = Math.round(t * (vertsA.length - 1));
        const idxB = Math.round((reverseB ? 1 - t : t) * (vertsB.length - 1));

        const va = rtA.offset + vertsA[idxA];
        const vb = rtB.offset + vertsB[idxB];
        if (va !== vb) {
          this.seamConstraints.push({
            a: va,
            b: vb,
            restLen: 0.0,
            compliance: 0.0,
          });
        }
      }
    }
  }

  private solveDistanceConstraints(
    constraints: DistanceConstraint[],
    invDt2: number,
    complianceScale = 1.0
  ) {
    const pos = this.pos;
    const invMass = this.invMass;

    for (let i = 0; i < constraints.length; i++) {
      const c = constraints[i];
      const wA = invMass[c.a];
      const wB = invMass[c.b];
      const wSum = wA + wB;
      if (wSum <= 0) continue;

      const ia = c.a * 3;
      const ib = c.b * 3;

      const dx = pos[ia] - pos[ib];
      const dy = pos[ia + 1] - pos[ib + 1];
      const dz = pos[ia + 2] - pos[ib + 2];
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len < 1e-6) continue;

      const diff = len - c.restLen;
      const alpha = c.compliance * complianceScale * invDt2;
      const lambda = -diff / (wSum + alpha);
      const corr = lambda / len;

      pos[ia] += dx * corr * wA;
      pos[ia + 1] += dy * corr * wA;
      pos[ia + 2] += dz * corr * wA;

      pos[ib] -= dx * corr * wB;
      pos[ib + 1] -= dy * corr * wB;
      pos[ib + 2] -= dz * corr * wB;
    }
  }

  step(dt: number, collider: MannequinCollider | null) {
    if (this.vertexCount === 0) return;
    this.stepCounter++;

    const substeps = 8;
    const subDt = dt / substeps;
    const invDt2 = 1 / (subDt * subDt);
    // Low gravity during initial sewing phase (first 40 frames) so seams close on shoulders first
    const gravityScale = this.stepCounter < 40 ? 0.08 : 1.0;
    const gravity = -9.81 * gravityScale;
    const damping = 0.982;
    const clothMargin = 0.011;

    // Gradually tighten seams over the first 35 frames, then lock flush (0 compliance)
    const seamRamp = this.stepCounter < 35 ? Math.max(0.25, 12 - this.stepCounter * 0.35) : 0.0;

    for (let s = 0; s < substeps; s++) {
      // 1. Predict positions with velocity & gravity
      for (let i = 0; i < this.vertexCount; i++) {
        if (this.invMass[i] === 0) continue;
        const i3 = i * 3;
        const vx = (this.pos[i3] - this.prevPos[i3]) * damping;
        const vy = (this.pos[i3 + 1] - this.prevPos[i3 + 1]) * damping;
        const vz = (this.pos[i3 + 2] - this.prevPos[i3 + 2]) * damping;

        this.prevPos[i3] = this.pos[i3];
        this.prevPos[i3 + 1] = this.pos[i3 + 1];
        this.prevPos[i3 + 2] = this.pos[i3 + 2];

        this.pos[i3] += vx;
        this.pos[i3 + 1] += vy + gravity * subDt * subDt;
        this.pos[i3 + 2] += vz;
      }

      // 2. Solve stretch, bend, and seam constraints (extra seam pass keeps edges flush)
      this.solveDistanceConstraints(this.stretchConstraints, invDt2, 1.0);
      this.solveDistanceConstraints(this.bendConstraints, invDt2, 1.0);
      this.solveDistanceConstraints(this.seamConstraints, invDt2, seamRamp);
      if (this.stepCounter >= 35) {
        this.solveDistanceConstraints(this.seamConstraints, invDt2, 0.0);
      }

      // 2b. Hold back-of-neck clasp during initial 45 sewing frames so straps wrap around neck
      if (this.stepCounter < 45 && this.sewingHoldVertices.length > 0) {
        for (let h = 0; h < this.sewingHoldVertices.length; h++) {
          const hv = this.sewingHoldVertices[h];
          const i3 = hv.index * 3;
          this.pos[i3] = hv.x;
          this.pos[i3 + 1] = hv.y;
          this.pos[i3 + 2] = hv.z;
          this.prevPos[i3] = hv.x;
          this.prevPos[i3 + 1] = hv.y;
          this.prevPos[i3 + 2] = hv.z;
        }
      }

      // 3. Resolve body collision with surface friction
      if (collider) {
        for (let i = 0; i < this.vertexCount; i++) {
          collider.resolveParticleCollision(this.pos, this.prevPos, i * 3, clothMargin);
        }
      }

      // 4. Post-collision seam weld so closed seams never split apart
      if (this.stepCounter >= 35) {
        this.solveDistanceConstraints(this.seamConstraints, invDt2, 0.0);
      }
    }

    // Sync Three.js BufferGeometries
    for (const sp of this.simPieces) {
      const attr = sp.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const start = sp.vertexOffset * 3;
      arr.set(this.pos.subarray(start, start + sp.vertexCount * 3));
      attr.needsUpdate = true;
      sp.geometry.computeVertexNormals();
    }
  }
}
