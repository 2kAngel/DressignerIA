import Delaunator from 'delaunator';
import * as THREE from 'three';
import type { PatternPiece, PatternPoint, SeamLink } from '../types/pattern';

interface Vec2 {
  x: number;
  y: number;
}

/**
 * Computes the quadratic Bezier control point for edge i -> (i+1)%n.
 */
export function getEdgeControlPoint(a: PatternPoint, b: PatternPoint): Vec2 | null {
  if (!a.curveOffset) return null;
  const mx = (a.x + b.x) * 0.5;
  const my = (a.y + b.y) * 0.5;
  return {
    x: mx + a.curveOffset.dx,
    y: my + a.curveOffset.dy,
  };
}

export interface PatternMeshData {
  geometry: THREE.BufferGeometry;
  /** Flat 2D rest coordinates in meters [x0, y0, x1, y1, ...] */
  restCoords2D: Float32Array;
  /** Ordered boundary vertex indices for each polygon edge i -> (i+1)%n */
  edgeVertexIndices: number[][];
}

/**
 * Samples the closed pattern boundary into evenly spaced 2D points (in cm),
 * also returning the vertex indices belonging to each edge.
 */
export function samplePatternBoundaryWithEdges(
  points: PatternPoint[],
  maxSegLenCm = 3.0
): { boundary: Vec2[]; edgeVertexIndices: number[][] } {
  const boundary: Vec2[] = [];
  const edgeVertexIndices: number[][] = [];
  const n = points.length;
  if (n < 3) return { boundary, edgeVertexIndices };

  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const ctrl = getEdgeControlPoint(a, b);

    const approxLen = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(approxLen / maxSegLenCm));
    const edgeVerts: number[] = [];

    for (let s = 0; s < steps; s++) {
      const idx = boundary.length;
      edgeVerts.push(idx);
      const t = s / steps;
      if (ctrl) {
        const omt = 1 - t;
        boundary.push({
          x: omt * omt * a.x + 2 * omt * t * ctrl.x + t * t * b.x,
          y: omt * omt * a.y + 2 * omt * t * ctrl.y + t * t * b.y,
        });
      } else {
        boundary.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
        });
      }
    }
    edgeVertexIndices.push(edgeVerts);
  }

  // Close each edge with the first vertex of the next edge
  for (let i = 0; i < n; i++) {
    const nextEdge = edgeVertexIndices[(i + 1) % n];
    if (nextEdge && nextEdge.length > 0) {
      edgeVertexIndices[i].push(nextEdge[0]);
    }
  }

  return { boundary, edgeVertexIndices };
}

/**
 * Samples the closed pattern boundary into evenly spaced 2D points (in cm).
 */
export function samplePatternBoundary(points: PatternPoint[], maxSegLenCm = 3.0): Vec2[] {
  return samplePatternBoundaryWithEdges(points, maxSegLenCm).boundary;
}

function pointInPolygon(x: number, y: number, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function minDistToPolygon(x: number, y: number, poly: Vec2[]): number {
  let minD2 = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const dx = x - poly[i].x;
    const dy = y - poly[i].y;
    const d2 = dx * dx + dy * dy;
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

/**
 * Triangulates a 2D PatternPiece (in cm) into a 3D Three.js BufferGeometry (in meters)
 * with optional cylindrical wrap around its local Y axis, returning rest 2D coordinates
 * and boundary edge vertex indices for XPBD cloth simulation.
 */
export function buildPatternPieceMeshData(
  piece: PatternPiece,
  resolutionCm = 3.0
): PatternMeshData {
  const { boundary, edgeVertexIndices } = samplePatternBoundaryWithEdges(
    piece.points,
    resolutionCm
  );
  if (boundary.length < 3) {
    return {
      geometry: new THREE.BufferGeometry(),
      restCoords2D: new Float32Array(0),
      edgeVertexIndices: [],
    };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const p of boundary) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const allPts: Vec2[] = [...boundary];
  const minClearance = resolutionCm * 0.48;

  for (let gx = minX + resolutionCm; gx < maxX - resolutionCm * 0.5; gx += resolutionCm) {
    for (let gy = minY + resolutionCm; gy < maxY - resolutionCm * 0.5; gy += resolutionCm) {
      if (pointInPolygon(gx, gy, boundary) && minDistToPolygon(gx, gy, boundary) >= minClearance) {
        allPts.push({ x: gx, y: gy });
      }
    }
  }

  const delaunay = Delaunator.from(
    allPts,
    (p) => p.x,
    (p) => p.y
  );

  const validIndices: number[] = [];
  const tris = delaunay.triangles;
  for (let i = 0; i < tris.length; i += 3) {
    const ia = tris[i];
    const ib = tris[i + 1];
    const ic = tris[i + 2];

    const cx = (allPts[ia].x + allPts[ib].x + allPts[ic].x) / 3;
    const cy = (allPts[ia].y + allPts[ib].y + allPts[ic].y) / 3;
    if (pointInPolygon(cx, cy, boundary)) {
      validIndices.push(ia, ib, ic);
    }
  }

  const positions = new Float32Array(allPts.length * 3);
  const restCoords2D = new Float32Array(allPts.length * 2);
  const uvs = new Float32Array(allPts.length * 2);
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const wrapR = piece.placement3D.wrapRadius;

  for (let i = 0; i < allPts.length; i++) {
    const pt = allPts[i];
    const mx = pt.x / 100;
    const my = -pt.y / 100; // Flip SVG Y to Three.js +Y

    restCoords2D[i * 2] = mx;
    restCoords2D[i * 2 + 1] = my;

    let px = mx;
    let pz = 0;
    if (wrapR > 0.01) {
      const theta = mx / wrapR;
      px = wrapR * Math.sin(theta);
      pz = wrapR * (Math.cos(theta) - 1);
    }

    positions[i * 3] = px;
    positions[i * 3 + 1] = my;
    positions[i * 3 + 2] = pz;

    uvs[i * 2] = (pt.x - minX) / spanX;
    uvs[i * 2 + 1] = 1 - (pt.y - minY) / spanY;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(validIndices);
  geometry.computeVertexNormals();
  return {
    geometry,
    restCoords2D,
    edgeVertexIndices,
  };
}

export function buildPatternPieceGeometry(
  piece: PatternPiece,
  resolutionCm = 3.0
): THREE.BufferGeometry {
  return buildPatternPieceMeshData(piece, resolutionCm).geometry;
}

function localPointToWorld3D(piece: PatternPiece, xCm: number, yCm: number): THREE.Vector3 {
  const mx = xCm / 100;
  const my = -yCm / 100;
  const wrapR = piece.placement3D.wrapRadius;

  let lx = mx;
  let lz = 0;
  if (wrapR > 0.01) {
    const theta = mx / wrapR;
    lx = wrapR * Math.sin(theta);
    lz = wrapR * (Math.cos(theta) - 1);
  }

  const vec = new THREE.Vector3(lx, my, lz);
  vec.applyAxisAngle(new THREE.Vector3(0, 1, 0), piece.placement3D.rotationY);
  vec.add(new THREE.Vector3(...piece.placement3D.position));
  return vec;
}

/**
 * Builds 3D sewing guide lines connecting seam edge midpoints between pattern pieces.
 */
export function build3DSeamLines(pieces: PatternPiece[], seams: SeamLink[]): THREE.LineSegments {
  const positions: number[] = [];
  const pieceMap = new Map(pieces.map((p) => [p.id, p]));

  for (const seam of seams) {
    const pA = pieceMap.get(seam.pieceAId);
    const pB = pieceMap.get(seam.pieceBId);
    if (!pA || !pB || !pA.visible3D || !pB.visible3D) continue;
    if (pA.points.length < 2 || pB.points.length < 2) continue;

    const a1 = pA.points[seam.edgeAIndex % pA.points.length];
    const a2 = pA.points[(seam.edgeAIndex + 1) % pA.points.length];
    const b1 = pB.points[seam.edgeBIndex % pB.points.length];
    const b2 = pB.points[(seam.edgeBIndex + 1) % pB.points.length];

    const midA = localPointToWorld3D(pA, (a1.x + a2.x) * 0.5, (a1.y + a2.y) * 0.5);
    const midB = localPointToWorld3D(pB, (b1.x + b2.x) * 0.5, (b1.y + b2.y) * 0.5);

    positions.push(midA.x, midA.y, midA.z, midB.x, midB.y, midB.z);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.75,
  });
  return new THREE.LineSegments(geo, mat);
}
