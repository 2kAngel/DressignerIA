export interface PatternPoint {
  id: string;
  /** Local X in centimeters */
  x: number;
  /** Local Y in centimeters (upward is negative in 2D SVG, positive in 3D) */
  y: number;
  /** Optional quadratic Bezier control point offset from midpoint of edge (this -> next) */
  curveOffset?: { dx: number; dy: number };
}

export type PatternPieceRole =
  | 'front'
  | 'back'
  | 'sleeve-left'
  | 'sleeve-right'
  | 'skirt-front'
  | 'skirt-back'
  | 'custom';

export interface PatternPlacement3D {
  /** World position in meters [x, y, z] */
  position: [number, number, number];
  /** Rotation around Y axis in radians */
  rotationY: number;
  /** Optional subtle cylindrical wrap radius in meters (0 = flat) */
  wrapRadius: number;
}

export interface PatternPiece {
  id: string;
  name: string;
  role: PatternPieceRole;
  /** Position on the 2D drafting board in centimeters */
  canvasX: number;
  canvasY: number;
  points: PatternPoint[];
  placement3D: PatternPlacement3D;
  strokeColor: string;
  visible3D: boolean;
}

export interface SeamLink {
  id: string;
  pieceAId: string;
  edgeAIndex: number;
  pieceBId: string;
  edgeBIndex: number;
  label: string;
}

export type PatternToolMode = 'select' | 'add-point' | 'seam' | 'pan';

export type GarmentPresetId = 'tshirt' | 'vest' | 'dress' | 'skirt' | 'halter-strass';
