import React, { useEffect, useState } from 'react';
import {
  CropMarquee,
  PaperEditorSession,
  PaperPiece,
  Point,
} from '../types/journal';
import {
  degToRad,
  getBoundingBox,
  getMarqueeWorldCorners,
  localToWorld,
  penPathToSvgD,
  penPreviewSegmentD,
  pieceToSvgPath,
  polygonToSvgPoints,
  radToDeg,
  worldPieceToSvgPath,
} from '../utils/polygonMath';
import { getPatternFillUrl } from './PaperPatternsDefs';

export const PEN_CLOSE_SNAP_RADIUS = 18;

interface PaperEditorOverlayProps {
  editor: PaperEditorSession;
  pointerSvgPos: Point | null;
  draggingPieceId: string | null;
  isDrawingPenHandle: boolean;
  onStartDragPiece: (piece: PaperPiece, e: React.PointerEvent) => void;
  onStartRotatePiece: (piece: PaperPiece, e: React.PointerEvent) => void;
  onStartMarqueeAction: (
    action: 'move' | 'rotate' | 'resize-tl' | 'resize-tr' | 'resize-br' | 'resize-bl',
    e: React.PointerEvent
  ) => void;
  onStartPenAnchorAction: (anchorIndex: number, e: React.PointerEvent) => void;
  onStartPenHandleAction: (
    anchorIndex: number,
    which: 'in' | 'out',
    e: React.PointerEvent
  ) => void;
  onStartPenMovePath: (e: React.PointerEvent) => void;
  onTogglePenAnchorSmooth: (anchorIndex: number) => void;
  onCommitSettling: () => void;
}

function buildSmoothPath(points: Point[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${(points[0].x + 0.1).toFixed(1)} ${points[0].y.toFixed(1)}`;
  }
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export const PaperEditorOverlay: React.FC<PaperEditorOverlayProps> = ({
  editor,
  pointerSvgPos,
  draggingPieceId,
  isDrawingPenHandle,
  onStartDragPiece,
  onStartRotatePiece,
  onStartMarqueeAction,
  onStartPenAnchorAction,
  onStartPenHandleAction,
  onStartPenMovePath,
  onTogglePenAnchorSmooth,
  onCommitSettling,
}) => {
  const [settleProgress, setSettleProgress] = useState(0);

  // Run smooth settle animation (wet glue fades out, paper snaps to 100% solid)
  useEffect(() => {
    if (!editor.settlingPieceId) {
      setSettleProgress(0);
      return;
    }

    const start = performance.now();
    const duration = 340;
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setSettleProgress(eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        onCommitSettling();
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [editor.settlingPieceId, onCommitSettling]);

  if (!editor.active) return null;

  const selectedPiece = editor.pieces.find(
    (p) => p.id === editor.selectedPieceId
  );

  const isPenDrawingActive = editor.tool === 'cut' && editor.cutMode === 'pen';

  const getPieceRotateHandlePos = (piece: PaperPiece): Point => {
    const localBox = getBoundingBox(piece.vertices);
    const localTopCenter = {
      x: (localBox.minX + localBox.maxX) / 2,
      y: localBox.minY - 28,
    };
    return localToWorld(localTopCenter, piece);
  };

  const renderCropMarquee = (marquee: CropMarquee) => {
    const corners = getMarqueeWorldCorners(marquee);
    const [tl, tr, br, bl] = corners;
    const topMid = { x: (tl.x + tr.x) / 2, y: (tl.y + tr.y) / 2 };
    const rad = degToRad(marquee.rotation);
    const upX = Math.sin(rad);
    const upY = -Math.cos(rad);
    const rotHandle = {
      x: topMid.x + upX * 34,
      y: topMid.y + upY * 34,
    };

    const cornerActions: Array<{
      pt: Point;
      action: 'resize-tl' | 'resize-tr' | 'resize-br' | 'resize-bl';
    }> = [
      { pt: tl, action: 'resize-tl' },
      { pt: tr, action: 'resize-tr' },
      { pt: br, action: 'resize-br' },
      { pt: bl, action: 'resize-bl' },
    ];

    return (
      <g>
        <polygon
          points={polygonToSvgPoints(corners)}
          fill="rgba(255, 255, 255, 0.06)"
          stroke="none"
          className="cursor-move"
          onPointerDown={(e) => {
            e.stopPropagation();
            onStartMarqueeAction('move', e);
          }}
        />
        <polygon
          points={polygonToSvgPoints(corners)}
          fill="none"
          stroke="#141412"
          strokeWidth="5.2"
          strokeDasharray="10 12"
          strokeLinejoin="miter"
          pointerEvents="none"
        />

        <line
          x1={topMid.x}
          y1={topMid.y}
          x2={rotHandle.x}
          y2={rotHandle.y}
          stroke="#141412"
          strokeWidth="2.4"
          strokeDasharray="4 4"
          pointerEvents="none"
        />

        <g
          transform={`translate(${rotHandle.x}, ${rotHandle.y})`}
          className="cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            e.stopPropagation();
            onStartMarqueeAction('rotate', e);
          }}
        >
          <circle r="12" fill="#FDF8E7" stroke="#141412" strokeWidth="2.6" />
          <path
            d="M4.5 -1 A 4.8 4.8 0 1 0 3.2 3.4"
            fill="none"
            stroke="#141412"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <polygon points="5.5,-4.5 6.8,0.8 1.8,-0.8" fill="#141412" />
        </g>

        {cornerActions.map(({ pt, action }) => (
          <circle
            key={action}
            cx={pt.x}
            cy={pt.y}
            r="8.5"
            fill="#FDF8E7"
            stroke="#141412"
            strokeWidth="2.8"
            className="cursor-nwse-resize"
            onPointerDown={(e) => {
              e.stopPropagation();
              onStartMarqueeAction(action, e);
            }}
          />
        ))}
      </g>
    );
  };

  const renderFigmaPenTool = () => {
    const { penPath } = editor;
    const { anchors, closed } = penPath;
    if (anchors.length === 0) return null;

    const pathD = penPathToSvgD(penPath);

    // Check if cursor is hovering close to the first anchor to snap-close the loop
    const canClose = !closed && anchors.length >= 3;
    const snapClose =
      canClose &&
      !isDrawingPenHandle &&
      pointerSvgPos !== null &&
      Math.hypot(
        pointerSvgPos.x - anchors[0].x,
        pointerSvgPos.y - anchors[0].y
      ) <= PEN_CLOSE_SNAP_RADIUS;

    const previewD =
      isPenDrawingActive && !closed && !isDrawingPenHandle && pointerSvgPos
        ? penPreviewSegmentD(penPath, pointerSvgPos, snapClose)
        : '';

    return (
      <g>
        {/* Closed cutout interior hit/tint area (drag inside to reposition entire circle/shape!) */}
        {closed && pathD && (
          <path
            d={pathD}
            fill="rgba(96, 189, 86, 0.14)"
            stroke="none"
            className={isPenDrawingActive ? 'cursor-move' : 'pointer-events-none'}
            onPointerDown={(e) => {
              if (!isPenDrawingActive) return;
              e.stopPropagation();
              onStartPenMovePath(e);
            }}
          />
        )}

        {/* Live rubber-band curve preview from last anchor to cursor (Figma Pen feel) */}
        {previewD && (
          <path
            d={previewD}
            fill="none"
            stroke="#3B82F6"
            strokeWidth="2.8"
            strokeDasharray="6 6"
            opacity="0.85"
            pointerEvents="none"
          />
        )}

        {/* Crisp dashed Pen cut path */}
        {pathD && (
          <path
            d={pathD}
            fill="none"
            stroke="#141412"
            strokeWidth="4.6"
            strokeDasharray="10 10"
            strokeLinecap="round"
            strokeLinejoin="round"
            pointerEvents="none"
          />
        )}

        {/* Figma-style Bézier tangent handles (blue stems + round handle knobs) */}
        {isPenDrawingActive &&
          anchors.map((anchor, idx) => (
            <g key={`handles-${anchor.id}`}>
              {anchor.handleIn && (
                <>
                  <line
                    x1={anchor.x}
                    y1={anchor.y}
                    x2={anchor.x + anchor.handleIn.x}
                    y2={anchor.y + anchor.handleIn.y}
                    stroke="#3B82F6"
                    strokeWidth="2"
                    pointerEvents="none"
                  />
                  <g
                    transform={`translate(${anchor.x + anchor.handleIn.x}, ${anchor.y + anchor.handleIn.y})`}
                    className="cursor-pointer"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onStartPenHandleAction(idx, 'in', e);
                    }}
                  >
                    <circle r="13" fill="transparent" />
                    <circle
                      r="5.5"
                      fill="#FFFFFF"
                      stroke="#2563EB"
                      strokeWidth="2.4"
                    />
                  </g>
                </>
              )}
              {anchor.handleOut && (
                <>
                  <line
                    x1={anchor.x}
                    y1={anchor.y}
                    x2={anchor.x + anchor.handleOut.x}
                    y2={anchor.y + anchor.handleOut.y}
                    stroke="#3B82F6"
                    strokeWidth="2"
                    pointerEvents="none"
                  />
                  <g
                    transform={`translate(${anchor.x + anchor.handleOut.x}, ${anchor.y + anchor.handleOut.y})`}
                    className="cursor-pointer"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onStartPenHandleAction(idx, 'out', e);
                    }}
                  >
                    <circle r="13" fill="transparent" />
                    <circle
                      r="5.5"
                      fill="#FFFFFF"
                      stroke="#2563EB"
                      strokeWidth="2.4"
                    />
                  </g>
                </>
              )}
            </g>
          ))}

        {/* Close-loop snap halo around first anchor when hover is close */}
        {snapClose && (
          <circle
            cx={anchors[0].x}
            cy={anchors[0].y}
            r="15"
            fill="rgba(96, 189, 86, 0.22)"
            stroke="#60BD56"
            strokeWidth="2.6"
            pointerEvents="none"
          />
        )}

        {/* Anchor point nodes */}
        {isPenDrawingActive &&
          anchors.map((anchor, idx) => {
            const isFirst = idx === 0;
            const isLast = idx === anchors.length - 1;
            const isCloseTarget = isFirst && snapClose;
            return (
              <g
                key={anchor.id}
                transform={`translate(${anchor.x}, ${anchor.y})`}
                className="cursor-pointer"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onStartPenAnchorAction(idx, e);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onTogglePenAnchorSmooth(idx);
                }}
              >
                <circle r="14" fill="transparent" />
                <circle
                  r={isCloseTarget ? 8.5 : 7}
                  fill={
                    isCloseTarget
                      ? '#60BD56'
                      : isLast && !closed
                      ? '#2563EB'
                      : '#FDF8E7'
                  }
                  stroke={isFirst && canClose ? '#60BD56' : '#141412'}
                  strokeWidth="2.6"
                />
              </g>
            );
          })}
      </g>
    );
  };

  return (
    <g>
      {/* Dynamic clipPath for wet glue strokes on the active gluing piece (supports cutout holes!) */}
      {editor.isScribblingGlue && selectedPiece && (
        <defs>
          <clipPath id="active-glue-piece-clip">
            <path
              d={worldPieceToSvgPath(selectedPiece)}
              clipRule="evenodd"
            />
          </clipPath>
        </defs>
      )}

      {/* Unglued translucent paper pieces */}
      {editor.pieces.map((piece) => {
        const isSelected = piece.id === editor.selectedPieceId;
        const isSettling = piece.id === editor.settlingPieceId;
        const isDragging = piece.id === draggingPieceId;
        const pieceD = pieceToSvgPath(piece.vertices, piece.holes);

        const baseOpacity = isSettling ? 0.74 + settleProgress * 0.26 : 0.74;
        const settleScale = isSettling ? 1 + (1 - settleProgress) * 0.018 : 1;

        return (
          <g
            key={piece.id}
            transform={`translate(${piece.x}, ${piece.y}) rotate(${piece.rotation}) scale(${settleScale})`}
            clipPath={
              isSettling && settleProgress > 0.6
                ? 'url(#notebook-pages-clip)'
                : undefined
            }
            className={
              editor.isScribblingGlue
                ? 'cursor-none'
                : isPenDrawingActive
                ? 'cursor-crosshair'
                : isDragging
                ? 'cursor-grabbing'
                : 'cursor-grab'
            }
            onPointerDown={(e) => {
              if (
                editor.isScribblingGlue ||
                editor.settlingPieceId ||
                isPenDrawingActive
              ) {
                // In Pen mode, let pointerDown bubble to SVG so clicking on paper places Pen anchors!
                return;
              }
              e.stopPropagation();
              onStartDragPiece(piece, e);
            }}
          >
            {/* Subtle lifted paper shadow when dragging or selected */}
            {(isDragging || isSelected) && !isSettling && (
              <path
                d={pieceD}
                fillRule="evenodd"
                transform={isDragging ? 'translate(6, 8)' : 'translate(3, 4)'}
                fill="#3E3224"
                opacity={isDragging ? 0.16 : 0.1}
                pointerEvents="none"
              />
            )}

            {/* Semi-transparent patterned paper polygon (with evenodd hole support) */}
            <path
              d={pieceD}
              fillRule="evenodd"
              fill={getPatternFillUrl(piece.patternId, 'nb')}
              opacity={baseOpacity}
            />

            {/* Soft tactile highlight outline when selected in Glue mode (before scribbling) */}
            {isSelected &&
              !editor.isScribblingGlue &&
              !isSettling &&
              editor.tool === 'glue' && (
                <path
                  d={pieceD}
                  fill="none"
                  stroke="#60BD56"
                  strokeWidth="3.5"
                  strokeDasharray="10 6"
                  opacity="0.85"
                  pointerEvents="none"
                />
              )}
          </g>
        );
      })}

      {/* Subtle rotation handle for the selected piece (hidden during glue scribble, crop, or Pen drawing) */}
      {selectedPiece &&
        !editor.isScribblingGlue &&
        !editor.settlingPieceId &&
        !draggingPieceId &&
        editor.tool !== 'crop' &&
        !isPenDrawingActive &&
        (() => {
          const handlePos = getPieceRotateHandlePos(selectedPiece);
          const localBox = getBoundingBox(selectedPiece.vertices);
          const topAnchor = localToWorld(
            { x: (localBox.minX + localBox.maxX) / 2, y: localBox.minY },
            selectedPiece
          );
          return (
            <g opacity="0.9">
              <line
                x1={topAnchor.x}
                y1={topAnchor.y}
                x2={handlePos.x}
                y2={handlePos.y}
                stroke="#333330"
                strokeWidth="2"
                strokeDasharray="4 4"
                opacity="0.55"
                pointerEvents="none"
              />
              <g
                transform={`translate(${handlePos.x}, ${handlePos.y})`}
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onStartRotatePiece(selectedPiece, e);
                }}
              >
                <circle
                  r="11.5"
                  fill="#FDF8E7"
                  stroke="#333330"
                  strokeWidth="2.4"
                />
                <path
                  d="M4.2 -1 A 4.6 4.6 0 1 0 3 3.2"
                  fill="none"
                  stroke="#333330"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
                <polygon points="5.2,-4.2 6.4,0.8 1.6,-0.8" fill="#333330" />
              </g>
            </g>
          );
        })()}

      {/* TOOL 1: Crop Dashed Rectangular Marquee */}
      {editor.tool === 'crop' &&
        editor.cropMarquee &&
        renderCropMarquee(editor.cropMarquee)}

      {/* TOOL 2: Figma-style Pen Tool (Curves, Circles, Straight/Wavy Cuts) */}
      {editor.tool === 'cut' && renderFigmaPenTool()}

      {/* TOOL 3: Wet Translucent Warm-Gray Glue Scribble Strokes */}
      {editor.isScribblingGlue && selectedPiece && (
        <g
          clipPath="url(#active-glue-piece-clip)"
          opacity={editor.settlingPieceId ? 1 - settleProgress : 1}
          pointerEvents="none"
        >
          {editor.glueStrokes.map((stroke, idx) => (
            <path
              key={idx}
              d={buildSmoothPath(stroke.points)}
              fill="none"
              stroke="#686055"
              strokeOpacity="0.52"
              strokeWidth="32"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </g>
      )}

      {/* Angled Glue Bottle Cursor following pointer during interactive glue scribble */}
      {editor.isScribblingGlue &&
        !editor.settlingPieceId &&
        pointerSvgPos && (
          <g
            transform={`translate(${pointerSvgPos.x}, ${pointerSvgPos.y}) rotate(-44)`}
            pointerEvents="none"
          >
            <g transform="translate(-32, -4) scale(1.6)">
              <path
                d="M20 4L14.5 16H25.5L20 4Z"
                stroke="#141412"
                strokeWidth="3.4"
                strokeLinejoin="round"
                fill="#FDF8E7"
                fillOpacity="0.55"
              />
              <rect
                x="11"
                y="16"
                width="18"
                height="22"
                rx="4.5"
                stroke="#141412"
                strokeWidth="3.4"
                fill="#FDF8E7"
                fillOpacity="0.55"
              />
              <line
                x1="15.5"
                y1="27"
                x2="24.5"
                y2="27"
                stroke="#141412"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </g>
          </g>
        )}
    </g>
  );
};

export function computeAngleDeg(center: Point, pt: Point): number {
  return radToDeg(Math.atan2(pt.y - center.y, pt.x - center.x));
}
