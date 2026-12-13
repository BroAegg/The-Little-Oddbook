import React from 'react';
import { TapeEditorSession } from '../types/journal';
import { buildTapePath, computeTapeTransform } from '../utils/tapeMath';
import { getTapeFillUrl } from './TapePatternsDefs';

interface TapeEditorOverlayProps {
  tapeEditor: TapeEditorSession;
  onStartDragEndpoint: (which: 'start' | 'end', e: React.PointerEvent) => void;
  onStartMoveBody: (e: React.PointerEvent) => void;
}

/**
 * Interactive washi tape pulling & fine-tuning overlay rendered inside the unified notebook SVG.
 * Uses local strip coordinates [0..length] anchored at (0, 0) so pulling longer unrolls
 * the SVG pattern seamlessly without ever stretching.
 */
export const TapeEditorOverlay: React.FC<TapeEditorOverlayProps> = ({
  tapeEditor,
  onStartDragEndpoint,
  onStartMoveBody,
}) => {
  if (!tapeEditor.active || !tapeEditor.draft) return null;

  const { draft, isPulling } = tapeEditor;
  const { length, angleDeg } = computeTapeTransform(draft.start, draft.end);
  const displayLen = Math.max(10, length);
  const pathD = buildTapePath(
    displayLen,
    draft.thickness,
    draft.endStyle,
    draft.endStyle
  );

  return (
    <g>
      {/* Active draft washi tape strip in local coordinates */}
      <g
        transform={`translate(${draft.start.x}, ${draft.start.y}) rotate(${angleDeg})`}
      >
        {/* Subtle lifted drop shadow while pulling or hovering in draft mode */}
        <path
          d={pathD}
          transform={isPulling ? 'translate(5, 7)' : 'translate(2.5, 3.5)'}
          fill="#3E3224"
          opacity={isPulling ? 0.2 : 0.12}
          pointerEvents="none"
        />

        {/* Seamless unrolling patterned washi strip */}
        <path
          d={pathD}
          fill={getTapeFillUrl(draft.patternId, 'nb-tape')}
          opacity={isPulling ? 0.83 : 0.9}
          className={isPulling ? 'cursor-crosshair' : 'cursor-move'}
          onPointerDown={(e) => {
            if (isPulling) return;
            e.stopPropagation();
            onStartMoveBody(e);
          }}
        />

        {/* Subtle warm paper-edge highlight along tape perimeter */}
        <path
          d={pathD}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.35"
          strokeWidth="1"
          pointerEvents="none"
        />
      </g>

      {/* Tactile pulling tip roll cue while actively dragging */}
      {isPulling && (
        <g pointerEvents="none">
          {/* Anchor dot at start */}
          <circle
            cx={draft.start.x}
            cy={draft.start.y}
            r="5.5"
            fill="#FDF8E7"
            stroke="#29CC7A"
            strokeWidth="2.5"
          />
          {/* Subtle roll/pull ring at active pulling tip */}
          <g transform={`translate(${draft.end.x}, ${draft.end.y})`}>
            <circle
              r="14"
              fill="#FDF8E7"
              fillOpacity="0.65"
              stroke="#333330"
              strokeWidth="2.2"
              strokeDasharray="5 3"
            />
            <circle r="4.5" fill="#29CC7A" />
          </g>
        </g>
      )}

      {/* Fine-tuning Figma-style endpoint handles once released (before clicking green Tape) */}
      {!isPulling && length >= 12 && (
        <g>
          {(['start', 'end'] as const).map((which) => {
            const pt = draft[which];
            return (
              <g
                key={which}
                transform={`translate(${pt.x}, ${pt.y})`}
                className="cursor-pointer"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onStartDragEndpoint(which, e);
                }}
              >
                <circle r="15" fill="transparent" />
                <circle
                  r="7.5"
                  fill="#FDF8E7"
                  stroke="#141412"
                  strokeWidth="2.6"
                />
                <circle r="2.6" fill="#29CC7A" />
              </g>
            );
          })}
        </g>
      )}
    </g>
  );
};
