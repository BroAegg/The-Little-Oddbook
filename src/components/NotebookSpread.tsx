import React from 'react';
import { getMarkerTool } from '../data/markerRegistry';
import { DEFAULT_TAPE_THICKNESS } from '../data/tapeRegistry';
import {
  MarkerStrokeLayer,
  MarkerTextLayer,
  NOTEBOOK_METRICS,
  PageLayer,
  TapeLayer,
} from '../types/journal';
import { pieceToSvgPath } from '../utils/polygonMath';
import { buildSmoothStrokePath } from '../utils/strokeMath';
import { buildTapePath, computeTapeTransform } from '../utils/tapeMath';
import { getPatternFillUrl, PaperPatternsDefs } from './PaperPatternsDefs';
import { getTapeFillUrl, TapePatternsDefs } from './TapePatternsDefs';

interface NotebookSpreadProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  layers: PageLayer[];
  /** Live drawing strokes rendered clipped to pages & UNDER the 13 spiral rings */
  underRingsOverlay?: React.ReactNode;
  /** Optional interactive editor overlay rendered above the notebook */
  children?: React.ReactNode;
  onPointerDown?: React.PointerEventHandler<SVGSVGElement>;
  onPointerMove?: React.PointerEventHandler<SVGSVGElement>;
  onPointerUp?: React.PointerEventHandler<SVGSVGElement>;
  onPointerCancel?: React.PointerEventHandler<SVGSVGElement>;
  hideCursor?: boolean;
  crosshairCursor?: boolean;
}

/**
 * Interactive SVG Open Spiral Notebook matching Mockups 1-10:
 * 1. Warm drop shadow & cream rounded left/right pages
 * 2. Clipped permanent glued paper layers (clipped to rounded page boundaries)
 * 3. Thick dark charcoal cover outline (#333330)
 * 4. 13 horizontal double-wire spiral binding rings ALWAYS layered ON TOP of glued papers
 * 5. Active Paper Editor overlay (children) floating above while editing
 */
export const NotebookSpread: React.FC<NotebookSpreadProps> = ({
  svgRef,
  layers,
  underRingsOverlay,
  children,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  hideCursor = false,
  crosshairCursor = false,
}) => {
  const {
    viewBoxWidth,
    viewBoxHeight,
    leftPage,
    rightPage,
    leftInnerClip,
    rightInnerClip,
    spineX,
    ringCount,
  } = NOTEBOOK_METRICS;

  // Evenly space 13 spiral rings vertically down the center spine
  const ringTopY = leftPage.y + 38;
  const ringBottomY = leftPage.y + leftPage.height - 38;
  const ringStep = (ringBottomY - ringTopY) / (ringCount - 1);
  const rings = Array.from({ length: ringCount }, (_, i) => ringTopY + i * ringStep);

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      className={`fixed inset-0 w-full h-full overflow-visible select-none ${
        hideCursor ? 'cursor-none' : crosshairCursor ? 'cursor-crosshair' : ''
      }`}
      role="img"
      aria-label="The Little Oddbook spiral notebook spread"
    >
      <PaperPatternsDefs prefix="nb" />
      <TapePatternsDefs
        prefix="nb-tape"
        centeredY={true}
        thickness={DEFAULT_TAPE_THICKNESS}
      />

      <defs>
        {/* Rounded boundary union clip for both open notebook pages */}
        <clipPath id="notebook-pages-clip">
          <rect
            x={leftInnerClip.x}
            y={leftInnerClip.y}
            width={leftInnerClip.width}
            height={leftInnerClip.height}
            rx={leftInnerClip.rx}
            ry={leftInnerClip.rx}
          />
          <rect
            x={rightInnerClip.x}
            y={rightInnerClip.y}
            width={rightInnerClip.width}
            height={rightInnerClip.height}
            rx={rightInnerClip.rx}
            ry={rightInnerClip.rx}
          />
        </clipPath>

        {/* Subtle metallic gradient for spiral binding wire */}
        <linearGradient id="spiral-wire-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#262624" />
          <stop offset="45%" stopColor="#6D6B64" />
          <stop offset="100%" stopColor="#262624" />
        </linearGradient>

        {/* Soft bottom page-edge shading */}
        <linearGradient id="page-bottom-lip" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FDF8E7" stopOpacity="0" />
          <stop offset="100%" stopColor="#CFC4AA" stopOpacity="0.55" />
        </linearGradient>

        {/* Subtle textured graphite filter for Pencil strokes */}
        <filter id="pencil-graphite" x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="2"
            result="grain"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="grain"
            scale="2.4"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>

      {/* LAYER 1: Offset soft warm drop shadow behind the notebook */}
      <g transform="translate(11, 11)" opacity="0.24" pointerEvents="none">
        <rect
          x={leftPage.x}
          y={leftPage.y}
          width={leftPage.width}
          height={leftPage.height}
          rx={leftPage.rx}
          fill="#8E7A5B"
        />
        <rect
          x={rightPage.x}
          y={rightPage.y}
          width={rightPage.width}
          height={rightPage.height}
          rx={rightPage.rx}
          fill="#8E7A5B"
        />
      </g>

      {/* LAYER 2: Cream notebook pages base */}
      <g pointerEvents="none">
        {/* Left page base */}
        <rect
          x={leftPage.x}
          y={leftPage.y}
          width={leftPage.width}
          height={leftPage.height}
          rx={leftPage.rx}
          fill="#FDF8E7"
          stroke="#333330"
          strokeWidth="7.5"
        />
        {/* Right page base */}
        <rect
          x={rightPage.x}
          y={rightPage.y}
          width={rightPage.width}
          height={rightPage.height}
          rx={rightPage.rx}
          fill="#FDF8E7"
          stroke="#333330"
          strokeWidth="7.5"
        />
      </g>

      {/* LAYER 3: Permanent glued layers cleanly clipped to rounded page boundaries
          Stacking order: Glued Papers -> Washi Tape (above papers) -> Marker strokes (all UNDER spiral rings) */}
      <g clipPath="url(#notebook-pages-clip)" pointerEvents="none">
        {/* 3A: Glued Paper pieces */}
        {layers.map((layer) => {
          if (layer.type !== 'paper') return null;
          return (
            <g
              key={layer.id}
              transform={`translate(${layer.x}, ${layer.y}) rotate(${layer.rotation})`}
            >
              <path
                d={pieceToSvgPath(layer.vertices, layer.holes)}
                fillRule="evenodd"
                fill={getPatternFillUrl(layer.patternId, 'nb')}
              />
            </g>
          );
        })}

        {/* 3B: Committed Washi Tape strips ABOVE glued papers, still clipped to page bounds & UNDER spiral rings */}
        {layers
          .filter((l): l is TapeLayer => l.type === 'tape')
          .sort((a, b) => a.zIndex - b.zIndex)
          .map((tape) => {
            const { length, angleDeg } = computeTapeTransform(
              tape.start,
              tape.end
            );
            const pathD = buildTapePath(
              length,
              tape.thickness,
              tape.endStyle,
              tape.endStyle
            );
            return (
              <g
                key={tape.id}
                transform={`translate(${tape.start.x}, ${tape.start.y}) rotate(${angleDeg})`}
              >
                <path
                  d={pathD}
                  fill={getTapeFillUrl(tape.patternId, 'nb-tape')}
                  opacity="0.91"
                />
                {/* Subtle tactile washi tape edge sheen */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity="0.22"
                  strokeWidth="0.9"
                />
              </g>
            );
          })}

        {/* 3C: Committed Marker text & freehand strokes ABOVE paper & tape, UNDER spiral rings */}
        {layers
          .filter(
            (l): l is MarkerStrokeLayer | MarkerTextLayer =>
              l.type === 'markerStroke' || l.type === 'markerText'
          )
          .sort((a, b) => a.zIndex - b.zIndex)
          .map((layer) => {
            if (layer.type === 'markerStroke') {
              const toolDef = getMarkerTool(layer.tool);
              return (
                <path
                  key={layer.id}
                  d={buildSmoothStrokePath(layer.points)}
                  fill="none"
                  stroke={layer.color}
                  strokeWidth={layer.strokeWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={toolDef.opacity}
                  filter={toolDef.textured ? 'url(#pencil-graphite)' : undefined}
                />
              );
            }

            return (
              <g
                key={layer.id}
                transform={`translate(${layer.x}, ${layer.y}) rotate(${layer.rotation})`}
              >
                <text
                  x="0"
                  y="0"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={layer.color}
                  fontSize={layer.fontSize}
                  style={{ fontFamily: layer.fontFamily }}
                >
                  {layer.text}
                </text>
              </g>
            );
          })}

        {/* 3D: Live Freehand Draw draft strokes (clipped to pages & UNDER spiral rings!) */}
        {underRingsOverlay}

        {/* Subtle page stack bottom lip shading across both pages */}
        <rect
          x={leftInnerClip.x}
          y={leftInnerClip.y + leftInnerClip.height - 14}
          width={leftInnerClip.width}
          height={14}
          fill="url(#page-bottom-lip)"
        />
        <rect
          x={rightInnerClip.x}
          y={rightInnerClip.y + rightInnerClip.height - 14}
          width={rightInnerClip.width}
          height={14}
          fill="url(#page-bottom-lip)"
        />
      </g>

      {/* LAYER 4: Re-stroke outer dark charcoal cover border cleanly over clipped paper edges */}
      <g pointerEvents="none">
        <rect
          x={leftPage.x}
          y={leftPage.y}
          width={leftPage.width}
          height={leftPage.height}
          rx={leftPage.rx}
          fill="none"
          stroke="#333330"
          strokeWidth="7.5"
        />
        <rect
          x={rightPage.x}
          y={rightPage.y}
          width={rightPage.width}
          height={rightPage.height}
          rx={rightPage.rx}
          fill="none"
          stroke="#333330"
          strokeWidth="7.5"
        />
      </g>

      {/* LAYER 5: 13 Metallic/Dark Horizontal Spiral Binding Rings ALWAYS ON TOP of glued papers */}
      <g pointerEvents="none" aria-hidden="true">
        {rings.map((ry, idx) => {
          const leftHoleX = spineX - 24;
          const rightHoleX = spineX + 24;
          return (
            <g key={idx}>
              {/* Left & right punch holes */}
              <circle cx={leftHoleX} cy={ry} r="6.2" fill="#2A2A27" />
              <circle cx={rightHoleX} cy={ry} r="6.2" fill="#2A2A27" />

              {/* Soft shadow under spiral wire */}
              <rect
                x={leftHoleX - 1}
                y={ry + 2.5}
                width={rightHoleX - leftHoleX + 2}
                height="3.2"
                rx="1.6"
                fill="#22201C"
                opacity="0.18"
              />

              {/* Double-wire horizontal ring (top strand + bottom strand) */}
              <rect
                x={leftHoleX - 1}
                y={ry - 4.2}
                width={rightHoleX - leftHoleX + 2}
                height="3.1"
                rx="1.5"
                fill="url(#spiral-wire-grad)"
              />
              <rect
                x={leftHoleX - 1}
                y={ry + 1.1}
                width={rightHoleX - leftHoleX + 2}
                height="3.1"
                rx="1.5"
                fill="url(#spiral-wire-grad)"
              />
              {/* Crisp metallic highlight along wire center */}
              <line
                x1={leftHoleX + 2}
                y1={ry - 2.7}
                x2={rightHoleX - 2}
                y2={ry - 2.7}
                stroke="#B6B3A8"
                strokeWidth="0.7"
                strokeLinecap="round"
                opacity="0.7"
              />
              <line
                x1={leftHoleX + 2}
                y1={ry + 2.6}
                x2={rightHoleX - 2}
                y2={ry + 2.6}
                stroke="#B6B3A8"
                strokeWidth="0.7"
                strokeLinecap="round"
                opacity="0.7"
              />
            </g>
          );
        })}
      </g>

      {/* LAYER 6: Active Paper Editing Overlay (floating unglued pieces, crop marquee, cut line, glue scribble) */}
      {children}
    </svg>
  );
};
