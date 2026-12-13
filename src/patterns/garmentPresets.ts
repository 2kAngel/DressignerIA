import type { AvatarGender, MannequinMeasurements } from '../types/studio';
import type { GarmentPresetId, PatternPiece, SeamLink } from '../types/pattern';

export interface GarmentPresetData {
  pieces: PatternPiece[];
  seams: SeamLink[];
}

function makeBodicePoints(
  halfChest: number,
  halfWaist: number,
  halfShoulder: number,
  bodiceH: number,
  neckW: number,
  neckDrop: number,
  armholeDrop: number
) {
  const topY = -bodiceH * 0.5;
  const botY = bodiceH * 0.5;
  const armY = topY + armholeDrop;
  const shoulderY = topY + 2.2;

  // Clockwise contour in cm (y negative = top, y positive = bottom)
  return [
    { id: 'pt-neck-c', x: 0, y: topY + neckDrop },
    {
      id: 'pt-neck-r',
      x: neckW,
      y: topY,
      curveOffset: undefined,
    },
    { id: 'pt-sh-r', x: halfShoulder, y: shoulderY },
    {
      id: 'pt-arm-r',
      x: halfChest,
      y: armY,
      curveOffset: { dx: -2.2, dy: -2.0 },
    },
    { id: 'pt-waist-r', x: halfWaist, y: botY },
    { id: 'pt-waist-l', x: -halfWaist, y: botY },
    { id: 'pt-arm-l', x: -halfChest, y: armY },
    {
      id: 'pt-sh-l',
      x: -halfShoulder,
      y: shoulderY,
      curveOffset: { dx: 2.2, dy: -2.0 },
    },
    { id: 'pt-neck-l', x: -neckW, y: topY },
  ];
}

function makeSleevePoints(armholeSpan: number, sleeveLen: number, cuffHalf: number) {
  const topY = -sleeveLen * 0.5;
  const botY = sleeveLen * 0.5;
  const capDrop = 11;

  return [
    { id: 'sl-top', x: 0, y: topY },
    { id: 'sl-r-arm', x: armholeSpan, y: topY + capDrop, curveOffset: { dx: 1.8, dy: -3.5 } },
    { id: 'sl-r-cuff', x: cuffHalf, y: botY },
    { id: 'sl-l-cuff', x: -cuffHalf, y: botY },
    { id: 'sl-l-arm', x: -armholeSpan, y: topY + capDrop, curveOffset: { dx: -1.8, dy: -3.5 } },
  ];
}

function makeSkirtPoints(halfWaist: number, halfHem: number, skirtLen: number) {
  const topY = -skirtLen * 0.5;
  const botY = skirtLen * 0.5;

  return [
    { id: 'sk-tl', x: -halfWaist, y: topY },
    { id: 'sk-tr', x: halfWaist, y: topY },
    { id: 'sk-br', x: halfHem, y: botY },
    { id: 'sk-bl', x: -halfHem, y: botY },
  ];
}

export function generateGarmentPreset(
  presetId: GarmentPresetId,
  measurements: MannequinMeasurements,
  gender: AvatarGender
): GarmentPresetData {
  const hScale = measurements.heightCm / 172;
  const ease = gender === 'male' ? 3.5 : 2.5;
  const halfChest = measurements.chestCm / 4 + ease;
  const halfWaist = measurements.waistCm / 4 + ease;
  const halfHips = measurements.hipsCm / 4 + ease + 1.5;
  const halfShoulder = measurements.shoulderWidthCm / 2 + 0.8;
  const bodiceH = 44 * hScale;
  const armholeDrop = 19 * hScale;
  const neckW = gender === 'male' ? 7.8 : 7.2;

  const yChestCenter = 1.24 * hScale;
  const zOffsetFront = (measurements.chestCm / 100) * 0.16 + 0.06;
  const zOffsetBack = -((measurements.chestCm / 100) * 0.16 + 0.06);

  const frontPiece: PatternPiece = {
    id: 'piece-front',
    name: 'Delantero',
    role: 'front',
    canvasX: -32,
    canvasY: -10,
    points: makeBodicePoints(
      halfChest,
      halfWaist,
      halfShoulder,
      bodiceH,
      neckW,
      gender === 'male' ? 7.5 : 8.5,
      armholeDrop
    ),
    placement3D: {
      position: [0, yChestCenter, zOffsetFront],
      rotationY: 0,
      wrapRadius: 0.24,
    },
    strokeColor: '#38bdf8',
    visible3D: true,
  };

  const backPiece: PatternPiece = {
    id: 'piece-back',
    name: 'Espalda',
    role: 'back',
    canvasX: 32,
    canvasY: -10,
    points: makeBodicePoints(
      halfChest,
      halfWaist,
      halfShoulder,
      bodiceH,
      neckW,
      2.6,
      armholeDrop
    ),
    placement3D: {
      position: [0, yChestCenter, zOffsetBack],
      rotationY: Math.PI,
      wrapRadius: 0.24,
    },
    strokeColor: '#f59e0b',
    visible3D: true,
  };

  if (presetId === 'vest') {
    return {
      pieces: [frontPiece, backPiece],
      seams: [
        { id: 'seam-sh-r', pieceAId: 'piece-front', edgeAIndex: 1, pieceBId: 'piece-back', edgeBIndex: 7, label: 'Hombro Der.' },
        { id: 'seam-sh-l', pieceAId: 'piece-front', edgeAIndex: 7, pieceBId: 'piece-back', edgeBIndex: 1, label: 'Hombro Izq.' },
        { id: 'seam-side-r', pieceAId: 'piece-front', edgeAIndex: 3, pieceBId: 'piece-back', edgeBIndex: 5, label: 'Costado Der.' },
        { id: 'seam-side-l', pieceAId: 'piece-front', edgeAIndex: 5, pieceBId: 'piece-back', edgeBIndex: 3, label: 'Costado Izq.' },
      ],
    };
  }

  if (presetId === 'tshirt') {
    const tshirtH = 56 * hScale;
    const tshirtFront: PatternPiece = {
      ...frontPiece,
      points: makeBodicePoints(
        halfChest,
        halfWaist + 2.0,
        halfShoulder,
        tshirtH,
        neckW,
        gender === 'male' ? 7.5 : 8.5,
        armholeDrop
      ),
      placement3D: {
        ...frontPiece.placement3D,
        position: [0, 1.20 * hScale, zOffsetFront],
      },
    };
    const tshirtBack: PatternPiece = {
      ...backPiece,
      points: makeBodicePoints(
        halfChest,
        halfWaist + 2.0,
        halfShoulder,
        tshirtH,
        neckW,
        2.6,
        armholeDrop
      ),
      placement3D: {
        ...backPiece.placement3D,
        position: [0, 1.20 * hScale, zOffsetBack],
      },
    };
    const sleeveLen = 24 * hScale;
    const armX = (halfShoulder / 100) + 0.14;
    const sleeveY = 1.29 * hScale;

    const leftSleeve: PatternPiece = {
      id: 'piece-sleeve-l',
      name: 'Manga Izq.',
      role: 'sleeve-left',
      canvasX: -32,
      canvasY: 42,
      points: makeSleevePoints(16.5, sleeveLen, 13),
      placement3D: {
        position: [-armX, sleeveY, 0],
        rotationY: -Math.PI / 2,
        wrapRadius: 0.12,
      },
      strokeColor: '#a855f7',
      visible3D: true,
    };

    const rightSleeve: PatternPiece = {
      id: 'piece-sleeve-r',
      name: 'Manga Der.',
      role: 'sleeve-right',
      canvasX: 32,
      canvasY: 42,
      points: makeSleevePoints(16.5, sleeveLen, 13),
      placement3D: {
        position: [armX, sleeveY, 0],
        rotationY: Math.PI / 2,
        wrapRadius: 0.12,
      },
      strokeColor: '#ec4899',
      visible3D: true,
    };

    return {
      pieces: [tshirtFront, tshirtBack, leftSleeve, rightSleeve],
      seams: [
        { id: 'seam-sh-r', pieceAId: 'piece-front', edgeAIndex: 1, pieceBId: 'piece-back', edgeBIndex: 7, label: 'Hombro Der.' },
        { id: 'seam-sh-l', pieceAId: 'piece-front', edgeAIndex: 7, pieceBId: 'piece-back', edgeBIndex: 1, label: 'Hombro Izq.' },
        { id: 'seam-side-r', pieceAId: 'piece-front', edgeAIndex: 3, pieceBId: 'piece-back', edgeBIndex: 5, label: 'Costado Der.' },
        { id: 'seam-side-l', pieceAId: 'piece-front', edgeAIndex: 5, pieceBId: 'piece-back', edgeBIndex: 3, label: 'Costado Izq.' },
        { id: 'seam-sl-r-f', pieceAId: 'piece-front', edgeAIndex: 2, pieceBId: 'piece-sleeve-r', edgeBIndex: 0, label: 'Sisa Der. Del.' },
        { id: 'seam-sl-r-b', pieceAId: 'piece-back', edgeAIndex: 6, pieceBId: 'piece-sleeve-r', edgeBIndex: 4, label: 'Sisa Der. Esp.' },
        { id: 'seam-sl-l-f', pieceAId: 'piece-front', edgeAIndex: 6, pieceBId: 'piece-sleeve-l', edgeBIndex: 4, label: 'Sisa Izq. Del.' },
        { id: 'seam-sl-l-b', pieceAId: 'piece-back', edgeAIndex: 2, pieceBId: 'piece-sleeve-l', edgeBIndex: 0, label: 'Sisa Izq. Esp.' },
        { id: 'seam-sl-r-under', pieceAId: 'piece-sleeve-r', edgeAIndex: 1, pieceBId: 'piece-sleeve-r', edgeBIndex: 3, label: 'Bajo Manga Der.' },
        { id: 'seam-sl-l-under', pieceAId: 'piece-sleeve-l', edgeAIndex: 1, pieceBId: 'piece-sleeve-l', edgeBIndex: 3, label: 'Bajo Manga Izq.' },
      ],
    };
  }

  if (presetId === 'skirt') {
    const skirtLen = 52 * hScale;
    const skirtY = 0.82 * hScale;
    const skirtWaistHalf = Math.max(10, measurements.waistCm / 4 - 0.5);
    const skirtFront: PatternPiece = {
      id: 'piece-skirt-f',
      name: 'Falda Delantera',
      role: 'skirt-front',
      canvasX: -38,
      canvasY: 0,
      points: makeSkirtPoints(skirtWaistHalf, halfHips + 7, skirtLen),
      placement3D: {
        position: [0, skirtY, zOffsetFront],
        rotationY: 0,
        wrapRadius: 0.25,
      },
      strokeColor: '#38bdf8',
      visible3D: true,
    };
    const skirtBack: PatternPiece = {
      id: 'piece-skirt-b',
      name: 'Falda Espalda',
      role: 'skirt-back',
      canvasX: 38,
      canvasY: 0,
      points: makeSkirtPoints(skirtWaistHalf, halfHips + 7, skirtLen),
      placement3D: {
        position: [0, skirtY, zOffsetBack],
        rotationY: Math.PI,
        wrapRadius: 0.25,
      },
      strokeColor: '#f59e0b',
      visible3D: true,
    };
    return {
      pieces: [skirtFront, skirtBack],
      seams: [
        { id: 'seam-sk-r', pieceAId: 'piece-skirt-f', edgeAIndex: 1, pieceBId: 'piece-skirt-b', edgeBIndex: 3, label: 'Lateral Der.' },
        { id: 'seam-sk-l', pieceAId: 'piece-skirt-f', edgeAIndex: 3, pieceBId: 'piece-skirt-b', edgeBIndex: 1, label: 'Lateral Izq.' },
      ],
    };
  }

  if (presetId === 'halter-strass') {
    const topY = -bodiceH * 0.5;
    const botY = bodiceH * 0.5;
    const sideTopY = botY - 16 * hScale;

    const halterFront: PatternPiece = {
      id: 'piece-halter-f',
      name: 'Delantero Halter',
      role: 'front',
      canvasX: -32,
      canvasY: -12,
      points: [
        { id: 'hf-v', x: 0, y: topY + 21 * hScale },
        { id: 'hf-r-in', x: 4.0, y: topY - 4.0 },
        { id: 'hf-r-out', x: 8.0, y: topY - 3.0 },
        { id: 'hf-r-side', x: halfChest * 0.94, y: sideTopY, curveOffset: { dx: -2.0, dy: -2.0 } },
        { id: 'hf-r-waist', x: halfWaist, y: botY },
        { id: 'hf-l-waist', x: -halfWaist, y: botY },
        { id: 'hf-l-side', x: -halfChest * 0.94, y: sideTopY },
        { id: 'hf-l-out', x: -8.0, y: topY - 3.0, curveOffset: { dx: 2.0, dy: -2.0 } },
        { id: 'hf-l-in', x: -4.0, y: topY - 4.0 },
      ],
      placement3D: {
        position: [0, yChestCenter + 0.02 * hScale, zOffsetFront],
        rotationY: 0,
        wrapRadius: 0.21,
      },
      strokeColor: '#fb7185',
      visible3D: true,
    };

    const halterCollar: PatternPiece = {
      id: 'piece-halter-collar',
      name: 'Cuello Halter',
      role: 'custom',
      canvasX: 32,
      canvasY: -34,
      points: [
        { id: 'hc-tl', x: -8.5, y: -2.2 },
        { id: 'hc-tr', x: 8.5, y: -2.2 },
        { id: 'hc-br', x: 8.5, y: 2.2 },
        { id: 'hc-bl', x: -8.5, y: 2.2 },
      ],
      placement3D: {
        position: [0, 1.49 * hScale, -0.07],
        rotationY: Math.PI,
        wrapRadius: 0.075,
      },
      strokeColor: '#f43f5e',
      visible3D: true,
    };

    const halterBack: PatternPiece = {
      id: 'piece-halter-b',
      name: 'Espalda Baja',
      role: 'back',
      canvasX: 32,
      canvasY: 2,
      points: [
        { id: 'hb-tl', x: -halfChest * 0.86, y: sideTopY },
        { id: 'hb-tc', x: 0, y: sideTopY + 5 * hScale },
        { id: 'hb-tr', x: halfChest * 0.86, y: sideTopY },
        { id: 'hb-br', x: halfWaist, y: botY },
        { id: 'hb-bl', x: -halfWaist, y: botY },
      ],
      placement3D: {
        position: [0, yChestCenter + 0.02 * hScale, zOffsetBack],
        rotationY: Math.PI,
        wrapRadius: 0.22,
      },
      strokeColor: '#fda4af',
      visible3D: true,
    };

    const miniLen = 34 * hScale;
    const miniY = 0.88 * hScale;
    const miniFront: PatternPiece = {
      id: 'piece-skirt-f',
      name: 'Mini Falda Del.',
      role: 'skirt-front',
      canvasX: -32,
      canvasY: 38,
      points: makeSkirtPoints(halfWaist, halfHips + 3.5, miniLen),
      placement3D: {
        position: [0, miniY, zOffsetFront],
        rotationY: 0,
        wrapRadius: 0.25,
      },
      strokeColor: '#e11d48',
      visible3D: true,
    };

    const miniBack: PatternPiece = {
      id: 'piece-skirt-b',
      name: 'Mini Falda Esp.',
      role: 'skirt-back',
      canvasX: 32,
      canvasY: 38,
      points: makeSkirtPoints(halfWaist, halfHips + 3.5, miniLen),
      placement3D: {
        position: [0, miniY, zOffsetBack],
        rotationY: Math.PI,
        wrapRadius: 0.25,
      },
      strokeColor: '#be123c',
      visible3D: true,
    };

    return {
      pieces: [halterFront, halterCollar, halterBack, miniFront, miniBack],
      seams: [
        { id: 'seam-halter-neck-r', pieceAId: 'piece-halter-f', edgeAIndex: 1, pieceBId: 'piece-halter-collar', edgeBIndex: 3, label: 'Cuello Der.' },
        { id: 'seam-halter-neck-l', pieceAId: 'piece-halter-f', edgeAIndex: 7, pieceBId: 'piece-halter-collar', edgeBIndex: 1, label: 'Cuello Izq.' },
        { id: 'seam-h-side-r', pieceAId: 'piece-halter-f', edgeAIndex: 3, pieceBId: 'piece-halter-b', edgeBIndex: 4, label: 'Costado Der.' },
        { id: 'seam-h-side-l', pieceAId: 'piece-halter-f', edgeAIndex: 5, pieceBId: 'piece-halter-b', edgeBIndex: 2, label: 'Costado Izq.' },
        { id: 'seam-h-waist-f', pieceAId: 'piece-halter-f', edgeAIndex: 4, pieceBId: 'piece-skirt-f', edgeBIndex: 0, label: 'Cintura Del.' },
        { id: 'seam-h-waist-b', pieceAId: 'piece-halter-b', edgeAIndex: 3, pieceBId: 'piece-skirt-b', edgeBIndex: 0, label: 'Cintura Esp.' },
        { id: 'seam-h-sk-r', pieceAId: 'piece-skirt-f', edgeAIndex: 1, pieceBId: 'piece-skirt-b', edgeBIndex: 3, label: 'Falda Lat. Der.' },
        { id: 'seam-h-sk-l', pieceAId: 'piece-skirt-f', edgeAIndex: 3, pieceBId: 'piece-skirt-b', edgeBIndex: 1, label: 'Falda Lat. Izq.' },
      ],
    };
  }

  // dress
  const skirtLen = 48 * hScale;
  const skirtY = 0.80 * hScale;
  const skirtFront: PatternPiece = {
    id: 'piece-skirt-f',
    name: 'Falda Delantera',
    role: 'skirt-front',
    canvasX: -32,
    canvasY: 44,
    points: makeSkirtPoints(halfWaist, halfHips + 9, skirtLen),
    placement3D: {
      position: [0, skirtY, zOffsetFront],
      rotationY: 0,
      wrapRadius: 0.25,
    },
    strokeColor: '#22d3ee',
    visible3D: true,
  };
  const skirtBack: PatternPiece = {
    id: 'piece-skirt-b',
    name: 'Falda Espalda',
    role: 'skirt-back',
    canvasX: 32,
    canvasY: 44,
    points: makeSkirtPoints(halfWaist, halfHips + 9, skirtLen),
    placement3D: {
      position: [0, skirtY, zOffsetBack],
      rotationY: Math.PI,
      wrapRadius: 0.25,
    },
    strokeColor: '#fbbf24',
    visible3D: true,
  };

  return {
    pieces: [frontPiece, backPiece, skirtFront, skirtBack],
    seams: [
      { id: 'seam-sh-r', pieceAId: 'piece-front', edgeAIndex: 1, pieceBId: 'piece-back', edgeBIndex: 7, label: 'Hombro Der.' },
      { id: 'seam-sh-l', pieceAId: 'piece-front', edgeAIndex: 7, pieceBId: 'piece-back', edgeBIndex: 1, label: 'Hombro Izq.' },
      { id: 'seam-side-r', pieceAId: 'piece-front', edgeAIndex: 3, pieceBId: 'piece-back', edgeBIndex: 5, label: 'Costado Der.' },
      { id: 'seam-side-l', pieceAId: 'piece-front', edgeAIndex: 5, pieceBId: 'piece-back', edgeBIndex: 3, label: 'Costado Izq.' },
      { id: 'seam-waist-f', pieceAId: 'piece-front', edgeAIndex: 4, pieceBId: 'piece-skirt-f', edgeBIndex: 0, label: 'Cintura Del.' },
      { id: 'seam-waist-b', pieceAId: 'piece-back', edgeAIndex: 4, pieceBId: 'piece-skirt-b', edgeBIndex: 0, label: 'Cintura Esp.' },
    ],
  };
}
