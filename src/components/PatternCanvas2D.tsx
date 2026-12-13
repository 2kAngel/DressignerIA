import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Move,
  PlusCircle,
  Link2,
  Scissors,
  Trash2,
  Plus,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { usePatternStore } from '../store/usePatternStore';
import { useStudioStore } from '../store/useStudioStore';
import { getEdgeControlPoint } from '../three/triangulatePattern';
import type { GarmentPresetId, PatternPiece } from '../types/pattern';

const PRESET_LABELS: { id: GarmentPresetId; label: string }[] = [
  { id: 'tshirt', label: 'Camiseta' },
  { id: 'vest', label: 'Chaleco' },
  { id: 'dress', label: 'Vestido' },
  { id: 'skirt', label: 'Falda' },
];

type DragState =
  | { kind: 'point'; pieceId: string; pointId: string; startSvgX: number; startSvgY: number; origX: number; origY: number }
  | { kind: 'piece'; pieceId: string; startSvgX: number; startSvgY: number; origX: number; origY: number }
  | { kind: 'pan'; startClientX: number; startClientY: number; origPanX: number; origPanY: number }
  | null;

function buildPieceSvgPath(piece: PatternPiece): string {
  const pts = piece.points;
  if (pts.length < 3) return '';
  const parts: string[] = [`M ${pts[0].x} ${pts[0].y}`];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const ctrl = getEdgeControlPoint(a, b);
    if (ctrl) {
      parts.push(`Q ${ctrl.x} ${ctrl.y} ${b.x} ${b.y}`);
    } else {
      parts.push(`L ${b.x} ${b.y}`);
    }
  }
  parts.push('Z');
  return parts.join(' ');
}

export function PatternCanvas2D() {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(2.2); // pixels per cm
  const [pan, setPan] = useState({ x: 0, y: -12 });
  const [dragState, setDragState] = useState<DragState>(null);

  const measurements = useStudioStore((s) => s.measurements);
  const avatarGender = useStudioStore((s) => s.avatarGender);
  const customFabricColor = useStudioStore((s) => s.customFabricColor);

  const activePreset = usePatternStore((s) => s.activePreset);
  const pieces = usePatternStore((s) => s.pieces);
  const seams = usePatternStore((s) => s.seams);
  const selectedPieceId = usePatternStore((s) => s.selectedPieceId);
  const selectedPointId = usePatternStore((s) => s.selectedPointId);
  const toolMode = usePatternStore((s) => s.toolMode);
  const pendingSeamEdge = usePatternStore((s) => s.pendingSeamEdge);

  const loadPreset = usePatternStore((s) => s.loadPreset);
  const setToolMode = usePatternStore((s) => s.setToolMode);
  const setSelectedPieceId = usePatternStore((s) => s.setSelectedPieceId);
  const setSelectedPointId = usePatternStore((s) => s.setSelectedPointId);
  const movePiece2D = usePatternStore((s) => s.movePiece2D);
  const movePoint = usePatternStore((s) => s.movePoint);
  const addPointOnEdge = usePatternStore((s) => s.addPointOnEdge);
  const removePoint = usePatternStore((s) => s.removePoint);
  const addCustomPiece = usePatternStore((s) => s.addCustomPiece);
  const handleEdgeClickForSeam = usePatternStore((s) => s.handleEdgeClickForSeam);

  // Convert pointer client coordinates to board cm coordinates
  const clientToBoardCm = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0 };
      const rect = svg.getBoundingClientRect();
      const cx = rect.width * 0.5 + pan.x;
      const cy = rect.height * 0.5 + pan.y;
      return {
        x: (clientX - rect.left - cx) / zoom,
        y: (clientY - rect.top - cy) / zoom,
      };
    },
    [pan, zoom]
  );

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    if (dragState.kind === 'pan') {
      setPan({
        x: dragState.origPanX + (e.clientX - dragState.startClientX),
        y: dragState.origPanY + (e.clientY - dragState.startClientY),
      });
      return;
    }

    const pos = clientToBoardCm(e.clientX, e.clientY);
    const dx = pos.x - dragState.startSvgX;
    const dy = pos.y - dragState.startSvgY;

    if (dragState.kind === 'point') {
      const snappedX = Math.round((dragState.origX + dx) * 2) / 2;
      const snappedY = Math.round((dragState.origY + dy) * 2) / 2;
      movePoint(dragState.pieceId, dragState.pointId, snappedX, snappedY);
    } else if (dragState.kind === 'piece') {
      const snappedX = Math.round((dragState.origX + dx) * 2) / 2;
      const snappedY = Math.round((dragState.origY + dy) * 2) / 2;
      movePiece2D(dragState.pieceId, snappedX, snappedY);
    }
  };

  const handlePointerUp = () => {
    setDragState(null);
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom((z) => Math.min(8, Math.max(1.0, z * factor)));
  };

  const selectedPiece = useMemo(
    () => pieces.find((p) => p.id === selectedPieceId) ?? null,
    [pieces, selectedPieceId]
  );

  const canDeleteSelectedPoint =
    Boolean(selectedPiece && selectedPointId && selectedPiece.points.length > 3);

  return (
    <div className="pattern-2d-wrapper">
      <div className="panel-header">
        <div className="panel-title-group">
          <Scissors size={15} className="accent-icon" />
          <span>Patrones 2D</span>
          <div className="preset-mini-group">
            {PRESET_LABELS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`mini-preset-btn ${activePreset === p.id ? 'active' : ''}`}
                onClick={() => loadPreset(p.id, measurements, avatarGender)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="viewport-toolbar">
          <button
            type="button"
            className={`icon-btn ${toolMode === 'select' ? 'active' : ''}`}
            onClick={() => setToolMode('select')}
            title="Seleccionar y mover puntos/piezas"
          >
            <Move size={14} />
          </button>
          <button
            type="button"
            className={`icon-btn ${toolMode === 'add-point' ? 'active' : ''}`}
            onClick={() => setToolMode('add-point')}
            title="Añadir punto en un borde"
          >
            <PlusCircle size={14} />
          </button>
          <button
            type="button"
            className={`icon-btn ${toolMode === 'seam' ? 'active' : ''}`}
            onClick={() => setToolMode('seam')}
            title="Coser dos bordes entre piezas"
          >
            <Link2 size={14} />
            <span>Coser</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={addCustomPiece}
            title="Nueva pieza rectangular"
          >
            <Plus size={14} />
          </button>
          {canDeleteSelectedPoint && (
            <button
              type="button"
              className="icon-btn danger"
              onClick={() => removePoint(selectedPiece!.id, selectedPointId!)}
              title="Eliminar punto seleccionado"
            >
              <Trash2 size={14} />
            </button>
          )}
          <div className="toolbar-divider" />
          <button
            type="button"
            className="icon-btn"
            onClick={() => setZoom((z) => Math.min(8, z * 1.15))}
            title="Acercar"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setZoom((z) => Math.max(1, z * 0.85))}
            title="Alejar"
          >
            <ZoomOut size={14} />
          </button>
        </div>
      </div>

      <div className="pattern-canvas-area">
        <svg
          ref={svgRef}
          className="pattern-svg"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onWheel={handleWheel}
          onPointerDown={(e) => {
            if (e.target === svgRef.current || (e.target as Element).getAttribute('data-bg') === 'true') {
              setDragState({
                kind: 'pan',
                startClientX: e.clientX,
                startClientY: e.clientY,
                origPanX: pan.x,
                origPanY: pan.y,
              });
            }
          }}
        >
          <defs>
            <pattern id="grid-cm-2" width={2 * zoom} height={2 * zoom} patternUnits="userSpaceOnUse">
              <path
                d={`M ${2 * zoom} 0 L 0 0 0 ${2 * zoom}`}
                fill="none"
                stroke="#181e29"
                strokeWidth="0.7"
              />
            </pattern>
            <pattern id="grid-cm-10" width={10 * zoom} height={10 * zoom} patternUnits="userSpaceOnUse">
              <rect width={10 * zoom} height={10 * zoom} fill="url(#grid-cm-2)" />
              <path
                d={`M ${10 * zoom} 0 L 0 0 0 ${10 * zoom}`}
                fill="none"
                stroke="#252e3f"
                strokeWidth="1.1"
              />
            </pattern>
          </defs>

          <rect width="100%" height="100%" fill="url(#grid-cm-10)" data-bg="true" />

          <g
            transform={`translate(${(svgRef.current?.clientWidth ?? 500) * 0.5 + pan.x}, ${(svgRef.current?.clientHeight ?? 400) * 0.5 + pan.y}) scale(${zoom})`}
          >
            {/* Render seam links between edge midpoints */}
            {seams.map((seam) => {
              const pA = pieces.find((p) => p.id === seam.pieceAId);
              const pB = pieces.find((p) => p.id === seam.pieceBId);
              if (!pA || !pB) return null;
              const a1 = pA.points[seam.edgeAIndex % pA.points.length];
              const a2 = pA.points[(seam.edgeAIndex + 1) % pA.points.length];
              const b1 = pB.points[seam.edgeBIndex % pB.points.length];
              const b2 = pB.points[(seam.edgeBIndex + 1) % pB.points.length];
              if (!a1 || !a2 || !b1 || !b2) return null;

              const x1 = pA.canvasX + (a1.x + a2.x) * 0.5;
              const y1 = pA.canvasY + (a1.y + a2.y) * 0.5;
              const x2 = pB.canvasX + (b1.x + b2.x) * 0.5;
              const y2 = pB.canvasY + (b1.y + b2.y) * 0.5;

              return (
                <line
                  key={seam.id}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#c084fc"
                  strokeWidth={1.2 / zoom}
                  strokeDasharray={`${4 / zoom} ${3 / zoom}`}
                  opacity={0.75}
                />
              );
            })}

            {/* Render pattern pieces */}
            {pieces.map((piece) => {
              const isSelected = piece.id === selectedPieceId;
              const pathD = buildPieceSvgPath(piece);

              return (
                <g key={piece.id} transform={`translate(${piece.canvasX}, ${piece.canvasY})`}>
                  <path
                    d={pathD}
                    fill={customFabricColor}
                    fillOpacity={isSelected ? 0.3 : 0.18}
                    stroke={piece.strokeColor}
                    strokeWidth={(isSelected ? 2.2 : 1.5) / zoom}
                    strokeLinejoin="round"
                    style={{ cursor: toolMode === 'select' ? 'move' : 'crosshair' }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedPieceId(piece.id);
                      if (toolMode === 'select') {
                        const pos = clientToBoardCm(e.clientX, e.clientY);
                        setDragState({
                          kind: 'piece',
                          pieceId: piece.id,
                          startSvgX: pos.x,
                          startSvgY: pos.y,
                          origX: piece.canvasX,
                          origY: piece.canvasY,
                        });
                      }
                    }}
                  />

                  {/* Interactive edges for add-point / seam + length labels */}
                  {piece.points.map((pt, edgeIdx) => {
                    const nextPt = piece.points[(edgeIdx + 1) % piece.points.length];
                    const midX = (pt.x + nextPt.x) * 0.5;
                    const midY = (pt.y + nextPt.y) * 0.5;
                    const edgeLen = Math.hypot(nextPt.x - pt.x, nextPt.y - pt.y);
                    const isPendingSeam =
                      pendingSeamEdge?.pieceId === piece.id &&
                      pendingSeamEdge?.edgeIndex === edgeIdx;

                    return (
                      <g key={`${piece.id}-edge-${edgeIdx}`}>
                        {(toolMode === 'add-point' || toolMode === 'seam') && (
                          <line
                            x1={pt.x}
                            y1={pt.y}
                            x2={nextPt.x}
                            y2={nextPt.y}
                            stroke={isPendingSeam ? '#22d3ee' : 'transparent'}
                            strokeWidth={10 / zoom}
                            style={{ cursor: 'pointer' }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              if (toolMode === 'add-point') {
                                const pos = clientToBoardCm(e.clientX, e.clientY);
                                addPointOnEdge(
                                  piece.id,
                                  edgeIdx,
                                  Math.round((pos.x - piece.canvasX) * 2) / 2,
                                  Math.round((pos.y - piece.canvasY) * 2) / 2
                                );
                              } else if (toolMode === 'seam') {
                                handleEdgeClickForSeam(piece.id, edgeIdx);
                              }
                            }}
                          />
                        )}

                        {edgeLen >= 6 && (() => {
                          const dxE = nextPt.x - pt.x;
                          const dyE = nextPt.y - pt.y;
                          const nx = dyE / edgeLen;
                          const ny = -dxE / edgeLen;
                          const labelOffset = 2.6;
                          const lx = midX + nx * labelOffset;
                          const ly = midY + ny * labelOffset;
                          const labelText = `${edgeLen.toFixed(1)} cm`;
                          const pillW = (labelText.length * 6.4 + 8) / zoom;
                          const pillH = 15 / zoom;

                          return (
                            <g pointerEvents="none">
                              <rect
                                x={lx - pillW * 0.5}
                                y={ly - pillH * 0.55}
                                width={pillW}
                                height={pillH}
                                rx={3.5 / zoom}
                                fill="#0d1016"
                                fillOpacity={0.9}
                                stroke={isSelected ? piece.strokeColor : '#334155'}
                                strokeWidth={0.8 / zoom}
                              />
                              <text
                                x={lx}
                                y={ly + 3 / zoom}
                                fill={isSelected ? '#f8fafc' : '#cbd5e1'}
                                fontSize={10.5 / zoom}
                                fontWeight={600}
                                textAnchor="middle"
                              >
                                {labelText}
                              </text>
                            </g>
                          );
                        })()}
                      </g>
                    );
                  })}

                  {/* Piece title */}
                  <text
                    x={0}
                    y={0}
                    fill="#e2e8f0"
                    fontSize={12 / zoom}
                    fontWeight={600}
                    textAnchor="middle"
                    pointerEvents="none"
                  >
                    {piece.name}
                  </text>

                  {/* Control vertices */}
                  {piece.points.map((pt) => {
                    const ptSelected = isSelected && selectedPointId === pt.id;
                    return (
                      <circle
                        key={pt.id}
                        cx={pt.x}
                        cy={pt.y}
                        r={(ptSelected ? 5.5 : 4) / zoom}
                        fill={ptSelected ? '#ffffff' : piece.strokeColor}
                        stroke="#0d1016"
                        strokeWidth={1.2 / zoom}
                        style={{ cursor: 'pointer' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedPieceId(piece.id);
                          setSelectedPointId(pt.id);
                          if (toolMode === 'select') {
                            const pos = clientToBoardCm(e.clientX, e.clientY);
                            setDragState({
                              kind: 'point',
                              pieceId: piece.id,
                              pointId: pt.id,
                              startSvgX: pos.x,
                              startSvgY: pos.y,
                              origX: pt.x,
                              origY: pt.y,
                            });
                          }
                        }}
                      />
                    );
                  })}
                </g>
              );
            })}
          </g>
        </svg>

        <div className="pattern-footer-bar">
          <span>
            {toolMode === 'seam'
              ? pendingSeamEdge
                ? 'Haz clic en el segundo borde de otra pieza para crear la costura'
                : 'Haz clic en el primer borde que quieras coser'
              : toolMode === 'add-point'
                ? 'Haz clic sobre cualquier borde para insertar un nuevo punto'
                : `${pieces.length} piezas · ${seams.length} costuras · Arrastra puntos para editar en cm`}
          </span>
          <span className="muted">Zoom: {zoom.toFixed(1)} px/cm</span>
        </div>
      </div>
    </div>
  );
}
