import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type { PatternPiece } from '../types/pattern';
import { getEdgeControlPoint } from '../three/triangulatePattern';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Exports all 2D pattern pieces into a real-scale SVG (1 unit = 1 cm, viewBox in cm).
 */
export function exportPatternsAsSvg(pieces: PatternPiece[], presetName: string) {
  const validPieces = pieces.filter((p) => p.points.length >= 3);
  if (validPieces.length === 0) return;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const p of validPieces) {
    for (const pt of p.points) {
      const wx = p.canvasX + pt.x;
      const wy = p.canvasY + pt.y;
      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wy < minY) minY = wy;
      if (wy > maxY) maxY = wy;
    }
  }

  const pad = 10;
  const vbX = minX - pad;
  const vbY = minY - pad;
  const vbW = maxX - minX + pad * 2;
  const vbH = maxY - minY + pad * 2;

  const piecePaths = validPieces
    .map((piece) => {
      const pts = piece.points;
      const dParts: string[] = [`M ${(piece.canvasX + pts[0].x).toFixed(2)} ${(piece.canvasY + pts[0].y).toFixed(2)}`];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const ctrl = getEdgeControlPoint(a, b);
        if (ctrl) {
          dParts.push(
            `Q ${(piece.canvasX + ctrl.x).toFixed(2)} ${(piece.canvasY + ctrl.y).toFixed(2)} ${(piece.canvasX + b.x).toFixed(2)} ${(piece.canvasY + b.y).toFixed(2)}`
          );
        } else {
          dParts.push(`L ${(piece.canvasX + b.x).toFixed(2)} ${(piece.canvasY + b.y).toFixed(2)}`);
        }
      }
      dParts.push('Z');
      return `  <g id="${escapeXml(piece.id)}">
    <path d="${dParts.join(' ')}" fill="none" stroke="${escapeXml(piece.strokeColor)}" stroke-width="0.35" />
    <text x="${piece.canvasX.toFixed(2)}" y="${piece.canvasY.toFixed(2)}" font-family="sans-serif" font-size="3.2" fill="#1e293b" text-anchor="middle">${escapeXml(piece.name)}</text>
  </g>`;
    })
    .join('\n');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${vbW.toFixed(1)}cm" height="${vbH.toFixed(1)}cm" viewBox="${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}">
  <!-- DressignerIA Real-Scale Pattern Export (1 unit = 1 cm) -->
${piecePaths}
</svg>`;

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `dressigner-${presetName}-patrones.svg`);
}

/**
 * Exports a Three.js Object3D (e.g., the garmentContainer) as a binary .glb file.
 */
export function exportObjectAsGlb(object: THREE.Object3D, filename: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      object,
      (result) => {
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'model/gltf+json' });
          triggerDownload(blob, filename.replace(/\.glb$/, '.gltf'));
          resolve();
        }
      },
      (err) => reject(err),
      { binary: true }
    );
  });
}
