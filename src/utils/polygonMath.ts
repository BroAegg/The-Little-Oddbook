import polygonClipping, {
  MultiPolygon,
  Polygon,
  Ring,
} from 'polygon-clipping';
import {
  CropMarquee,
  GlueStroke,
  PaperPiece,
  PenAnchor,
  PenPath,
  Point,
} from '../types/journal';

const EPS = 1e-6;
export const MIN_POLYGON_AREA = 160; // Avoid microscopic sliver scraps
const CIRCLE_KAPPA = 0.5522847498;

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function createRectVertices(width: number, height: number): Point[] {
  const hw = width / 2;
  const hh = height / 2;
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

export function getWorldHoles(piece: PaperPiece): Point[][] {
  return (piece.holes ?? []).map((hole) =>
    hole.map((v) => localToWorld(v, piece))
  );
}

export function getMarqueeWorldCorners(marquee: CropMarquee): Point[] {
  const local = createRectVertices(marquee.width, marquee.height);
  return local.map((v) =>
    localToWorld(v, { x: marquee.x, y: marquee.y, rotation: marquee.rotation })
  );
}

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

export function pieceNetArea(vertices: Point[], holes?: Point[][]): number {
  const outer = polygonArea(vertices);
  const holesArea = (holes ?? []).reduce((sum, h) => sum + polygonArea(h), 0);
  return Math.max(0, outer - holesArea);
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

export function pointInRingAndHoles(
  pt: Point,
  outer: Point[],
  holes?: Point[][]
): boolean {
  if (!pointInPolygon(pt, outer)) return false;
  if (holes && holes.length > 0) {
    for (const h of holes) {
      if (pointInPolygon(pt, h)) return false;
    }
  }
  return true;
}

export function pointInPiece(worldPt: Point, piece: PaperPiece): boolean {
  const local = worldToLocal(worldPt, piece);
  return pointInRingAndHoles(local, piece.vertices, piece.holes);
}

/** Convert polygon ring to SVG `M ... Z` subpath */
function ringToSvgSubpath(verts: Point[]): string {
  if (verts.length === 0) return '';
  let d = `M ${verts[0].x.toFixed(2)} ${verts[0].y.toFixed(2)}`;
  for (let i = 1; i < verts.length; i++) {
    d += ` L ${verts[i].x.toFixed(2)} ${verts[i].y.toFixed(2)}`;
  }
  return `${d} Z`;
}

/** Build SVG path `d` for a paper piece (outer ring + optional cutout holes, use with fillRule="evenodd") */
export function pieceToSvgPath(vertices: Point[], holes?: Point[][]): string {
  const parts = [ringToSvgSubpath(vertices)];
  if (holes && holes.length > 0) {
    for (const h of holes) {
      if (h.length >= 3) {
        parts.push(ringToSvgSubpath(h));
      }
    }
  }
  return parts.join(' ');
}

export function worldPieceToSvgPath(piece: PaperPiece): string {
  return pieceToSvgPath(getWorldPolygon(piece), getWorldHoles(piece));
}

export function polygonToSvgPoints(verts: Point[]): string {
  return verts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
}

// ---------------------------------------------------------------------------
// Figma-Style Cubic Bézier Pen Tool Helpers
// ---------------------------------------------------------------------------

function evalCubicBezier(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

function dedupePolyline(pts: Point[], minDist = 0.6): Point[] {
  const out: Point[] = [];
  for (const pt of pts) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > minDist) {
      out.push(pt);
    }
  }
  return out;
}

/**
 * Sample a Figma PenPath (anchors with cubic Bézier handles) into a high-resolution polyline/polygon.
 */
export function samplePenPath(path: PenPath, segmentsPerCurve = 24): Point[] {
  const { anchors, closed } = path;
  if (anchors.length === 0) return [];
  if (anchors.length === 1) return [{ x: anchors[0].x, y: anchors[0].y }];

  const result: Point[] = [{ x: anchors[0].x, y: anchors[0].y }];
  const segCount = closed ? anchors.length : anchors.length - 1;

  for (let i = 0; i < segCount; i++) {
    const a = anchors[i];
    const b = anchors[(i + 1) % anchors.length];
    const p0: Point = { x: a.x, y: a.y };
    const p3: Point = { x: b.x, y: b.y };

    if (!a.handleOut && !b.handleIn) {
      result.push(p3);
    } else {
      const p1: Point = a.handleOut
        ? { x: a.x + a.handleOut.x, y: a.y + a.handleOut.y }
        : p0;
      const p2: Point = b.handleIn
        ? { x: b.x + b.handleIn.x, y: b.y + b.handleIn.y }
        : p3;

      for (let s = 1; s <= segmentsPerCurve; s++) {
        result.push(evalCubicBezier(p0, p1, p2, p3, s / segmentsPerCurve));
      }
    }
  }

  const cleaned = dedupePolyline(result, 0.5);
  if (
    closed &&
    cleaned.length > 2 &&
    Math.hypot(
      cleaned[0].x - cleaned[cleaned.length - 1].x,
      cleaned[0].y - cleaned[cleaned.length - 1].y
    ) <= 0.8
  ) {
    cleaned.pop();
  }
  return cleaned;
}

/** Build native cubic Bézier SVG path `d` for rendering the Pen Tool cleanly at 60fps */
export function penPathToSvgD(path: PenPath): string {
  const { anchors, closed } = path;
  if (anchors.length === 0) return '';

  let d = `M ${anchors[0].x.toFixed(2)} ${anchors[0].y.toFixed(2)}`;
  const segCount = closed ? anchors.length : anchors.length - 1;

  for (let i = 0; i < segCount; i++) {
    const a = anchors[i];
    const b = anchors[(i + 1) % anchors.length];
    if (!a.handleOut && !b.handleIn) {
      d += ` L ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
    } else {
      const c1x = a.handleOut ? a.x + a.handleOut.x : a.x;
      const c1y = a.handleOut ? a.y + a.handleOut.y : a.y;
      const c2x = b.handleIn ? b.x + b.handleIn.x : b.x;
      const c2y = b.handleIn ? b.y + b.handleIn.y : b.y;
      d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
    }
  }

  if (closed) d += ' Z';
  return d;
}

/** Build live Figma rubber-band preview curve from the last anchor to current cursor */
export function penPreviewSegmentD(
  path: PenPath,
  cursor: Point,
  snapToClose: boolean
): string {
  if (path.closed || path.anchors.length === 0) return '';
  const last = path.anchors[path.anchors.length - 1];
  const target = snapToClose ? path.anchors[0] : null;
  const endPt = target ? { x: target.x, y: target.y } : cursor;

  const c1 = last.handleOut
    ? { x: last.x + last.handleOut.x, y: last.y + last.handleOut.y }
    : null;
  const c2 =
    target && target.handleIn
      ? { x: target.x + target.handleIn.x, y: target.y + target.handleIn.y }
      : null;

  if (!c1 && !c2) {
    return `M ${last.x.toFixed(2)} ${last.y.toFixed(2)} L ${endPt.x.toFixed(2)} ${endPt.y.toFixed(2)}`;
  }

  const p1 = c1 ?? { x: last.x, y: last.y };
  const p2 = c2 ?? endPt;
  return `M ${last.x.toFixed(2)} ${last.y.toFixed(2)} C ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}, ${endPt.x.toFixed(2)} ${endPt.y.toFixed(2)}`;
}

/** Create an exact 4-anchor editable Figma Bézier circle */
export function createCirclePenPath(
  cx: number,
  cy: number,
  radius: number,
  idFactory: () => string
): PenPath {
  const k = radius * CIRCLE_KAPPA;
  const anchors: PenAnchor[] = [
    {
      id: idFactory(),
      x: cx,
      y: cy - radius,
      handleIn: { x: -k, y: 0 },
      handleOut: { x: k, y: 0 },
    },
    {
      id: idFactory(),
      x: cx + radius,
      y: cy,
      handleIn: { x: 0, y: -k },
      handleOut: { x: 0, y: k },
    },
    {
      id: idFactory(),
      x: cx,
      y: cy + radius,
      handleIn: { x: k, y: 0 },
      handleOut: { x: -k, y: 0 },
    },
    {
      id: idFactory(),
      x: cx - radius,
      y: cy,
      handleIn: { x: 0, y: k },
      handleOut: { x: 0, y: -k },
    },
  ];
  return { anchors, closed: true };
}

// ---------------------------------------------------------------------------
// Polygon-Clipping Boolean Engine (Concave, Curved & Holed Polygons)
// ---------------------------------------------------------------------------

function pointsToPcRing(verts: Point[]): Ring {
  const ring: Ring = verts.map((p) => [p.x, p.y]);
  if (ring.length > 0) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      ring.push([first[0], first[1]]);
    }
  }
  return ring;
}

function pcRingToPoints(ring: Ring): Point[] {
  const pts: Point[] = ring.map(([x, y]) => ({ x, y }));
  if (
    pts.length > 1 &&
    Math.hypot(
      pts[0].x - pts[pts.length - 1].x,
      pts[0].y - pts[pts.length - 1].y
    ) <= 1e-4
  ) {
    pts.pop();
  }
  return dedupePolyline(pts, 0.25);
}

function pieceToPcMultiPoly(piece: PaperPiece): MultiPolygon {
  const rings: Ring[] = [pointsToPcRing(piece.vertices)];
  if (piece.holes) {
    for (const h of piece.holes) {
      if (h.length >= 3) {
        rings.push(pointsToPcRing(h));
      }
    }
  }
  return [rings];
}

function pcMultiPolyToPieces(
  mp: MultiPolygon,
  template: PaperPiece,
  nudgeWorldX: number,
  nudgeWorldY: number,
  idFactory: () => string
): PaperPiece[] {
  const out: PaperPiece[] = [];
  for (const poly of mp) {
    if (poly.length === 0) continue;
    const outer = pcRingToPoints(poly[0]);
    if (outer.length < 3) continue;

    const holes: Point[][] = [];
    for (let i = 1; i < poly.length; i++) {
      const h = pcRingToPoints(poly[i]);
      if (h.length >= 3 && polygonArea(h) >= 40) {
        holes.push(h);
      }
    }

    if (pieceNetArea(outer, holes) < MIN_POLYGON_AREA) continue;

    out.push({
      id: idFactory(),
      patternId: template.patternId,
      vertices: outer,
      ...(holes.length > 0 ? { holes } : {}),
      x: template.x + nudgeWorldX,
      y: template.y + nudgeWorldY,
      rotation: template.rotation,
    });
  }
  return out;
}

/**
 * Crop a PaperPiece against a world-space rotated CropMarquee.
 * Preserves concave curved outlines and existing cutout holes.
 */
export function cropPieceWithMarquee(
  piece: PaperPiece,
  marquee: CropMarquee,
  idFactory: () => string
): PaperPiece[] {
  const marqueeWorldCorners = getMarqueeWorldCorners(marquee);
  const marqueeLocalCorners = marqueeWorldCorners.map((pt) =>
    worldToLocal(pt, piece)
  );
  const subject = pieceToPcMultiPoly(piece);
  const clipPoly: Polygon = [pointsToPcRing(marqueeLocalCorners)];

  try {
    const result = polygonClipping.intersection(subject, clipPoly);
    return pcMultiPolyToPieces(result, piece, 0, 0, idFactory);
  } catch {
    return [];
  }
}

export interface PenCutResult {
  pieces: PaperPiece[];
  didCut: boolean;
  /** ID of the primary inner cutout piece if a closed loop was cut out */
  cutoutPieceId?: string;
}

/**
 * Cut a PaperPiece using a Figma PenPath:
 * - Closed path (circle, heart, curved blob): cuts out the inner shape AND punches a hole / bite out of the outer paper!
 * - Open path (straight line or curved Bézier wave): splits the paper along the path into separate nudged pieces!
 */
export function cutPieceWithPenPath(
  piece: PaperPiece,
  penPath: PenPath,
  idFactory: () => string,
  nudgeDistance = 16
): PenCutResult {
  const worldSampled = samplePenPath(penPath, 24);
  if (penPath.closed) {
    if (worldSampled.length < 3 || polygonArea(worldSampled) < MIN_POLYGON_AREA) {
      return { pieces: [piece], didCut: false };
    }

    const localLoop = worldSampled.map((pt) => worldToLocal(pt, piece));
    const subject = pieceToPcMultiPoly(piece);
    const cutter: Polygon = [pointsToPcRing(localLoop)];

    try {
      const innerMp = polygonClipping.intersection(subject, cutter);
      const outerMp = polygonClipping.difference(subject, cutter);

      // Gently nudge the cutout slightly up-left/out so the player immediately sees the crisp circular cutout
      const innerPieces = pcMultiPolyToPieces(innerMp, piece, -8, -10, idFactory);
      const outerPieces = pcMultiPolyToPieces(outerMp, piece, 4, 4, idFactory);

      if (innerPieces.length === 0 || outerPieces.length === 0) {
        return { pieces: [piece], didCut: false };
      }

      return {
        pieces: [...outerPieces, ...innerPieces],
        didCut: true,
        cutoutPieceId: innerPieces[0].id,
      };
    } catch {
      return { pieces: [piece], didCut: false };
    }
  }

  // Open Pen Path (straight line, angled polyline, or curved Bézier wave)
  if (worldSampled.length < 2) {
    return { pieces: [piece], didCut: false };
  }

  const localPts = worldSampled.map((pt) => worldToLocal(pt, piece));
  const firstLocal = localPts[0];
  const lastLocal = localPts[localPts.length - 1];
  const chordDx = lastLocal.x - firstLocal.x;
  const chordDy = lastLocal.y - firstLocal.y;
  const chordLen = Math.hypot(chordDx, chordDy);
  if (chordLen < 4) {
    return { pieces: [piece], didCut: false };
  }

  const bbox = getBoundingBox(piece.vertices);
  const M = Math.max(bbox.width, bbox.height, chordLen) * 3 + 600;

  // Tangent at start (pointing backward) and end (pointing forward)
  const pStartNext = localPts[1];
  let sDx = firstLocal.x - pStartNext.x;
  let sDy = firstLocal.y - pStartNext.y;
  const sLen = Math.hypot(sDx, sDy);
  if (sLen < EPS) {
    sDx = -chordDx;
    sDy = -chordDy;
  }
  const sNorm = Math.hypot(sDx, sDy) || 1;
  const extStart: Point = {
    x: firstLocal.x + (sDx / sNorm) * M,
    y: firstLocal.y + (sDy / sNorm) * M,
  };

  const pEndPrev = localPts[localPts.length - 2];
  let eDx = lastLocal.x - pEndPrev.x;
  let eDy = lastLocal.y - pEndPrev.y;
  const eLen = Math.hypot(eDx, eDy);
  if (eLen < EPS) {
    eDx = chordDx;
    eDy = chordDy;
  }
  const eNorm = Math.hypot(eDx, eDy) || 1;
  const extEnd: Point = {
    x: lastLocal.x + (eDx / eNorm) * M,
    y: lastLocal.y + (eDy / eNorm) * M,
  };

  // Perpendicular direction to close one half-space around the extended curve
  const perpX = -chordDy / chordLen;
  const perpY = chordDx / chordLen;

  const closeA: Point = {
    x: extEnd.x + perpX * M,
    y: extEnd.y + perpY * M,
  };
  const closeB: Point = {
    x: extStart.x + perpX * M,
    y: extStart.y + perpY * M,
  };

  const bladeRing: Point[] = [extStart, ...localPts, extEnd, closeA, closeB];
  const subject = pieceToPcMultiPoly(piece);
  const bladePoly: Polygon = [pointsToPcRing(bladeRing)];

  try {
    const sideAMp = polygonClipping.intersection(subject, bladePoly);
    const sideBMp = polygonClipping.difference(subject, bladePoly);

    // World-space normal for crisp separation nudge
    const worldStart = worldSampled[0];
    const worldEnd = worldSampled[worldSampled.length - 1];
    const wDx = worldEnd.x - worldStart.x;
    const wDy = worldEnd.y - worldStart.y;
    const wLen = Math.hypot(wDx, wDy) || 1;
    const wNx = -wDy / wLen;
    const wNy = wDx / wLen;
    const halfNudge = nudgeDistance / 2;

    const piecesA = pcMultiPolyToPieces(
      sideAMp,
      piece,
      wNx * halfNudge,
      wNy * halfNudge,
      idFactory
    );
    const piecesB = pcMultiPolyToPieces(
      sideBMp,
      piece,
      -wNx * halfNudge,
      -wNy * halfNudge,
      idFactory
    );

    if (piecesA.length === 0 || piecesB.length === 0) {
      return { pieces: [piece], didCut: false };
    }

    return {
      pieces: [...piecesA, ...piecesB],
      didCut: true,
    };
  } catch {
    return { pieces: [piece], didCut: false };
  }
}

// ---------------------------------------------------------------------------
// Glue Coverage Estimation (Holes-Aware)
// ---------------------------------------------------------------------------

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
 * Respects cutout holes so empty interior holes are excluded from the area denominator.
 */
export function computeGlueCoverage(
  piece: PaperPiece,
  strokes: GlueStroke[],
  brushRadius = 26
): number {
  if (strokes.length === 0) return 0;

  const worldPoly = getWorldPolygon(piece);
  const worldHoles = getWorldHoles(piece);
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
      if (!pointInRingAndHoles(sample, worldPoly, worldHoles)) continue;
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
