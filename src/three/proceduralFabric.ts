import * as THREE from 'three';
import type { FabricPreset, PrintPatternId } from '../types/studio';

export interface ProceduralFabricMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  bumpScale: number;
}

function drawWeaveOverlay(
  ctx: CanvasRenderingContext2D,
  size: number,
  category: FabricPreset['category'],
  intensity: number
) {
  ctx.save();
  if (category === 'Denim') {
    // Diagonal twill weave
    ctx.strokeStyle = `rgba(255,255,255,${0.09 * intensity})`;
    ctx.lineWidth = 2;
    for (let i = -size; i < size * 2; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(0,0,0,${0.14 * intensity})`;
    for (let i = -size; i < size * 2; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i + 3, 0);
      ctx.lineTo(i + 3 + size, size);
      ctx.stroke();
    }
  } else if (category === 'Lino') {
    // Organic cross-hatch slub threads
    for (let y = 0; y < size; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? `rgba(255,255,255,${0.08 * intensity})` : `rgba(0,0,0,${0.08 * intensity})`;
      ctx.fillRect(0, y, size, 2);
    }
    for (let x = 0; x < size; x += 6) {
      ctx.fillStyle = x % 12 === 0 ? `rgba(0,0,0,${0.07 * intensity})` : `rgba(255,255,255,${0.06 * intensity})`;
      ctx.fillRect(x, 0, 2, size);
    }
  } else if (category === 'Punto') {
    // Vertical rib knit
    for (let x = 0; x < size; x += 8) {
      ctx.fillStyle = `rgba(255,255,255,${0.09 * intensity})`;
      ctx.fillRect(x, 0, 3, size);
      ctx.fillStyle = `rgba(0,0,0,${0.12 * intensity})`;
      ctx.fillRect(x + 4, 0, 2, size);
    }
  } else if (category === 'Algodón') {
    // Fine plain weave
    ctx.fillStyle = `rgba(0,0,0,${0.04 * intensity})`;
    for (let y = 0; y < size; y += 4) {
      ctx.fillRect(0, y, size, 1);
    }
    for (let x = 0; x < size; x += 4) {
      ctx.fillRect(x, 0, 1, size);
    }
  } else if (category === 'Seda') {
    // Subtle satin sheen lines
    ctx.fillStyle = `rgba(255,255,255,${0.03 * intensity})`;
    for (let y = 0; y < size; y += 8) {
      ctx.fillRect(0, y, size, 1);
    }
  }
  ctx.restore();
}

function drawPrintPattern(
  ctx: CanvasRenderingContext2D,
  size: number,
  pattern: PrintPatternId,
  secondaryColor: string
) {
  if (pattern === 'solid') return;

  ctx.save();
  ctx.fillStyle = secondaryColor;
  ctx.strokeStyle = secondaryColor;

  if (pattern === 'stripes') {
    const step = 32;
    for (let x = 0; x < size; x += step) {
      ctx.fillRect(x, 0, 10, size);
    }
  } else if (pattern === 'plaid') {
    ctx.globalAlpha = 0.55;
    const step = 64;
    for (let i = 0; i < size; i += step) {
      ctx.fillRect(i, 0, 14, size);
      ctx.fillRect(0, i, size, 14);
    }
    ctx.globalAlpha = 0.85;
    for (let i = 32; i < size; i += step) {
      ctx.fillRect(i, 0, 4, size);
      ctx.fillRect(0, i, size, 4);
    }
  } else if (pattern === 'polka') {
    const step = 48;
    for (let y = 0; y < size; y += step) {
      const xShift = (y / step) % 2 === 0 ? 0 : step * 0.5;
      for (let x = -step; x < size + step; x += step) {
        ctx.beginPath();
        ctx.arc(x + xShift, y + 16, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === 'chevron') {
    ctx.lineWidth = 10;
    const step = 48;
    for (let y = -step; y < size + step; y += step) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += 32) {
        const py = y + ((x / 32) % 2 === 0 ? 0 : 18);
        if (x === 0) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
      }
      ctx.stroke();
    }
  } else if (pattern === 'waves') {
    ctx.lineWidth = 8;
    const step = 42;
    for (let y = 0; y < size + step; y += step) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += 4) {
        const py = y + Math.sin((x / size) * Math.PI * 4) * 10;
        if (x === 0) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
      }
      ctx.stroke();
    }
  } else if (pattern === 'strass') {
    // Regular diamond grid of faceted micro-crystals (strass) over fine mesh
    const step = 10;
    for (let row = 0, y = 5; y < size; row++, y += step) {
      const xShift = row % 2 === 0 ? 0 : step * 0.5;
      for (let x = 5; x < size; x += step) {
        const cx = (x + xShift) % size;
        // Dark crystal base shadow
        ctx.fillStyle = 'rgba(20, 2, 6, 0.72)';
        ctx.beginPath();
        ctx.arc(cx, y, 2.0, 0, Math.PI * 2);
        ctx.fill();

        // Faceted specular glint
        const hash = Math.sin(cx * 12.9898 + y * 78.233) * 43758.5453;
        const frac = hash - Math.floor(hash);
        ctx.fillStyle = frac > 0.72 ? '#ffffff' : secondaryColor;
        ctx.globalAlpha = frac > 0.72 ? 0.92 : 0.45;
        ctx.beginPath();
        ctx.arc(cx - 0.55, y - 0.55, frac > 0.72 ? 0.95 : 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }
  ctx.restore();
}

export function createProceduralFabricMaps(
  category: FabricPreset['category'],
  baseColor: string,
  secondaryColor: string,
  printPattern: PrintPatternId,
  printScale: number,
  weaveIntensity: number
): ProceduralFabricMaps {
  const size = 256;

  // 1. Albedo / Color Canvas
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  cCtx.fillStyle = baseColor;
  cCtx.fillRect(0, 0, size, size);
  drawPrintPattern(cCtx, size, printPattern, secondaryColor);
  drawWeaveOverlay(cCtx, size, category, weaveIntensity);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(printScale, printScale);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  // 2. Bump / Weave Micro-Relief Canvas
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  drawWeaveOverlay(bCtx, size, category, weaveIntensity * 1.6);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  const weaveRepeat = Math.max(2, printScale * 2.5);
  bumpMap.repeat.set(weaveRepeat, weaveRepeat);
  bumpMap.anisotropy = 8;
  bumpMap.needsUpdate = true;

  const bumpScaleByCategory: Record<FabricPreset['category'], number> = {
    Denim: 0.012,
    Lino: 0.01,
    Punto: 0.009,
    Algodón: 0.004,
    Seda: 0.0015,
  };

  return {
    map,
    bumpMap,
    bumpScale: bumpScaleByCategory[category] * weaveIntensity,
  };
}
