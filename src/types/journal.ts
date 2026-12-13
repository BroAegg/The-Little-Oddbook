export interface Point {
  x: number;
  y: number;
}

export type SidebarTabId = 'paper' | 'marker' | 'tape' | 'inventory';

export type PaperToolId = 'glue' | 'cut' | 'crop';

export type TapeEndStyle = 'straight' | 'zigzag';

export interface PaperPatternDef {
  id: string;
  name: string;
  description: string;
  /** Optional PNG/WebP texture URL (e.g. Supabase Storage public URL) for future swap-in */
  textureUrl?: string;
  /** Tile size in SVG logical units */
  tileWidth: number;
  tileHeight: number;
  /** Dominant preview accent color */
  accentColor: string;
}

/**
 * A 2D polygon paper piece in local coordinates (origin at piece center)
 * paired with its world-space transform in notebook SVG coordinates.
 * Supports curved shapes (high-res sampled polygons) and optional cutout holes.
 * Strictly plain JSON-serializable (ready for Postgres jsonb).
 */
export interface PaperPiece {
  id: string;
  patternId: string;
  /** Outer polygon ring in local sheet coordinates */
  vertices: Point[];
  /** Optional inner cutout hole rings in local sheet coordinates (rendered with evenodd fillRule) */
  holes?: Point[][];
  /** World X translation in SVG logical units */
  x: number;
  /** World Y translation in SVG logical units */
  y: number;
  /** Rotation in degrees */
  rotation: number;
}

/** Shared audit metadata for Supabase/Postgres tables */
export interface EntityTimestamps {
  createdAt: string; // ISO-8601
  updatedAt: string; // ISO-8601
}

/**
 * Polymorphic page layer types (strictly plain JSON-serializable for Postgres jsonb)
 * so Phase 2 (Marker, Tape, Inventory) plugs directly into the same spread state.
 */
export interface GluedPaperLayer extends EntityTimestamps {
  id: string; // UUID
  type: 'paper';
  patternId: string;
  vertices: Point[];
  holes?: Point[][];
  x: number;
  y: number;
  rotation: number;
}

export interface MarkerStrokeLayer extends EntityTimestamps {
  id: string; // UUID
  type: 'markerStroke';
  color: string;
  width: number;
  points: Point[];
}

export interface TapeLayer extends EntityTimestamps {
  id: string; // UUID
  type: 'tape';
  kind: 'tape';
  patternId: string;
  start: Point;
  end: Point;
  thickness: number;
  endStyle: TapeEndStyle;
  zIndex: number;
}

export interface MemorabiliaLayer extends EntityTimestamps {
  id: string; // UUID
  type: 'memorabilia';
  itemId: string;
  x: number;
  y: number;
  rotation: number;
  scale: number;
}

export type PageLayer =
  | GluedPaperLayer
  | MarkerStrokeLayer
  | TapeLayer
  | MemorabiliaLayer;

export interface NotebookSpread extends EntityTimestamps {
  id: string; // UUID
  orderIndex: number;
  layers: PageLayer[];
}

/**
 * Root persisted journal book document.
 * Maps cleanly to a Supabase `books` row with `spreads` / `layers` JSONB or child tables.
 */
export interface JournalBook extends EntityTimestamps {
  id: string; // UUID
  title: string;
  currentSpreadIndex: number;
  spreads: NotebookSpread[];
  schemaVersion: 2;
}

export interface JournalPreferences {
  muted: boolean;
}

export interface CropMarquee {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
}

export interface PenAnchor {
  id: string;
  x: number;
  y: number;
  /** Incoming cubic Bézier handle offset relative to (x, y) */
  handleIn: Point | null;
  /** Outgoing cubic Bézier handle offset relative to (x, y) */
  handleOut: Point | null;
}

export interface PenPath {
  anchors: PenAnchor[];
  closed: boolean;
}

export type CutInteractionMode = 'pen' | 'move';

export interface GlueStroke {
  points: Point[];
}

export interface PaperEditorSnapshot {
  pieces: PaperPiece[];
  selectedPieceId: string | null;
}

export interface PaperEditorSession {
  active: boolean;
  tool: PaperToolId;
  pieces: PaperPiece[];
  selectedPieceId: string | null;
  /** Whether the player has clicked green "Glue" and is currently scribbling wet glue */
  isScribblingGlue: boolean;
  glueStrokes: GlueStroke[];
  glueCoverage: number;
  /** Piece currently playing the settle-down animation before committing */
  settlingPieceId: string | null;
  cropMarquee: CropMarquee | null;
  penPath: PenPath;
  cutMode: CutInteractionMode;
  /** Undo history scoped to the current editing session */
  history: PaperEditorSnapshot[];
}

export interface TapeDraft {
  patternId: string;
  start: Point;
  end: Point;
  thickness: number;
  endStyle: TapeEndStyle;
}

export interface TapeEditorSession {
  active: boolean;
  patternId: string;
  endStyle: TapeEndStyle;
  draft: TapeDraft | null;
  isPulling: boolean;
}

export interface NotebookMetrics {
  viewBoxWidth: number;
  viewBoxHeight: number;
  leftPage: { x: number; y: number; width: number; height: number; rx: number };
  rightPage: { x: number; y: number; width: number; height: number; rx: number };
  leftInnerClip: { x: number; y: number; width: number; height: number; rx: number };
  rightInnerClip: { x: number; y: number; width: number; height: number; rx: number };
  spineX: number;
  ringCount: number;
}

export const NOTEBOOK_METRICS: NotebookMetrics = {
  viewBoxWidth: 1200,
  viewBoxHeight: 800,
  leftPage: { x: 218, y: 126, width: 376, height: 508, rx: 16 },
  rightPage: { x: 606, y: 126, width: 376, height: 508, rx: 16 },
  leftInnerClip: { x: 222, y: 130, width: 368, height: 500, rx: 12 },
  rightInnerClip: { x: 610, y: 130, width: 368, height: 500, rx: 12 },
  spineX: 600,
  ringCount: 13,
};
