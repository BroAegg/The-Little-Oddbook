import { Point, TapeEndStyle } from '../types/journal';

export interface TapeTransform {
  length: number;
  angleDeg: number;
}

/** Compute strip length and rotation angle (degrees) from start -> end */
export function computeTapeTransform(start: Point, end: Point): TapeTransform {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { length, angleDeg };
}

/** Snap an end point relative to start to 15-degree increments (Shift-drag Figma Line feel) */
export function snapTapeEndPoint(
  start: Point,
  rawEnd: Point,
  stepDeg = 15
): Point {
  const dx = rawEnd.x - start.x;
  const dy = rawEnd.y - start.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return rawEnd;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const snappedDeg = Math.round(angleDeg / stepDeg) * stepDeg;
  const snappedRad = (snappedDeg * Math.PI) / 180;
  return {
    x: start.x + Math.cos(snappedRad) * dist,
    y: start.y + Math.sin(snappedRad) * dist,
  };
}

/**
 * Generates an SVG path `d` in local tape strip coordinates:
 *   x in [0 .. length], y in [-thickness/2 .. +thickness/2]
 * Supports independent start & finish end styles ('straight' | 'zigzag')
 * so zigzag dispenser teeth stay crisp and evenly scaled at any length or angle.
 */
export function buildTapePath(
  length: number,
  thickness: number,
  startEndStyle: TapeEndStyle,
  finishEndStyle: TapeEndStyle
): string {
  const safeLen = Math.max(8, length);
  const halfH = thickness / 2;
  const teethCount = 4;
  const toothStep = thickness / teethCount;
  const toothDepth = Math.min(7.5, safeLen * 0.22);

  // Start at top-left
  const parts: string[] = [`M 0 ${(-halfH).toFixed(2)}`];

  // Top edge -> top-right
  parts.push(`L ${safeLen.toFixed(2)} ${(-halfH).toFixed(2)}`);

  // Right (finish) edge: top-right -> bottom-right
  if (finishEndStyle === 'zigzag') {
    for (let i = 0; i < teethCount; i++) {
      const midY = -halfH + (i + 0.5) * toothStep;
      const nextY = -halfH + (i + 1) * toothStep;
      parts.push(`L ${(safeLen + toothDepth).toFixed(2)} ${midY.toFixed(2)}`);
      parts.push(`L ${safeLen.toFixed(2)} ${nextY.toFixed(2)}`);
    }
  } else {
    parts.push(`L ${safeLen.toFixed(2)} ${halfH.toFixed(2)}`);
  }

  // Bottom edge -> bottom-left
  parts.push(`L 0 ${halfH.toFixed(2)}`);

  // Left (start) edge: bottom-left -> top-left
  if (startEndStyle === 'zigzag') {
    for (let i = teethCount - 1; i >= 0; i--) {
      const midY = -halfH + (i + 0.5) * toothStep;
      const prevY = -halfH + i * toothStep;
      parts.push(`L ${(-toothDepth).toFixed(2)} ${midY.toFixed(2)}`);
      parts.push(`L 0 ${prevY.toFixed(2)}`);
    }
  }

  parts.push('Z');
  return parts.join(' ');
}
