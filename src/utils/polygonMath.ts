import { CropMarquee, GlueStroke, PaperPiece, Point } from '../types/journal';

const EPS = 1e-6;
export const MIN_POLYGON_AREA = 180; // Avoid microscopic sliver scraps

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function createRectVertices(width: number, height: number): Point[] {
  const hw = width / 2;
  const hh = height / 2;
  // Counter-clockwise in screen space (y downward -> mathematically clockwise, consistent sign)
  return [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];
}

export function localToWorld(
  pt: Point,
  piece: Pick<PaperPiece, 'x' | 'y' | 'rotation'>
): Point {
  const rad = degToRad(piece.rotation);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: piece.x + pt.x * cos - pt.y * sin,
    y: piece.y + pt.x * sin + pt.y * cos,
  };
}

export function worldToLocal(
  pt: Point,
  piece: Pick<PaperPiece, 'x' | 'y' | 'rotation'>
): Point {
  const dx = pt.x - piece.x;
  const dy = pt.y - piece.y;
  const rad = degToRad(-piece.rotation);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: dx * cos - dy * sin,
    y: dx * sin + dy * cos,
  };
}

export function getWorldPolygon(piece: PaperPiece): Point[] {
  return piece.vertices.map((v) => localToWorld(v, piece));
}

export function getMarqueeWorldCorners(marquee: CropMarquee): Point[] {
  const local = createRectVertices(marquee.width, marquee.height);
  return local.map((v) =>
    localToWorld(v, { x: marquee.x, y: marquee.y, rotation: marquee.rotation })
  );
}

/**
 * Signed area using shoelace formula.
 * In SVG screen coords (x right, y down), positive signed area corresponds to clockwise visual order
 * (top-left -> top-right -> bottom-right -> bottom-left).
 */
export function signedPolygonArea(verts: Point[]): number {
  if (verts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

export function polygonArea(verts: Point[]): number {
  return Math.abs(signedPolygonArea(verts));
}

/** Ensure consistent positive signed area (top-left -> top-right -> bottom-right -> bottom-left) */
export function ensurePositiveWinding(verts: Point[]): Point[] {
  if (verts.length < 3) return verts;
  return signedPolygonArea(verts) < 0 ? [...verts].reverse() : verts;
}

export function polygonCentroid(verts: Point[]): Point {
  if (verts.length === 0) return { x: 0, y: 0 };
  const area = signedPolygonArea(verts);
  if (Math.abs(area) < EPS) {
    const sx = verts.reduce((acc, p) => acc + p.x, 0);
    const sy = verts.reduce((acc, p) => acc + p.y, 0);
    return { x: sx / verts.length, y: sy / verts.length };
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    const cross = a.x * b.y - b.x * a.y;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  return { x: cx / (6 * area), y: cy / (6 * area) };
}

export function getBoundingBox(verts: Point[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
} {
  if (verts.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of verts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/** Ray-casting point-in-polygon test */
export function pointInPolygon(pt: Point, verts: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
    const xi = verts[i].x;
    const yi = verts[i].y;
    const xj = verts[j].x;
    const yj = verts[j].y;

    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + EPS) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointInPiece(worldPt: Point, piece: PaperPiece): boolean {
  const local = worldToLocal(worldPt, piece);
  return pointInPolygon(local, piece.vertices);
}

/**
 * Signed cross product of vector (b - a) and (p - a).
 * With positive-winding polygons in screen coordinates (y-down),
 * interior points satisfy cross(a, b, p) >= 0 for every directed edge a -> b.
 */
function cross2D(a: Point, b: Point, p: Point): number {
  return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
}

function intersectSegmentWithLine(p1: Point, p2: Point, a: Point, b: Point): Point {
  const d1 = cross2D(a, b, p1);
  const d2 = cross2D(a, b, p2);
  const denom = d1 - d2;
  if (Math.abs(denom) < EPS) {
    return { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  }
  const t = d1 / denom;
  return {
    x: p1.x + t * (p2.x - p1.x),
    y: p1.y + t * (p2.y - p1.y),
  };
}

function cleanPolygon(verts: Point[]): Point[] {
  if (verts.length < 3) return [];
  const cleaned: Point[] = [];
  for (let i = 0; i < verts.length; i++) {
    const curr = verts[i];
    const prev = cleaned[cleaned.length - 1];
    if (!prev || Math.hypot(curr.x - prev.x, curr.y - prev.y) > 0.25) {
      cleaned.push(curr);
    }
  }
  if (
    cleaned.length > 2 &&
    Math.hypot(
      cleaned[0].x - cleaned[cleaned.length - 1].x,
      cleaned[0].y - cleaned[cleaned.length - 1].y
    ) <= 0.25
  ) {
    cleaned.pop();
  }
  return cleaned.length >= 3 ? cleaned : [];
}

/**
 * Clip a polygon against the half-plane defined by directed line a -> b.
 * Keeps points where cross2D(a, b, p) >= 0.
 */
export function clipPolygonByHalfPlane(verts: Point[], a: Point, b: Point): Point[] {
  if (verts.length < 3) return [];
  const output: Point[] = [];

  for (let i = 0; i < verts.length; i++) {
    const curr = verts[i];
    const prev = verts[(i + verts.length - 1) % verts.length];
    const currInside = cross2D(a, b, curr) >= -EPS;
    const prevInside = cross2D(a, b, prev) >= -EPS;

    if (currInside) {
      if (!prevInside) {
        output.push(intersectSegmentWithLine(prev, curr, a, b));
      }
      output.push(curr);
    } else if (prevInside) {
      output.push(intersectSegmentWithLine(prev, curr, a, b));
    }
  }

  return cleanPolygon(output);
}

/**
 * Sutherland-Hodgman polygon clipping: intersects `subject` with convex `clipper`.
 */
export function clipPolygonByConvex(subject: Point[], clipper: Point[]): Point[] {
  const normClipper = ensurePositiveWinding(clipper);
  let output = ensurePositiveWinding(subject);

  for (let i = 0; i < normClipper.length; i++) {
    const a = normClipper[i];
    const b = normClipper[(i + 1) % normClipper.length];
    output = clipPolygonByHalfPlane(output, a, b);
    if (output.length < 3) return [];
  }

  return cleanPolygon(output);
}

/**
 * Crop a PaperPiece in its own local space against a world-space rotated CropMarquee.
 * Returns a new PaperPiece (preserving pattern alignment), or null if clipped away.
 */
export function cropPieceWithMarquee(
  piece: PaperPiece,
  marquee: CropMarquee
): PaperPiece | null {
  const marqueeWorldCorners = getMarqueeWorldCorners(marquee);
  const marqueeLocalCorners = marqueeWorldCorners.map((pt) =>
    worldToLocal(pt, piece)
  );
  const clipped = clipPolygonByConvex(piece.vertices, marqueeLocalCorners);
  if (clipped.length < 3 || polygonArea(clipped) < MIN_POLYGON_AREA) {
    return null;
  }
  return {
    ...piece,
    vertices: clipped,
  };
}

/**
 * Split a PaperPiece along a world-space straight line `lineStart -> lineEnd`.
 * Returns two nudged independent PaperPieces if the line slices the piece into two valid parts,
 * or null if the line does not meaningfully bisect this piece.
 */
export function splitPieceByLine(
  piece: PaperPiece,
  lineStart: Point,
  lineEnd: Point,
  nudgeDistance = 14,
  idFactory: () => string
): [PaperPiece, PaperPiece] | null {
  const lineDx = lineEnd.x - lineStart.x;
  const lineDy = lineEnd.y - lineStart.y;
  const lineLen = Math.hypot(lineDx, lineDy);
  if (lineLen < 4) return null;

  const localA = worldToLocal(lineStart, piece);
  const localB = worldToLocal(lineEnd, piece);

  const positiveHalf = clipPolygonByHalfPlane(piece.vertices, localA, localB);
  const negativeHalf = clipPolygonByHalfPlane(piece.vertices, localB, localA);

  if (
    positiveHalf.length < 3 ||
    negativeHalf.length < 3 ||
    polygonArea(positiveHalf) < MIN_POLYGON_AREA ||
    polygonArea(negativeHalf) < MIN_POLYGON_AREA
  ) {
    return null;
  }

  // Unit normal perpendicular to the cut line in world space.
  // For edge a -> b in screen coords (y down):
  // cross2D(a, b, p) = dx*(py - ay) - dy*(px - ax)
  // Points with cross > 0 lie in the direction (-dy, +dx)!
  const nx = -lineDy / lineLen;
  const ny = lineDx / lineLen;
  const halfNudge = nudgeDistance / 2;

  const pieceA: PaperPiece = {
    ...piece,
    id: idFactory(),
    vertices: positiveHalf,
    x: piece.x + nx * halfNudge,
    y: piece.y + ny * halfNudge,
  };

  const pieceB: PaperPiece = {
    ...piece,
    id: idFactory(),
    vertices: negativeHalf,
    x: piece.x - nx * halfNudge,
    y: piece.y - ny * halfNudge,
  };

  return [pieceA, pieceB];
}

export function polygonToSvgPoints(verts: Point[]): string {
  return verts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
}

function distToSegmentSq(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < EPS) {
    const px = p.x - a.x;
    const py = p.y - a.y;
    return px * px + py * py;
  }
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  const rx = p.x - projX;
  const ry = p.y - projY;
  return rx * rx + ry * ry;
}

/**
 * Estimates fraction [0..1] of a paper piece's area covered by wet glue strokes.
 * Strokes are in world SVG coordinates; brushRadius is in SVG logical units.
 */
export function computeGlueCoverage(
  piece: PaperPiece,
  strokes: GlueStroke[],
  brushRadius = 26
): number {
  if (strokes.length === 0) return 0;

  const worldPoly = getWorldPolygon(piece);
  const bbox = getBoundingBox(worldPoly);
  if (bbox.width < 1 || bbox.height < 1) return 0;

  const gridCols = 14;
  const gridRows = 14;
  const stepX = bbox.width / gridCols;
  const stepY = bbox.height / gridRows;
  const rSq = brushRadius * brushRadius;

  let insideCount = 0;
  let coveredCount = 0;

  for (let r = 0; r < gridRows; r++) {
    const py = bbox.minY + (r + 0.5) * stepY;
    for (let c = 0; c < gridCols; c++) {
      const px = bbox.minX + (c + 0.5) * stepX;
      const sample: Point = { x: px, y: py };
      if (!pointInPolygon(sample, worldPoly)) continue;
      insideCount++;

      let hit = false;
      for (let s = 0; s < strokes.length && !hit; s++) {
        const pts = strokes[s].points;
        if (pts.length === 1) {
          const dx = px - pts[0].x;
          const dy = py - pts[0].y;
          if (dx * dx + dy * dy <= rSq) hit = true;
        } else {
          for (let i = 1; i < pts.length; i++) {
            if (distToSegmentSq(sample, pts[i - 1], pts[i]) <= rSq) {
              hit = true;
              break;
            }
          }
        }
      }
      if (hit) coveredCount++;
    }
  }

  if (insideCount === 0) return 0;
  return coveredCount / insideCount;
}

/** Check whether a world point lies inside or near the open notebook spread */
export function isPieceOverNotebook(piece: PaperPiece): boolean {
  const worldPoly = getWorldPolygon(piece);
  const bbox = getBoundingBox(worldPoly);
  return (
    bbox.maxX > 220 &&
    bbox.minX < 980 &&
    bbox.maxY > 128 &&
    bbox.minY < 632
  );
}
