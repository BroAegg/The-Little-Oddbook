import React, { useLayoutEffect, useRef, useState } from 'react';
import { MarkerEditorSession } from '../types/journal';

interface MarkerTextOverlayProps {
  markerEditor: MarkerEditorSession;
  isDraggingText: boolean;
  onStartDragText: (e: React.PointerEvent) => void;
  onStartResizeText: (e: React.PointerEvent) => void;
  onStartRotateText: (e: React.PointerEvent) => void;
}

/**
 * Interactive on-page draft text element for Marker Text Mode (Marker_7):
 * - Measures actual rendered SVG <text> bounding box via getBBox() so wide display fonts
 *   like Climate Crisis fit cleanly inside the selection frame without overflow or clipping.
 * - Drag text body to position anywhere across the spread (or drop into bottom-left Trash).
 * - Subtle hover/active corner resize handle & top rotation handle.
 */
export const MarkerTextOverlay: React.FC<MarkerTextOverlayProps> = ({
  markerEditor,
  isDraggingText,
  onStartDragText,
  onStartResizeText,
  onStartRotateText,
}) => {
  const textRef = useRef<SVGTextElement | null>(null);
  const [box, setBox] = useState({ width: 160, height: 48 });

  const draft = markerEditor.draftText;

  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el || !draft) return;

    const measure = () => {
      try {
        const b = el.getBBox();
        if (b.width > 0 && b.height > 0) {
          setBox({
            width: Math.max(76, b.width + 28),
            height: Math.max(38, b.height + 16),
          });
        }
      } catch {
        // Fallback if element is not mounted in layout
      }
    };

    measure();
    // Re-measure once web fonts finish loading so wide fonts (e.g. Climate Crisis) snap cleanly
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(measure);
    }
  }, [draft?.text, draft?.fontFamily, draft?.fontSize]);

  if (
    !markerEditor.active ||
    markerEditor.mode !== 'text' ||
    !draft ||
    markerEditor.textModalOpen
  ) {
    return null;
  }

  const halfW = box.width / 2;
  const halfH = box.height / 2;

  return (
    <g
      transform={`translate(${draft.x}, ${draft.y}) rotate(${draft.rotation})`}
      className="group"
    >
      {/* Subtle dashed manipulation frame sized dynamically to actual rendered text */}
      <rect
        x={-halfW}
        y={-halfH}
        width={box.width}
        height={box.height}
        rx={6}
        fill="rgba(255,255,255,0.01)"
        stroke="#7A89E6"
        strokeWidth="1.8"
        strokeDasharray="6 5"
        className={`transition-opacity duration-150 ${
          isDraggingText
            ? 'opacity-80 cursor-grabbing'
            : 'opacity-40 group-hover:opacity-90 cursor-grab'
        }`}
        onPointerDown={(e) => {
          e.stopPropagation();
          onStartDragText(e);
        }}
      />

      {/* Live draft text rendered in selected tool font & rainbow color */}
      <text
        ref={textRef}
        x="0"
        y="0"
        textAnchor="middle"
        dominantBaseline="central"
        fill={draft.color}
        fontSize={draft.fontSize}
        style={{
          fontFamily: draft.fontFamily,
          userSelect: 'none',
        }}
        className={isDraggingText ? 'cursor-grabbing' : 'cursor-grab'}
        onPointerDown={(e) => {
          e.stopPropagation();
          onStartDragText(e);
        }}
      >
        {draft.text}
      </text>

      {/* Top rotation handle */}
      {!isDraggingText && (
        <g className="opacity-55 group-hover:opacity-100 transition-opacity">
          <line
            x1="0"
            y1={-halfH}
            x2="0"
            y2={-halfH - 22}
            stroke="#7A89E6"
            strokeWidth="1.8"
            strokeDasharray="3 3"
            pointerEvents="none"
          />
          <g
            transform={`translate(0, ${-halfH - 24})`}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              e.stopPropagation();
              onStartRotateText(e);
            }}
          >
            <circle r="10" fill="#FDF8E7" stroke="#333330" strokeWidth="2.1" />
            <path
              d="M3.6 -0.8 A 4 4 0 1 0 2.5 2.8"
              fill="none"
              stroke="#333330"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <polygon points="4.5,-3.8 5.6,0.6 1.4,-0.7" fill="#333330" />
          </g>
        </g>
      )}

      {/* Bottom-right scale/resize handle */}
      {!isDraggingText && (
        <g
          transform={`translate(${halfW}, ${halfH})`}
          className="cursor-nwse-resize opacity-65 group-hover:opacity-100 transition-opacity"
          onPointerDown={(e) => {
            e.stopPropagation();
            onStartResizeText(e);
          }}
        >
          <circle r="13" fill="transparent" />
          <circle r="7" fill="#FDF8E7" stroke="#333330" strokeWidth="2.3" />
          <circle r="2.2" fill="#7A89E6" />
        </g>
      )}
    </g>
  );
};
